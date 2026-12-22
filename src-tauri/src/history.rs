//! file:backups, file:restore et file:backup. Les chemins sont déjà validés par l'appelant.
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, time::UNIX_EPOCH};

fn scan(dir: &Path, prefix: &str, suffixes: &[&str], version: bool, out: &mut Vec<(f64, Value)>) {
    for e in fs::read_dir(dir).into_iter().flatten().flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if !name.starts_with(prefix) || !suffixes.iter().any(|s| name.ends_with(s)) { continue; }
        let path = e.path();
        let Some(j) = fs::read(&path).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok()) else { continue };
        if j["doc"]["type"] != "doc" { continue; }
        let Ok(st) = e.metadata() else { continue };
        let mtime = st.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0.0, |d| d.as_secs_f64() * 1000.0);
        let mut item = json!({ "path": path, "name": name, "mtime": mtime, "size": st.len() });
        if version { item["version"] = json!(true); }
        out.push((mtime, item));
    }
}

fn parts(target: &Path) -> (PathBuf, String) {
    (target.parent().unwrap_or(Path::new(".")).to_path_buf(), target.file_name().unwrap_or_default().to_string_lossy().into_owned())
}

pub fn backups(target: &Path) -> Vec<Value> {
    let (dir, base) = parts(target);
    let prefix = format!("{base}.");
    let mut out = Vec::new();
    scan(&dir, &prefix, &[".tmp", ".bak"], false, &mut out);
    scan(&dir.join(".historique"), &prefix, &[".version"], true, &mut out);
    out.sort_by(|a, b| b.0.total_cmp(&a.0));
    out.into_iter().map(|x| x.1).collect()
}

pub fn restore(target: &Path, backup: &Path) -> Result<(), String> {
    let (dir, base) = parts(target);
    let ok_dir = backup.parent() == Some(dir.as_path()) || backup.parent() == Some(dir.join(".historique").as_path());
    let name = backup.file_name().unwrap_or_default().to_string_lossy();
    if !ok_dir || !name.starts_with(&format!("{base}.")) { return Err("Copie invalide".into()); }
    let stem = target.file_stem().unwrap_or_default().to_string_lossy();
    let keep = crate::library::unique_path(&dir, &format!("{stem} (corrompu)"), ".corrompu");
    let _ = fs::copy(target, keep);
    fs::copy(backup, target).map(|_| ()).map_err(|e| e.to_string())
}

pub fn backup(target: &Path, tag: &str) -> Result<PathBuf, String> {
    let tag = crate::library::safe_name(tag);
    let mut b = target.as_os_str().to_owned();
    b.push(format!(".{}.bak", if tag.is_empty() { "old" } else { &tag }));
    let b = PathBuf::from(b);
    if !b.exists() { fs::copy(target, &b).map_err(|e| e.to_string())?; }
    Ok(b)
}
