//! Polices (fonts:*) et dictionnaires Hunspell (spell:dict).
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, time::{SystemTime, UNIX_EPOCH}};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

const EXT: [&str; 4] = ["ttf", "otf", "woff", "woff2"];
fn text<E: std::fmt::Display>(e: E) -> String { e.to_string() }
fn extension(p: &Path) -> String { p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default() }
fn dir(app: &AppHandle) -> Result<PathBuf, String> { Ok(app.path().data_dir().map_err(text)?.join("Skript Draft").join("fonts")) }

/// Seul le nom du fichier est gardé, et l'extension doit être celle d'une police.
fn stored(app: &AppHandle, file: &str) -> Result<PathBuf, String> {
    let name = Path::new(file).file_name().ok_or("Police invalide")?;
    if !EXT.contains(&extension(Path::new(name)).as_str()) { return Err("Police invalide".into()); }
    Ok(dir(app)?.join(name))
}

#[tauri::command]
pub async fn fonts_list() -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        for key in [r"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts", r"HKCU\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts"] {
            let Ok(reply) = std::process::Command::new("reg").args(["query", key]).creation_flags(0x0800_0000).output() else { continue };
            for line in String::from_utf8_lossy(&reply.stdout).lines().filter(|l| l.starts_with(' ')) {
                let Some((name, _)) = line.trim().split_once("REG_SZ") else { continue };
                let mut name = name.trim();
                for tag in ["(TrueType)", "(OpenType)", "(All res)"] { name = name.strip_suffix(tag).unwrap_or(name).trim(); }
                for part in name.split(" & ").map(str::trim) {
                    if !part.is_empty() && !out.iter().any(|x| x == part) { out.push(part.to_string()); }
                }
            }
        }
    }
    #[cfg(target_os = "linux")]
    if let Ok(reply) = std::process::Command::new("fc-list").args([":", "family"]).output() {
        out.extend(String::from_utf8_lossy(&reply.stdout).lines().filter_map(|l| l.split(',').next()).map(|s| s.trim().to_string()).filter(|s| !s.is_empty()));
    }
    #[cfg(target_os = "macos")]
    for folder in [Some(PathBuf::from("/System/Library/Fonts")), Some(PathBuf::from("/Library/Fonts")), std::env::var_os("HOME").map(|h| PathBuf::from(h).join("Library/Fonts"))].into_iter().flatten() {
        for entry in fs::read_dir(folder).into_iter().flatten().flatten() {
            let path = entry.path();
            // le nom du fichier sans la graisse (« Avenir-Bold » → « Avenir »)
            if !["ttf", "otf", "ttc"].contains(&extension(&path).as_str()) { continue; }
            let name = path.file_stem().unwrap_or_default().to_string_lossy().split('-').next().unwrap_or_default().trim().to_string();
            if !name.is_empty() && !name.starts_with('.') { out.push(name); }
        }
    }
    out.sort();
    out.dedup();
    out
}

#[tauri::command]
pub async fn fonts_pick(app: AppHandle) -> Result<Option<Value>, String> {
    let mut dialog = app.dialog().file().set_title("Choisir un fichier de police").add_filter("Polices (.ttf, .otf, .woff, .woff2)", &EXT);
    if let Some(w) = std::env::var_os("WINDIR") { dialog = dialog.set_directory(PathBuf::from(w).join("Fonts")); }
    let Some(picked) = dialog.blocking_pick_file() else { return Ok(None) };
    let src = picked.into_path().map_err(text)?;
    let ext = extension(&src);
    if !EXT.contains(&ext.as_str()) { return Err("Format de police non pris en charge".into()); }
    if fs::metadata(&src).map_err(text)?.len() > 30 * 1024 * 1024 { return Err("Fichier de police trop volumineux (30 Mo maximum)".into()); }
    let name = src.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let safe = crate::library::safe_name(&name).replace(' ', "_");
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis();
    let file = format!("{stamp}-{}.{ext}", if safe.is_empty() { "police" } else { &safe });
    fs::create_dir_all(dir(&app)?).map_err(text)?;
    let data = fs::read(&src).map_err(text)?;
    fs::write(dir(&app)?.join(&file), &data).map_err(text)?;
    Ok(Some(json!({ "file": file, "name": name, "data": data })))
}

#[tauri::command]
pub fn fonts_read(app: AppHandle, file: String) -> Result<Vec<u8>, String> { fs::read(stored(&app, &file)?).map_err(text) }

#[tauri::command]
pub fn fonts_remove(app: AppHandle, file: String) -> bool { stored(&app, &file).map(|f| { let _ = fs::remove_file(f); true }).unwrap_or(false) }

/// Dictionnaires intégrés à la compilation depuis les paquets npm (npm install requis avant).
#[tauri::command]
pub fn spell_dict(lang: String) -> Option<Value> {
    macro_rules! dict { ($p:literal) => { json!({
        "aff": include_str!(concat!("../../node_modules/", $p, "/index.aff")),
        "dic": include_str!(concat!("../../node_modules/", $p, "/index.dic")) }) } }
    match lang.as_str() { "fr" => Some(dict!("dictionary-fr")), "en" => Some(dict!("dictionary-en")), "es" => Some(dict!("dictionary-es")), _ => None }
}
