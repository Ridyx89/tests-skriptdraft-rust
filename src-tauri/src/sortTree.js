// Tri de la bibliothèque, identique à readDir (electron/main.cjs). Appliqué à la réponse de Rust.
export function sortTree({ order, nodes }) {
  for (const n of nodes) if (n.type === 'folder') n.children = sortTree(n.children);
  return nodes.sort((a, b) => {
    const ia = order.indexOf(a.fsName);
    const ib = order.indexOf(b.fsName);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e6 : ia) - (ib === -1 ? 1e6 : ib);
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    if (a.type === 'file') return a.ctime - b.ctime || a.name.localeCompare(b.name, 'fr');
    return a.name.localeCompare(b.name, 'fr');
  });
}
