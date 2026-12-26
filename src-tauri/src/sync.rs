//! Envoi d'un cours vers ses autres appareils (/api/app/sync).
use serde_json::{json, Value};
use std::{io::Write, path::PathBuf, time::Duration};
use tauri::{AppHandle, Manager, State};

const SITE: &str = "https://web.skript-apps.workers.dev";
pub static SESSION: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

fn text<E: std::fmt::Display>(e: E) -> String { e.to_string() }
fn offline<E>(_: E) -> String { "Site injoignable, vérifie ta connexion".into() }

/// Jeton d'accès frais ; une seule rotation de session à la fois.
async fn request(app: &AppHandle, method: reqwest::Method, path: &str, body: Option<Vec<u8>>) -> Result<String, String> {
    let dir = app.path().app_config_dir().map_err(text)?;
    let token = {
        let _turn = SESSION.lock().await;
        crate::account::access(&dir).await?
    };
    let client = reqwest::Client::builder().timeout(Duration::from_secs(120)).build().map_err(text)?;
    let mut req = client.request(method, format!("{SITE}/api/app/{path}")).bearer_auth(token);
    if let Some(b) = body { req = req.body(b); }
    let reply = req.send().await.map_err(offline)?;
    let ok = reply.status().is_success();
    let data = reply.text().await.map_err(offline)?;
    if ok { return Ok(data); }
    let error = serde_json::from_str::<Value>(&data).ok().and_then(|v| v["error"].as_str().map(String::from));
    Err(error.unwrap_or_else(|| "Synchronisation impossible pour le moment".into()))
}

#[tauri::command]
pub async fn sync_list(app: AppHandle) -> Result<Value, String> {
    serde_json::from_str(&request(&app, reqwest::Method::GET, "sync", None).await?).map_err(text)
}

#[tauri::command]
pub async fn sync_send(app: AppHandle, external: State<'_, crate::files::External>, p: String, to: Option<String>) -> Result<(), String> {
    let root = crate::env(&app)?.root;
    let file = crate::courses::assert_allowed(&p, &root, &external.0.lock().unwrap())?;
    let data = std::fs::read(&file).map_err(text)?;
    let name = file.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let query: String = name.bytes().map(|b| format!("%{b:02X}")).collect();
    let path = match to {
        Some(id) if id.chars().all(|c| c.is_ascii_hexdigit() || c == '-') => format!("transfers?to={id}&name={query}"),
        Some(_) => return Err("Destinataire invalide".into()),
        None => format!("sync?name={query}"),
    };
    request(&app, reqwest::Method::POST, &path, Some(data)).await.map(|_| ())
}

/// Enregistre le cours, le relit, et seulement ensuite le supprime du serveur.
#[tauri::command]
pub async fn sync_receive(app: AppHandle, id: String, name: String, shared: Option<bool>) -> Result<PathBuf, String> {
    if id.len() != 36 || !id.chars().all(|c| c.is_ascii_hexdigit() || c == '-') { return Err("Identifiant invalide".into()); }
    let api = if shared == Some(true) { "transfers" } else { "sync" };
    let data = request(&app, reqwest::Method::GET, &format!("{api}/{id}"), None).await?;
    if !serde_json::from_str::<Value>(&data).is_ok_and(|v| v["doc"] != json!(null)) { return Err("Le fichier reçu n'est pas un cours".into()); }
    let root = crate::env(&app)?.root;
    std::fs::create_dir_all(&root).map_err(text)?;
    let safe = crate::library::safe_name(&name);
    let target = crate::library::unique_path(&root, if safe.is_empty() { "Cours reçu" } else { &safe }, ".skdt");
    std::fs::File::create(&target).and_then(|mut f| { f.write_all(data.as_bytes())?; f.sync_all() }).map_err(text)?;
    if std::fs::read_to_string(&target).map_err(text)? != data { return Err("Enregistrement incomplet : le cours reste sur le serveur".into()); }
    let _ = request(&app, reqwest::Method::DELETE, &format!("{api}/{id}"), None).await;
    Ok(target)
}

/// Liste des amis ("friends") ou des cours reçus ("transfers").
#[tauri::command]
pub async fn share_list(app: AppHandle, what: String) -> Result<Value, String> {
    let path = if what == "friends" { "friends" } else { "transfers" };
    serde_json::from_str(&request(&app, reqwest::Method::GET, path, None).await?).map_err(text)
}
