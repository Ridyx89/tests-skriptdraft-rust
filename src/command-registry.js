import { isPalBlocked } from './feature-lock.js';
// Registre des commandes de la palette (Alt+Q / Ctrl+Maj+P) : tout ce qui n'est pas un bouton visible du ruban.
const list = new Map();
export const registerCommand = (c) => {
  if (c && c.id && typeof c.run === 'function') list.set(c.id, c);
};
export const registerCommands = (cs) => cs.forEach(registerCommand);
export const getExtraCommands = () => [...list.values()].filter((c) => !isPalBlocked(c.id));
export const clearCommands = (prefix) => {
  for (const k of [...list.keys()]) if (k.startsWith(prefix)) list.delete(k);
};
