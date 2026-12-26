//! import:pickFolder / readFile / end et settings:pickBackgroundImage.
use base64::Engine;
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, sync::Mutex};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

const MAX_FILES: usize = 3000;
const MAX_DEPTH: u8 = 16;
const MAX_BYTES: u64 = 60 * 1024 * 1024;

#[derive(Default)]
pub struct ImportRoot(Mutex<Option<PathBuf>>);

#[derive(Default)]
struct Scan { entries: Vec<Value>, files: usize, skipped: usize, too_big: Vec<String>, unreadable: usize, truncated: bool }

fn kind(p: &Path) -> Option<&'static str> {
    match p.extension()?.to_string_lossy().to_lowercase().as_str() {
        "md" | "markdown" => Some("md"), "txt" => Some("txt"), "docx" => Some("docx"), "pdf" => Some("pdf"), _ => None,
    }
}

/// Tri « 2 avant 10 », sans tenir compte des majuscules.
fn natural(name: &str) -> String {
    let (mut out, mut digits) = (String::new(), String::new());
    for c in name.to_lowercase().chars().chain(['\0']) {
        if c.is_ascii_digit() { digits.push(c); continue; }
        if !digits.is_empty() { out.push_str(&format!("{digits:0>20}")); digits.clear(); }
        out.push(c);
    }
    out
}

fn scan(dir: &Path, rel: &str, depth: u8, out: &mut Scan) {
    let Ok(list) = fs::read_dir(dir) else { out.unreadable += 1; return };
    let mut list: Vec<_> = list.flatten().map(|e| (e.file_name().to_string_lossy().into_owned(), e)).filter(|x| !x.0.starts_with('.')).collect();
    list.sort_by_cached_key(|x| natural(&x.0));
    let mut folders = Vec::new();
    for (name, e) in list {
        let Ok(t) = e.file_type() else { continue };
        if t.is_dir() { if name != "node_modules" { folders.push((name, e.path())); } continue; }
        if !t.is_file() { continue; }
        let path = e.path();
        let Some(k) = kind(&path) else { out.skipped += 1; continue };
        if out.files >= MAX_FILES { out.truncated = true; continue; }
        if e.metadata().map_or(0, |m| m.len()) > MAX_BYTES { out.too_big.push(name); continue; }
        out.files += 1;
        let base = path.file_stem().unwrap_or_default().to_string_lossy().into_owned();
        out.entries.push(json!({ "type": "file", "kind": k, "name": base, "fileName": name, "path": path, "parent": rel }));
    }
    for (name, path) in folders {
        if depth + 1 > MAX_DEPTH { out.truncated = true; continue; }
        let child = if rel.is_empty() { name.clone() } else { format!("{rel}/{name}") };
        out.entries.push(json!({ "type": "folder", "name": name, "rel": child, "parent": rel }));
        scan(&path, &child, depth + 1, out);
    }
}

#[tauri::command]
pub async fn import_pick(app: AppHandle, state: State<'_, ImportRoot>) -> Result<Option<Value>, String> {
    let Some(d) = app.dialog().file().set_title("Choisir le dossier à importer comme classeur").blocking_pick_folder() else { return Ok(None) };
    let root = d.into_path().map_err(|e| e.to_string())?;
    let mut out = Scan::default();
    scan(&root, "", 0, &mut out);
    *state.0.lock().unwrap() = Some(root.clone());
    let name = root.file_name().map_or("Classeur importé".into(), |n| n.to_string_lossy().into_owned());
    Ok(Some(json!({ "root": root, "name": name, "entries": out.entries, "skipped": out.skipped, "tooBig": out.too_big, "unreadable": out.unreadable, "truncated": out.truncated })))
}

/// Vérifie qu'un fichier demandé est bien dans le dossier choisi.
#[tauri::command]
pub fn import_check(state: State<ImportRoot>, p: String) -> Result<(), String> {
    let root = state.0.lock().unwrap().clone().ok_or("Aucun dossier à importer n'est sélectionné")?;
    let file = fs::canonicalize(&p).map_err(|e| e.to_string())?;
    if !file.starts_with(fs::canonicalize(root).map_err(|e| e.to_string())?) || !file.is_file() { return Err("Accès au fichier refusé".into()); }
    if kind(&file).is_none() { return Err("Type de fichier non pris en charge".into()); }
    if fs::metadata(file).map_err(|e| e.to_string())?.len() > MAX_BYTES { return Err("Fichier trop volumineux (plus de 60 Mo)".into()); }
    Ok(())
}

#[tauri::command]
pub fn import_end(state: State<ImportRoot>) -> bool { state.0.lock().unwrap().take(); true }

/// L'image est renvoyée en data: (la fenêtre Tauri ne peut pas charger d'adresse file://).
#[tauri::command]
pub async fn pick_background(app: AppHandle) -> Result<Option<String>, String> {
    let dialog = app.dialog().file().set_title("Choisir une image de fond").add_filter("Images", &["png", "jpg", "jpeg", "webp", "gif", "bmp"]);
    let Some(f) = dialog.blocking_pick_file() else { return Ok(None) };
    let path = f.into_path().map_err(|e| e.to_string())?;
    let ext = path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    let mime = if ext == "jpg" { "jpeg".to_string() } else { ext };
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    Ok(Some(format!("data:image/{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes))))
}
