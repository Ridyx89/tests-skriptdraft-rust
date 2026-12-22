// window.seyes : mêmes noms et mêmes paramètres que electron/preload.cjs, mais appelle Rust.
(() => {
  const call = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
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
  const api = {
    getAppInfo: () => call('app_info'),
    storageInfo: () => call('storage_info'),
    pendingOpen: async () => null,
    languageChanged: async () => {},
    setSpellAutoLang: async () => {},
    applyWindow: async () => {},
    closeReady: async () => {},
    syncInfo: async () => ({ synced: false }),
    aiHasKey: async () => false,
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
  // Le reste n'est pas encore porté : l'appel échoue avec un message clair.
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
