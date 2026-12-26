//! file:saveDialog, file:openDialog et file:readImportable.
use serde_json::{json, Value};
use std::{collections::HashSet, path::{Path, PathBuf}, sync::Mutex};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

/// Cours ouverts hors du classeur : lecture et écriture autorisées.
#[derive(Default)]
pub struct External(pub Mutex<HashSet<PathBuf>>);

/// `data` : texte, ou liste d'octets pour un fichier binaire.
#[tauri::command]
pub async fn save_dialog(app: AppHandle, default_name: Option<String>, ext: String, label: String, data: Value) -> Result<Option<String>, String> {
    let base = crate::library::safe_name(default_name.as_deref().unwrap_or(""));
    let mut dialog = app.dialog().file().set_title("Enregistrer").add_filter(label, &[ext.as_str()])
        .set_file_name(format!("{}.{ext}", if base.is_empty() { "cours" } else { &base }));
    if let Ok(docs) = app.path().document_dir() { dialog = dialog.set_directory(docs); }
    let Some(target) = dialog.blocking_save_file() else { return Ok(None) };
    let target = target.into_path().map_err(|e| e.to_string())?;
    let bytes = match data {
        Value::String(s) => s.into_bytes(),
        v => serde_json::from_value::<Vec<u8>>(v).map_err(|e| e.to_string())?,
    };
    std::fs::write(&target, bytes).map_err(|e| e.to_string())?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

fn importable(p: &Path, external: &External) -> Result<Value, String> {
    let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    let name = p.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let bytes = std::fs::read(p).map_err(|e| e.to_string())?;
    if ext == "docx" || ext == "pdf" { return Ok(json!({ "path": p, "kind": ext, "name": name, "data": bytes })); }
    let text = String::from_utf8_lossy(&bytes).into_owned();
    if ext == "cahier" || ext == "skdt" {
        external.0.lock().unwrap().insert(p.to_path_buf());
        return Ok(match serde_json::from_str::<Value>(&text) {
            Ok(data) => json!({ "path": p, "kind": "cahier", "name": name, "data": data }),
            Err(_) => json!({ "path": p, "kind": "cahier", "name": name, "data": null, "corrupt": true }),
        });
    }
    Ok(json!({ "path": p, "kind": if ext == "txt" { "txt" } else { "md" }, "name": name, "data": text }))
}

#[tauri::command]
pub fn read_importable(external: State<External>, p: String) -> Result<Value, String> { importable(Path::new(&p), &external) }

#[tauri::command]
pub async fn open_dialog(app: AppHandle, external: State<'_, External>) -> Result<Option<Vec<Value>>, String> {
    let picked = app.dialog().file().set_title("Ouvrir ou importer un document")
        .add_filter("Documents compatibles", &["skdt", "cahier", "docx", "pdf", "txt", "md", "markdown"])
        .add_filter("Cours Skript Draft", &["skdt", "cahier"]).add_filter("Word", &["docx"]).add_filter("PDF", &["pdf"])
        .add_filter("Texte", &["txt"]).add_filter("Markdown", &["md", "markdown"])
        .blocking_pick_files();
    let Some(files) = picked else { return Ok(None) };
    files.into_iter().map(|f| importable(&f.into_path().map_err(|e| e.to_string())?, &external)).collect::<Result<_, _>>().map(Some)
}
