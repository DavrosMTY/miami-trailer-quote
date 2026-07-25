use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use std::{
    fs,
    path::{Path, PathBuf},
    str::FromStr,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

const MAX_SCHEMA: i64 = 3;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InspectRequest {
    pub db: String,
    pub profile_id: String,
    pub app_identifier: String,
    pub database_filename: String,
    pub recovery_subdirectory: String,
    pub backups_subdirectory: String,
    pub source_fingerprint: Option<String>,
    pub activation_evidence: Option<bool>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryDecision {
    pub code: String,
    pub recoverable: bool,
    pub provider_recommendation: String,
    pub backup_availability: bool,
    pub user_action_required: bool,
    pub metadata: serde_json::Value,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct InstallManifest {
    version: u8,
    profile_id: String,
    app_identifier: String,
    database_filename: String,
    database_activated: bool,
    source_fingerprint_hash: Option<String>,
    updated_at_epoch: u64,
}

fn approved(db: &str) -> Result<&str, String> {
    let n = db.strip_prefix("sqlite:").ok_or("invalid_database")?;
    if n.is_empty()
        || n.len() > 100
        || !n.ends_with(".sqlite3")
        || !n
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
    {
        return Err("invalid_database".into());
    }
    Ok(n)
}
fn safe(v: &str) -> bool {
    !v.is_empty()
        && v != "."
        && v != ".."
        && v.chars()
            .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
}
fn paths(
    app: &AppHandle,
    db: &str,
    profile_id: &str,
    app_identifier: &str,
    database_filename: &str,
    recovery_subdirectory: &str,
    backups_subdirectory: &str,
) -> Result<(PathBuf, PathBuf, PathBuf), String> {
    let n = approved(db)?;
    if n != database_filename
        || !safe(profile_id)
        || !safe(recovery_subdirectory)
        || !safe(backups_subdirectory)
        || app_identifier != app.config().identifier
    {
        return Err("profile_storage_identity_mismatch".into());
    }
    let root = app
        .path()
        .app_config_dir()
        .map_err(|_| "app_data_unavailable")?;
    Ok((
        root.join(n),
        root.join(recovery_subdirectory).join("installation.json"),
        root.join(backups_subdirectory),
    ))
}
fn hash(v: &str) -> String {
    hex::encode(Sha256::digest(v.as_bytes()))
}
fn backup_exists(dir: &Path, db: &str) -> bool {
    fs::read_dir(dir)
        .ok()
        .map(|it| {
            it.filter_map(Result::ok).any(|e| {
                if e.path().extension().and_then(|x| x.to_str()) != Some("json") {
                    return false;
                }
                fs::read(e.path())
                    .ok()
                    .and_then(|v| serde_json::from_slice::<serde_json::Value>(&v).ok())
                    .and_then(|v| {
                        v.get("sourceDatabase")
                            .and_then(|x| x.as_str())
                            .map(|x| x == db)
                    })
                    .unwrap_or(false)
            })
        })
        .unwrap_or(false)
}
async fn inspect_existing(path: &Path) -> Result<i64, String> {
    let opts = SqliteConnectOptions::from_str(&format!("sqlite:{}", path.to_string_lossy()))
        .map_err(|_| "corrupt_database")?
        .read_only(true)
        .create_if_missing(false);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(opts)
        .await
        .map_err(|_| "corrupt_database")?;
    let integrity: String = sqlx::query_scalar("PRAGMA integrity_check")
        .fetch_one(&pool)
        .await
        .map_err(|_| "corrupt_database")?;
    if integrity != "ok" {
        pool.close().await;
        return Err("corrupt_database".into());
    }
    let schema: i64 = sqlx::query_scalar("SELECT COALESCE(MAX(version),0) FROM schema_migrations")
        .fetch_one(&pool)
        .await
        .map_err(|_| "incompatible_schema")?;
    pool.close().await;
    if schema > MAX_SCHEMA {
        Err("incompatible_schema".into())
    } else {
        Ok(schema)
    }
}
fn decision(
    code: &str,
    recoverable: bool,
    recommendation: &str,
    backup: bool,
    action: bool,
    metadata: serde_json::Value,
) -> RecoveryDecision {
    RecoveryDecision {
        code: code.into(),
        recoverable,
        provider_recommendation: recommendation.into(),
        backup_availability: backup,
        user_action_required: action,
        metadata,
    }
}

#[tauri::command]
pub async fn sqlite_recovery_inspect(
    app: AppHandle,
    request: InspectRequest,
) -> Result<RecoveryDecision, String> {
    let (db, manifest_path, backups) = paths(
        &app,
        &request.db,
        &request.profile_id,
        &request.app_identifier,
        &request.database_filename,
        &request.recovery_subdirectory,
        &request.backups_subdirectory,
    )?;
    let backup = backup_exists(&backups, &request.db);
    let manifest: Option<InstallManifest> = fs::read(&manifest_path)
        .ok()
        .and_then(|v| serde_json::from_slice(&v).ok());
    if let Some(m) = &manifest {
        if m.profile_id != request.profile_id
            || m.app_identifier != request.app_identifier
            || m.database_filename != request.database_filename
        {
            return Err("recovery_profile_mismatch".into());
        }
    }
    if db.exists() {
        return match inspect_existing(&db).await {
            Ok(schema) => Ok(decision(
                "existing_database",
                true,
                "use_sqlite",
                backup,
                false,
                serde_json::json!({"schemaVersion":schema,"manifestPresent":manifest.is_some()}),
            )),
            Err(e) if e == "incompatible_schema" => Ok(decision(
                &e,
                false,
                "block_startup",
                backup,
                true,
                serde_json::json!({"manifestPresent":manifest.is_some()}),
            )),
            Err(_) => Ok(decision(
                "corrupt_database",
                backup,
                "require_manual_review",
                backup,
                true,
                serde_json::json!({"manifestPresent":manifest.is_some()}),
            )),
        };
    }
    let prior = manifest
        .as_ref()
        .map(|m| m.database_activated)
        .unwrap_or(false)
        || request.activation_evidence.unwrap_or(false)
        || backup
        || request
            .source_fingerprint
            .as_ref()
            .map(|x| !x.is_empty())
            .unwrap_or(false);
    if prior {
        let code = if backup {
            "restore_available"
        } else {
            "missing_database_blocked"
        };
        return Ok(decision(
            code,
            backup,
            "require_manual_review",
            backup,
            true,
            serde_json::json!({"manifestPresent":manifest.is_some(),"activationEvidence":request.activation_evidence.unwrap_or(false)}),
        ));
    }
    Ok(decision(
        "new_install_allowed",
        true,
        "initialize_sqlite",
        false,
        false,
        serde_json::json!({"manifestPresent":false}),
    ))
}

#[tauri::command]
pub fn sqlite_recovery_mark_activated(
    app: AppHandle,
    db: String,
    profile_id: String,
    app_identifier: String,
    database_filename: String,
    recovery_subdirectory: String,
    backups_subdirectory: String,
    source_fingerprint: Option<String>,
) -> Result<(), String> {
    let (_, path, _) = paths(
        &app,
        &db,
        &profile_id,
        &app_identifier,
        &database_filename,
        &recovery_subdirectory,
        &backups_subdirectory,
    )?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|_| "manifest_write_failed")?
    }
    if path.exists() {
        return Ok(());
    }
    let m = InstallManifest {
        version: 1,
        profile_id,
        app_identifier,
        database_filename,
        database_activated: true,
        source_fingerprint_hash: source_fingerprint.as_deref().map(hash),
        updated_at_epoch: SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs(),
    };
    let tmp = path.with_extension("json.tmp");
    fs::write(
        &tmp,
        serde_json::to_vec_pretty(&m).map_err(|_| "manifest_write_failed")?,
    )
    .map_err(|_| "manifest_write_failed")?;
    fs::rename(tmp, path).map_err(|_| "manifest_write_failed".to_string())
}

#[tauri::command]
pub async fn sqlite_recovery_qa_remove_database(
    app: AppHandle,
    instances: tauri::State<'_, tauri_plugin_sql::DbInstances>,
    db: String,
) -> Result<(), String> {
    let name = approved(&db)?;
    if !name.ends_with("-qa.sqlite3") {
        return Err("qa_database_required".into());
    }
    let root = app
        .path()
        .app_config_dir()
        .map_err(|_| "app_data_unavailable")?;
    let path = root.join(name);
    {
        let mut pools = instances.0.write().await;
        if let Some(tauri_plugin_sql::DbPool::Sqlite(pool)) = pools.remove(&db) {
            pool.close().await
        }
    }
    if path.exists() {
        fs::remove_file(path).map_err(|_| "qa_remove_failed")?
    }
    Ok(())
}
