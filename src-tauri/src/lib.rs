use serde::Deserialize;
use serde_json::Value;
use sqlx::Executor;
use tauri::State;
mod sqlite_backup;
mod sqlite_recovery;

#[derive(Deserialize)]
struct TransactionStatement {
    query: String,
    values: Vec<Value>,
}

#[tauri::command]
async fn sqlite_transaction(
    instances: State<'_, tauri_plugin_sql::DbInstances>,
    backup_lock: State<'_, sqlite_backup::BackupLock>,
    db: String,
    statements: Vec<TransactionStatement>,
) -> Result<Vec<u64>, String> {
    if *backup_lock.0.lock().await {
        return Err("backup_operation_active".to_string());
    }
    let instances = instances.0.read().await;
    let pool = match instances
        .get(&db)
        .ok_or_else(|| "Database is not loaded.".to_string())?
    {
        tauri_plugin_sql::DbPool::Sqlite(pool) => pool,
    };
    let mut transaction = pool.begin().await.map_err(|error| error.to_string())?;
    let mut affected = Vec::with_capacity(statements.len());
    for statement in statements {
        let mut query = sqlx::query(&statement.query);
        for value in statement.values {
            query = match value {
                Value::Null => query.bind(None::<String>),
                Value::String(value) => query.bind(value),
                Value::Bool(value) => query.bind(value),
                Value::Number(value) if value.is_i64() => query.bind(value.as_i64()),
                Value::Number(value) if value.is_u64() => {
                    query.bind(value.as_u64().and_then(|v| i64::try_from(v).ok()))
                }
                Value::Number(value) => query.bind(value.as_f64()),
                value => query.bind(value.to_string()),
            };
        }
        let result = transaction
            .execute(query)
            .await
            .map_err(|error| error.to_string())?;
        affected.push(result.rows_affected());
    }
    transaction
        .commit()
        .await
        .map_err(|error| error.to_string())?;
    Ok(affected)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(sqlite_backup::BackupLock(tokio::sync::Mutex::new(false)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            sqlite_transaction,
            sqlite_backup::sqlite_backup_create,
            sqlite_backup::sqlite_backup_list,
            sqlite_backup::sqlite_backup_validate,
            sqlite_backup::sqlite_backup_delete,
            sqlite_backup::sqlite_backup_restore
            ,sqlite_recovery::sqlite_recovery_inspect
            ,sqlite_recovery::sqlite_recovery_mark_activated
            ,sqlite_recovery::sqlite_recovery_qa_remove_database
        ])
        .setup(|app| {
            tauri::WebviewWindowBuilder::new(
                app,
                "main",
                tauri::WebviewUrl::App("index.html".into()),
            )
            .title("Miami Trailer Quote")
            .inner_size(1280.0, 860.0)
            .min_inner_size(1024.0, 700.0)
            .resizable(true)
            .center()
            .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Miami Trailer Quote");
}
