//! Envoi d'un signalement à POST /api/app/bug.
use serde_json::{json, Value};

#[tauri::command]
pub async fn send_bug(app: tauri::AppHandle, title: String, description: String, contact: String, report: String) -> Result<String, String> {
    let body = json!({ "app": "skript-draft", "title": title, "description": description, "contact": contact, "report": report,
        "app_version": app.package_info().version.to_string(), "system": format!("{} {}", std::env::consts::OS, std::env::consts::ARCH) });
    let offline = |_| "Envoi impossible : vérifie ta connexion internet.".to_string();
    let reply = reqwest::Client::new().post("https://web.skript-apps.workers.dev/api/app/bug")
        .header("Content-Type", "application/json").body(body.to_string()).timeout(std::time::Duration::from_secs(30)).send().await.map_err(offline)?;
    let ok = reply.status().is_success();
    let data: Value = serde_json::from_slice(&reply.bytes().await.map_err(offline)?).unwrap_or(Value::Null);
    let message = data["message"].as_str().unwrap_or("Envoi impossible pour le moment.").to_string();
    if ok { Ok(message) } else { Err(message) }
}
