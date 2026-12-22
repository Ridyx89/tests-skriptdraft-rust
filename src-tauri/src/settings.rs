//! settings:get / settings:set, métadonnées des dossiers (lib:setMeta) et chapitre vide (emptyDoc).
use serde_json::{json, Map, Value};
use std::{fs, path::Path};

pub fn get(file: &Path) -> Value {
    fs::read(file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_else(|| json!({}))
}

pub fn set(file: &Path, value: &Value) -> std::io::Result<()> {
    if let Some(dir) = file.parent() { fs::create_dir_all(dir)?; }
    fs::write(file, serde_json::to_string_pretty(value)?)
}

pub fn folder_meta(dir: &Path) -> Value {
    fs::read(dir.join(".skript-folder.json")).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok())
        .filter(|v| v.is_object()).unwrap_or_else(|| json!({}))
}

/// Une valeur null efface la clé. L'appelant vérifie que le dossier est dans le classeur.
pub fn set_meta(dir: &Path, patch: Map<String, Value>) -> Result<Value, String> {
    let mut next = folder_meta(dir).as_object().cloned().unwrap_or_default();
    next.extend(patch);
    next.retain(|_, v| !v.is_null());
    let next = Value::Object(next);
    let tmp = dir.join(".skript-folder.json.tmp");
    fs::write(&tmp, next.to_string()).and_then(|_| fs::rename(&tmp, dir.join(".skript-folder.json"))).map_err(|e| e.to_string())?;
    Ok(next)
}

/// Même règle que « || » en JavaScript.
fn or(s: &Value, key: &str, default: Value) -> Value {
    let v = &s[key];
    let falsy = v.is_null() || *v == json!(false) || *v == json!("") || v.as_f64() == Some(0.0);
    if falsy { default } else { v.clone() }
}

pub fn empty_doc(s: &Value, title: &str, now_iso: &str) -> Value {
    json!({
        "app": "Seyes", "version": 2, "title": title, "font": or(s, "font", json!("inter")),
        "page": {
            "size": or(s, "pageSize", json!("A4")), "orientation": or(s, "orientation", json!("portrait")),
            "grid": or(s, "grid", json!("seyes")), "lineMm": or(s, "lineMm", json!(8)), "lineSpacing": or(s, "lineSpacing", json!(1)),
            "paraSpacing": or(s, "paraSpacing", json!(0)), "textScale": or(s, "textScale", json!(100)),
            "paper": or(s, "paper", json!("white")), "redMargin": s["redMargin"] != json!(false)
        },
        "doc": { "type": "doc", "content": [
            { "type": "heading", "attrs": { "level": 1 }, "content": [{ "type": "text", "text": title }] },
            { "type": "paragraph" }
        ] },
        "updatedAt": now_iso
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reglages_et_meta() {
        let d = std::env::temp_dir().join("set-test");
        let _ = fs::remove_dir_all(&d);
        set(&d.join("settings.json"), &json!({ "pageSize": "A5", "lineMm": 0 })).unwrap();
        let s = get(&d.join("settings.json"));
        let doc = empty_doc(&s, "T", "x");
        assert_eq!(doc["page"]["size"], "A5");
        assert_eq!(doc["page"]["lineMm"], 8);
        set_meta(&d, json!({ "color": "red", "icon": "a" }).as_object().unwrap().clone()).unwrap();
        let m = set_meta(&d, json!({ "icon": null }).as_object().unwrap().clone()).unwrap();
        assert_eq!(m, json!({ "color": "red" }));
    }
}
