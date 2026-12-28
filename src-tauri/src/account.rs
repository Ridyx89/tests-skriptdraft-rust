//! Compte Skript Apps : connexion par code à 6 chiffres affiché par le site.
use serde_json::{json, Value};
use std::{fs, path::Path, time::Duration};

const SITE: &str = "https://web.skript-apps.workers.dev";

/// Ok(session) ou Err((session_refusée, message)).
async fn call(path: &str, body: Value) -> Result<Value, (bool, String)> {
    let offline = |_| (false, "Site injoignable, vérifie ta connexion".to_string());
    let client = reqwest::Client::builder().timeout(Duration::from_secs(20)).build().map_err(offline)?;
    let res = client.post(format!("{SITE}{path}")).json(&body).send().await.map_err(offline)?;
    let status = res.status();
    let data: Value = res.json().await.unwrap_or_default();
    if status.is_success() && data["refresh_token"].is_string() {
        Ok(data)
    } else {
        Err((status.as_u16() == 401, data["error"].as_str().unwrap_or("Connexion impossible").to_string()))
    }
}

fn save(dir: &Path, session: &Value) -> std::io::Result<()> {
    fs::create_dir_all(dir)?;
    let path = dir.join("account.json");
    // un renouvellement sans pseudo garde celui déjà connu
    let name = session["user"]["username"].as_str().map(String::from).or_else(|| username(dir));
    let data = json!({ "email": session["user"]["email"], "username": name, "refresh_token": session["refresh_token"] });
    fs::write(&path, data.to_string())?;
    #[cfg(unix)]
    fs::set_permissions(&path, std::os::unix::fs::PermissionsExt::from_mode(0o600))?;
    Ok(())
}

fn load(dir: &Path) -> Option<Value> {
    serde_json::from_slice(&fs::read(dir.join("account.json")).ok()?).ok()
}

pub fn email(dir: &Path) -> Option<String> {
    load(dir)?["email"].as_str().map(String::from)
}

pub fn username(dir: &Path) -> Option<String> {
    load(dir)?["username"].as_str().filter(|s| !s.is_empty()).map(String::from)
}

pub fn logout(dir: &Path) {
    let _ = fs::remove_file(dir.join("account.json"));
}

pub async fn login(dir: &Path, code: &str) -> Result<(), String> {
    let session = call("/api/app/login", json!({ "app": "skript-draft", "code": code })).await.map_err(|e| e.1)?;
    save(dir, &session).map_err(|e| e.to_string())
}

/// Au lancement : renouvelle la session ; l'oublie seulement si le site la refuse.
pub async fn refresh(dir: &Path) {
    let Some(token) = load(dir).map(|a| a["refresh_token"].clone()) else { return };
    match call("/api/app/refresh", json!({ "refresh_token": token })).await {
        Ok(session) => { let _ = save(dir, &session); }
        Err((true, _)) => logout(dir),
        Err(_) => {}
    }
}


/// Renouvelle la session et renvoie le jeton d'accès.
pub async fn access(dir: &Path) -> Result<String, String> {
    let token = load(dir).map(|a| a["refresh_token"].clone()).ok_or("Connecte-toi d'abord")?;
    match call("/api/app/refresh", json!({ "refresh_token": token })).await {
        Ok(session) => {
            save(dir, &session).map_err(|e| e.to_string())?;
            session["access_token"].as_str().map(String::from).ok_or_else(|| "Session invalide".into())
        }
        Err((refused, message)) => {
            if refused { logout(dir); }
            Err(message)
        }
    }
}

/// Connexion (ou inscription si `username` est fourni) avec e-mail et mot de passe.
pub async fn with_password(dir: &Path, email: &str, password: &str, username: Option<&str>) -> Result<String, String> {
    let path = if username.is_some() { "/api/app/signup" } else { "/api/app/password" };
    let body = json!({ "email": email, "password": password, "username": username.unwrap_or("") });
    let reply = call(path, body).await.map_err(|(_, message)| message)?;
    // inscription : un e-mail de confirmation peut être demandé avant toute session
    if let Some(message) = reply["message"].as_str() { return Ok(message.to_string()); }
    save(dir, &reply).map_err(|e| e.to_string())?;
    Ok(String::new())
}
