#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod account; mod account_commands; mod classeurs; mod courses; mod library; mod listing; mod mirror; mod settings; mod storage; mod templates; mod update;

use serde_json::{json, Map, Value};
use std::{collections::HashSet, path::PathBuf, time::SystemTime};
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder};

type R<T> = Result<T, String>;
fn text<E: std::fmt::Display>(e: E) -> String { e.to_string() }

/// Chemins courants, recalculés à chaque commande.
struct Env { data: PathBuf, safe: PathBuf, default: PathBuf, storage: PathBuf, fallback: bool, root: PathBuf, lib: Value }

fn env(app: &AppHandle) -> R<Env> {
    let data = app.path().data_dir().map_err(text)?.join("Skript Draft");
    let docs = app.path().document_dir().map_err(text)?;
    let safe = docs.join("Skript Draft");
    // La recherche des anciens dossiers n'est pas encore portée
    let default = storage::default_dir(&docs, None, None);
    let lib = classeurs::read(&data.join("library.json"));
    let mut guards: Vec<PathBuf> = ["LOCALAPPDATA", "PROGRAMDATA"].iter().filter_map(std::env::var_os).map(PathBuf::from).collect();
    guards.extend([app.path().home_dir().map_err(text)?, app.path().data_dir().map_err(text)?]);
    let (storage, fallback) = storage::storage_dir(lib["storageDir"].as_str().map(std::path::Path::new), &default, &safe, &guards);
    let root = classeurs::dir(classeurs::active(&lib), &storage);
    Ok(Env { data, safe, default, storage, fallback, root, lib })
}

/// Copie de sécurité, en arrière-plan et une seule à la fois.
fn mirror_later(e: &Env) {
    static ONE: std::sync::Mutex<()> = std::sync::Mutex::new(());
    if e.fallback { return; }
    let (src, safe, state) = (e.storage.clone(), e.safe.clone(), e.data.join("safe-copy.json"));
    std::thread::spawn(move || {
        let _turn = ONE.lock();
        let _ = mirror::sync_to_safe(&src, &safe, &state, &|p| { let _ = trash::delete(p); });
    });
}

fn checked(e: &Env, p: &str) -> R<PathBuf> {
    let p = PathBuf::from(p);
    if library::in_root(&p, &e.root) { Ok(p) } else { Err("Chemin invalide".into()) }
}

#[tauri::command]
fn list_library(app: AppHandle) -> R<Value> {
    let e = env(&app)?;
    templates::convert_legacy(&e.storage, 0);
    if !e.fallback { mirror::restore_from_safe(&e.storage, &e.safe, &e.data.join("safe-copy.json")); }
    std::fs::create_dir_all(&e.root).map_err(text)?;
    let c = classeurs::active(&e.lib).clone();
    let empty = std::fs::read_dir(&e.root).map_err(text)?.flatten().all(|x| x.file_name().to_string_lossy().starts_with('.'));
    if empty && c["id"] == "main" { std::fs::create_dir_all(e.root.join("Mes premiers cours")).map_err(text)?; }
    mirror_later(&e);
    let tree = listing::read_dir(&e.root, 0, &settings::folder_meta).map_err(text)?;
    Ok(json!({ "root": e.root, "tree": tree, "classeur": { "id": c["id"], "name": c["name"], "color": c["color"] }, "classeurs": classeurs::info(&e.lib),
        "storage": { "dir": e.storage, "isDefault": e.lib["storageDir"].is_null(), "defaultDir": e.default, "fallback": e.fallback, "configuredDir": e.lib["storageDir"], "safeDir": e.safe, "restored": 0 } }))
}

#[tauri::command]
fn create_folder(app: AppHandle, parent: Option<String>, name: Option<String>) -> R<PathBuf> {
    let e = env(&app)?;
    let p = library::create_folder(&e.root, parent.as_deref().map(std::path::Path::new), name.as_deref().unwrap_or(""))?;
    mirror_later(&e); Ok(p)
}

#[tauri::command]
fn create_chapter(app: AppHandle, parent: Option<String>, name: Option<String>, content: Option<Value>) -> R<PathBuf> {
    let e = env(&app)?;
    let s = settings::get(&e.data.join("settings.json"));
    let now = courses::stamp(SystemTime::now());
    // même format que toISOString : AAAA-MM-JJTHH:MM:SS.mmmZ
    let now = format!("{}:{}:{}.{}", &now[..13], &now[14..16], &now[17..19], &now[20..]);
    let p = library::create_chapter(&e.root, parent.as_deref().map(std::path::Path::new), name.as_deref().unwrap_or(""), content, |t| settings::empty_doc(&s, t, &now))?;
    mirror_later(&e); Ok(p)
}

#[tauri::command]
fn rename(app: AppHandle, p: String, name: String) -> R<PathBuf> {
    let e = env(&app)?;
    let r = library::rename(&e.root, p.as_ref(), &name)?;
    mirror_later(&e); Ok(r)
}

#[tauri::command]
fn move_path(app: AppHandle, src: String, dest_dir: Option<String>) -> R<PathBuf> {
    let e = env(&app)?;
    let r = library::move_item(&e.root, src.as_ref(), dest_dir.as_deref().map(std::path::Path::new))?;
    mirror_later(&e); Ok(r)
}

#[tauri::command]
fn set_order(app: AppHandle, dir: Option<String>, names: Vec<String>) -> R<bool> {
    let e = env(&app)?;
    library::set_order(&e.root, dir.as_deref().map(std::path::Path::new), &names)?;
    mirror_later(&e); Ok(true)
}

#[tauri::command]
fn trash_path(app: AppHandle, p: String) -> R<&'static str> {
    let e = env(&app)?;
    let target = checked(&e, &p)?;
    let how = listing::trash_item(&target, &e.storage, &courses::stamp(SystemTime::now())[..19])?;
    mirror_later(&e); Ok(how)
}

#[tauri::command]
fn set_folder_meta(app: AppHandle, p: String, patch: Option<Map<String, Value>>) -> R<Value> {
    let e = env(&app)?;
    let r = settings::set_meta(&checked(&e, &p)?, patch.unwrap_or_default())?;
    mirror_later(&e); Ok(r)
}

#[tauri::command]
fn read_file(app: AppHandle, state: State<courses::Courses>, p: String) -> R<Value> {
    let e = env(&app)?;
    state.read(&courses::assert_allowed(&p, &e.root, &HashSet::new())?)
}

#[tauri::command]
fn write_file(app: AppHandle, state: State<courses::Courses>, p: String, data: Value) -> R<bool> {
    let e = env(&app)?;
    let file = courses::assert_allowed(&p, &e.root, &HashSet::new())?;
    let b = settings::get(&e.data.join("settings.json"))["backups"].clone();
    let num = |v: &Value| v.as_u64().or_else(|| v.as_str()?.parse().ok());
    let keep = num(&b["keep"]).filter(|k| [1, 3, 5, 10].contains(k)).unwrap_or(3) as usize;
    let every = if b["every"] == "open" { None } else { Some(num(&b["every"]).filter(|m| [2, 5, 15].contains(m)).unwrap_or(5)) };
    state.write(&file, &data, &courses::BackupPrefs { keep, every })?;
    mirror_later(&e); Ok(true)
}

#[tauri::command]
fn get_settings(app: AppHandle) -> R<Value> { Ok(settings::get(&env(&app)?.data.join("settings.json"))) }
#[tauri::command]
fn set_settings(app: AppHandle, value: Value) -> R<bool> {
    let e = env(&app)?;
    settings::set(&e.data.join("settings.json"), &value).map_err(text)?;
    mirror_later(&e); Ok(true)
}
#[tauri::command]
fn templates_list(app: AppHandle) -> R<Vec<Value>> { Ok(templates::list(&env(&app)?.storage)) }
#[tauri::command]
fn template_read(app: AppHandle, name: String) -> R<Value> { templates::read(&env(&app)?.storage, &name) }
#[tauri::command]
fn template_save(app: AppHandle, name: String, data: Value) -> R<bool> {
    let e = env(&app)?;
    templates::save(&e.storage, &name, &data).map_err(text)?;
    mirror_later(&e); Ok(true)
}
#[tauri::command]
fn template_delete(app: AppHandle, name: String) -> R<bool> {
    let e = env(&app)?;
    templates::delete(&e.storage, &name);
    mirror_later(&e); Ok(true)
}

#[tauri::command]
fn storage_info(app: AppHandle) -> R<Value> {
    let e = env(&app)?;
    Ok(json!({ "dir": e.storage, "isDefault": e.lib["storageDir"].is_null(), "defaultDir": e.default, "fallback": e.fallback, "configuredDir": e.lib["storageDir"], "safeDir": e.safe }))
}
#[tauri::command]
fn app_info(app: AppHandle) -> R<Value> {
    let e = env(&app)?;
    let exe = std::env::current_exe().map_err(text)?;
    Ok(json!({ "version": app.package_info().version.to_string(), "platform": format!("{} {}", std::env::consts::OS, std::env::consts::ARCH),
        "root": e.root, "userData": e.data, "portable": false, "packaged": !cfg!(debug_assertions), "exeDir": exe.parent() }))
}

fn main() {
    tauri::Builder::default()
        .manage(courses::Courses::default())
        .invoke_handler(tauri::generate_handler![list_library, create_folder, create_chapter, rename, move_path, set_order, trash_path, set_folder_meta,
            read_file, write_file, get_settings, set_settings, templates_list, template_read, template_save, template_delete, app_info, storage_info, update::check_update, update::open_download,
            account_commands::account_login, account_commands::account_refresh, account_commands::account_email, account_commands::account_logout])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::default()).title("Skript Draft").inner_size(1280.0, 800.0)
                .initialization_script(include_str!("bridge.js")).build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("démarrage impossible");
}
