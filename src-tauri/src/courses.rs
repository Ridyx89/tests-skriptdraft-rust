//! Lecture et écriture des cours : reproduction de file:read / file:write (electron/main.cjs).
use serde_json::Value;
use std::{collections::{HashMap, HashSet}, fs, io, path::{Component, Path, PathBuf}, sync::Mutex, time::{Duration, SystemTime, UNIX_EPOCH}};

const EXT: &str = ".skdt";

/// `every` à None = une version à la première écriture après ouverture, sinon intervalle en minutes.
pub struct BackupPrefs { pub keep: usize, pub every: Option<u64> }

#[derive(Default)]
pub struct Courses { last_version: Mutex<HashMap<PathBuf, SystemTime>>, writing: Mutex<()> }

/// Équivalent de path.resolve : chemin absolu sans « . » ni « .. ».
fn resolve(p: &Path) -> PathBuf {
    let mut out = if p.is_absolute() { PathBuf::new() } else { std::env::current_dir().unwrap_or_default() };
    for c in p.components() {
        match c { Component::ParentDir => { out.pop(); } Component::CurDir => {} c => out.push(c) }
    }
    out
}

pub fn assert_allowed(p: &str, root: &Path, external: &HashSet<PathBuf>) -> Result<PathBuf, String> {
    let r = resolve(Path::new(p));
    if !r.to_string_lossy().to_lowercase().ends_with(EXT) { return Err("Extension non autorisée".into()); }
    let inside = r.strip_prefix(resolve(root)).is_ok_and(|rel| !rel.as_os_str().is_empty());
    if !inside && !external.contains(&r) { return Err("Accès au fichier refusé".into()); }
    Ok(r)
}

fn with_suffix(p: &Path, s: &str) -> PathBuf { let mut o = p.as_os_str().to_owned(); o.push(s); o.into() }

/// Date ISO avec « - » à la place de « : » et « . », comme dans la version Electron.
pub fn stamp(t: SystemTime) -> String {
    let d = t.duration_since(UNIX_EPOCH).unwrap_or_default();
    let (s, ms) = (d.as_secs() as i64, d.subsec_millis());
    let z = s / 86400 + 719468;
    let era = z / 146097;
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!("{year:04}-{month:02}-{day:02}T{:02}-{:02}-{:02}-{ms:03}Z", s % 86400 / 3600, s % 3600 / 60, s % 60)
}

impl Courses {
    fn rolling_backup(&self, file: &Path, prefs: &BackupPrefs) -> io::Result<()> {
        if fs::metadata(file)?.len() < 2 { return Ok(()); }
        serde_json::from_slice::<Value>(&fs::read(file)?)?;
        let bak = with_suffix(file, ".bak");
        let stale = fs::metadata(&bak).and_then(|m| m.modified()).map_or(true, |t| t.elapsed().unwrap_or_default() >= Duration::from_secs(120));
        if stale { fs::copy(file, &bak)?; }
        let now = SystemTime::now();
        let mut last = self.last_version.lock().unwrap();
        let due = match (last.get(file), prefs.every) {
            (None, _) => true,
            (Some(_), None) => false,
            (Some(t), Some(min)) => now.duration_since(*t).unwrap_or_default() >= Duration::from_secs(min * 60),
        };
        if !due { return Ok(()); }
        last.insert(file.to_path_buf(), now);
        let dir = file.parent().unwrap_or(Path::new(".")).join(".historique");
        fs::create_dir_all(&dir)?;
        let name = file.file_name().unwrap_or_default().to_string_lossy().into_owned();
        fs::copy(file, dir.join(format!("{name}.{}.version", stamp(now))))?;
        let prefix = format!("{name}.");
        let mut mine: Vec<String> = fs::read_dir(&dir)?.filter_map(|e| e.ok()?.file_name().into_string().ok())
            .filter(|n| n.starts_with(&prefix) && n.ends_with(".version")).collect();
        mine.sort();
        for n in mine.iter().take(mine.len().saturating_sub(prefs.keep)) { let _ = fs::remove_file(dir.join(n)); }
        Ok(())
    }

    pub fn read(&self, file: &Path) -> Result<Value, String> {
        let raw = fs::read(file).map_err(|e| e.to_string())?;
        serde_json::from_slice(&raw).map_err(|_| "CORRUPT".to_string())
    }

    pub fn write(&self, file: &Path, data: &Value, prefs: &BackupPrefs) -> Result<(), String> {
        let _turn = self.writing.lock().unwrap();
        let _ = self.rolling_backup(file, prefs); // comme avant : un échec de sauvegarde ne bloque pas
        let tmp = with_suffix(file, ".tmp");
        fs::write(&tmp, data.to_string()).and_then(|_| fs::rename(&tmp, file)).map_err(|e| e.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ecrit_relit_et_protege() {
        let root = std::env::temp_dir().join("skdt-test");
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let c = Courses::default();
        let prefs = BackupPrefs { keep: 3, every: None };
        let f = assert_allowed(root.join("a.skdt").to_str().unwrap(), &root, &HashSet::new()).unwrap();
        for i in 0..3 { c.write(&f, &serde_json::json!({ "v": i }), &prefs).unwrap(); }
        assert_eq!(c.read(&f).unwrap()["v"], 2);
        assert!(with_suffix(&f, ".bak").is_file());
        assert_eq!(fs::read_dir(root.join(".historique")).unwrap().count(), 1);
        assert!(assert_allowed(root.join("../x.skdt").to_str().unwrap(), &root, &HashSet::new()).is_err());
        assert_eq!(stamp(UNIX_EPOCH), "1970-01-01T00-00-00-000Z");
    }
}
