//! file:exportPdf et file:print. Le PDF passe par Page.printToPDF, avec les mêmes options qu'Electron.
use tauri::WebviewWindow;
#[cfg(windows)]
use tauri::{AppHandle, Manager};
#[cfg(windows)]
use tauri_plugin_dialog::DialogExt;

/// macOS et Linux : la fenêtre d'impression du système propose « Enregistrer au format PDF ».
#[cfg(not(windows))]
#[tauri::command]
pub async fn export_pdf(window: WebviewWindow) -> Result<Option<String>, String> {
    window.print().map(|_| None).map_err(|e| e.to_string())
}

#[cfg(windows)]
#[tauri::command]
pub async fn export_pdf(app: AppHandle, window: WebviewWindow, name: Option<String>) -> Result<Option<String>, String> {
    let base = crate::library::safe_name(name.as_deref().unwrap_or(""));
    let mut dialog = app.dialog().file().set_title("Exporter en PDF").add_filter("PDF", &["pdf"])
        .set_file_name(format!("{}.pdf", if base.is_empty() { "cours" } else { &base }));
    if let Ok(docs) = app.path().document_dir() { dialog = dialog.set_directory(docs); }
    let Some(target) = dialog.blocking_save_file() else { return Ok(None) };
    let target = target.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&target, render(&window)?).map_err(|e| e.to_string())?;
    let _ = std::process::Command::new(crate::OPENER).arg(&target).spawn();
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
pub fn print_page(window: WebviewWindow) -> Result<bool, String> {
    window.print().map(|_| true).map_err(|e| e.to_string())
}

#[cfg(windows)]
fn render(window: &WebviewWindow) -> Result<Vec<u8>, String> {
    use base64::Engine;
    use std::{sync::mpsc, time::Duration};
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler as Done;
    use windows_core::HSTRING;
    let (tx, rx) = mpsc::channel::<Result<String, String>>();
    window.with_webview(move |w| {
        let failed = tx.clone();
        let started = unsafe {
            w.controller().CoreWebView2().and_then(|core| {
                let done = Done::create(Box::new(move |result, json| {
                    let _ = tx.send(result.map(|_| json).map_err(|e| e.to_string()));
                    Ok(())
                }));
                core.CallDevToolsProtocolMethod(&HSTRING::from("Page.printToPDF"),
                    &HSTRING::from(r#"{"printBackground":true,"preferCSSPageSize":true,"marginTop":0,"marginBottom":0,"marginLeft":0,"marginRight":0}"#), &done)
            })
        };
        if let Err(e) = started { let _ = failed.send(Err(e.to_string())); }
    }).map_err(|e| e.to_string())?;
    let json = rx.recv_timeout(Duration::from_secs(120)).map_err(|_| "Le PDF n'a pas pu être généré".to_string())??;
    let value: serde_json::Value = serde_json::from_str(&json).map_err(|e| e.to_string())?;
    base64::engine::general_purpose::STANDARD.decode(value["data"].as_str().ok_or("PDF vide")?).map_err(|e| e.to_string())
}
