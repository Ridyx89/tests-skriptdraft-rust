//! capture:region : même fenêtre de sélection qu'Electron (public/capture.html et capture.js).
use base64::Engine;
use serde_json::Value;
use std::{sync::{mpsc, Mutex}, time::Duration};
use tauri::{AppHandle, Manager, State, WebviewWindow};
#[cfg(windows)]
use tauri::{PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};

#[derive(Default)]
pub struct Capture { pub done: Mutex<Option<mpsc::Sender<Option<Value>>>>, image: Mutex<String> }

#[cfg(windows)]
const SHIM: &str = r#"window.skriptCapture = {
  onImage: (cb) => window.__TAURI__.core.invoke('capture_image').then((dataUrl) => cb({ dataUrl })),
  done: (rect) => window.__TAURI__.core.invoke('capture_done', { rect }),
};"#;

fn data_url(png: &[u8]) -> String { format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(png)) }

/// Photo de l'écran qui contient le point : (image, position x, y, largeur, hauteur).
#[cfg(windows)]
fn grab(x: i32, y: i32) -> Result<(xcap::image::RgbaImage, i32, i32), String> {
    let m = xcap::Monitor::from_point(x, y).map_err(|e| e.to_string())?;
    Ok((m.capture_image().map_err(|_| "Capture impossible")?, m.x().map_err(|e| e.to_string())?, m.y().map_err(|e| e.to_string())?))
}

#[tauri::command]
pub fn capture_image(state: State<Capture>) -> String { state.image.lock().unwrap().clone() }

#[tauri::command]
pub fn capture_done(app: AppHandle, state: State<Capture>, rect: Option<Value>) {
    if let Some(tx) = state.done.lock().unwrap().take() { let _ = tx.send(rect); }
    if let Some(w) = app.get_webview_window("capture") { let _ = w.destroy(); }
}

#[cfg(windows)]
#[tauri::command]
pub async fn capture_region(app: AppHandle, window: WebviewWindow, state: State<'_, Capture>, hide_app: Option<bool>) -> Result<Option<String>, String> {
    let text = |e: tauri::Error| e.to_string();
    let hide = hide_app.unwrap_or(true) && window.is_visible().map_err(text)? && !window.is_minimized().map_err(text)?;
    let maximized = window.is_maximized().map_err(text)?;
    let (pos, size) = (window.outer_position().map_err(text)?, window.outer_size().map_err(text)?);
    let restore = || { if hide { let _ = window.unminimize(); if maximized { let _ = window.maximize(); } } let _ = window.show(); let _ = window.set_focus(); };
    if hide { window.minimize().map_err(text)?; std::thread::sleep(Duration::from_millis(450)); }
    let (shot, x, y) = match grab(pos.x + size.width as i32 / 2, pos.y + size.height as i32 / 2) { Ok(s) => s, Err(e) => { restore(); return Err(e); } };
    let mut png = std::io::Cursor::new(Vec::new());
    shot.write_to(&mut png, xcap::image::ImageFormat::Png).map_err(|e| e.to_string())?;
    *state.image.lock().unwrap() = data_url(png.get_ref());
    let (tx, rx) = mpsc::channel();
    *state.done.lock().unwrap() = Some(tx);
    let overlay = WebviewWindowBuilder::new(&app, "capture", WebviewUrl::App("capture.html".into()))
        .decorations(false).resizable(false).skip_taskbar(true).always_on_top(true).visible(false).shadow(false)
        .initialization_script(SHIM).build().map_err(text)?;
    overlay.set_position(PhysicalPosition::new(x, y)).map_err(text)?;
    overlay.set_size(PhysicalSize::new(shot.width(), shot.height())).map_err(text)?;
    let scale = overlay.scale_factor().map_err(text)?;
    overlay.show().map_err(text)?;
    overlay.set_focus().map_err(text)?;
    let rect = rx.recv().unwrap_or(None);
    restore();
    let Some(r) = rect else { return Ok(None) };
    let n = |k: &str| (r[k].as_f64().unwrap_or(0.0) * scale).round().max(0.0) as u32;
    if r["w"].as_f64().unwrap_or(0.0) < 4.0 || r["h"].as_f64().unwrap_or(0.0) < 4.0 { return Ok(None); }
    let crop = xcap::image::imageops::crop_imm(&shot, n("x"), n("y"), n("w").max(1), n("h").max(1)).to_image();
    let mut out = std::io::Cursor::new(Vec::new());
    crop.write_to(&mut out, xcap::image::ImageFormat::Png).map_err(|e| e.to_string())?;
    Ok(Some(data_url(out.get_ref())))
}

/// macOS et Linux : l'outil de capture du système laisse tracer la zone, puis on relit son image.
#[cfg(not(windows))]
fn select_region(file: &std::path::Path) -> Result<(), String> {
    use std::process::Command;
    let path = file.to_string_lossy().into_owned();
    let tools: &[(&str, &[&str])] = if cfg!(target_os = "macos") {
        &[("screencapture", &["-i", "-x"])]
    } else {
        &[("gnome-screenshot", &["-a", "-f"]), ("spectacle", &["-r", "-b", "-n", "-o"]), ("xfce4-screenshooter", &["-r", "-s"]), ("maim", &["-s"]), ("scrot", &["-s"])]
    };
    for (program, args) in tools {
        if Command::new(program).args(*args).arg(&path).status().is_ok() { return Ok(()); }
    }
    // Wayland sans outil de bureau : grim et slurp
    if Command::new("sh").args(["-c", "command -v grim && command -v slurp"]).status().is_ok_and(|s| s.success()) {
        let _ = Command::new("sh").args(["-c", "grim -g \"$(slurp)\" \"$1\"", "sh", &path]).status();
        return Ok(());
    }
    Err("Aucun outil de capture trouvé : installe gnome-screenshot, spectacle, maim, ou grim avec slurp.".into())
}

#[cfg(not(windows))]
#[tauri::command]
pub async fn capture_region(window: WebviewWindow, hide_app: Option<bool>) -> Result<Option<String>, String> {
    let hide = hide_app.unwrap_or(true);
    if hide { let _ = window.minimize(); std::thread::sleep(Duration::from_millis(450)); }
    let file = std::env::temp_dir().join(format!("skript-capture-{}.png", std::process::id()));
    let _ = std::fs::remove_file(&file);
    let done = select_region(&file);
    if hide { let _ = window.unminimize(); }
    let _ = window.set_focus();
    done?;
    // pas de fichier : la sélection a été annulée
    let Ok(png) = std::fs::read(&file) else { return Ok(None) };
    let _ = std::fs::remove_file(&file);
    Ok(Some(data_url(&png)))
}
