/* Barra de abajo, barras de vida/hambre, y la ventana de inventario (crafteo, horno y modo creativo). */
import { iconURL, itemName, maxStack, maxDur, matchRecipe, ITEMS, isBlock, CREATIVE_LIST, I, fuelOf, SMELT, SMELT_TIME } from './blocks.js';
import { newStack } from './inventory.js';

const $ = id => document.getElementById(id);
let ctx = null;
let cursor = null;                      // lo que tenés agarrado con el mouse/dedo
let view = null;                        // {kind:'inv'|'table'|'furnace'|'creative', key}
let craft = new Array(9).fill(null), craftN = 2;
let furnaceTimer = null;

/* ---------- casilleros ---------- */
function slotEl(stack, extra = '') {
  const el = document.createElement('div'); el.className = 'slot ' + extra;
  if (stack) {
    const im = document.createElement('img'); im.alt = ''; im.src = iconURL(stack.id); el.append(im);
    if (stack.n > 1) { const n = document.createElement('b'); n.textContent = stack.n; el.append(n); }
    const md = maxDur(stack.id);
    if (md && stack.d < md) {
      const bar = document.createElement('i'), r = Math.max(0, stack.d / md);
      bar.style.width = Math.round(r * 100) + '%'; bar.style.background = r > .5 ? '#5fd35b' : r > .2 ? '#f2c14e' : '#e2493b';
      el.append(bar);
    }
    el.title = itemName(stack.id);
  }
  return el;
}

export function initUI(c) {
  ctx = c;
  document.addEventListener('pointermove', e => moveCursor(e.clientX, e.clientY));
  $('invClose').addEventListener('click', () => ctx.closeInventory());
  $('inv').addEventListener('contextmenu', e => e.preventDefault());
  $('inv').addEventListener('pointerdown', e => { if (e.target === $('inv')) ctx.closeInventory(); });
}

/* ---------- barra de abajo ---------- */
export function renderHotbar() {
  const bar = $('bar'), inv = ctx.inv;
  bar.textContent = '';
  for (let i = 0; i < 9; i++) {
    const el = slotEl(inv.slots[i], i === inv.sel ? 'on' : '');
    const k = document.createElement('span'); k.textContent = i + 1; el.append(k);
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ctx.select(i); });
    bar.append(el);
  }
}

/* ---------- vida, hambre, aire ---------- */
export function updateStats(p, survival, inv) {
  $('stats').hidden = !survival;
  if (!survival) return;
  const set = (id, v, max) => { $(id).style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; };
  set('hpFill', p.hp, 20); $('hpNum').textContent = Math.ceil(p.hp);
  set('foodFill', p.food, 20); $('foodNum').textContent = Math.ceil(p.food);
  $('airRow').hidden = p.breath >= 10;
  set('airFill', p.breath, 10);
  const a = inv.armor(); $('armorNum').hidden = !a; $('armorNum').textContent = 'Defensa ' + a;
  const w = inv.equip.espalda;
  $('wingNum').hidden = !w; if (w) $('wingNum').textContent = (p.glide ? 'Planeando · ' : 'Alas · ') + Math.ceil(w.d / maxDur(w.id) * 100) + '%';
  $('stats').classList.toggle('low', p.hp <= 6);
}

/* ---------- ventana de inventario ---------- */
export const isOpen = () => !!view;
export function open(kind, key) {
  view = { kind, key }; craftN = kind === 'table' ? 3 : 2;
  $('inv').hidden = false;
  render();
  clearInterval(furnaceTimer);
  if (kind === 'furnace') furnaceTimer = setInterval(render, 250);
}
export function close() {
  if (!view) return;
  clearInterval(furnaceTimer);
  for (let i = 0; i < 9; i++) if (craft[i]) { giveBack(craft[i]); craft[i] = null; }
  if (cursor) { giveBack(cursor); cursor = null; }
  view = null; $('inv').hidden = true; $('cursorItem').hidden = true;
  renderHotbar();
}
function giveBack(s) { const left = ctx.inv.addStack(s); if (left > 0) ctx.drop({ id: s.id, n: left, d: s.d }); }

let lastX = 0, lastY = 0;
function moveCursor(x, y) {
  lastX = x; lastY = y;
  const c = $('cursorItem');
  if (!cursor) { c.hidden = true; return; }
  c.hidden = false; c.style.transform = `translate(${x - 20}px,${y - 20}px)`;
}
function showCursor() {
  const c = $('cursorItem'); c.textContent = '';
  if (cursor) c.append(slotEl(cursor));
  moveCursor(lastX, lastY);
}

/* contenedor = {get, set, accept} */
const arr = (a, i, accept) => ({ get: () => a[i], set: v => { a[i] = v; }, accept: accept || (() => true) });
const objKey = (o, k, accept) => ({ get: () => o[k], set: v => { o[k] = v; }, accept: accept || (() => true) });

function clickSlot(C, button, shift) {
  const s = C.get();
  if (shift && s) { quickMove(C, s); return; }
  if (button === 2) {
    if (!cursor && s) { const h = Math.ceil(s.n / 2); cursor = { ...s, n: h }; s.n -= h; if (s.n <= 0) C.set(null); }
    else if (cursor && C.accept(cursor)) {
      if (!s) { C.set({ ...cursor, n: 1 }); cursor.n--; }
      else if (s.id === cursor.id && s.n < maxStack(s.id)) { s.n++; cursor.n--; }
      if (cursor.n <= 0) cursor = null;
    }
  } else {
    if (!cursor && s) { cursor = s; C.set(null); }
    else if (cursor && !s) { if (C.accept(cursor)) { C.set(cursor); cursor = null; } }
    else if (cursor && s) {
      if (s.id === cursor.id && maxStack(s.id) > 1) {
        const k = Math.min(cursor.n, maxStack(s.id) - s.n); s.n += k; cursor.n -= k; if (cursor.n <= 0) cursor = null;
      } else if (C.accept(cursor)) { C.set(cursor); cursor = s; }
    }
  }
}
function quickMove(C, s) {
  const inv = ctx.inv;
  const it = ITEMS[s.id];
  // equipar con shift
  if (it && it.slot && C.inInv) { const k = it.slot; if (!inv.equip[k]) { inv.equip[k] = s; C.set(null); return; } }
  if (C.inInv && view && view.kind === 'chest') {      // del inventario al cofre
    const box = ctx.chests.get(view.key), ms = maxStack(s.id);
    let n = s.n;
    for (let i = 0; i < 27 && n > 0; i++) { const t = box[i]; if (t && t.id === s.id && t.n < ms) { const k = Math.min(n, ms - t.n); t.n += k; n -= k; } }
    for (let i = 0; i < 27 && n > 0; i++) if (!box[i]) { box[i] = { ...s, n }; n = 0; }
    if (n <= 0) C.set(null); else s.n = n;
    return;
  }
  if (C.inInv !== undefined && C.inInv) {
    // de la mochila a la barra y al revés
    const from = C.index, toHot = from >= 9;
    const range = toHot ? [0, 9] : [9, 36];
    let n = s.n; const ms = maxStack(s.id);
    for (let i = range[0]; i < range[1] && n > 0; i++) { const t = inv.slots[i]; if (t && t.id === s.id && t.n < ms) { const k = Math.min(n, ms - t.n); t.n += k; n -= k; } }
    for (let i = range[0]; i < range[1] && n > 0; i++) if (!inv.slots[i]) { inv.slots[i] = { ...s, n }; n = 0; }
    if (n <= 0) C.set(null); else s.n = n;
    return;
  }
  const left = inv.addStack(s);
  if (left <= 0) C.set(null); else s.n = left;
}

function takeResult(shift) {
  const n = craftN, grid = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = craft[y * 3 + x]; grid.push(s ? s.id : 0); }
  const R = matchRecipe(grid, n); if (!R) return;
  const consume = () => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * 3 + x; if (craft[i]) { craft[i].n--; if (craft[i].n <= 0) craft[i] = null; } } };
  if (shift) {
    let guard = 64;
    while (guard-- > 0) {
      const g2 = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = craft[y * 3 + x]; g2.push(s ? s.id : 0); }
      const R2 = matchRecipe(g2, n); if (!R2 || R2 !== R) break;
      const left = ctx.inv.add(R.out, R.n); consume();
      if (left > 0) { ctx.drop(newStack(R.out, left)); break; }
    }
    ctx.onCraft && ctx.onCraft(R.out);
    return;
  }
  if (!cursor) cursor = newStack(R.out, R.n);
  else if (cursor.id === R.out && cursor.n + R.n <= maxStack(R.out)) cursor.n += R.n;
  else return;
  consume();
  ctx.onCraft && ctx.onCraft(R.out);
}

/* conecta un casillero de la ventana con su contenedor */
function bind(el, C, after) {
  let timer = null, done = false;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    moveCursor(e.clientX, e.clientY);
    const s = C.get(); if (s) $('invTip').textContent = itemName(s.id);
    if (e.pointerType === 'mouse') { clickSlot(C, e.button, e.shiftKey); after && after(); render(); return; }
    // en pantalla táctil: tocar = agarrar/soltar todo, mantener apretado = de a uno
    done = false;
    timer = setTimeout(() => { done = true; clickSlot(C, 2, false); after && after(); render(); }, 380);
  });
  const up = () => { if (timer) { clearTimeout(timer); timer = null; if (!done) { clickSlot(C, 0, false); after && after(); render(); } } };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', () => { clearTimeout(timer); timer = null; });
}

function section(title) {
  const s = document.createElement('section'); const h = document.createElement('h3'); h.textContent = title; s.append(h); return s;
}

export function render() {
  if (!view) return;
  const inv = ctx.inv, top = $('invTop'), main = $('invMain'), hot = $('invHot');
  top.textContent = ''; main.textContent = ''; hot.textContent = '';
  const creative = view.kind === 'creative';
  $('invTitle').textContent = { inv: 'Inventario', table: 'Mesa de crafteo', furnace: 'Horno', creative: 'Bloques', chest: 'Cofre' }[view.kind];

  if (creative) {
    const s = section('Tocá un bloque para ponerlo en la barra');
    const grid = document.createElement('div'); grid.className = 'grid palette';
    for (const id of CREATIVE_LIST) {
      const el = slotEl(newStack(id, 1));
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        inv.slots[inv.sel] = newStack(id, maxStack(id));
        $('invTip').textContent = itemName(id) + ' → casillero ' + (inv.sel + 1);
        render(); renderHotbar();
      });
      grid.append(el);
    }
    s.append(grid); top.append(s);
  } else if (view.kind === 'chest') {
    const box = ctx.chests.get(view.key);
    const s = section('Cofre');
    const grid = document.createElement('div'); grid.className = 'grid g9';
    for (let i = 0; i < 27; i++) { const el = slotEl(box[i]); const C = arr(box, i); C.inChest = true; bind(el, C); grid.append(el); }
    s.append(grid);
    const help = document.createElement('p'); help.className = 'help'; help.style.maxWidth = 'none';
    help.textContent = ctx.isTouch ? 'Tocá para mover cosas entre el cofre y tu inventario.' : 'Shift + click pasa las cosas de un lado al otro.';
    s.append(help); top.append(s);
  } else if (view.kind === 'furnace') {
    const f = ctx.furnaces.get(view.key);
    const s = section('Horno');
    const wrap = document.createElement('div'); wrap.className = 'furnace';
    const col = document.createElement('div'); col.className = 'fcol';
    const a = slotEl(f.inp); bind(a, objKey(f, 'inp')); col.append(a);
    const flame = document.createElement('div'); flame.className = 'flame';
    const fl = document.createElement('i'); fl.style.height = (f.burnMax ? Math.max(0, f.burn / f.burnMax) * 100 : 0) + '%'; flame.append(fl); col.append(flame);
    const b = slotEl(f.fuel); bind(b, objKey(f, 'fuel', st => fuelOf(st.id) > 0)); col.append(b);
    const arrow = document.createElement('div'); arrow.className = 'arrow';
    const ar = document.createElement('i'); ar.style.width = Math.min(100, f.cook / SMELT_TIME * 100) + '%'; arrow.append(ar);
    const o = slotEl(f.out, 'big'); bind(o, objKey(f, 'out', () => false));
    wrap.append(col, arrow, o); s.append(wrap);
    const help = document.createElement('p'); help.className = 'help';
    help.textContent = 'Arriba lo que querés cocinar o fundir, abajo el combustible (carbón, madera, tablas o palos).';
    s.append(help); top.append(s);
  } else {
    const s = section(craftN === 3 ? 'Crafteo 3×3' : 'Crafteo');
    const wrap = document.createElement('div'); wrap.className = 'craft';
    const grid = document.createElement('div'); grid.className = 'grid g' + craftN;
    const ids = [];
    for (let y = 0; y < craftN; y++) for (let x = 0; x < craftN; x++) {
      const i = y * 3 + x; const el = slotEl(craft[i]); bind(el, arr(craft, i)); grid.append(el); ids.push(craft[i] ? craft[i].id : 0);
    }
    const R = matchRecipe(ids, craftN);
    const arrow = document.createElement('div'); arrow.className = 'arrow plain';
    const res = slotEl(R ? newStack(R.out, R.n) : null, 'big result');
    res.addEventListener('pointerdown', e => { e.preventDefault(); moveCursor(e.clientX, e.clientY); takeResult(e.shiftKey); if (R) $('invTip').textContent = itemName(R.out); render(); });
    wrap.append(grid, arrow, res); s.append(wrap);
    if (craftN === 2) { const p = document.createElement('p'); p.className = 'help'; p.textContent = 'Para recetas grandes usá una mesa de crafteo.'; s.append(p); }
    top.append(s);
    // equipo
    const e = section('Equipo');
    const eq = document.createElement('div'); eq.className = 'equip';
    for (const [k, label] of [['pecho', 'Pechera'], ['espalda', 'Espalda']]) {
      const box = document.createElement('label');
      const el = slotEl(inv.equip[k], 'eq');
      bind(el, objKey(inv.equip, k, st => ITEMS[st.id] && ITEMS[st.id].slot === k));
      const t = document.createElement('small'); t.textContent = label;
      box.append(el, t); eq.append(box);
    }
    e.append(eq);
    const tip = document.createElement('p'); tip.className = 'help';
    tip.textContent = 'Con alas en la espalda, saltá en el aire para planear.';
    e.append(tip);
    top.append(e);
  }
  // mochila y barra
  if (!creative) for (let i = 9; i < 36; i++) { const el = slotEl(inv.slots[i]); const C = arr(inv.slots, i); C.inInv = true; C.index = i; bind(el, C); main.append(el); }
  main.hidden = creative;
  for (let i = 0; i < 9; i++) {
    const el = slotEl(inv.slots[i], creative && i === inv.sel ? 'on' : '');
    if (creative) el.addEventListener('pointerdown', e => { e.preventDefault(); ctx.select(i); render(); });
    else { const C = arr(inv.slots, i); C.inInv = true; C.index = i; bind(el, C); }
    hot.append(el);
  }
  showCursor();
  renderHotbar();
}
