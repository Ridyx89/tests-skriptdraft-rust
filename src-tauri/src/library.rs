//! Bibliothèque : reproduction des canaux lib:createFolder, createChapter, rename, move et setOrder.
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}};

const EXT: &str = ".skdt";
const LEGACY_EXT: &str = ".cahier";
const ORDER_FILE: &str = ".skript-order.json";

pub fn safe_name(name: &str) -> String {
    let kept: String = name.chars().filter(|c| !"<>:\"/\\|?*".contains(*c) && (*c >= ' ' || c.is_whitespace())).collect();
    let spaced = kept.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut n = String::new();
    for c in spaced.chars() { if n.encode_utf16().count() + c.len_utf16() > 80 { break; } n.push(c); }
    let n = n.trim_end_matches(['.', ' ']).to_string();
    let stem = n.split('.').next().unwrap_or("").to_lowercase();
    let reserved = matches!(stem.as_str(), "con" | "prn" | "aux" | "nul")
        || (stem.len() == 4 && (stem.starts_with("com") || stem.starts_with("lpt")) && matches!(stem.as_bytes()[3], b'1'..=b'9'));
    if reserved { format!("_{n}") } else { n }
}

fn course_ext(p: &Path) -> &'static str {
    let l = p.to_string_lossy().to_lowercase();
    if l.ends_with(EXT) { EXT } else if l.ends_with(LEGACY_EXT) { LEGACY_EXT } else { "" }
}

pub fn unique_path(dir: &Path, base: &str, ext: &str) -> PathBuf {
    let mut candidate = dir.join(format!("{base}{ext}"));
    let mut i = 2;
    while candidate.exists() { candidate = dir.join(format!("{base} ({i}){ext}")); i += 1; }
    candidate
}

pub fn in_root(p: &Path, root: &Path) -> bool {
    !p.components().any(|c| c == std::path::Component::ParentDir) && p.strip_prefix(root).is_ok_and(|r| !r.as_os_str().is_empty())
}

/// Dossier demandé, ou racine du classeur s'il est absent.
fn folder(p: Option<&Path>, root: &Path, error: &str) -> Result<PathBuf, String> {
    match p {
        None => Ok(root.to_path_buf()),
        Some(p) if p.as_os_str().is_empty() || p == root => Ok(root.to_path_buf()),
        Some(p) if in_root(p, root) => Ok(p.to_path_buf()),
        _ => Err(error.into()),
    }
}

fn move_sidecars(from: &Path, to: &Path) {
    let bak = |p: &Path| { let mut o = p.as_os_str().to_owned(); o.push(".bak"); PathBuf::from(o) };
    if bak(from).exists() { let _ = fs::rename(bak(from), bak(to)); }
}

fn text(e: std::io::Error) -> String { e.to_string() }

pub fn create_folder(root: &Path, parent: Option<&Path>, name: &str) -> Result<PathBuf, String> {
    let parent = folder(parent, root, "Chemin invalide")?;
    let n = safe_name(name);
    let p = unique_path(&parent, if n.is_empty() { "Nouveau dossier" } else { &n }, "");
    fs::create_dir(&p).map_err(text)?;
    Ok(p)
}

/// `empty_doc` reçoit le titre : il dépend des réglages, portés à l'étape suivante.
pub fn create_chapter(root: &Path, parent: Option<&Path>, name: &str, content: Option<Value>, empty_doc: impl Fn(&str) -> Value) -> Result<PathBuf, String> {
    let parent = folder(parent, root, "Chemin invalide")?;
    let n = safe_name(name);
    let p = unique_path(&parent, if n.is_empty() { "Nouveau chapitre" } else { &n }, EXT);
    let title = p.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let data = content.unwrap_or_else(|| empty_doc(&title));
    fs::write(&p, data.to_string()).map_err(text)?;
    Ok(p)
}

pub fn rename(root: &Path, old: &Path, new_name: &str) -> Result<PathBuf, String> {
    let n = safe_name(new_name);
    if n.is_empty() { return Err("Nom vide".into()); }
    let is_file = !course_ext(old).is_empty();
    let target = old.parent().unwrap_or(root).join(format!("{n}{}", if is_file { EXT } else { "" }));
    if target == old { return Ok(target); }
    if target.exists() { return Err("Ce nom existe déjà".into()); }
    if !in_root(old, root) { return Err("Chemin invalide".into()); }
    fs::rename(old, &target).map_err(text)?;
    if is_file { move_sidecars(old, &target); }
    Ok(target)
}

pub fn move_item(root: &Path, src: &Path, dest: Option<&Path>) -> Result<PathBuf, String> {
    if !in_root(src, root) { return Err("Chemin invalide".into()); }
    let dest = folder(dest, root, "Destination invalide")?;
    if dest.starts_with(src) { return Err("Impossible de déplacer un dossier dans lui-même".into()); }
    if src.parent() == Some(dest.as_path()) { return Ok(src.to_path_buf()); }
    let ext = course_ext(src);
    let name = src.file_name().unwrap_or_default().to_string_lossy().into_owned();
    let target = unique_path(&dest, &name[..name.len() - ext.len()], if ext.is_empty() { "" } else { EXT });
    fs::rename(src, &target).map_err(text)?;
    if !ext.is_empty() { move_sidecars(src, &target); }
    Ok(target)
}

pub fn set_order(root: &Path, dir: Option<&Path>, names: &[String]) -> Result<(), String> {
    let d = folder(dir, root, "Chemin invalide")?;
    let file = d.join(ORDER_FILE);
    let tmp = d.join(format!("{ORDER_FILE}.tmp"));
    fs::write(&tmp, json!({ "order": names }).to_string()).and_then(|_| fs::rename(&tmp, &file)).map_err(text)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cree_renomme_deplace() {
        let root = std::env::temp_dir().join("lib-test");
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let dir = create_folder(&root, None, "  Maths : 1. ").unwrap();
        assert_eq!(dir.file_name().unwrap(), "Maths 1");
        let doc = |t: &str| json!({ "title": t });
        let a = create_chapter(&root, None, "Cours", None, doc).unwrap();
        let b = create_chapter(&root, None, "Cours", None, doc).unwrap();
        assert!(b.ends_with("Cours (2).skdt"));
        let c = rename(&root, &a, "Intro").unwrap();
        assert!(move_item(&root, &c, Some(&dir)).unwrap().ends_with("Maths 1/Intro.skdt"));
        assert!(move_item(&root, &dir, Some(&dir)).is_err());
        assert_eq!(safe_name("con.txt"), "_con.txt");
    }
}
