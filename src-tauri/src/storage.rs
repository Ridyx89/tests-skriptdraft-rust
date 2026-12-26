//! Choix du dossier de sauvegarde et repli : isUnsafeStorage, customReachable, storageDir, computeDefaultStorageDir.
use std::{fs, path::{Path, PathBuf}};

/// `guards` : dossier personnel, AppData, LOCALAPPDATA, PROGRAMDATA.
pub fn is_unsafe(dir: &Path, guards: &[PathBuf]) -> bool {
    dir.parent().is_none() || guards.iter().any(|g| g.starts_with(dir))
}

pub fn reachable(dir: &Path) -> bool {
    if !dir.ancestors().last().is_some_and(|root| root.as_os_str().is_empty() || root.exists()) { return false; }
    if dir.exists() { dir.is_dir() } else { fs::create_dir_all(dir).is_ok() }
}

/// Renvoie (dossier utilisé, repli actif).
pub fn storage_dir(configured: Option<&Path>, default: &Path, safe: &Path, guards: &[PathBuf]) -> (PathBuf, bool) {
    match configured.filter(|c| !c.as_os_str().is_empty() && !is_unsafe(c, guards)) {
        Some(c) if reachable(c) => (c.to_path_buf(), false),
        Some(_) => (safe.to_path_buf(), true),
        None => (default.to_path_buf(), false),
    }
}

/// `legacy` : ancien dossier contenant des cours, s'il y en a un. `beside_exe` : (dossier « files », contient des cours),
/// fourni seulement pour une application installée sous Windows hors du disque C:.
pub fn default_dir(documents: &Path, legacy: Option<PathBuf>, beside_exe: Option<(PathBuf, bool)>) -> PathBuf {
    let found = legacy.clone().unwrap_or_else(|| documents.join("Skript Draft"));
    match beside_exe {
        None => found,
        Some((files, true)) => files,
        Some((files, false)) => legacy.unwrap_or(files),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn repli() {
        let d = std::env::temp_dir().join("store-test");
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        fs::write(d.join("pas-un-dossier"), "x").unwrap();
        let (def, safe) = (d.join("def"), d.join("safe"));
        let guards = [d.join("home")];
        assert_eq!(storage_dir(None, &def, &safe, &guards), (def.clone(), false));
        assert_eq!(storage_dir(Some(&d.join("pas-un-dossier")), &def, &safe, &guards), (safe.clone(), true));
        assert_eq!(storage_dir(Some(&d), &def, &safe, &guards), (def.clone(), false));
        assert_eq!(default_dir(&d, None, None), d.join("Skript Draft"));
    }
}
