//! Classeurs : reproduction de library.json et des canaux create / update / deleteClasseur.
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, time::{SystemTime, UNIX_EPOCH}};

fn main_classeur() -> Value { json!({ "id": "main", "name": "Mon classeur", "color": "#7c3aed", "rel": "" }) }

pub fn read(file: &Path) -> Value {
    let mut l = fs::read(file).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok()).filter(|v| v.is_object()).unwrap_or_else(|| json!({}));
    let mut list = l["classeurs"].as_array().cloned().unwrap_or_default();
    if !list.iter().any(|c| c["id"] == "main") { list.insert(0, main_classeur()); }
    if !list.iter().any(|c| c["id"] == l["active"]) { l["active"] = json!("main"); }
    l["classeurs"] = Value::Array(list);
    if !l["storageDir"].as_str().is_some_and(|s| !s.is_empty()) { l["storageDir"] = Value::Null; }
    l
}

pub fn write(file: &Path, l: &Value) -> std::io::Result<()> {
    if let Some(d) = file.parent() { fs::create_dir_all(d)?; }
    fs::write(file, serde_json::to_string_pretty(l)?)
}

pub fn active(l: &Value) -> &Value {
    let list = &l["classeurs"];
    list.as_array().and_then(|a| a.iter().find(|c| c["id"] == l["active"])).unwrap_or(&list[0])
}

pub fn dir(c: &Value, storage: &Path) -> PathBuf {
    match c["rel"].as_str() { Some(r) if !r.is_empty() => storage.join(r), _ => storage.to_path_buf() }
}

pub fn info(l: &Value) -> Value {
    l["classeurs"].as_array().into_iter().flatten().map(|c| json!({
        "id": c["id"], "name": c["name"], "color": c["color"].as_str().filter(|s| !s.is_empty()).unwrap_or("#7c3aed"), "active": c["id"] == l["active"]
    })).collect()
}

fn is_color(s: &str) -> bool { s.len() == 7 && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit()) }

fn new_id() -> String {
    let mut n = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    (0..9).map(|_| { let c = std::char::from_digit((n % 36) as u32, 36).unwrap(); n /= 36; c }).collect()
}

/// `name` est déjà passé par safe_name.
pub fn create(file: &Path, storage: &Path, name: &str, color: &str) -> Result<String, String> {
    let mut l = read(file);
    let n = if name.is_empty() { "Nouveau classeur" } else { name };
    let id = new_id();
    let rel = Path::new(".classeurs").join(format!("{n}-{id}"));
    let c = json!({ "id": id, "name": n, "color": if is_color(color) { color } else { "#2f5bea" }, "rel": rel });
    fs::create_dir_all(storage.join(&rel)).map_err(|e| e.to_string())?;
    l["classeurs"].as_array_mut().ok_or("library.json invalide")?.push(c);
    l["active"] = json!(id);
    write(file, &l).map_err(|e| e.to_string())?;
    Ok(id)
}

pub fn update(file: &Path, id: &str, name: Option<&str>, color: Option<&str>) -> Result<(), String> {
    let mut l = read(file);
    let c = l["classeurs"].as_array_mut().and_then(|a| a.iter_mut().find(|c| c["id"] == id)).ok_or("Classeur introuvable")?;
    if let Some(n) = name.filter(|n| !n.is_empty()) { c["name"] = json!(n); }
    if let Some(col) = color.filter(|c| is_color(c)) { c["color"] = json!(col); }
    write(file, &l).map_err(|e| e.to_string())
}

/// `trash` met le dossier du classeur à la corbeille.
pub fn delete(file: &Path, storage: &Path, id: &str, trash: impl Fn(&Path) -> Result<(), String>) -> Result<(), String> {
    let mut l = read(file);
    let refused = "Le classeur principal ne peut pas être supprimé";
    if id == "main" { return Err(refused.into()); }
    let d = dir(l["classeurs"].as_array().and_then(|a| a.iter().find(|c| c["id"] == id)).ok_or(refused)?, storage);
    if d.exists() { trash(&d)?; }
    if let Some(a) = l["classeurs"].as_array_mut() { a.retain(|c| c["id"] != id); }
    if l["active"] == id { l["active"] = json!("main"); }
    write(file, &l).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cree_modifie_supprime() {
        let d = std::env::temp_dir().join("cl-test");
        let _ = fs::remove_dir_all(&d);
        let f = d.join("library.json");
        let id = create(&f, &d, "Physique", "zzz").unwrap();
        assert_eq!(active(&read(&f))["color"], "#2f5bea");
        update(&f, &id, Some("Chimie"), Some("#000000")).unwrap();
        assert_eq!(active(&read(&f))["name"], "Chimie");
        delete(&f, &d, &id, |p| fs::remove_dir_all(p).map_err(|e| e.to_string())).unwrap();
        assert_eq!(read(&f)["active"], "main");
        assert!(delete(&f, &d, "main", |_| Ok(())).is_err());
    }
}
