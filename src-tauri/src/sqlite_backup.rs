use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use std::{
    fs,
    path::{Path, PathBuf},
    str::FromStr,
    time::{Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager, State};
use tokio::sync::Mutex;
use uuid::Uuid;

const VALID_TYPES: [&str; 6] = [
    "pre_migration",
    "pre_import",
    "manual",
    "scheduled",
    "pre_restore",
    "recovery_snapshot",
];
const MAX_SCHEMA_VERSION: i64 = 3;

pub struct BackupLock(pub Mutex<bool>);

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBackupRequest {
    pub db: String,
    pub profile_id: String,
    pub app_identifier: String,
    pub database_filename: String,
    pub backups_subdirectory: String,
    pub backup_type: String,
    pub reason: Option<String>,
    pub app_version: String,
    pub restore_point: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupRecord {
    pub id: String,
    pub filename: String,
    pub created_at: String,
    pub backup_type: String,
    pub schema_version: i64,
    pub app_version: String,
    pub size_bytes: u64,
    pub checksum: String,
    pub source_database: String,
    #[serde(default)]
    pub profile_id: String,
    #[serde(default)]
    pub app_identifier: String,
    #[serde(default)]
    pub database_filename: String,
    pub status: String,
    pub reason_code: Option<String>,
    pub restored_at: Option<String>,
    pub restore_point: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ValidationResult {
    pub ok: bool,
    pub backup_id: String,
    pub checksum_result: bool,
    pub integrity_result: String,
    pub schema_version: i64,
    pub size_bytes: u64,
    pub reason_code: Option<String>,
}

fn now() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let dt = time_parts(secs);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        dt.0, dt.1, dt.2, dt.3, dt.4, dt.5
    )
}
fn time_parts(secs: u64) -> (i32, u32, u32, u32, u32, u32) {
    let days = (secs / 86400) as i64;
    let z = days + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let mut y = (yoe + era * 400) as i32;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = (mp + if mp < 10 { 3 } else { -9 }) as u32;
    y += if m <= 2 { 1 } else { 0 };
    let s = secs % 86400;
    (
        y,
        m,
        d,
        (s / 3600) as u32,
        ((s % 3600) / 60) as u32,
        (s % 60) as u32,
    )
}
fn approved_db(db: &str) -> Result<&str, String> {
    let name = db.strip_prefix("sqlite:").ok_or("invalid_database")?;
    if name.is_empty()
        || name.len() > 100
        || !name.ends_with(".sqlite3")
        || !name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
    {
        return Err("invalid_database".into());
    }
    Ok(name)
}
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageIdentity {
    pub profile_id: String,
    pub app_identifier: String,
    pub database_filename: String,
    pub backups_subdirectory: String,
}
fn safe_component(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 100
        && value != "."
        && value != ".."
        && value
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
}
fn dirs(
    app: &AppHandle,
    db: &str,
    identity: &StorageIdentity,
) -> Result<(PathBuf, PathBuf), String> {
    let name = approved_db(db)?;
    if name != identity.database_filename
        || !safe_component(&identity.profile_id)
        || !safe_component(&identity.backups_subdirectory)
        || identity.app_identifier != app.config().identifier
    {
        return Err("profile_storage_identity_mismatch".into());
    }
    let root = app
        .path()
        .app_config_dir()
        .map_err(|_| "app_data_unavailable")?;
    let backups = root.join(&identity.backups_subdirectory);
    fs::create_dir_all(&backups).map_err(classify_io)?;
    Ok((root.join(name), backups))
}
fn classify_io(e: std::io::Error) -> String {
    match e.kind() {
        std::io::ErrorKind::NotFound => "file_missing",
        std::io::ErrorKind::PermissionDenied => "permission_denied",
        _ => {
            if e.raw_os_error() == Some(112) {
                "disk_full"
            } else {
                "io_failed"
            }
        }
    }
    .into()
}
fn sha256(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path).map_err(classify_io)?;
    Ok(hex::encode(Sha256::digest(bytes)))
}
fn manifest_path(dir: &Path, id: &str) -> PathBuf {
    dir.join(format!("{}.json", id))
}
fn save(dir: &Path, r: &BackupRecord) -> Result<(), String> {
    let data = serde_json::to_vec_pretty(r).map_err(|_| "metadata_failed")?;
    fs::write(manifest_path(dir, &r.id), data).map_err(classify_io)
}
fn load(dir: &Path, id: &str) -> Result<BackupRecord, String> {
    if !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
        return Err("invalid_backup_id".into());
    }
    let b = fs::read(manifest_path(dir, id)).map_err(classify_io)?;
    serde_json::from_slice(&b).map_err(|_| "metadata_invalid".into())
}

struct Guard<'a>(&'a Mutex<bool>);
impl Drop for Guard<'_> {
    fn drop(&mut self) {
        if let Ok(mut v) = self.0.try_lock() {
            *v = false;
        }
    }
}
async fn acquire(lock: &Mutex<bool>) -> Result<Guard<'_>, String> {
    let mut v = tokio::time::timeout(std::time::Duration::from_secs(10), lock.lock())
        .await
        .map_err(|_| "backup_lock_timeout")?;
    if *v {
        return Err("backup_operation_active".into());
    }
    *v = true;
    drop(v);
    Ok(Guard(lock))
}

#[tauri::command]
pub async fn sqlite_backup_create(
    app: AppHandle,
    instances: State<'_, tauri_plugin_sql::DbInstances>,
    lock: State<'_, BackupLock>,
    request: CreateBackupRequest,
) -> Result<BackupRecord, String> {
    let _guard = acquire(&lock.0).await?;
    if !VALID_TYPES.contains(&request.backup_type.as_str()) {
        return Err("invalid_backup_type".into());
    }
    let identity = StorageIdentity {
        profile_id: request.profile_id.clone(),
        app_identifier: request.app_identifier.clone(),
        database_filename: request.database_filename.clone(),
        backups_subdirectory: request.backups_subdirectory.clone(),
    };
    let (_, dir) = dirs(&app, &request.db, &identity)?;
    let id = Uuid::new_v4().simple().to_string();
    let stamp = now();
    let pools = instances.0.read().await;
    let pool = match pools.get(&request.db).ok_or("database_not_loaded")? {
        tauri_plugin_sql::DbPool::Sqlite(p) => p,
    };
    let schema: i64 = sqlx::query_scalar("SELECT COALESCE(MAX(version),0) FROM schema_migrations")
        .fetch_one(pool)
        .await
        .map_err(|e| classify_sql(&e))?;
    let compact = stamp
        .replace(['-', ':'], "")
        .replace('T', "_")
        .replace('Z', "");
    let filename = format!(
        "{}_{}_schema-{}_{}_{}.sqlite3",
        request.database_filename.trim_end_matches(".sqlite3"),
        compact,
        schema,
        request.backup_type,
        &id[..8]
    );
    let target = dir.join(&filename);
    sqlx::query("VACUUM INTO ?")
        .bind(target.to_string_lossy().to_string())
        .execute(pool)
        .await
        .map_err(|e| classify_sql(&e))?;
    let size = fs::metadata(&target).map_err(classify_io)?.len();
    let checksum = sha256(&target)?;
    let record = BackupRecord {
        id,
        filename,
        created_at: stamp,
        backup_type: request.backup_type,
        schema_version: schema,
        app_version: request.app_version,
        size_bytes: size,
        checksum,
        source_database: request.db,
        profile_id: request.profile_id,
        app_identifier: request.app_identifier,
        database_filename: request.database_filename,
        status: "valid".into(),
        reason_code: request.reason.map(|_| "requested".into()),
        restored_at: None,
        restore_point: request.restore_point.unwrap_or(false),
    };
    save(&dir, &record)?;
    Ok(record)
}

#[tauri::command]
pub async fn sqlite_backup_list(
    app: AppHandle,
    db: String,
    identity: StorageIdentity,
) -> Result<Vec<BackupRecord>, String> {
    let (_, dir) = dirs(&app, &db, &identity)?;
    let mut out: Vec<BackupRecord> = Vec::new();
    for e in fs::read_dir(dir).map_err(classify_io)? {
        let p = e.map_err(classify_io)?.path();
        if p.extension().and_then(|x| x.to_str()) == Some("json") {
            if let Ok(b) = fs::read(&p) {
                if let Ok(r) = serde_json::from_slice::<BackupRecord>(&b) {
                    if r.profile_id == identity.profile_id
                        && r.app_identifier == identity.app_identifier
                        && r.database_filename == identity.database_filename
                    {
                        out.push(r)
                    }
                }
            }
        }
    }
    out.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(out)
}

async fn validate_at(dir: &Path, record: &BackupRecord) -> ValidationResult {
    let path = dir.join(&record.filename);
    let mut result = ValidationResult {
        ok: false,
        backup_id: record.id.clone(),
        checksum_result: false,
        integrity_result: "not_run".into(),
        schema_version: 0,
        size_bytes: 0,
        reason_code: None,
    };
    let meta = match fs::metadata(&path) {
        Ok(v) => v,
        Err(_) => {
            result.reason_code = Some("file_missing".into());
            return result;
        }
    };
    result.size_bytes = meta.len();
    if meta.len() != record.size_bytes {
        result.reason_code = Some("size_mismatch".into());
        return result;
    }
    result.checksum_result = sha256(&path).map(|x| x == record.checksum).unwrap_or(false);
    if !result.checksum_result {
        result.reason_code = Some("checksum_invalid".into());
        return result;
    }
    let opts = match SqliteConnectOptions::from_str(&format!("sqlite:{}", path.to_string_lossy())) {
        Ok(v) => v.read_only(true),
        Err(_) => {
            result.reason_code = Some("not_sqlite".into());
            return result;
        }
    };
    let pool = match SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(opts)
        .await
    {
        Ok(v) => v,
        Err(_) => {
            result.reason_code = Some("not_sqlite".into());
            return result;
        }
    };
    let integrity: Result<String, _> = sqlx::query_scalar("PRAGMA integrity_check")
        .fetch_one(&pool)
        .await;
    result.integrity_result = integrity.unwrap_or_else(|_| "failed".into());
    result.schema_version =
        sqlx::query_scalar("SELECT COALESCE(MAX(version),0) FROM schema_migrations")
            .fetch_one(&pool)
            .await
            .unwrap_or(-1);
    pool.close().await;
    if result.integrity_result != "ok" {
        result.reason_code = Some("integrity_check_failed".into())
    } else if result.schema_version > MAX_SCHEMA_VERSION {
        result.reason_code = Some("incompatible_schema".into())
    } else {
        result.ok = true
    }
    result
}

#[tauri::command]
pub async fn sqlite_backup_validate(
    app: AppHandle,
    db: String,
    id: String,
    identity: StorageIdentity,
) -> Result<ValidationResult, String> {
    let (_, dir) = dirs(&app, &db, &identity)?;
    let r = load(&dir, &id)?;
    if r.profile_id != identity.profile_id
        || r.app_identifier != identity.app_identifier
        || r.database_filename != identity.database_filename
    {
        return Err("backup_profile_mismatch".into());
    }
    Ok(validate_at(&dir, &r).await)
}

#[tauri::command]
pub async fn sqlite_backup_delete(
    app: AppHandle,
    lock: State<'_, BackupLock>,
    db: String,
    id: String,
    identity: StorageIdentity,
) -> Result<(), String> {
    let _guard = acquire(&lock.0).await?;
    let (_, dir) = dirs(&app, &db, &identity)?;
    let r = load(&dir, &id)?;
    if r.profile_id != identity.profile_id
        || r.app_identifier != identity.app_identifier
        || r.database_filename != identity.database_filename
    {
        return Err("backup_profile_mismatch".into());
    }
    if r.restore_point {
        return Err("restore_point_protected".into());
    }
    fs::remove_file(dir.join(r.filename)).map_err(classify_io)?;
    fs::remove_file(manifest_path(&dir, &id)).map_err(classify_io)
}

#[tauri::command]
pub async fn sqlite_backup_restore(
    app: AppHandle,
    instances: State<'_, tauri_plugin_sql::DbInstances>,
    lock: State<'_, BackupLock>,
    db: String,
    id: String,
    identity: StorageIdentity,
) -> Result<ValidationResult, String> {
    let started = Instant::now();
    let _guard = acquire(&lock.0).await?;
    let (source, dir) = dirs(&app, &db, &identity)?;
    let mut r = load(&dir, &id)?;
    if r.profile_id != identity.profile_id
        || r.app_identifier != identity.app_identifier
        || r.database_filename != identity.database_filename
    {
        return Err("backup_profile_mismatch".into());
    }
    let valid = validate_at(&dir, &r).await;
    if !valid.ok {
        return Err(valid.reason_code.clone().unwrap_or("backup_invalid".into()));
    }
    let replacement = dir.join(&r.filename);
    let rollback = source.with_extension("sqlite3.restore-rollback");
    {
        let mut pools = instances.0.write().await;
        if let Some(tauri_plugin_sql::DbPool::Sqlite(pool)) = pools.remove(&db) {
            pool.close().await
        }
    }
    let _ = fs::remove_file(&rollback);
    if source.exists() {
        fs::rename(&source, &rollback).map_err(classify_io)?;
    }
    let temp = source.with_extension("sqlite3.restore-new");
    fs::copy(&replacement, &temp).map_err(classify_io)?;
    if let Err(e) = fs::rename(&temp, &source) {
        let _ = fs::remove_file(&temp);
        if rollback.exists() {
            let _ = fs::rename(&rollback, &source);
        }
        return Err(classify_io(e));
    }
    let opts = SqliteConnectOptions::from_str(&format!("sqlite:{}", source.to_string_lossy()))
        .map_err(|_| "restore_open_failed")?
        .create_if_missing(false);
    let pool = SqlitePoolOptions::new()
        .connect_with(opts)
        .await
        .map_err(|_| "restore_open_failed")?;
    let integrity: String = sqlx::query_scalar("PRAGMA integrity_check")
        .fetch_one(&pool)
        .await
        .map_err(|_| "integrity_check_failed")?;
    if integrity != "ok" {
        pool.close().await;
        let _ = fs::remove_file(&source);
        if rollback.exists() {
            fs::rename(&rollback, &source).map_err(classify_io)?;
        }
        return Err("manual_review_required".into());
    }
    instances
        .0
        .write()
        .await
        .insert(db, tauri_plugin_sql::DbPool::Sqlite(pool));
    let _ = fs::remove_file(rollback);
    r.restored_at = Some(now());
    r.status = "restored".into();
    save(&dir, &r)?;
    let _duration = started.elapsed().as_millis();
    Ok(valid)
}

fn classify_sql(e: &sqlx::Error) -> String {
    let s = e.to_string().to_lowercase();
    if s.contains("malformed") || s.contains("corrupt") {
        "sqlite_corrupt"
    } else if s.contains("locked") || s.contains("busy") {
        "database_locked"
    } else if s.contains("full") {
        "disk_full"
    } else if s.contains("permission") || s.contains("readonly") {
        "permission_denied"
    } else {
        "sqlite_operation_failed"
    }
    .into()
}
