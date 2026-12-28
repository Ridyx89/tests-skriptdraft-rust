#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod ai; mod account; mod account_commands; mod export; mod files; mod fonts; mod history; mod import; mod bug; mod capture; mod classeurs; mod legacy; mod courses; mod library; mod listing; mod mirror; mod settings; mod storage; mod sync; mod templates; mod update;

use serde_json::{json, Map, Value};
use std::{path::PathBuf, time::SystemTime};
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder};

type R<T> = Result<T, String>;
fn text<E: std::fmt::Display>(e: E) -> String { e.to_string() }

/// Chemins courants, recalculés à chaque commande.
struct Env { data: PathBuf, safe: PathBuf, default: PathBuf, storage: PathBuf, fallback: bool, root: PathBuf, lib: Value }

fn env(app: &AppHandle) -> R<Env> {
    let data = app.path().data_dir().map_err(text)?.join("Skript Draft");
    let docs = app.path().document_dir().map_err(text)?;
    let safe = docs.join("Skript Draft");
    let lib = classeurs::read(&data.join("library.json"));
    let default = default_storage(&docs, &lib);
    let mut guards: Vec<PathBuf> = ["LOCALAPPDATA", "PROGRAMDATA"].iter().filter_map(std::env::var_os).map(PathBuf::from).collect();
    guards.extend([app.path().home_dir().map_err(text)?, app.path().data_dir().map_err(text)?]);
    let (storage, fallback) = storage::storage_dir(lib["storageDir"].as_str().map(std::path::Path::new), &default, &safe, &guards);
    let root = classeurs::dir(classeurs::active(&lib), &storage);
    Ok(Env { data, safe, default, storage, fallback, root, lib })
}

/// Dossier par défaut, anciens dossiers compris ; cherché une seule fois (la recherche parcourt les cours).
static DEFAULT_DIR: std::sync::Mutex<Option<PathBuf>> = std::sync::Mutex::new(None);
fn default_storage(docs: &std::path::Path, lib: &Value) -> PathBuf {
    let mut known = DEFAULT_DIR.lock().unwrap_or_else(|p| p.into_inner());
    known.get_or_insert_with(|| {
        // après une migration, on reste dans « Skript Draft »
        let old = if lib["migration130"] == "done" { None } else { legacy::scan(docs).into_iter().next().filter(|i| i.courses > 0).map(|i| i.dir) };
        storage::default_dir(docs, old, legacy::beside_exe())
    }).clone()
}

#[tauri::command]
fn migration_status(app: AppHandle) -> R<Value> {
    let e = env(&app)?;
    let docs = app.path().document_dir().map_err(text)?;
    Ok(legacy::status(&docs, &app.path().home_dir().map_err(text)?, &e.lib))
}

#[tauri::command]
fn migration_keep(app: AppHandle) -> R<Value> {
    let e = env(&app)?;
    let mut lib = e.lib.clone();
    lib["storageDir"] = json!(e.storage);
    lib["migration130"] = json!("kept");
    classeurs::write(&e.data.join("library.json"), &lib).map_err(text)?;
    storage_info(app)
}

#[tauri::command]
async fn migration_run(app: AppHandle) -> R<Value> {
    let e = env(&app)?;
    let docs = app.path().document_dir().map_err(text)?;
    let (from, to, backup) = legacy::run(&docs, &app.path().home_dir().map_err(text)?)?;
    let mut lib = e.lib.clone();
    lib["storageDir"] = Value::Null;
    lib["migration130"] = json!("done");
    classeurs::write(&e.data.join("library.json"), &lib).map_err(text)?;
    *DEFAULT_DIR.lock().unwrap_or_else(|p| p.into_inner()) = None;
    Ok(json!({ "ok": true, "from": from, "to": to, "backup": backup, "warnings": [], "storage": storage_info(app)? }))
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
fn read_file(app: AppHandle, state: State<courses::Courses>, external: State<files::External>, p: String) -> R<Value> {
    let e = env(&app)?;
    state.read(&courses::assert_allowed(&p, &e.root, &external.0.lock().unwrap())?)
}

#[tauri::command]
fn write_file(app: AppHandle, state: State<courses::Courses>, external: State<files::External>, p: String, data: Value) -> R<bool> {
    let e = env(&app)?;
    let file = courses::assert_allowed(&p, &e.root, &external.0.lock().unwrap())?;
    let b = settings::get(&e.data.join("settings.json"))["backups"].clone();
    let num = |v: &Value| v.as_u64().or_else(|| v.as_str()?.parse().ok());
    let keep = num(&b["keep"]).filter(|k| [1, 3, 5, 10, 100000].contains(k)).unwrap_or(3) as usize;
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

#[tauri::command]
async fn close_ready(app: AppHandle, window: tauri::WebviewWindow) -> R<()> {
    // dernière copie de sécurité, sans retarder la fermeture de plus de 4 s
    if let Ok(e) = env(&app) {
        if !e.fallback {
            let (tx, rx) = std::sync::mpsc::channel();
            std::thread::spawn(move || {
                let _ = mirror::sync_to_safe(&e.storage, &e.safe, &e.data.join("safe-copy.json"), &|p| { let _ = trash::delete(p); });
                let _ = tx.send(());
            });
            let _ = rx.recv_timeout(std::time::Duration::from_secs(4));
        }
    }
    window.destroy().map_err(text)
}

fn course(app: &AppHandle, external: &files::External, p: &str) -> R<PathBuf> {
    courses::assert_allowed(p, &env(app)?.root, &external.0.lock().unwrap())
}
#[tauri::command]
fn find_backups(app: AppHandle, external: State<files::External>, p: String) -> R<Vec<Value>> { Ok(history::backups(&course(&app, &external, &p)?)) }
#[tauri::command]
fn restore_backup(app: AppHandle, external: State<files::External>, p: String, backup: String) -> R<bool> {
    history::restore(&course(&app, &external, &p)?, backup.as_ref())?;
    mirror_later(&env(&app)?); Ok(true)
}
#[tauri::command]
fn backup_file(app: AppHandle, external: State<files::External>, p: String, tag: Option<String>) -> R<PathBuf> {
    history::backup(&course(&app, &external, &p)?, tag.as_deref().unwrap_or(""))
}

fn guards(app: &AppHandle) -> R<Vec<PathBuf>> {
    let mut g: Vec<PathBuf> = ["LOCALAPPDATA", "PROGRAMDATA"].iter().filter_map(std::env::var_os).map(PathBuf::from).collect();
    g.extend([app.path().home_dir().map_err(text)?, app.path().data_dir().map_err(text)?]);
    Ok(g)
}

#[tauri::command]
async fn storage_choose(app: AppHandle) -> R<Option<Value>> {
    use tauri_plugin_dialog::DialogExt;
    let e = env(&app)?;
    let picked = app.dialog().file().set_title("Choisir le dossier où enregistrer les cours").set_directory(&e.storage).blocking_pick_folder();
    let Some(d) = picked else { return Ok(None) };
    let d = d.into_path().map_err(text)?;
    Ok(Some(if storage::is_unsafe(&d, &guards(&app)?) {
        json!({ "dir": d.join("Skript Draft"), "adjusted": true, "picked": d })
    } else { json!({ "dir": d, "adjusted": false }) }))
}

/// Copie sans rien écraser ; un élément illisible est ignoré.
fn copy_missing(from: &std::path::Path, to: &std::path::Path, depth: u8) {
    if depth > 40 { return; }
    let Ok(entries) = std::fs::read_dir(from) else { return };
    let _ = std::fs::create_dir_all(to);
    for x in entries.flatten() {
        let (s, d) = (x.path(), to.join(x.file_name()));
        match x.file_type() {
            Ok(t) if t.is_dir() => copy_missing(&s, &d, depth + 1),
            Ok(t) if t.is_file() && !d.exists() => { let _ = std::fs::copy(s, d); }
            _ => {}
        }
    }
}

#[tauri::command]
async fn storage_set(app: AppHandle, dir: Option<String>, copy: Option<bool>) -> R<Value> {
    let e = env(&app)?;
    let guards = guards(&app)?;
    let to = dir.filter(|d| !d.is_empty()).map(|d| {
        let d = PathBuf::from(d);
        if storage::is_unsafe(&d, &guards) { d.join("Skript Draft") } else { d }
    });
    if to.as_deref().is_some_and(|t| storage::is_unsafe(t, &guards)) {
        return Err("Ce dossier est trop large : choisis un sous-dossier dédié, par exemple « Cours ».".into());
    }
    let target = to.clone().unwrap_or_else(|| e.default.clone());
    if target == e.storage { return storage_info(app); }
    if target.starts_with(&e.storage) || e.storage.starts_with(&target) { return Err("Le nouveau dossier ne peut pas être dans l'ancien (ni l'inverse).".into()); }
    let probe = target.join(".test-ecriture");
    std::fs::create_dir_all(&target).and_then(|_| std::fs::write(&probe, "")).map_err(|_| "Impossible d'écrire dans ce dossier.".to_string())?;
    let _ = std::fs::remove_file(probe);
    if copy == Some(true) && e.storage.exists() { copy_missing(&e.storage, &target, 0); }
    let mut lib = e.lib.clone();
    lib["storageDir"] = json!(to);
    classeurs::write(&e.data.join("library.json"), &lib).map_err(text)?;
    std::fs::create_dir_all(env(&app)?.root).map_err(text)?;
    storage_info(app)
}

#[tauri::command]
fn storage_open(app: AppHandle) -> R<()> {
    launch(env(&app)?.storage)
}

#[tauri::command]
fn sync_info(app: AppHandle) -> R<Value> {
    let dir = env(&app)?.root;
    let low = dir.to_string_lossy().to_lowercase().replace('\\', "/");
    let mut provider = "";
    for part in low.split('/') {
        for (prefix, name) in [("onedrive", "OneDrive"), ("dropbox", "Dropbox"), ("nextcloud", "Nextcloud"), ("icloud", "iCloud"), ("mega", "MEGA"), ("pcloud", "pCloud")] {
            if part.starts_with(prefix) { provider = name; }
        }
        if ["google drive", "googledrive", "mon drive", "my drive"].contains(&part) { provider = "Google Drive"; }
    }
    let network = low.starts_with("//");
    Ok(json!({ "dir": dir, "provider": provider, "network": network, "synced": !provider.is_empty() || network }))
}

static OPENED: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);

/// Cours passé en argument au lancement (double-clic), renvoyé une seule fois.
#[tauri::command]
fn pending_open(external: State<files::External>) -> Option<String> {
    static TAKEN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
    if TAKEN.swap(true, std::sync::atomic::Ordering::SeqCst) { return None; }
    // macOS donne le fichier par un évènement, les autres systèmes en argument
    let path = OPENED.lock().unwrap_or_else(|p| p.into_inner()).take().or_else(|| std::env::args().skip(1).find(|a| {
        let l = a.to_lowercase();
        (l.ends_with(".skdt") || l.ends_with(".cahier")) && std::path::Path::new(a).is_file()
    }))?;
    external.0.lock().unwrap().insert(PathBuf::from(&path));
    Some(path)
}

/// Programme qui ouvre un fichier ou un dossier sur chaque système.
pub const OPENER: &str = if cfg!(windows) { "explorer" } else if cfg!(target_os = "macos") { "open" } else { "xdg-open" };

fn launch(arg: impl AsRef<std::ffi::OsStr>) -> R<()> {
    std::process::Command::new(OPENER).arg(arg).spawn().map(|_| ()).map_err(text)
}

#[tauri::command]
fn set_active(app: AppHandle, id: String) -> R<bool> {
    let e = env(&app)?;
    let mut lib = e.lib.clone();
    if !lib["classeurs"].as_array().is_some_and(|a| a.iter().any(|c| c["id"] == id.as_str())) { return Err("Classeur introuvable".into()); }
    lib["active"] = json!(id);
    classeurs::write(&e.data.join("library.json"), &lib).map_err(text)?;
    std::fs::create_dir_all(env(&app)?.root).map_err(text)?;
    Ok(true)
}
#[tauri::command]
fn create_classeur(app: AppHandle, name: Option<String>, color: Option<String>) -> R<String> {
    let e = env(&app)?;
    classeurs::create(&e.data.join("library.json"), &e.storage, &library::safe_name(name.as_deref().unwrap_or("")), color.as_deref().unwrap_or(""))
}
#[tauri::command]
fn update_classeur(app: AppHandle, id: String, patch: Option<Value>) -> R<bool> {
    let p = patch.unwrap_or_default();
    let name = p["name"].as_str().map(library::safe_name);
    classeurs::update(&env(&app)?.data.join("library.json"), &id, name.as_deref(), p["color"].as_str())?;
    Ok(true)
}
#[tauri::command]
fn delete_classeur(app: AppHandle, id: String) -> R<bool> {
    let e = env(&app)?;
    classeurs::delete(&e.data.join("library.json"), &e.storage, &id, |d| listing::trash_item(d, &e.storage, &courses::stamp(SystemTime::now())[..19]).map(|_| ()))?;
    mirror_later(&e); Ok(true)
}

/// Montre un élément dans l'explorateur.
#[tauri::command]
fn reveal(app: AppHandle, p: Option<String>) -> R<()> {
    let target = match p { Some(p) => PathBuf::from(p), None => env(&app)?.root };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        return std::process::Command::new("explorer").raw_arg(format!("/select,\"{}\"", target.display())).spawn().map(|_| ()).map_err(text);
    }
    #[cfg(target_os = "macos")]
    return std::process::Command::new("open").arg("-R").arg(&target).spawn().map(|_| ()).map_err(text);
    #[cfg(not(any(windows, target_os = "macos")))]
    launch(target.parent().unwrap_or(&target))
}

/// "root" : le classeur ; "settings" : le dossier des réglages.
#[tauri::command]
fn open_path(app: AppHandle, what: String) -> R<()> {
    let e = env(&app)?;
    launch(if what == "settings" { e.data } else { e.root })
}

#[tauri::command]
fn open_external(url: String) -> R<()> {
    if ["https://", "http://", "mailto:"].iter().any(|s| url.starts_with(s)) { open_url(&url) } else { Ok(()) }
}

/// explorer.exe ouvre un dossier quand l'adresse contient « ? » : on passe par le gestionnaire d'adresses.
pub fn open_url(url: &str) -> R<()> {
    let mut command = if cfg!(windows) { let mut c = std::process::Command::new("rundll32"); c.arg("url.dll,FileProtocolHandler"); c } else { std::process::Command::new(OPENER) };
    command.arg(url).spawn().map(|_| ()).map_err(text)
}

#[tauri::command]
fn fullscreen(window: tauri::WebviewWindow) -> R<()> {
    let on = window.is_fullscreen().map_err(text)?;
    window.set_fullscreen(!on).map_err(text)
}

/// Après chiffrement : supprime les copies en clair (.bak, .tmp, historique, copie de sécurité).
#[tauri::command]
fn purge_plain(app: AppHandle, external: State<files::External>, p: String) -> R<()> {
    let e = env(&app)?;
    let file = courses::assert_allowed(&p, &e.root, &external.0.lock().unwrap())?;
    let name = file.file_name().unwrap_or_default().to_string_lossy().into_owned();
    let dir = file.parent().ok_or("Chemin invalide")?;
    for folder in [dir.to_path_buf(), dir.join(".historique")] {
        for x in std::fs::read_dir(folder).into_iter().flatten().flatten() {
            let n = x.file_name().to_string_lossy().into_owned();
            if n.starts_with(&format!("{name}.")) && [".bak", ".tmp", ".version"].iter().any(|s| n.ends_with(s)) {
                std::fs::remove_file(x.path()).map_err(text)?;
            }
        }
    }
    if !e.fallback {
        if let Ok(rel) = file.strip_prefix(&e.storage) { std::fs::copy(&file, e.safe.join(rel)).ok(); }
    }
    Ok(())
}

/// Sous macOS, « Quitter » doit fermer la fenêtre normalement pour que le cours soit enregistré.
#[cfg(target_os = "macos")]
fn mac_menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem as P, Submenu};
    let quit = MenuItem::with_id(app, "quit", "Quitter Skript Draft", true, Some("Cmd+Q"))?;
    let first = Submenu::with_items(app, "Skript Draft", true, &[&P::about(app, None, None)?, &P::separator(app)?, &P::hide(app, None)?, &quit])?;
    let edit = Submenu::with_items(app, "Édition", true, &[&P::undo(app, None)?, &P::redo(app, None)?, &P::separator(app)?, &P::cut(app, None)?, &P::copy(app, None)?, &P::paste(app, None)?, &P::select_all(app, None)?])?;
    Menu::with_items(app, &[&first, &edit])
}

fn main() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.menu(mac_menu).on_menu_event(|app, event| {
        if event.id() == "quit" {
            match app.get_webview_window("main") { Some(w) => { let _ = w.close(); } None => app.exit(0) }
        }
    });
    let app = builder
        // une seule fenêtre : un second lancement ouvre son cours dans la première
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            let Some(w) = app.get_webview_window("main") else { return };
            let _ = w.unminimize();
            let _ = w.set_focus();
            let found = argv.iter().skip(1).map(|a| std::path::Path::new(&cwd).join(a)).find(|p| {
                let l = p.to_string_lossy().to_lowercase();
                (l.ends_with(".skdt") || l.ends_with(".cahier")) && p.is_file()
            });
            if let Some(p) = found {
                app.state::<files::External>().0.lock().unwrap().insert(p.clone());
                let _ = w.eval(&format!("window.__skriptOpen?.({})", json!(p)));
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        // taille et position de la fenêtre mémorisées d'un lancement à l'autre
        .plugin(tauri_plugin_window_state::Builder::default().with_denylist(&["capture"]).build())
        .manage(courses::Courses::default())
        .manage(files::External::default())
        .manage(import::ImportRoot::default())
        .manage(capture::Capture::default())
        .invoke_handler(tauri::generate_handler![list_library, create_folder, create_chapter, rename, move_path, set_order, trash_path, set_folder_meta,
            read_file, write_file, get_settings, set_settings, templates_list, template_read, template_save, template_delete, app_info, storage_info, purge_plain, sync::sync_list, sync::sync_send, sync::sync_receive, sync::share_list, bug::send_bug, import::import_pick, import::import_check, import::import_end, import::pick_background, set_active, create_classeur, update_classeur, delete_classeur, reveal, open_path, open_external, fullscreen, capture::capture_region, capture::capture_image, capture::capture_done, ai::ai_has_key, ai::ai_set_key, ai::ai_chat, ai::ai_models, ai::ai_transcribe, ai::ai_has_groq, pending_open, fonts::fonts_list, fonts::fonts_pick, fonts::fonts_read, fonts::fonts_remove, fonts::spell_dict, storage_choose, storage_set, storage_open, sync_info, find_backups, restore_backup, backup_file, files::save_dialog, files::read_importable, files::open_dialog, close_ready, update::check_update, export::export_pdf, export::print_page, update::open_download, update::app_status,
            account_commands::account_login, account_commands::account_refresh, account_commands::account_email, account_commands::account_logout, account_commands::account_password,
            account_commands::account_username, migration_status, migration_keep, migration_run])
        .on_window_event(|window, event| {
            if window.label() == "capture" {
                // fenêtre fermée sans sélection : on libère l'appel en attente
                if let tauri::WindowEvent::Destroyed = event { window.state::<capture::Capture>().done.lock().unwrap().take(); }
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // comme Electron : on laisse l'interface enregistrer, avec 6 s au maximum
                api.prevent_close();
                if let Some(w) = window.app_handle().get_webview_window(window.label()) { let _ = w.eval("window.__skriptMenu?.('before-close')"); }
                let w = window.clone();
                std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_secs(6)); let _ = w.destroy(); });
            }
        })
        .setup(|app| {
            legacy::adopt_settings(&app.path().data_dir()?);
            // agrandie au tout premier lancement, ensuite comme elle a été laissée
            let first_launch = !app.path().app_config_dir()?.join(".window-state.json").exists();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::default()).title("Skript Draft").inner_size(1280.0, 800.0).maximized(first_launch)
                .initialization_script(include_str!("bridge.js")).disable_drag_drop_handler().build()?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("démarrage impossible");
    app.run(|_app, _event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            if let Some(p) = urls.iter().filter_map(|u| u.to_file_path().ok()).next() {
                _app.state::<files::External>().0.lock().unwrap().insert(p.clone());
                *OPENED.lock().unwrap_or_else(|e| e.into_inner()) = Some(p.to_string_lossy().into_owned());
                if let Some(w) = _app.get_webview_window("main") { let _ = w.eval(&format!("window.__skriptOpen?.({})", json!(p))); }
            }
        }
    });
}
