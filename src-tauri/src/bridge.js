// window.seyes : mêmes noms et mêmes paramètres que electron/preload.cjs, mais appelle Rust.
(() => {
  // Rust renvoie les erreurs en texte ; l'interface attend un objet Error, comme avec Electron.
  const call = (cmd, args) => window.__TAURI__.core.invoke(cmd, args).catch((e) => { throw new Error(String(e)); });
  const sort = ({ order, nodes }) => {
    for (const n of nodes) if (n.type === 'folder') n.children = sort(n.children);
    return nodes.sort((a, b) => {
      const ia = order.indexOf(a.fsName), ib = order.indexOf(b.fsName);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e6 : ia) - (ib === -1 ? 1e6 : ib);
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      if (a.type === 'file') return a.ctime - b.ctime || a.name.localeCompare(b.name, 'fr');
      return a.name.localeCompare(b.name, 'fr');
    });
  };
  const buffer = (f) => (f && Array.isArray(f.data) && (f.kind === 'docx' || f.kind === 'pdf') ? { ...f, data: new Uint8Array(f.data).buffer } : f);
  // Fichiers déposés : la fenêtre ne donne pas leur chemin, on les lit directement.
  const dropped = new Map();
  async function readDropped(key) {
    const f = dropped.get(key);
    dropped.delete(key);
    const [, base, ext = ''] = /^(.*?)(?:\.([^.]*))?$/.exec(f.name);
    const e = ext.toLowerCase();
    // un cours déposé est copié dans le classeur actif (la fenêtre ne donne pas le chemin d'origine)
    if (e === 'skdt' || e === 'cahier') {
      let content;
      try { content = JSON.parse(await f.text()); } catch (_) { throw new Error('Ce cours est illisible.'); }
      const path = await call('create_chapter', { parent: null, name: base, content });
      return { path, kind: 'cahier', name: base };
    }
    if (e === 'docx' || e === 'pdf') return { path: key, kind: e, name: base, data: await f.arrayBuffer() };
    return { path: key, kind: e === 'txt' ? 'txt' : 'md', name: base, data: await f.text() };
  }
  const api = {
    pathForFile: (f) => { const key = `drop:${dropped.size}:${Date.now()}/${f.name}`; dropped.set(key, f); return key; },
    pickImportFolder: () => call('import_pick'),
    readImportFile: async (p) => { await call('import_check', { p }); return buffer(await call('read_importable', { p })); },
    endImport: () => call('import_end'),
    pickBackgroundImage: () => call('pick_background'),
    openDialog: async () => (await call('open_dialog'))?.map(buffer) ?? null,
    readImportable: async (p) => (dropped.has(p) ? readDropped(p) : buffer(await call('read_importable', { p }))),
    saveDialog: (o) => call('save_dialog', { ...o, data: typeof o.data === 'string' ? o.data : Array.from(new Uint8Array(o.data)) }),
    exportPdf: (name) => call('export_pdf', { name }),
    print: () => call('print_page'),
    findBackups: (p) => call('find_backups', { p }),
    restoreBackup: (p, backup) => call('restore_backup', { p, backup }),
    backupFile: (p, tag) => call('backup_file', { p, tag }),
    listSystemFonts: () => call('fonts_list'),
    pickFontFile: async () => { const f = await call('fonts_pick'); return f && { ...f, data: new Uint8Array(f.data).buffer }; },
    readFontFile: async (file) => new Uint8Array(await call('fonts_read', { file })).buffer,
    removeFontFile: (file) => call('fonts_remove', { file }),
    spellDictionary: (lang) => call('spell_dict', { lang }),
    captureRegion: (o) => call('capture_region', { hideApp: o?.hideApp }),
    setActiveClasseur: (id) => call('set_active', { id }),
    createClasseur: (name, color) => call('create_classeur', { name, color }),
    updateClasseur: (id, patch) => call('update_classeur', { id, patch }),
    deleteClasseur: (id) => call('delete_classeur', { id }),
    reveal: (p) => call('reveal', { p }),
    openRoot: () => call('open_path', { what: 'root' }),
    openSettingsFolder: () => call('open_path', { what: 'settings' }),
    openExternal: (url) => call('open_external', { url }),
    toggleFullscreen: () => call('fullscreen'),
    editExec: async (cmd) => { if (['cut', 'copy', 'paste', 'selectAll', 'undo', 'redo', 'pasteAndMatchStyle'].includes(cmd)) document.execCommand(cmd); },
    migrationStatus: () => call('migration_status'),
    migrationKeep: () => call('migration_keep'),
    migrationRun: () => call('migration_run'),
    sendBug: (b) => call('send_bug', b),
    appStatus: () => call('app_status'),
    accountLogin: (code) => call('account_login', { code }),
    accountEmail: () => call('account_email'),
    accountUsername: () => call('account_username'),
    accountPassword: (email, password, username) => call('account_password', { email, password, username }),
    accountLogout: () => call('account_logout'),
    syncList: () => call('sync_list'),
    syncSend: (p, to) => call('sync_send', { p, to }),
    shareList: (what) => call('share_list', { what }),
    syncReceive: (id, name, shared) => call('sync_receive', { id, name, shared }),
    aiTranscribe: (audio, lang) => call('ai_transcribe', { audio, lang }),
    aiHasGroq: () => call('ai_has_groq'),
    getAppInfo: () => call('app_info'),
    storageInfo: () => call('storage_info'),
    pendingOpen: () => call('pending_open'),
    languageChanged: async () => {},
    setSpellAutoLang: async () => {},
    applyWindow: async () => {},
    closeReady: () => call('close_ready'),
    onMenu: (cb) => { window.__skriptMenu = cb; },
    syncInfo: () => call('sync_info'),
    chooseStorage: () => call('storage_choose'),
    setStorage: (dir, copy) => call('storage_set', { dir, copy }),
    openStorage: () => call('storage_open'),
    aiHasKey: () => call('ai_has_key'),
    aiSetKey: (key) => call('ai_set_key', { key }),
    aiChat: (o) => call('ai_chat', { o }),
    aiModels: () => call('ai_models'),
    listLibrary: async () => { const r = await call('list_library'); r.tree = sort(r.tree); return r; },
    createFolder: (parent, name) => call('create_folder', { parent, name }),
    createChapter: (parent, name, content) => call('create_chapter', { parent, name, content }),
    rename: (p, name) => call('rename', { p, name }),
    move: (src, destDir) => call('move_path', { src, destDir }),
    setOrder: (dir, names) => call('set_order', { dir, names }),
    trash: (p) => call('trash_path', { p }),
    setFolderMeta: (p, patch) => call('set_folder_meta', { p, patch }),
    readFile: (p) => call('read_file', { p }),
    writeFile: (p, data) => call('write_file', { p, data }),
    getSettings: () => call('get_settings'),
    setSettings: (value) => call('set_settings', { value }),
    templatesList: () => call('templates_list'),
    templateRead: (name) => call('template_read', { name }),
    templateSave: (name, data) => call('template_save', { name, data }),
    templateDelete: (name) => call('template_delete', { name }),
  };
  api.onOpenPath = (cb) => { window.__skriptOpen = cb; };
  // Clic droit : Electron envoyait ces informations depuis le processus principal.
  api.onContextMenu = (cb) => {
    window.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const el = e.target.closest ? e.target : e.target.parentElement;
      const selectionText = String(window.getSelection());
      const isEditable = !!el?.closest('input, textarea, [contenteditable="true"]');
      const p = { x: e.clientX, y: e.clientY, isEditable, misspelledWord: '', suggestions: [], selectionText,
        linkURL: el?.closest('a[href]')?.href || '', flags: { canCut: isEditable && !!selectionText, canCopy: !!selectionText, canPaste: isEditable } };
      setTimeout(() => cb(p), 0);
    }, true);
  };
  // Le reste n'est pas encore porté : l'appel échoue avec un message clair.
  // renouvelle la session au lancement, comme QuickDrop
  // la session est renouvelée à la demande (sync) et ici au lancement
  call('account_refresh').catch(() => {});
  window.seyes = new Proxy(api, {
    get: (t, k) => t[k] || (String(k).startsWith('on') ? () => {} : () => Promise.reject(new Error(`Pas encore porté : ${String(k)}`))),
  });
})();

// Popup « Mise à jour disponible », au lancement et au retour de la connexion.
(() => {
  let shown = false;
  async function check() {
    let locks = [];
    try { locks = JSON.parse(localStorage.getItem('skript:locks') || '[]'); } catch (_) {}
    if (shown || locks.includes('feat_x-recherche-de-mise-a-jour-au-lancement')) return;
    const found = await window.__TAURI__.core.invoke('check_update');
    if (!found || shown) return;
    shown = true;
    const [current, latest] = found;
    const box = document.createElement('dialog');
    const title = document.createElement('h3');
    title.textContent = 'Mise à jour disponible';
    const text = document.createElement('p');
    text.textContent = `Version actuelle : ${current}. Nouvelle version : ${latest}.`;
    const later = document.createElement('button');
    later.textContent = 'Plus tard';
    later.onclick = () => box.remove();
    const get = document.createElement('button');
    get.textContent = 'Télécharger';
    get.onclick = () => window.__TAURI__.core.invoke('open_download');
    box.append(title, text, later, ' ', get);
    document.body.append(box);
    box.showModal();
  }
  window.addEventListener('DOMContentLoaded', check);
  window.addEventListener('online', check);
})();

// Chiffrement facultatif d'un cours : AES-256-GCM, clé dérivée du mot de passe (PBKDF2).
(() => {
  const api = window.seyes;
  const rawRead = api.readFile;
  const rawWrite = api.writeFile;
  const keys = new Map(); // sel du fichier -> clé (reste valable si le cours est renommé)
  let queue = Promise.resolve();
  const serial = (job) => {
    const done = queue.then(job);
    queue = done.catch(() => {});
    return done;
  };
  const b64 = (a) => { let s = ''; new Uint8Array(a).forEach((c) => (s += String.fromCharCode(c))); return btoa(s); };
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function derive(password, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bytes(salt), iterations: 600000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  function ask(message, canForget) {
    if (window.__skriptAsk) return window.__skriptAsk(message, canForget);
    return new Promise((resolve) => {
      const box = document.createElement('dialog');
      const label = document.createElement('p');
      label.textContent = message;
      const input = Object.assign(document.createElement('input'), { type: 'password', className: 'input' });
      const ok = Object.assign(document.createElement('button'), { textContent: 'Valider', className: 'btn' });
      const no = Object.assign(document.createElement('button'), { textContent: 'Annuler', className: 'btn' });
      const close = (v) => { box.remove(); resolve(v); };
      ok.onclick = () => close(input.value);
      no.onclick = () => close(null);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') close(input.value);
      });
      box.oncancel = () => close(null);
      box.append(label, input, ' ', ok, ' ', no);
      document.body.append(box);
      box.showModal();
    });
  }
  async function seal(data, key, salt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data)));
    // le « doc » visible évite qu'une autre version prenne le fichier pour un cours abîmé
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Cours protégé par mot de passe.' }] }] };
    return { app: 'Seyes', version: 2, title: data.title, page: data.page, doc, skdtEncrypted: { salt, iv: b64(iv), data: b64(sealed) } };
  }
  // 3 essais par cours ; le compteur repart à la réouverture de l'application
  const failures = (salt) => +sessionStorage.getItem(`skdt-fail:${salt}`) || 0;
  const failed = (salt) => sessionStorage.setItem(`skdt-fail:${salt}`, failures(salt) + 1);
  const blocked = (salt) => failures(salt) >= 3;
  const BLOCKED = 'Trois essais manqués : rouvre l’application pour réessayer';
  const asking = new Map(); // une seule fenêtre même si plusieurs lectures arrivent ensemble
  function open(file, path) {
    const { salt } = file.skdtEncrypted;
    if (!asking.has(salt)) asking.set(salt, unlock(file, path).finally(() => asking.delete(salt)));
    return asking.get(salt);
  }
  async function unlock(file, path) {
    const { salt, iv, data } = file.skdtEncrypted;
    let message = 'Mot de passe de ce cours :';
    for (;;) {
      let key = keys.get(salt);
      if (!key) {
        if (blocked(salt)) throw new Error(BLOCKED);
        const password = await ask(message, !!path);
        if (password?.forgot) {
          await api.trash(path);
          location.reload();
          throw new Error('Cours supprimé');
        }
        if (password === null) throw new Error('Mot de passe requis pour ouvrir ce cours');
        key = await derive(password, salt);
      }
      try {
        const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, key, bytes(data));
        keys.set(salt, key);
        return { data: JSON.parse(new TextDecoder().decode(clear)), key, salt };
      } catch (_) {
        keys.delete(salt);
        failed(salt);
        if (blocked(salt)) throw new Error(BLOCKED);
        message = `Mot de passe incorrect : encore ${3 - failures(salt)} essai(s).`;
      }
    }
  }

  api.readFile = async (p) => {
    const file = await rawRead(p);
    return file?.skdtEncrypted ? (await open(file, p)).data : file;
  };
  api.writeFile = (p, data) => serial(async () => {
    const file = await rawRead(p).catch(() => null);
    if (!file?.skdtEncrypted) return rawWrite(p, data);
    const { key, salt } = await open(file);
    return rawWrite(p, await seal(data, key, salt));
  });
  api.isLocked = async (p) => !!(await rawRead(p)).skdtEncrypted;
  api.addPassword = async (p) => ((await rawRead(p)).skdtEncrypted ? 'Ce cours a déjà un mot de passe.' : api.togglePassword(p));
  api.removePassword = async (p) => ((await rawRead(p)).skdtEncrypted ? api.togglePassword(p) : 'Ce cours n’a pas de mot de passe.');
  api.changePassword = (p) => serial(async () => {
    const file = await rawRead(p);
    if (!file.skdtEncrypted) throw new Error('Ce cours n’a pas de mot de passe');
    const { salt: oldSalt, iv, data } = file.skdtEncrypted;
    let clear = null;
    if (blocked(oldSalt)) throw new Error(BLOCKED);
    const password = await window.__skriptNewPassword(true, async (old) => {
      if (blocked(oldSalt)) return false;
      try {
        const bytesClear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, await derive(old, oldSalt), bytes(data));
        clear = JSON.parse(new TextDecoder().decode(bytesClear));
        return true;
      } catch (_) {
        failed(oldSalt);
        return false;
      }
    });
    if (password === null) return '';
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await derive(password, salt);
    await rawWrite(p, await seal(clear, key, salt));
    keys.delete(oldSalt);
    keys.set(salt, key);
    await window.__TAURI__.core.invoke('purge_plain', { p });
    return 'Mot de passe changé.';
  });
  /** Ajoute, ou retire, le mot de passe d'un cours. Renvoie un message. */
  api.togglePassword = (p) => serial(async () => {
    const file = await rawRead(p);
    if (file.skdtEncrypted) {
      keys.delete(file.skdtEncrypted.salt); // on redemande le mot de passe avant de le retirer
      await rawWrite(p, (await open(file)).data);
      return 'Mot de passe retiré.';
    }
    const password = await window.__skriptNewPassword(false);
    if (password === null) return '';
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await derive(password, salt);
    await rawWrite(p, await seal(file, key, salt));
    keys.set(salt, key);
    await window.__TAURI__.core.invoke('purge_plain', { p });
    return 'Cours chiffré. Les anciennes copies non chiffrées ont été supprimées.';
  });
})();
