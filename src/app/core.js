import { guardApi } from '../feature-lock.js';
import { APP_VERSION } from '../changelog.js';
import { defaultPage } from '../format.js';
import { installMock } from '../mock.js';

installMock();

export const api = guardApi(window.seyes);

export const state = {
  path: null,
  name: '',
  external: false,
  readOnly: false,
  data: null,
  font: 'inter',
  writing: { font: '', size: 0 }, 
  page: defaultPage(),
  dirty: false,
  saving: false,
  root: '',
  tree: [],
  classeur: { id: 'main', name: 'Mon classeur', color: '#7c3aed' },
  classeurs: [],
  storage: null,
  annotations: [],
  targetDir: null,
  filter: '',
  collapsed: new Set(),
};

export const SUBJECT_COLORS = ['#3b6fe0', '#e5484d', '#30a46c', '#f76b15', '#8e4ec6', '#0d9488', '#d6409f', '#ca8a04', '#64748b'];

export const colorFor = (name) => {
  let x = 0;
  for (const ch of name) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return SUBJECT_COLORS[x % SUBJECT_COLORS.length];
};

export const aiHost = {};


export let editor = null;
export let toolbar = null;
export let ai = null;
export let spellPanel = null;
export let ann = null;
export let appInfo = { version: APP_VERSION };
export const setEditor = (v) => (editor = v);
export const setToolbar = (v) => (toolbar = v);
export const setAi = (v) => (ai = v);
export const setSpellPanel = (v) => (spellPanel = v);
export const setAnn = (v) => (ann = v);
export const setAppInfo = (v) => (appInfo = v);
