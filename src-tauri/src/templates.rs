//! Modèles (tpl:list / read / save / delete) et conversion des anciens .cahier (convertLegacyExt).
use crate::library::{safe_name, unique_path};
use serde_json::Value;
use std::{collections::HashMap, fs, path::{Path, PathBuf}, time::UNIX_EPOCH};

fn file(storage: &Path, name: &str) -> PathBuf {
    let n = safe_name(name);
    storage.join(".modeles").join(format!("{}.skdt", if n.is_empty() { "modele" } else { &n }))
}

pub fn list(storage: &Path) -> Vec<Value> {
    let mut out: Vec<(f64, String)> = fs::read_dir(storage.join(".modeles")).into_iter().flatten().flatten().filter_map(|e| {
        let name = e.file_name().into_string().ok()?.strip_suffix(".skdt")?.to_string();
        let mtime = e.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok());
        Some((mtime.map_or(0.0, |d| d.as_secs_f64() * 1000.0), name))
    }).collect();
    out.sort_by(|a, b| b.0.total_cmp(&a.0));
    out.into_iter().map(|(mtime, name)| serde_json::json!({ "name": name, "mtime": mtime })).collect()
}

pub fn read(storage: &Path, name: &str) -> Result<Value, String> {
    let raw = fs::read(file(storage, name)).map_err(|e| e.to_string())?;
    serde_json::from_slice(&raw).map_err(|e| e.to_string())
}

pub fn save(storage: &Path, name: &str, data: &Value) -> std::io::Result<()> {
    fs::create_dir_all(storage.join(".modeles"))?;
    let f = file(storage, name);
    let tmp = f.with_extension("skdt.tmp");
    fs::write(&tmp, data.to_string())?;
    fs::rename(tmp, f)
}

pub fn delete(storage: &Path, name: &str) { let _ = fs::remove_file(file(storage, name)); }

/// « nom.cahier.bak » → ("nom", ".bak") ; mêmes suffixes que LEGACY_SIDE.
fn side(name: &str) -> Option<(&str, &str)> {
    let lower = name.to_ascii_lowercase();
    lower.match_indices(".cahier").filter(|(i, _)| *i > 0).find_map(|(i, m)| {
        let s = &lower[i + m.len()..];
        let ok = s == ".tmp" || s == ".bak" || (s.len() > 5 && s.ends_with(".bak")) || (s.len() > 9 && s.starts_with('.') && s.ends_with(".version"));
        ok.then(|| (&name[..i], &name[i + m.len()..]))
    })
}

pub fn convert_legacy(dir: &Path, depth: u8) -> usize {
    if depth > 20 { return 0; }
    let Ok(entries) = fs::read_dir(dir) else { return 0 };
    let entries: Vec<(String, bool)> = entries.flatten().filter_map(|e| Some((e.file_name().into_string().ok()?, e.file_type().ok()?.is_dir()))).collect();
    let mut n: usize = entries.iter().filter(|e| e.1).map(|e| convert_legacy(&dir.join(&e.0), depth + 1)).sum();
    let mut renamed: HashMap<String, String> = HashMap::new();
    for (name, _) in entries.iter().filter(|e| !e.1 && e.0.to_ascii_lowercase().ends_with(".cahier")) {
        let base = &name[..name.len() - 7];
        let to = unique_path(dir, base, ".skdt");
        if fs::rename(dir.join(name), &to).is_ok() {
            renamed.insert(base.to_string(), to.file_stem().unwrap_or_default().to_string_lossy().into_owned());
            n += 1;
        }
    }
    for (name, _) in entries.iter().filter(|e| !e.1) {
        let Some((base, suffix)) = side(name) else { continue };
        let nb = renamed.get(base).map_or(base, String::as_str);
        let to = dir.join(format!("{nb}.skdt{suffix}"));
        if !to.exists() { let _ = fs::rename(dir.join(name), to); }
    }
    // l'ordre d'affichage mémorise les noms de fichiers
    let of = dir.join(".skript-order.json");
    if !renamed.is_empty() {
        if let Some(mut o) = fs::read(&of).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok()) {
            if let Some(order) = o["order"].as_array_mut() {
                for x in order.iter_mut() {
                    if let Some(b) = x.as_str().and_then(|s| s.strip_suffix(".cahier")) {
                        *x = Value::String(format!("{}.skdt", renamed.get(b).map_or(b, String::as_str)));
                    }
                }
                let tmp = dir.join(".skript-order.json.tmp");
                let _ = fs::write(&tmp, o.to_string()).and_then(|_| fs::rename(tmp, &of));
            }
        }
    }
    n
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn modeles_et_conversion() {
        let d = std::env::temp_dir().join("tpl-test");
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        save(&d, "Fiche", &serde_json::json!({ "a": 1 })).unwrap();
        assert_eq!(list(&d)[0]["name"], "Fiche");
        assert_eq!(read(&d, "Fiche").unwrap()["a"], 1);
        for f in ["c.cahier", "c.cahier.bak", "c.skdt"] { fs::write(d.join(f), "{}").unwrap(); }
        fs::write(d.join(".skript-order.json"), r#"{"order":["c.cahier"]}"#).unwrap();
        assert_eq!(convert_legacy(&d, 0), 1);
        assert!(d.join("c (2).skdt").is_file() && d.join("c (2).skdt.bak").is_file());
        assert!(fs::read_to_string(d.join(".skript-order.json")).unwrap().contains("c (2).skdt"));
    }
}
