import { FRAME_SIDES, FRAME_STYLES } from '../extensions.js';
import { closePopover, HIGHLIGHT_GROUPS, icon, popover, TEXT_COLOR_GROUPS } from '../toolbar.js';
import { colorField } from '../colorpicker.js';
import { editor } from './core.js';
import { h } from '../modal.js';

export const frameCfg = { color: '#3b6fe0', width: 2, style: 'solid', radius: 6, fill: '', fillAlpha: 100, pad: 0, shadow: 'none', sides: 'all' };

export const frameAttrs = () => ({ ...frameCfg, width: String(frameCfg.width), radius: String(frameCfg.radius), fillAlpha: String(frameCfg.fillAlpha), pad: String(frameCfg.pad) });

export function framePopover(anchor) {
  const apply = () => {
    if (editor.isActive('frame')) editor.chain().focus().updateFrame(frameAttrs()).run();
  };
  const mkSel = (label, opts, key, cast = (v) => v) => {
    const s = h('select', { class: 'tb-select wide' }, ...opts.map(([v, l]) => h('option', { value: v }, l)));
    s.value = String(frameCfg[key]);
    s.onchange = () => ((frameCfg[key] = cast(s.value)), apply());
    return h('label', { class: 'rb-field' }, h('span', {}, label), s);
  };
  const mkRange = (label, key, min, max, unit) => {
    const val = h('span', { class: 'frame-val' }, `${frameCfg[key]} ${unit}`);
    const r = h('input', { type: 'range', min: String(min), max: String(max), step: '1', value: String(frameCfg[key]) });
    r.oninput = () => {
      frameCfg[key] = +r.value;
      val.textContent = `${r.value} ${unit}`;
      apply();
    };
    return h('label', { class: 'rb-field' }, h('span', {}, label), h('div', { class: 'frame-range' }, r, val));
  };
  const colorRow = (key, groups, none) => {
    const box = h('div', { class: 'frame-groups' });
    const mk = (name, c) => {
      const s = h('div', { class: 'swatch mini', title: name });
      s.style.background = c;
      s.onclick = () => ((frameCfg[key] = c), apply());
      return s;
    };
    for (const [label, list] of groups) box.append(h('div', { class: 'frame-glab' }, label), h('div', { class: 'swatches tight' }, ...list.map(([n, c]) => mk(n, c))));
    const tools = h('div', { class: 'frame-tools' });
    tools.append(colorField(frameCfg[key] || '#ffffff', (c) => ((frameCfg[key] = c), apply()), { title: 'Couleur personnalisée' }));
    if (none) {
      const n = h('button', { class: 'top-btn sm', type: 'button', title: 'Aucun fond' }, icon('Eraser'), 'Aucun fond');
      n.onclick = () => ((frameCfg[key] = ''), apply());
      tools.append(n);
    }
    box.append(tools);
    return box;
  };
  const inFrame = editor.isActive('frame');
  const main = h('button', { class: `top-btn ${inFrame ? '' : 'primary'}`, type: 'button' }, inFrame ? 'Retirer l\'encadré' : 'Encadrer le bloc');
  main.onclick = () => {
    closePopover();
    if (editor.isActive('frame')) editor.chain().focus().unsetFrame().run();
    else editor.chain().focus().setFrame(frameAttrs()).run();
  };
  popover(anchor, h('div', { class: 'frame-pop' }, h('div', { class: 'pop-title' }, 'Encadrer'),
    mkSel('Type de trait', FRAME_STYLES, 'style'),
    mkRange('Épaisseur du trait', 'width', 1, 12, 'px'),
    mkSel('Côtés', FRAME_SIDES, 'sides'),
    mkRange('Arrondi des coins', 'radius', 0, 30, 'px'),
    mkRange('Marge intérieure (gauche / droite)', 'pad', 0, 12, 'mm'),
    mkSel('Ombre', [['none', 'Aucune'], ['soft', 'Légère'], ['strong', 'Marquée'], ['hard', 'Décalée']], 'shadow'),
    h('div', { class: 'pop-sub' }, 'Couleur du trait'), colorRow('color', TEXT_COLOR_GROUPS),
    h('div', { class: 'pop-sub' }, 'Fond'), colorRow('fill', HIGHLIGHT_GROUPS, true),
    mkRange('Opacité du fond', 'fillAlpha', 10, 100, '%'),
    main));
}
