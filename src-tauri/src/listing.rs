//! Liste et corbeille : reproduction de readDir, lib:trash et trashPath.
//! Le tri reste en JavaScript (sortTree.js) pour garder exactement localeCompare('fr').
use serde_json::{json, Value};
use std::{fs, path::Path, time::{SystemTime, UNIX_EPOCH}};

fn ms(t: std::io::Result<SystemTime>) -> Option<f64> { t.ok()?.duration_since(UNIX_EPOCH).ok().map(|d| d.as_secs_f64() * 1000.0) }

/// Un cours chiffré porte « skdtEncrypted » près du début du fichier.
fn encrypted(p: &Path) -> bool {
    use std::io::Read;
    let mut head = Vec::new();
    let _ = fs::File::open(p).map(|f| f.take(16384).read_to_end(&mut head));
    head.windows(15).any(|w| w == b"\"skdtEncrypted\"")
}

fn read_order(dir: &Path) -> Value {
    fs::read(dir.join(".skript-order.json")).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok())
        .and_then(|v| v.get("order").filter(|o| o.is_array()).cloned()).unwrap_or_else(|| json!([]))
}

/// Renvoie { order, nodes } ; `meta` lit les métadonnées d'un dossier.
pub fn read_dir(dir: &Path, depth: u8, meta: &dyn Fn(&Path) -> Value) -> std::io::Result<Value> {
    let mut nodes = Vec::new();
    for e in fs::read_dir(dir)?.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') { continue; }
        let p = e.path();
        let Ok(kind) = e.file_type() else { continue };
        if kind.is_dir() {
            let empty = || json!({ "order": [], "nodes": [] });
            let children = if depth < 16 { read_dir(&p, depth + 1, meta).unwrap_or_else(|_| empty()) } else { empty() };
            nodes.push(json!({ "type": "folder", "name": name, "fsName": name, "path": p, "meta": meta(&p), "children": children }));
        } else if kind.is_file() {
            let lower = name.to_lowercase();
            let Some(ext) = [".skdt", ".cahier"].into_iter().find(|x| lower.ends_with(x)) else { continue };
            let Ok(st) = e.metadata() else { continue };
            let mtime = ms(st.modified());
            nodes.push(json!({ "locked": encrypted(&p), "type": "file", "name": &name[..name.len() - ext.len()], "fsName": name, "path": p, "mtime": mtime, "ctime": ms(st.created()).or(mtime) }));
        }
    }
    Ok(json!({ "order": read_order(dir), "nodes": nodes }))
}

fn copy_tree(from: &Path, to: &Path) -> std::io::Result<()> {
    if !from.is_dir() { return fs::copy(from, to).map(|_| ()); }
    fs::create_dir_all(to)?;
    for e in fs::read_dir(from)? { let e = e?; copy_tree(&e.path(), &to.join(e.file_name()))?; }
    Ok(())
}

/// Repli quand la corbeille du système échoue. `stamp` : date ISO tronquée à la seconde.
pub fn internal_bin(target: &Path, storage: &Path, stamp: &str) -> Result<(), String> {
    let name = target.file_name().unwrap_or_default().to_string_lossy().into_owned();
    let bin = storage.join(".corbeille");
    fs::create_dir_all(&bin).map_err(|e| e.to_string())?;
    let mut dest = bin.join(format!("{stamp} {name}"));
    let mut i = 2;
    while dest.exists() { dest = bin.join(format!("{stamp} {name} ({i})")); i += 1; }
    if fs::rename(target, &dest).is_ok() { return Ok(()); }
    copy_tree(target, &dest)
        .and_then(|_| if target.is_dir() { fs::remove_dir_all(target) } else { fs::remove_file(target) })
        .map_err(|e| format!("Impossible de supprimer « {name} » : {e}"))
}

/// Renvoie "trash" ou "internal", comme avant. Le chemin doit déjà être validé (dans le classeur).
pub fn trash_item(target: &Path, storage: &Path, stamp: &str) -> Result<&'static str, String> {
    if !target.exists() { return Ok("trash"); }
    let how = if trash::delete(target).is_ok() { "trash" } else { internal_bin(target, storage, stamp)?; "internal" };
    let lower = target.to_string_lossy().to_lowercase();
    if lower.ends_with(".skdt") || lower.ends_with(".cahier") {
        for s in [".bak", ".tmp"] { let mut o = target.as_os_str().to_owned(); o.push(s); let _ = fs::remove_file(o); }
    }
    Ok(how)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn liste_et_repli() {
        let root = std::env::temp_dir().join("list-test");
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(root.join("Maths")).unwrap();
        fs::write(root.join("A.skdt"), "{}").unwrap();
        fs::write(root.join(".cache"), "x").unwrap();
        let t = read_dir(&root, 0, &|_| json!({})).unwrap();
        assert_eq!(t["nodes"].as_array().unwrap().len(), 2);
        internal_bin(&root.join("A.skdt"), &root, "2026").unwrap();
        assert!(root.join(".corbeille/2026 A.skdt").is_file());
    }
}
