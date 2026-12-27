//! Mise à jour : interroge GET /api/version/skript-draft sur le site.
use serde_json::Value;

const SITE: &str = "https://web.skript-apps.workers.dev";

fn parts(v: &str) -> Vec<u32> {
    v.trim_start_matches('v').split('.').map(|x| x.parse().unwrap_or(0)).collect()
}

/// Fonctions bloquées depuis le panel admin du site (GET /api/app/status/skript-draft).
#[tauri::command]
pub async fn app_status() -> Result<Value, String> {
    let text = |e: reqwest::Error| e.to_string();
    let reply = reqwest::get(format!("{SITE}/api/app/status/skript-draft")).await.map_err(text)?;
    let body = reply.error_for_status().map_err(text)?.bytes().await.map_err(text)?;
    serde_json::from_slice(&body).map_err(|e| e.to_string())
}

/// Renvoie la version en ligne seulement si elle est plus récente. Hors connexion : rien.
#[tauri::command]
pub async fn check_update(app: tauri::AppHandle) -> Option<(String, String)> {
    let current = app.package_info().version.to_string();
    let reply = reqwest::get(format!("{SITE}/api/version/skript-draft")).await.ok()?;
    let body: Value = serde_json::from_slice(&reply.bytes().await.ok()?).ok()?;
    let latest = body["version"].as_str()?;
    (parts(latest) > parts(&current)).then(|| (current, latest.to_string()))
}

#[tauri::command]
pub fn open_download() -> Result<(), String> {
    crate::open_url(&format!("{SITE}/skript-draft/download"))
}
