//! Commandes Tauri du compte (équivalent des routes /api/login et /api/logout de QuickDrop).
use crate::account;
use tauri::{AppHandle, Manager};

fn dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    app.path().app_config_dir().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn account_login(app: AppHandle, code: String) -> Result<(), String> {
    account::login(&dir(&app)?, code.trim()).await
}

#[tauri::command]
pub async fn account_refresh(app: AppHandle) -> Result<(), String> {
    let _turn = crate::sync::SESSION.lock().await;
    account::refresh(&dir(&app)?).await;
    Ok(())
}

#[tauri::command]
pub fn account_email(app: AppHandle) -> Result<Option<String>, String> {
    Ok(account::email(&dir(&app)?))
}

#[tauri::command]
pub fn account_username(app: AppHandle) -> Result<Option<String>, String> {
    Ok(account::username(&dir(&app)?))
}

#[tauri::command]
pub fn account_logout(app: AppHandle) -> Result<(), String> {
    account::logout(&dir(&app)?);
    Ok(())
}

#[tauri::command]
pub async fn account_password(app: AppHandle, email: String, password: String, username: Option<String>) -> Result<String, String> {
    account::with_password(&dir(&app)?, email.trim(), &password, username.as_deref()).await
}
