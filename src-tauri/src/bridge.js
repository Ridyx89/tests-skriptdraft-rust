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
    if (e === 'skdt' || e === 'cahier') throw new Error('Glisser un cours n’est pas encore possible : utilise « Ouvrir ».');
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
    migrationStatus: async () => ({ needed: false }),
    sendBug: (b) => call('send_bug', b),
    accountLogin: (code) => call('account_login', { code }),
    accountEmail: () => call('account_email'),
    accountLogout: () => call('account_logout'),
    syncList: () => call('sync_list'),
    syncSend: (p, to) => call('sync_send', { p, to }),
    shareList: (what) => call('share_list', { what }),
    syncReceive: (id, name, shared) => call('sync_receive', { id, name, shared }),
    aiTranscribe: (audio, lang) => call('ai_transcribe', { audio, lang }),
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
    if (shown) return;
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
