export const SEP = /[\\/]/;

export const dirOf = (p) => p.replace(/[\\/][^\\/]*$/, '');

export const baseOf = (p) => p.split(SEP).pop();

export const sepOf = (p) => (p.includes('\\') ? '\\' : '/');

export const inside = (child, parent) => child === parent || child.startsWith(parent + '\\') || child.startsWith(parent + '/');
