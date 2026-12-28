//! ai:hasKey / setKey / chat / models (Groq). La clé est gardée dans le coffre du système (Windows, Trousseau macOS, Secret Service Linux).
use serde_json::{json, Value};
use std::time::Duration;

use tauri::{AppHandle, Manager};

/// (identifiant, nom affiché, adresse compatible OpenAI), selon le réglage ai.provider.
fn provider(app: &AppHandle) -> (&'static str, &'static str, &'static str) {
    let settings = app.path().data_dir().map(|d| crate::settings::get(&d.join("Skript Draft").join("settings.json"))).unwrap_or(Value::Null);
    match settings["ai"]["provider"].as_str() {
        Some("gemini") => ("gemini", "Gemini", "https://generativelanguage.googleapis.com/v1beta/openai"),
        Some("openrouter") => ("openrouter", "OpenRouter", "https://openrouter.ai/api/v1"),
        _ => ("groq", "Groq", "https://api.groq.com/openai/v1"),
    }
}

fn entry(id: &str) -> Result<keyring::Entry, String> { keyring::Entry::new("Skript Draft", id).map_err(|e| e.to_string()) }
fn key(id: &str) -> Option<String> { entry(id).ok()?.get_password().ok().filter(|k| !k.is_empty()) }

#[tauri::command]
pub fn ai_has_key(app: AppHandle) -> bool { key(provider(&app).0).is_some() }

#[tauri::command]
pub fn ai_set_key(app: AppHandle, key: Option<String>) -> Result<bool, String> {
    let k = key.unwrap_or_default().trim().to_string();
    if k.is_empty() {
        let _ = entry(provider(&app).0)?.delete_credential();
    } else {
        entry(provider(&app).0)?.set_password(&k).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

async fn request(app: &AppHandle, path: &str, body: Option<Value>) -> Result<Value, String> {
    let (id, name, base) = provider(app);
    let key = key(id).ok_or("Aucune clé API enregistrée (Paramètres > IA).")?;
    let network = |e: reqwest::Error| if e.is_timeout() { format!("{name} met trop de temps à répondre : réessaie.") } else { format!("Impossible de joindre {name} : vérifie ta connexion internet.") };
    let client = reqwest::Client::builder().timeout(Duration::from_secs(90)).build().map_err(network)?;
    let url = format!("{base}/{path}");
    let request = match body {
        Some(b) => client.post(url).header("Content-Type", "application/json").body(b.to_string()),
        None => client.get(url),
    };
    let reply = request.bearer_auth(key).send().await.map_err(network)?;
    let status = reply.status().as_u16();
    let bytes = reply.bytes().await.map_err(network)?;
    let data: Value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    match status {
        200..=299 => Ok(data),
        401 => Err(format!("Clé API refusée par {name} : vérifie-la dans Paramètres > IA.")),
        429 => Err("Limite gratuite atteinte : attends un moment puis réessaie.".into()),
        _ => Err(format!("Erreur {name} ({status}) {}", data["error"]["message"].as_str().unwrap_or("")).trim().to_string()),
    }
}

#[tauri::command]
pub async fn ai_chat(app: AppHandle, o: Value) -> Result<Value, String> {
    let mut body = json!({
        "model": o["model"].as_str().filter(|m| !m.is_empty()).unwrap_or("llama-3.3-70b-versatile"),
        "messages": o["messages"], "temperature": o["temperature"].as_f64().unwrap_or(0.4), "max_tokens": 4096
    });
    if o["tools"].as_array().is_some_and(|t| !t.is_empty()) {
        body["tools"] = o["tools"].clone();
        body["tool_choice"] = json!("auto");
    }
    let data = request(&app, "chat/completions", Some(body)).await?;
    let msg = &data["choices"][0]["message"];
    let calls = if msg["tool_calls"].is_array() { msg["tool_calls"].clone() } else { json!([]) };
    Ok(json!({ "text": msg["content"].as_str().unwrap_or(""), "toolCalls": calls, "usage": data["usage"] }))
}

#[tauri::command]
pub async fn ai_models(app: AppHandle) -> Result<Vec<String>, String> {
    let data = request(&app, "models", None).await?;
    let skip = ["whisper", "guard", "tts", "playai", "orpheus", "embed"];
    let mut ids: Vec<String> = data["data"].as_array().into_iter().flatten().filter_map(|m| m["id"].as_str())
        .filter(|id| !skip.iter().any(|s| id.to_lowercase().contains(s))).map(|id| id.trim_start_matches("models/").to_string()).collect();
    ids.sort();
    Ok(ids)
}

/// Dictée : Whisper chez Groq, avec la clé Groq de l'utilisateur quel que soit le service choisi.
#[tauri::command]
pub async fn ai_transcribe(audio: Vec<u8>, lang: String) -> Result<String, String> {
    let key = key("groq").ok_or("La dictée demande une clé Groq (Paramètres > IA, service Groq).")?;
    if audio.is_empty() || audio.len() > 24 * 1024 * 1024 { return Err("Enregistrement vide ou trop long".into()); }
    let offline = |_| "Impossible de joindre Groq : vérifie ta connexion internet.".to_string();
    let file = reqwest::multipart::Part::bytes(audio).file_name("dictee.webm").mime_str("audio/webm").map_err(offline)?;
    let language = if ["fr", "en", "es"].contains(&lang.as_str()) { lang } else { "fr".into() };
    let form = reqwest::multipart::Form::new().part("file", file).text("model", "whisper-large-v3-turbo").text("language", language);
    let reply = reqwest::Client::new().post("https://api.groq.com/openai/v1/audio/transcriptions").bearer_auth(key)
        .multipart(form).timeout(Duration::from_secs(120)).send().await.map_err(offline)?;
    let ok = reply.status().is_success();
    let data: Value = serde_json::from_slice(&reply.bytes().await.map_err(offline)?).unwrap_or(Value::Null);
    if !ok { return Err(data["error"]["message"].as_str().unwrap_or("Transcription impossible").to_string()); }
    Ok(data["text"].as_str().unwrap_or("").trim().to_string())
}

#[tauri::command]
pub fn ai_has_groq() -> bool { key("groq").is_some() }
