//! Copie de sécurité « Documents/Skript Draft » : reproduction de mirrorList, syncToSafe et restoreFromSafe.
//! L'appelant passe `src` = le dossier de sauvegarde, et n'appelle pas ces fonctions pendant un repli.
use serde_json::{json, Value};
use std::{collections::HashSet, fs, path::{Path, PathBuf}, time::{SystemTime, UNIX_EPOCH}};

fn list(dir: &Path, base: &Path, out: &mut Vec<PathBuf>, depth: u8) {
    if depth > 20 || out.len() > 80000 { return; }
    let Ok(entries) = fs::read_dir(dir) else { return };
    for e in entries.flatten() {
        let (p, name) = (e.path(), e.file_name().to_string_lossy().to_lowercase());
        let Ok(kind) = e.file_type() else { continue };
        if kind.is_dir() {
            if name != ".historique" && name != ".corbeille" { list(&p, base, out, depth + 1); }
        } else if kind.is_file() && ![".bak", ".tmp", ".version", ".corrompu"].iter().any(|x| name.ends_with(x)) {
            if let Ok(rel) = p.strip_prefix(base) { out.push(rel.to_path_buf()); }
        }
    }
}

fn files(dir: &Path) -> Vec<PathBuf> { let mut out = Vec::new(); list(dir, dir, &mut out, 0); out }
fn millis(t: SystemTime) -> f64 { t.duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64() * 1000.0 }
fn info(p: &Path) -> Option<(u64, f64)> { let m = fs::metadata(p).ok()?; Some((m.len(), millis(m.modified().ok()?))) }
fn same(a: (u64, f64), b: (u64, f64)) -> bool { a.0 == b.0 && (a.1 - b.1).abs() < 2500.0 }
fn is_course(p: &Path) -> bool { let l = p.to_string_lossy().to_lowercase(); l.ends_with(".skdt") || l.ends_with(".cahier") }
fn apart(a: &Path, b: &Path) -> bool { !a.starts_with(b) && !b.starts_with(a) }

fn copy_keep_time(from: &Path, to: &Path) -> std::io::Result<()> {
    if let Some(d) = to.parent() { fs::create_dir_all(d)?; }
    fs::copy(from, to)?;
    let t = fs::metadata(from)?.modified()?;
    fs::OpenOptions::new().write(true).open(to)?.set_modified(t)
}

fn read_state(file: &Path) -> (f64, Vec<String>) {
    let v: Value = fs::read(file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(Value::Null);
    let names = v["files"].as_array().into_iter().flatten().filter_map(|f| f.as_str().map(String::from)).collect();
    (v["syncedAt"].as_f64().unwrap_or(0.0), names)
}

/// `trash` met à la corbeille un cours supprimé du dossier de sauvegarde.
pub fn sync_to_safe(src: &Path, safe: &Path, state: &Path, trash: &dyn Fn(&Path)) -> std::io::Result<()> {
    if !src.is_dir() || !apart(src, safe) { return Ok(()); }
    let started = millis(SystemTime::now()) as u64;
    let (synced_at, previous) = read_state(state);
    let current = files(src);
    let here: HashSet<String> = current.iter().map(|f| f.to_string_lossy().to_lowercase()).collect();
    for rel in &current {
        let (from, to) = (src.join(rel), safe.join(rel));
        let Some(a) = info(&from) else { continue };
        if info(&to).map_or(true, |b| !same(a, b) && a.1 > b.1) { let _ = copy_keep_time(&from, &to); }
    }
    for f in previous {
        if here.contains(&f.to_lowercase()) || !is_course(Path::new(&f)) { continue; }
        let stale = safe.join(&f);
        if info(&stale).is_some_and(|s| s.1 <= synced_at) { trash(&stale); }
    }
    let names: Vec<_> = current.iter().map(|f| f.to_string_lossy()).collect();
    if let Some(d) = state.parent() { fs::create_dir_all(d)?; }
    fs::write(state, json!({ "syncedAt": started, "files": names }).to_string())
}

/// Reporte ce qui a changé dans la copie pendant l'absence du dossier ; renvoie le nombre de fichiers.
pub fn restore_from_safe(src: &Path, safe: &Path, state: &Path) -> usize {
    let (synced_at, _) = read_state(state);
    if synced_at == 0.0 || !safe.is_dir() || !apart(src, safe) { return 0; }
    let mut n = 0;
    for rel in files(safe) {
        let (from, to) = (safe.join(&rel), src.join(&rel));
        let Some(a) = info(&from) else { continue };
        if a.1 <= synced_at { continue; }
        let b = info(&to);
        if b.is_some_and(|b| same(a, b)) { continue; }
        let target = if b.map_or(true, |b| b.1 <= synced_at) {
            to
        } else if is_course(&rel) {
            // modifié des deux côtés : on garde les deux versions
            let base = to.file_stem().unwrap_or_default().to_string_lossy().into_owned();
            let ext = to.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
            let mut t = to.with_file_name(format!("{base} (version hors connexion){ext}"));
            let mut i = 2;
            while t.exists() { t = to.with_file_name(format!("{base} (version hors connexion) ({i}){ext}")); i += 1; }
            t
        } else { continue };
        if copy_keep_time(&from, &target).is_ok() { n += 1; }
    }
    n
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{thread::sleep, time::Duration};
    #[test]
    fn copie_puis_conflit() {
        let d = std::env::temp_dir().join("mirror-test");
        let _ = fs::remove_dir_all(&d);
        let (src, safe, st) = (d.join("src"), d.join("safe"), d.join("state.json"));
        fs::create_dir_all(&src).unwrap();
        fs::write(src.join("a.skdt"), "1").unwrap();
        sync_to_safe(&src, &safe, &st, &|_| {}).unwrap();
        assert_eq!(fs::read_to_string(safe.join("a.skdt")).unwrap(), "1");
        sleep(Duration::from_millis(30));
        fs::write(safe.join("a.skdt"), "copie").unwrap();
        fs::write(src.join("a.skdt"), "original modifié").unwrap();
        assert_eq!(restore_from_safe(&src, &safe, &st), 1);
        assert_eq!(fs::read_to_string(src.join("a.skdt")).unwrap(), "original modifié");
        assert!(src.join("a (version hors connexion).skdt").is_file());
    }
}
