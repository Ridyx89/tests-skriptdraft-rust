//! Anciens dossiers (« Seyes », « Skript », dossier « files » à côté du .exe) : recherche et migration.
//! La migration ne supprime et n'écrase jamais rien : sauvegarde complète, puis copie dans « Skript Draft ».
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, time::UNIX_EPOCH};

const DOC_NAMES: [&str; 3] = ["Skript Draft", "Skript", "Seyes"];

fn is_course(name: &str) -> bool {
    let n = name.to_lowercase();
    n.ends_with(".skdt") || n.ends_with(".cahier")
}

#[derive(Default)]
pub struct Info { pub dir: PathBuf, pub name: String, pub files: u64, pub courses: u64, pub newest: u64 }

fn walk(dir: &Path, info: &mut Info, depth: u8) {
    if depth > 16 || info.files > 60_000 { return; }
    for x in fs::read_dir(dir).into_iter().flatten().flatten() {
        match x.file_type() {
            Ok(t) if t.is_dir() => walk(&x.path(), info, depth + 1),
            Ok(t) if t.is_file() => {
                info.files += 1;
                if is_course(&x.file_name().to_string_lossy()) {
                    info.courses += 1;
                    let at = x.metadata().and_then(|m| m.modified()).ok().and_then(|m| m.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64);
                    info.newest = info.newest.max(at);
                }
            }
            _ => {}
        }
    }
}

/// Dossiers de cours trouvés dans Documents : ceux qui ont des cours d'abord, puis le plus récent.
pub fn scan(docs: &Path) -> Vec<Info> {
    let mut out: Vec<Info> = DOC_NAMES.iter().filter(|n| docs.join(n).is_dir()).map(|n| {
        let mut info = Info { dir: docs.join(n), name: n.to_string(), ..Info::default() };
        walk(&info.dir.clone(), &mut info, 0);
        info
    }).collect();
    out.sort_by(|a, b| (b.courses > 0).cmp(&(a.courses > 0)).then(b.newest.cmp(&a.newest)));
    out
}

/// Ancien emplacement à côté du programme (installation Windows hors du disque C:).
pub fn beside_exe() -> Option<(PathBuf, bool)> {
    if !cfg!(windows) || cfg!(debug_assertions) { return None; }
    let exe = std::env::current_exe().ok()?;
    let folder = exe.parent()?;
    if folder.to_string_lossy().to_uppercase().starts_with("C:") { return None; }
    let files = folder.join("files");
    let mut info = Info::default();
    walk(&files, &mut info, 0);
    Some((files, info.courses > 0))
}

/// Réglages des anciennes versions (AppData « Skript » et « Seyes »), repris s'ils manquent.
pub fn adopt_settings(data_root: &Path) {
    let target = data_root.join("Skript Draft");
    for old in ["Skript", "Seyes"] {
        for file in ["settings.json", "library.json"] {
            let (from, to) = (data_root.join(old).join(file), target.join(file));
            if from.is_file() && !to.exists() {
                let _ = fs::create_dir_all(&target);
                let _ = fs::copy(from, to);
            }
        }
    }
}

fn unique(parent: &Path, stem: &str, ext: &str) -> PathBuf {
    let mut p = parent.join(format!("{stem}{ext}"));
    let mut i = 2;
    while p.exists() {
        p = parent.join(format!("{stem} {i}{ext}"));
        i += 1;
    }
    p
}

/// Copie `from` dans `to`. Un cours différent qui porte le même nom est gardé sous « nom (origine) ».
fn merge(from: &Path, to: &Path, origin: &str, depth: u8, errors: &mut u32) {
    if depth > 40 { return; }
    let Ok(entries) = fs::read_dir(from) else { *errors += 1; return };
    if fs::create_dir_all(to).is_err() { *errors += 1; return; }
    for x in entries.flatten() {
        let (source, mut dest) = (x.path(), to.join(x.file_name()));
        match x.file_type() {
            Ok(t) if t.is_dir() => merge(&source, &dest, origin, depth + 1, errors),
            Ok(t) if t.is_file() => {
                if dest.exists() {
                    let name = x.file_name().to_string_lossy().into_owned();
                    if !is_course(&name) || fs::read(&source).ok() == fs::read(&dest).ok() { continue; }
                    let (stem, ext) = name.rsplit_once('.').unwrap_or((&name, "skdt"));
                    dest = unique(to, &format!("{stem} ({origin})"), &format!(".{ext}"));
                }
                if fs::copy(&source, &dest).is_err() { *errors += 1; }
            }
            _ => {}
        }
    }
}

fn describe(i: &Info) -> Value { json!({ "name": i.name, "dir": i.dir, "courses": i.courses, "files": i.files, "newest": i.newest }) }

pub fn status(docs: &Path, home: &Path, lib: &Value) -> Value {
    let found = scan(docs);
    if lib["migration130"].is_string() || lib["storageDir"].is_string() || !found.iter().any(|i| i.name != "Skript Draft" && i.files > 0) {
        return json!({ "needed": false });
    }
    json!({ "needed": true, "dirs": found.iter().map(describe).collect::<Vec<_>>(), "recommended": describe(&found[0]),
        "target": docs.join("Skript Draft"), "backup": home.join("Skript-old (sauvegarde)") })
}

/// Renvoie (ancien dossier principal, nouveau dossier, sauvegarde).
pub fn run(docs: &Path, home: &Path) -> Result<(PathBuf, PathBuf, PathBuf), String> {
    let found = scan(docs);
    let winner = found.first().ok_or("Aucun ancien dossier trouvé")?.dir.clone();
    let backup = unique(home, "Skript-old (sauvegarde)", "");
    let target = docs.join("Skript Draft");
    let mut errors = 0;
    for i in &found {
        merge(&i.dir, &backup.join(&i.name), &i.name, 0, &mut errors);
    }
    if errors > 0 { return Err("La sauvegarde est incomplète : rien n'a été modifié.".into()); }
    for i in found.iter().filter(|i| i.dir != target) {
        merge(&i.dir, &target, &i.name, 0, &mut errors);
    }
    if errors > 0 { return Err("La copie vers « Skript Draft » est incomplète : tes dossiers d'origine sont intacts.".into()); }
    Ok((winner, target, backup))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn migre_sans_rien_perdre() {
        let d = std::env::temp_dir().join("legacy-test");
        let _ = fs::remove_dir_all(&d);
        let (docs, home) = (d.join("docs"), d.join("home"));
        for (dir, text) in [("Seyes", "ancien"), ("Skript Draft", "nouveau")] {
            fs::create_dir_all(docs.join(dir)).unwrap();
            fs::write(docs.join(dir).join("a.skdt"), text).unwrap();
        }
        fs::create_dir_all(&home).unwrap();
        assert_eq!(status(&docs, &home, &json!({}))["needed"], true);
        let (_, target, backup) = run(&docs, &home).unwrap();
        assert_eq!(fs::read_to_string(target.join("a.skdt")).unwrap(), "nouveau");
        assert_eq!(fs::read_to_string(target.join("a (Seyes).skdt")).unwrap(), "ancien");
        assert!(docs.join("Seyes/a.skdt").exists() && backup.join("Seyes/a.skdt").exists());
    }
}
