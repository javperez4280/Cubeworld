/* CubeWorld: arma la escena, maneja al jugador y une todo (mundo, mobs, inventario, en línea). */
import { B, I, BLOCKS, ITEMS, isBlock, itemName, maxStack, UNLOADED, maxDur } from './blocks.js';
import { World, makeMaterials, WH, SEA } from './world.js';
import { Mobs } from './mobs.js';
import { Inventory, Furnaces, Chests, newStack } from './inventory.js';
import { moveEnt, collides, inWater } from './physics.js';
import * as UI from './ui.js';
import * as NET from './net.js';
import { modeloPJ, getSkin, onSkinChange, renderPicker, PJ } from './skins.js';

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches;
if (isTouch) document.body.classList.add('touch');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DAY_LEN = 600;                                  // segundos que dura un día entero
const EYE = 1.62;
const SAVE_KEY = { survival: 'cw2_superv', creative: 'cw2_crea' };
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) {} };

/* ---------- escena ---------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x8ec5e8);
scene.background = skyColor;
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5a4a, .78));
const dirLight = new THREE.DirectionalLight(0xffffff, .5); dirLight.position.set(.5, 1, .3); scene.add(dirLight);
const mats = makeMaterials();

function discTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, inner); gr.addColorStop(.45, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
const sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex('#fff6c8', 'rgba(255,220,120,0)'), fog: false, depthWrite: false }));
sunSp.scale.set(70, 70, 1); scene.add(sunSp);
const moonSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex('#e8eef8', 'rgba(200,210,240,0)'), fog: false, depthWrite: false }));
moonSp.scale.set(44, 44, 1); scene.add(moonSp);
const clouds = new THREE.Group();
const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, fog: false, depthWrite: false });
for (let i = 0; i < 26; i++) {
  const c = new THREE.Mesh(new THREE.BoxGeometry(10 + Math.random() * 18, 3, 8 + Math.random() * 14), cloudMat);
  c.position.set(Math.random() * 400 - 200, WH + 18 + Math.random() * 8, Math.random() * 400 - 200); clouds.add(c);
}
scene.add(clouds);
const selBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)), new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: .7 }));
selBox.visible = false; scene.add(selBox);
const crack = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
crack.visible = false; scene.add(crack);

/* ---------- tu personaje (se ve en tercera persona) ---------- */
let me = null, meMats = [], meLightT = 0;
function buildMe() {
  if (me) scene.remove(me);
  me = new THREE.Group();
  const mod = modeloPJ(getSkin()); mod.scale.setScalar(1.25); me.add(mod);
  me.userData.cuerpo = mod.userData.cuerpo; me.userData.ph = 0;
  meMats = []; me.traverse(o => { if (o.isMesh && o.material.color) meMats.push([o.material, o.material.color.clone()]); });
  me.visible = false; scene.add(me);
}
buildMe();
onSkinChange(() => buildMe());
const VIEWS = ['Primera persona', 'Cámara desde atrás', 'Cámara de frente'];
let view = Math.max(0, Math.min(2, +lsGet('cw2_view') || 0));
function toggleView() {
  view = (view + 1) % 3;
  lsSet('cw2_view', String(view));
  toast(VIEWS[view]); syncHud();
}

/* ---------- estado ---------- */
const S = {
  mode: null, world: null, mobs: null, inv: new Inventory(), furn: new Furnaces(), chests: new Chests(), bow: null, sleeping: 0,
  seed: 0, time: .28, spawn: null, playing: false, paused: false, loading: false, loadT: 0,
  saveT: 0, hudT: 0, dayF: 1,
};
const P = {
  x: 0, y: 60, z: 0, vx: 0, vy: 0, vz: 0, hw: .3, h: 1.8, ground: false,
  hp: 20, food: 20, sat: 5, exh: 0, breath: 10, alive: true, peakY: null, invul: 0,
  fly: false, glide: false, regenT: 0, starveT: 0, drownT: 0, eatCd: 0, atkCd: 0, wingT: 0, placed: false,
};
let yaw = Math.PI * .75, pitch = -.15;

/* ---------- avisos ---------- */
let toastT;
function toast(t) { const n = $('name'); n.textContent = t; n.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { n.style.opacity = 0; }, 1600); }

/* ---------- entrada ---------- */
const keys = {};
let mouseL = false, mouseR = false, breakEdge = false, rTimer = 0;
let stick = { x: 0, y: 0 }, jumpHeld = false, downHeld = false, touchBreak = false;
let locked = false, lockFailed = false, releasing = false, lastJump = 0;

const survival = () => S.mode === 'survival';
const creativeLike = () => S.mode === 'creative' || S.mode === 'online';
const inGame = () => S.playing && !S.loading && S.world && S.mode !== 'menu';
const modal = () => S.sleeping > 0 || UI.isOpen() || !$('pause').hidden || !$('dead').hidden || !$('chatBox').hidden || !$('worlds').hidden;

function tryLock() {
  if (isTouch || lockFailed || !canvas.requestPointerLock || modal()) return;
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { lockFailed = true; }); } catch (e) { lockFailed = true; }
}
function releaseInput() {
  for (const k in keys) keys[k] = false;
  mouseL = mouseR = touchBreak = jumpHeld = downHeld = false;
  if (document.pointerLockElement) { releasing = true; document.exitPointerLock(); }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && releasing) { releasing = false; }
  else if (!locked && inGame() && !modal() && !isTouch) pause();
  $('hint').hidden = locked || !inGame() || isTouch || lockFailed || modal();
});
document.addEventListener('pointerlockerror', () => { lockFailed = true; $('hint').hidden = true; });

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (UI.isOpen()) { if (e.code === 'KeyE' || e.code === 'Escape') { e.preventDefault(); closeInventory(); } return; }
  if (!inGame()) return;
  if (NET.isOnline() && (e.code === 'KeyT' || e.code === 'Enter') && !modal()) { e.preventDefault(); NET.openChat(); return; }
  if (modal()) return;
  if (e.code === 'Space') { e.preventDefault(); if (!keys.Space) jumpPress(); }
  keys[e.code] = true;
  if (/^Digit[1-9]$/.test(e.code)) select(+e.code.slice(5) - 1);
  if (e.code === 'KeyE') { e.preventDefault(); openInventory(); }
  if (e.code === 'KeyQ') dropHeld(e.ctrlKey);
  if (e.code === 'KeyV' || e.code === 'F5') { e.preventDefault(); toggleView(); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseL = mouseR = false; });

function look(dx, dy, k) { yaw -= dx * k; pitch -= dy * k; pitch = Math.max(-1.55, Math.min(1.55, pitch)); }
let drag = null;
canvas.addEventListener('mousedown', e => {
  if (isTouch || !inGame() || modal()) return;
  if (locked || lockFailed) {
    if (e.button === 0) { mouseL = true; breakEdge = true; }
    if (e.button === 2) { mouseR = true; rTimer = .3; useAction(); }
    if (lockFailed) drag = { x: e.clientX, y: e.clientY, moved: 99 };
    return;
  }
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
});
addEventListener('mousemove', e => {
  // Chrome a veces manda un salto enorme justo al capturar el mouse: se ignora
  if (locked) { if (Math.abs(e.movementX) < 250 && Math.abs(e.movementY) < 250) look(e.movementX, e.movementY, .0024); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); look(dx, dy, .005); }
});
addEventListener('mouseup', e => {
  if (e.button === 0) mouseL = false;
  if (e.button === 2) mouseR = false;
  if (drag && drag.moved < 5 && !lockFailed) tryLock();
  drag = null;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); if (inGame() && !modal()) select((S.inv.sel + (e.deltaY > 0 ? 1 : -1) + 9) % 9); }, { passive: false });

/* táctil */
const stickEl = $('stick'), knob = $('knob');
let stickId = null;
stickEl.addEventListener('touchstart', e => { e.preventDefault(); stickId = e.changedTouches[0].identifier; moveStick(e.changedTouches[0]); }, { passive: false });
function moveStick(t) {
  const r = stickEl.getBoundingClientRect(); let dx = t.clientX - (r.left + 60), dy = t.clientY - (r.top + 60);
  const l = Math.hypot(dx, dy), m = 46; if (l > m) { dx *= m / l; dy *= m / l; }
  knob.style.transform = `translate(${dx}px,${dy}px)`; stick = { x: dx / m, y: dy / m };
}
const lookTouches = {};
canvas.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) lookTouches[t.identifier] = { x: t.clientX, y: t.clientY }; }, { passive: false });
addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === stickId) { moveStick(t); continue; }
    const L = lookTouches[t.identifier];
    if (L) { look(t.clientX - L.x, t.clientY - L.y, .006); L.x = t.clientX; L.y = t.clientY; }
  }
}, { passive: false });
function endTouch(e) { for (const t of e.changedTouches) { if (t.identifier === stickId) { stickId = null; stick = { x: 0, y: 0 }; knob.style.transform = ''; } delete lookTouches[t.identifier]; } }
addEventListener('touchend', endTouch); addEventListener('touchcancel', endTouch);
function holdBtn(id, on, off) {
  const b = $(id);
  b.addEventListener('touchstart', e => { e.preventDefault(); b.classList.add('held'); on(); }, { passive: false });
  const up = () => { b.classList.remove('held'); off && off(); };
  b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
}
holdBtn('bJump', () => { jumpPress(); jumpHeld = true; }, () => { jumpHeld = false; });
holdBtn('bDown', () => { downHeld = true; }, () => { downHeld = false; });
holdBtn('bBreak', () => { touchBreak = true; breakEdge = true; }, () => { touchBreak = false; });
holdBtn('bPlace', () => { rTimer = .35; mouseR = true; useAction(); }, () => { mouseR = false; });
$('bInv').addEventListener('click', () => openInventory());
$('bPause').addEventListener('click', () => pause());
$('bView').addEventListener('click', () => { if (inGame()) toggleView(); });

/* ---------- pantalla completa ---------- */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsOK = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
async function toggleFull() {
  try {
    if (fsEl()) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const el = document.documentElement;
    await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
    if (isTouch && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  } catch (e) { toast('Este navegador no deja usar pantalla completa'); }
}
function fullLabels() {
  const t = fsEl() ? 'Salir de pantalla completa' : 'Pantalla completa';
  for (const id of ['pFull', 'sFull']) $(id).textContent = t;
  $('bFull').textContent = fsEl() ? 'Achicar' : 'Agrandar';         // corto, para que entre arriba en el celu
}
for (const id of ['bFull', 'pFull', 'sFull']) $(id).addEventListener('click', () => { toggleFull(); });
document.addEventListener('fullscreenchange', () => { fullLabels(); resize(); });
document.addEventListener('webkitfullscreenchange', () => { fullLabels(); resize(); });
$('pFull').hidden = $('sFull').hidden = !fsOK;

function jumpPress() {
  const now = performance.now();
  if (creativeLike() && now - lastJump < 300) { P.fly = !P.fly; P.vy = 0; toast(P.fly ? 'Volando' : 'Caminando'); lastJump = 0; syncHud(); return; }
  lastJump = now;
  if (survival() && !P.ground && !inWater(S.world, P.x, P.y + .4, P.z)) {
    if (P.glide) { P.glide = false; toast('Dejaste de planear'); }
    else if (S.inv.equip.espalda) { P.glide = true; P.peakY = null; toast('Planeando'); }
    else if (!S.inv.equip.espalda && P.vy < -6) toast('Sin alas no se puede planear');
  }
}

/* ---------- barra y selección ---------- */
function select(i) {
  S.inv.sel = i; UI.renderHotbar();
  const s = S.inv.held; toast(s ? itemName(s.id) : 'Mano vacía');
}

/* ---------- ventana de inventario ---------- */
function openInventory(kind, key) {
  if (!inGame() || modal()) return;
  releaseInput();
  UI.open(kind || (creativeLike() ? 'creative' : 'inv'), key);
  syncHud();
}
function closeInventory() { UI.close(); syncHud(); tryLock(); }

/* ---------- pausa ---------- */
function pause() {
  if (!inGame()) return;
  releaseInput();
  if (UI.isOpen()) UI.close();
  S.paused = true;
  $('pause').hidden = false;
  $('pWorlds').hidden = S.mode === 'online';
  $('pQuit').textContent = S.mode === 'online' ? 'Salir de la partida' : 'Guardar y salir al menú';
  $('pMsg').textContent = S.mode === 'online' ? 'La partida sigue mientras tanto.' : (saveLocal() ? 'Guardado en este dispositivo.' : 'No se pudo guardar en este dispositivo (memoria llena o modo privado).');
  $('pDist').value = String(S.world.renderDist);
  syncHud();
}
function resume() { $('pause').hidden = true; S.paused = false; syncHud(); tryLock(); }
$('pResume').addEventListener('click', resume);
$('pDist').addEventListener('change', e => { const r = +e.target.value; S.world.setRenderDist(r); lsSet('cw2_dist', String(r)); updateFog(); });
$('pQuit').addEventListener('click', () => {
  $('pause').hidden = true; S.paused = false;
  if (S.mode === 'online') { NET.leavePartida(); return; }
  saveLocal(); toMenu();
});

/* ---------- vida ---------- */
function hurtFlash() { const h = $('hurt'); h.style.transition = 'none'; h.style.opacity = 1; requestAnimationFrame(() => { h.style.transition = 'opacity .5s'; h.style.opacity = 0; }); }
function damagePlayer(dmg, fx, fz, why) {
  if (!survival() || !P.alive || P.invul > 0) return;
  const armor = S.inv.armor();
  dmg *= 1 - Math.min(.4, armor * .045);
  P.hp -= dmg; P.invul = .5; hurtFlash();
  if (armor) S.inv.wear(S.inv.equip.pecho, v => { S.inv.equip.pecho = v; if (!v) toast('Se rompió tu pechera'); }, 1);
  if (fx !== undefined) { const dx = P.x - fx, dz = P.z - fz, l = Math.hypot(dx, dz) || 1; P.vx += dx / l * 7; P.vz += dz / l * 7; P.vy = Math.max(P.vy, 5); P.kb = .25; }
  if (P.hp <= 0) die(why);
}
function die(why) {
  if (UI.isOpen()) UI.close();                       // lo que estaba en la mesa vuelve al inventario y cae con lo demás
  $('pause').hidden = true; $('worlds').hidden = true; $('chatBox').hidden = true;
  P.alive = false; P.hp = 0; P.glide = false;
  for (const s of S.inv.all()) S.mobs.drop(s.id, s.n, s.d, P.x, P.y + 1, P.z, (Math.random() - .5) * 5, 4, (Math.random() - .5) * 5);
  S.inv.empty(); UI.renderHotbar();
  releaseInput();
  $('deadWhy').textContent = {
    Zombi: 'Te atrapó un zombi.', 'Araña': 'Te picó una araña.', caida: 'Te caíste de muy alto.', cactus: 'Te pinchaste con un cactus.', hambre: 'Te moriste de hambre.',
    ahogo: 'Te quedaste sin aire bajo el agua.', vacio: 'Te caíste del mundo.', choque: 'Chocaste planeando.',
  }[why] || 'Perdiste toda la vida.';
  $('dead').hidden = false; syncHud();
}
$('respawn').addEventListener('click', () => {
  $('dead').hidden = true;
  Object.assign(P, { hp: 20, food: 20, sat: 5, exh: 0, breath: 10, alive: true, vx: 0, vy: 0, vz: 0, peakY: null, invul: 2, fly: false, glide: false });
  P.x = S.spawn.x; P.y = S.spawn.y; P.z = S.spawn.z;
  P.placed = false;
  syncHud(); tryLock();
});

/* ---------- mirar y apuntar ---------- */
const eye = () => ({ x: P.x, y: P.y + EYE, z: P.z });
function lookDir() { const cp = Math.cos(pitch); return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp }; }
function raycast(maxD) {
  const o = eye(), d = lookDir(), W = S.world;
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
  let tx = d.x ? (sx > 0 ? x + 1 - o.x : o.x - x) * tdx : Infinity;
  let ty = d.y ? (sy > 0 ? y + 1 - o.y : o.y - y) * tdy : Infinity;
  let tz = d.z ? (sz > 0 ? z + 1 - o.z : o.z - z) * tdz : Infinity;
  let px = x, py = y, pz = z, t = 0;
  for (let i = 0; i < 80 && t <= maxD; i++) {
    const b = W.get(x, y, z);
    if (b && b !== B.WATER && b !== UNLOADED) return { x, y, z, px, py, pz, b, t };
    px = x; py = y; pz = z;
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; } else if (ty < tz) { y += sy; t = ty; ty += tdy; } else { z += sz; t = tz; tz += tdz; }
  }
  return null;
}
const reach = () => creativeLike() ? 7 : 5;
const atkReach = () => reach() + ((S.inv.held && ITEMS[S.inv.held.id] && ITEMS[S.inv.held.id].reach) || 0);   // la lanza llega más lejos
const isDoor = b => b === B.DOOR || b === B.DOOR_OPEN;

/* ---------- romper ---------- */
let brk = { key: '', prog: 0, repeat: 0 };
function breakInfo(b) {
  const def = BLOCKS[b], s = S.inv.held, tool = s && ITEMS[s.id] ? ITEMS[s.id].tool : null;
  if (def.hard < 0) return { time: Infinity, harvest: false };
  const right = tool && def.tool === tool.type;
  const harvest = !def.tier || (right && tool.tier >= def.tier);
  let speed = right ? tool.speed : 1;
  if (b === B.LEAVES && tool && (tool.type === 'espada' || tool.type === 'hacha')) speed = 4;
  if (inWater(S.world, P.x, P.y + EYE, P.z)) speed /= 3;
  if (!P.ground && !P.fly) speed /= 2;
  return { time: Math.max(.05, def.hard * (harvest ? 1.5 : 5) / speed), harvest };
}
function breakBlock(h) {
  const W = S.world, def = BLOCKS[h.b];
  const wet = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].some(([a, b, c]) => W.get(h.x + a, h.y + b, h.z + c) === B.WATER);
  W.set(h.x, h.y, h.z, wet ? B.WATER : 0);
  const key = h.x + ',' + h.y + ',' + h.z;
  const spill = list => { for (const s of list) S.mobs && S.mobs.drop(s.id, s.n, s.d, h.x + .5, h.y + .5, h.z + .5); };
  if (h.b === B.FURNACE) spill(S.furn.remove(key));
  if (h.b === B.CHEST) spill(S.chests.remove(key));
  if (isDoor(h.b)) for (const dy of [1, -1]) if (isDoor(W.get(h.x, h.y + dy, h.z))) W.set(h.x, h.y + dy, h.z, 0);   // la otra mitad
  const above = W.get(h.x, h.y + 1, h.z);
  if (above === B.TORCH) { W.set(h.x, h.y + 1, h.z, 0); if (survival()) S.mobs.drop(B.TORCH, 1, undefined, h.x + .5, h.y + 1.3, h.z + .5); }
  if (!survival()) return;
  const info = breakInfo(h.b);
  if (info.harvest) {
    let drop = def.drop;
    if (drop === 'hojas') { const r = Math.random(); drop = r < .05 && h.b === B.LEAVES ? I.APPLE : r < .15 ? I.STICK : 0; }
    if (drop === 'grava') drop = Math.random() < .3 ? I.FLINT : B.GRAVEL;
    if (drop) S.mobs.drop(drop, 1, undefined, h.x + .5, h.y + .4, h.z + .5);
  } else if (def.tier) toast('Necesitás un pico ' + ['', 'de madera', 'de piedra', 'de hierro'][def.tier] + ' o mejor');
  const s = S.inv.held, tool = s && ITEMS[s.id] && ITEMS[s.id].tool;
  if (tool && def.hard > 0) { if (S.inv.wearHeld(tool.type === 'espada' ? 2 : 1)) toast('Se rompió tu herramienta'); UI.renderHotbar(); }
  P.exh += .02;
}

/* ---------- pegar ---------- */
function attack(m) {
  const s = S.inv.held, tool = s && ITEMS[s.id] && ITEMS[s.id].tool;
  const dmg = tool ? tool.dmg : 1;
  S.mobs.hit(m, dmg, P.x, P.z);
  P.atkCd = tool && tool.type === 'espada' ? .4 : .55;
  P.exh += .1;
  if (tool && survival()) { if (S.inv.wearHeld(tool.type === 'espada' ? 1 : 2)) toast('Se rompió tu herramienta'); UI.renderHotbar(); }
}

/* ---------- usar (click derecho / botón Usar) ---------- */
function useAction() {
  if (!inGame() || modal() || !P.alive) return;
  const h = raycast(reach());
  if (h && h.b === B.TABLE) { openInventory('table'); return; }
  if (h && h.b === B.FURNACE) { openInventory('furnace', h.x + ',' + h.y + ',' + h.z); return; }
  if (h && h.b === B.CHEST) { openInventory('chest', h.x + ',' + h.y + ',' + h.z); return; }
  if (h && h.b === B.BED) { trySleep(h); return; }
  if (h && isDoor(h.b)) { toggleDoor(h); return; }
  const s = S.inv.held; if (!s) return;
  const it = ITEMS[s.id];
  if (it && it.bow) {                                 // arco: se carga mientras mantenés apretado
    if (S.bow) return;
    if (survival() && !S.inv.count(I.ARROW)) { toast('No tenés flechas'); return; }
    S.bow = { t: 0 }; return;
  }
  if (it && it.food) {
    if (!survival()) return;
    if (P.food >= 20 && !it.heal) { toast('No tenés hambre'); return; }
    if (P.eatCd > 0) return;
    P.food = Math.min(20, P.food + it.food); P.sat = Math.min(P.food, P.sat + it.food * .6);
    if (it.heal) P.hp = Math.min(20, P.hp + it.heal);
    toast('Comiste ' + itemName(s.id).toLowerCase()); S.inv.consumeHeld(); P.eatCd = .7; UI.renderHotbar(); return;
  }
  if (it && it.slot) {
    const k = it.slot, old = S.inv.equip[k];
    S.inv.equip[k] = s; S.inv.slots[S.inv.sel] = old;
    toast('Te pusiste: ' + itemName(s.id)); UI.renderHotbar(); return;
  }
  if (!isBlock(s.id) || !h) return;
  const W = S.world, { px: x, py: y, pz: z } = h;
  const cur = W.get(x, y, z);
  if (cur !== 0 && cur !== B.WATER) return;
  if ((s.id === B.TORCH || s.id === B.LANTERN) && (cur === B.WATER || !BLOCKS[h.b].solid)) return;
  if (s.id === B.DOOR && W.get(x, y + 1, z) !== 0) { toast('La puerta necesita dos bloques de alto'); return; }
  if (s.id === B.WATER && !creativeLike()) return;
  if (BLOCKS[s.id].solid) {
    const top = s.id === B.DOOR ? 2 : 1;
    if (x < P.x + P.hw && x + 1 > P.x - P.hw && z < P.z + P.hw && z + 1 > P.z - P.hw && y < P.y + P.h && y + top > P.y) return;
    if (S.mobs) for (const m of S.mobs.list) if (x < m.x + m.hw && x + 1 > m.x - m.hw && z < m.z + m.hw && z + 1 > m.z - m.hw && y < m.y + m.h && y + top > m.y) return;
  }
  W.set(x, y, z, s.id);
  if (s.id === B.DOOR) W.set(x, y + 1, z, B.DOOR);
  if (s.id === B.BED && survival()) toast('Tocá la cama de noche para dormir');
  if (survival()) { S.inv.consumeHeld(); UI.renderHotbar(); }
}

/* ---------- puerta ---------- */
function toggleDoor(h) {
  const W = S.world, open = h.b === B.DOOR, nb = open ? B.DOOR_OPEN : B.DOOR;
  let y0 = h.y; if (isDoor(W.get(h.x, h.y - 1, h.z))) y0 = h.y - 1;
  if (!open) {                                       // no cerrar encima de alguien
    const x = h.x, z = h.z;
    if (x < P.x + P.hw && x + 1 > P.x - P.hw && z < P.z + P.hw && z + 1 > P.z - P.hw && y0 < P.y + P.h && y0 + 2 > P.y) return;
  }
  for (let y = y0; y <= y0 + 1; y++) if (isDoor(W.get(h.x, y, h.z))) W.set(h.x, y, h.z, nb);
}

/* ---------- dormir: solo de noche y sin monstruos cerca ---------- */
function trySleep(h) {
  if (S.mode === 'online') { toast('En línea no se puede dormir'); return; }
  S.spawn = { x: h.x + .5, y: h.y + .6, z: h.z + .5 };
  if (S.dayF > .4) { toast('Solo podés dormir de noche. Guardé tu cama para reaparecer acá.'); return; }
  const near = S.mobs && S.mobs.list.some(m => !m.dead && !m.T.passive && Math.hypot(m.x - P.x, m.z - P.z) < 10 && Math.abs(m.y - P.y) < 6);
  if (near) { toast('No podés dormir: hay monstruos cerca'); return; }
  releaseInput();
  S.sleeping = 2.2; $('sleep').style.opacity = 1; syncHud();
}
function wakeUp() {
  S.sleeping = 0; $('sleep').style.opacity = 0;
  S.time = Math.floor(S.time) + 1.01;               // a la mañana siguiente
  if (S.mobs) for (const m of S.mobs.list) if (!m.T.passive && m.y >= S.world.topY(Math.floor(m.x), Math.floor(m.z))) { scene.remove(m.g); m.remove = true; }
  S.mobs && (S.mobs.list = S.mobs.list.filter(m => !m.remove));
  P.food = Math.max(0, P.food - 1);
  toast('Buen día · Día ' + (Math.floor(S.time) + 1)); saveLocal(); syncHud(); tryLock();
}

/* ---------- arco: soltás y sale la flecha ---------- */
function bowTick(dt) {
  if (!S.bow) { $('cross').style.transform = ''; return; }
  const held = S.inv.held;
  if (!held || !ITEMS[held.id] || !ITEMS[held.id].bow || !P.alive || modal()) { S.bow = null; return; }
  if (mouseR) { S.bow.t += dt; $('cross').style.transform = `scale(${1 + Math.min(1, S.bow.t) * .8})`; return; }
  const power = Math.min(1, S.bow.t); S.bow = null; $('cross').style.transform = '';
  if (power < .15 || !S.mobs) return;
  if (survival() && !S.inv.take(I.ARROW, 1)) { toast('No tenés flechas'); return; }
  const d = lookDir(), sp = 10 + power * 24, e = eye();
  S.mobs.shoot(e.x + d.x * .5, e.y + d.y * .5 - .1, e.z + d.z * .5, d.x * sp, d.y * sp, d.z * sp, Math.round((2 + power * 7) * 2) / 2);
  if (survival() && S.inv.wearHeld(1)) toast('Se rompió tu arco');
  UI.renderHotbar();
}
function dropHeld(all) {
  const s = S.inv.held; if (!s || !S.mobs) return;
  const n = all ? s.n : 1, d = lookDir();
  S.mobs.drop(s.id, n, s.d, P.x + d.x * .6, P.y + EYE - .3, P.z + d.z * .6, d.x * 5, 3 + d.y * 4, d.z * 5).age = -1;
  S.inv.consumeHeld(n); UI.renderHotbar();
}

function interact(dt) {
  const showSel = inGame() && !modal() && P.alive;
  const h = showSel ? raycast(reach()) : null;
  const mob = showSel && S.mobs ? S.mobs.rayHit(eye(), lookDir(), atkReach()) : null;
  const target = mob && (!h || mob.t < h.t) ? mob : null;
  selBox.visible = !!h && !target;
  if (h) selBox.position.set(h.x + .5, h.y + .5, h.z + .5);
  P.atkCd -= dt; P.eatCd -= dt;
  const want = (mouseL || touchBreak) && showSel;
  // mantener apretado "usar": poner bloques seguidos
  bowTick(dt);
  if (mouseR && showSel && !S.bow) { rTimer -= dt; if (rTimer <= 0) { rTimer = .22; useAction(); } }
  if (want && target) { if (P.atkCd <= 0) attack(target.mob); brk.prog = 0; }
  else if (want && h) {
    if (creativeLike()) {
      brk.repeat -= dt;
      if (breakEdge || brk.repeat <= 0) { breakBlock(h); brk.repeat = .22; }
    } else {
      const key = h.x + ',' + h.y + ',' + h.z;
      if (key !== brk.key) { brk.key = key; brk.prog = 0; }
      const info = breakInfo(h.b);
      brk.prog += dt / info.time;
      if (brk.prog >= 1) { breakBlock(h); brk.prog = 0; brk.key = ''; }
    }
  } else { brk.prog = 0; brk.key = ''; brk.repeat = 0; }
  breakEdge = false;
  crack.visible = brk.prog > 0 && !!h;
  if (crack.visible) { crack.position.copy(selBox.position); crack.material.opacity = Math.min(.6, brk.prog * .65); }
}

/* ---------- moverse ---------- */
function stepPlayer(dt) {
  const W = S.world;
  if (P.invul > 0) P.invul -= dt;
  if (P.kb > 0) P.kb -= dt;
  let fx = 0, fz = 0;
  if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1;
  if (keys.KeyA || keys.ArrowLeft) fx -= 1; if (keys.KeyD || keys.ArrowRight) fx += 1;
  fx += stick.x; fz += stick.y;
  const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; }
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const ix = fx * c + fz * s, iz = -fx * s + fz * c;
  const shift = keys.ShiftLeft || keys.ShiftRight;
  const sprint = (shift || keys.ControlLeft || (isTouch && Math.hypot(stick.x, stick.y) > .95)) && (!survival() || P.food > 6);
  const jump = keys.Space || jumpHeld;
  const wet = inWater(W, P.x, P.y + .4, P.z);
  const ox = P.x, oz = P.z;

  if (P.fly) {
    const sp = sprint && !shift ? 16 : 10;
    P.vx += (ix * sp - P.vx) * Math.min(1, dt * 10); P.vz += (iz * sp - P.vz) * Math.min(1, dt * 10);
    P.vy = jump ? 8 : (shift || downHeld ? -8 : 0);
    moveEnt(W, P, dt);
    if (P.ground && (shift || downHeld)) P.fly = false;
  } else if (P.glide) {
    const d = lookDir();
    let sp = Math.hypot(P.vx, P.vy, P.vz);
    sp = Math.max(0, Math.min(26, sp + (-d.y * 11 - .9) * dt));
    const k = Math.min(1, dt * 3);
    P.vx += (d.x * sp - P.vx) * k; P.vz += (d.z * sp - P.vz) * k;
    P.vy += ((d.y * sp - 1.5) - P.vy) * k;
    if (sp < 3) P.vy -= 12 * dt;
    moveEnt(W, P, dt);
    if (P.hitWall && P.hitSpeed > 9) damagePlayer((P.hitSpeed - 9) * 1.3, undefined, undefined, 'choque');
    P.wingT += dt;
    if (P.wingT >= 1) { P.wingT = 0; S.inv.wear(S.inv.equip.espalda, v => { S.inv.equip.espalda = v; if (!v) { P.glide = false; toast('Se rompieron tus alas'); } }, 1); }
    if (P.ground || wet) { P.glide = false; P.peakY = null; }
  } else {
    const sp = wet ? 2.6 : sprint ? 5.7 : 4.3;
    const under = W.get(Math.floor(P.x), Math.floor(P.y - .05), Math.floor(P.z));
    const acc = P.kb > 0 ? 2 : (P.ground && BLOCKS[under] && BLOCKS[under].slippery ? 1.4 : (P.ground || wet ? 14 : 5));
    P.vx += (ix * sp - P.vx) * Math.min(1, dt * acc); P.vz += (iz * sp - P.vz) * Math.min(1, dt * acc);
    if (wet) {
      P.vy = jump ? Math.min(P.vy + 22 * dt, 3.4) : Math.max(P.vy - 10 * dt, -3);
      if (jump && P.hitWall) P.vy = 5;
    } else {
      if (jump && P.ground) { P.vy = 8.4; P.exh += .05; }
      if (isTouch && P.ground && P.hitWall && l > .3) P.vy = 8.4;          // salto automático en el celu
      P.vy = Math.max(P.vy - 25 * dt, -45);
    }
    moveEnt(W, P, dt);
  }
  // el cactus pincha
  if (survival() && P.invul <= 0) {
    outer: for (let bx = Math.floor(P.x - P.hw - .08); bx <= Math.floor(P.x + P.hw + .08); bx++)
      for (let by = Math.floor(P.y); by <= Math.floor(P.y + P.h); by++)
        for (let bz = Math.floor(P.z - P.hw - .08); bz <= Math.floor(P.z + P.hw + .08); bz++)
          if (W.get(bx, by, bz) === B.CACTUS) { damagePlayer(1, bx + .5, bz + .5, 'cactus'); break outer; }
  }
  // caída
  if (survival()) {
    if (wet || P.fly || P.glide) P.peakY = null;
    else if (!P.ground) P.peakY = P.peakY === null ? P.y : Math.max(P.peakY, P.y);
    else if (P.peakY !== null) {
      const fall = P.peakY - P.y; P.peakY = null;
      if (fall > 3.5) damagePlayer(Math.floor(fall - 3), undefined, undefined, 'caida');
    }
  }
  if (P.y < -16) { if (survival()) damagePlayer(4, undefined, undefined, 'vacio'); else { P.y = WH + 4; P.vy = 0; } }
  const moved = Math.hypot(P.x - ox, P.z - oz);
  P.exh += moved * (sprint ? .08 : .025);
}

/* ---------- hambre, vida y aire ---------- */
function stepSurvival(dt) {
  if (!survival() || !P.alive) return;
  P.exh += dt * .035;
  while (P.exh >= 4) { P.exh -= 4; if (P.sat > 0) P.sat = Math.max(0, P.sat - 1); else P.food = Math.max(0, P.food - 1); }
  if (P.food >= 17 && P.hp < 20) { P.regenT += dt; if (P.regenT >= 2.5) { P.regenT = 0; P.hp = Math.min(20, P.hp + 1); P.exh += 1.5; } } else P.regenT = 0;
  if (P.food <= 0) { P.starveT += dt; if (P.starveT >= 4) { P.starveT = 0; if (P.hp > 1) damagePlayer(1, undefined, undefined, 'hambre'); } }
  if (inWater(S.world, P.x, P.y + EYE, P.z)) {
    P.breath = Math.max(0, P.breath - dt);
    if (P.breath <= 0) { P.drownT += dt; if (P.drownT >= 1) { P.drownT = 0; P.invul = 0; damagePlayer(2, undefined, undefined, 'ahogo'); } }
  } else { P.breath = Math.min(10, P.breath + dt * 4); P.drownT = 0; }
}

/* ---------- cielo ---------- */
const DAY_SKY = new THREE.Color(0x8ec5e8), NIGHT_SKY = new THREE.Color(0x0a1024), DUSK = new THREE.Color(0xe8956a);
function updateSky() {
  const a = S.time * Math.PI * 2, sunH = Math.sin(a);
  S.dayF = Math.max(.14, Math.min(1, .5 + sunH * 1.25));
  const t = Math.max(0, Math.min(1, (sunH + .22) / .5));
  skyColor.copy(NIGHT_SKY).lerp(DAY_SKY, t * t * (3 - 2 * t));
  if (Math.abs(sunH) < .25) skyColor.lerp(DUSK, (1 - Math.abs(sunH) / .25) * .45);
  mats.uniforms.uDay.value = S.dayF;
  mats.uniforms.fogColor.value.copy(skyColor);
  const cp = camera.position, dir = new THREE.Vector3(Math.cos(a), sunH, .3).normalize();
  sunSp.position.copy(cp).addScaledVector(dir, 380); moonSp.position.copy(cp).addScaledVector(dir, -380);
  cloudMat.color.setScalar(.35 + .65 * S.dayF);
}
function updateFog() {
  const r = (S.world ? S.world.renderDist : 5) * 16;
  mats.uniforms.fogNear.value = r * .55; mats.uniforms.fogFar.value = r * .95;
}

/* ---------- HUD ---------- */
function syncHud() {
  const g = inGame(), busy = modal();
  $('bar').hidden = !g;
  $('cross').hidden = !g || busy || !P.alive || view === 2;
  $('stick').hidden = $('pad').hidden = !g || busy || !P.alive;
  $('bInv').hidden = $('bPause').hidden = $('bView').hidden = !g || busy;
  $('bFull').hidden = !g || busy || !fsOK || !isTouch;
  $('bDown').hidden = !P.fly;
  $('chatBtn').hidden = $('leave').hidden = !g || !NET.isOnline() || busy;
  $('hint').hidden = locked || !g || isTouch || lockFailed || busy;
  UI.updateStats(P, g && survival() && P.alive, S.inv);
  refreshHud();
}
function refreshHud() {
  const sub = $('brandSub'), code = $('brandCode');
  if (S.mode === 'online' && NET.onlineInfo()) {
    const n = NET.playerCount(), info = NET.onlineInfo();
    sub.textContent = '«' + info.nombre + '» · ' + n + (n === 1 ? ' jugador' : ' jugadores');
    code.hidden = false; code.textContent = 'Código ' + info.code;
  } else {
    code.hidden = true;
    const night = S.dayF < .35;
    sub.textContent = S.mode === 'survival' ? 'Supervivencia · Día ' + (Math.floor(S.time) + 1) + (night ? ' · Noche' : '')
      : S.mode === 'creative' ? 'Creativo' + (P.fly ? ' · Volando' : '') : 'Mundo de bloques';
  }
}

/* ---------- empezar, guardar, salir ---------- */
function pickRenderDist() { const v = +lsGet('cw2_dist'); return v >= 2 && v <= 10 ? v : (isTouch ? 4 : 6); }
function cleanupWorld() {
  if (S.mobs) S.mobs.clear();
  if (S.world) S.world.dispose();
  S.world = null; S.mobs = null; S.playing = false; S.loading = false;
}
function findSpawn(world) {
  for (let r = 0; r < 600; r += 8) for (let a = 0; a < (r ? 16 : 1); a++) {
    const x = Math.round(Math.cos(a / 16 * Math.PI * 2) * r), z = Math.round(Math.sin(a / 16 * Math.PI * 2) * r);
    const h = world.heightAt(x, z);
    if (h > SEA + 2 && h < WH - 20) return { x: x + .5, y: h + 1, z: z + .5 };
  }
  return { x: .5, y: SEA + 2, z: .5 };
}
function placeOnGround() {
  const W = S.world;
  for (let r = 0; r < 6; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const x = Math.floor(P.x) + dx, z = Math.floor(P.z) + dz;
    let y = WH - 1; while (y > 0 && !BLOCKS[W.get(x, y, z)]?.solid) y--;
    const g = W.get(x, y, z);
    if (g === B.LEAVES || W.get(x, y + 1, z) === B.WATER) continue;
    P.x = x + .5; P.z = z + .5; P.y = y + 1; P.vx = P.vy = P.vz = 0; return;
  }
  P.y = WH;
}
function startGame(mode, opts = {}) {
  cleanupWorld();
  S.mode = mode;
  const data = opts.data || null;
  S.seed = data ? data.seed : (opts.seed ?? ((Math.random() * 2e9) | 0));
  const W = new World(S.seed, scene, mats);
  W.setRenderDist(mode === 'menu' ? 4 : pickRenderDist());
  if (data && data.changes) W.importChanges(data.changes);
  if (opts.flat) W.importFlat(opts.flat);
  W.onChange = (x, y, z, b) => { if (S.mode === 'online') NET.sendBlock(x, y, z, b); };
  S.world = W; updateFog();
  S.mobs = mode === 'online' ? null : new Mobs(scene, W);
  S.inv.empty(); S.inv.sel = 0; S.furn.load([]); S.chests.load([]); S.bow = null; S.sleeping = 0;
  if (data) { S.inv.load(data.inv); S.furn.load(data.furn); S.chests.load(data.chests); }
  if (mode !== 'survival' && !S.inv.slots.some(Boolean)) [B.GRASS, B.DIRT, B.STONE, B.PLANKS, B.LOG, B.GLASS, B.BRICK, B.TORCH, B.LEAVES].forEach((b, i) => { S.inv.slots[i] = newStack(b, 64); });
  S.time = data ? data.time : (mode === 'online' ? .22 : .26);
  S.spawn = data && data.spawn ? data.spawn : findSpawn(W);
  Object.assign(P, { hp: 20, food: 20, sat: 5, exh: 0, breath: 10, alive: true, vx: 0, vy: 0, vz: 0, peakY: null, invul: 2, fly: false, glide: false, placed: false });
  if (data && data.player) {
    const q = data.player;
    Object.assign(P, { x: q.x, y: q.y, z: q.z, hp: q.hp ?? 20, food: q.food ?? 20, sat: q.sat ?? 5, fly: !!q.fly && mode !== 'survival', placed: true });
    yaw = q.yaw ?? yaw; pitch = q.pitch ?? 0;
    if (!(P.hp > 0)) P.hp = 20;
  } else { P.x = S.spawn.x; P.z = S.spawn.z; P.y = S.spawn.y; }
  S.paused = false; S.playing = false;
  if (mode === 'menu') { S.loading = false; S.playing = false; return; }
  S.loading = true; S.loadT = 0;
  $('loading').hidden = false; $('start').hidden = true;
  $('loadTip').textContent = mode === 'survival' ? 'Tip: juntá madera, hacé una mesa de crafteo y un pico antes de que caiga la noche.' : mode === 'creative' ? 'Tip: tocá dos veces Saltar para volar.' : 'Entrando a la partida…';
  UI.renderHotbar();
}
function finishLoading() {
  S.loading = false; S.playing = true;
  if (!P.placed) { placeOnGround(); P.placed = true; S.spawn = { x: P.x, y: P.y, z: P.z }; }
  $('loading').hidden = true;
  syncHud(); tryLock();
  toast(S.mode === 'survival' ? 'Supervivencia · Día ' + (Math.floor(S.time) + 1) : S.mode === 'creative' ? 'Modo creativo' : 'En línea');
}
function stateData() {
  return {
    v: 2, mode: S.mode, seed: S.seed, time: S.time, spawn: S.spawn,
    player: { x: P.x, y: P.y, z: P.z, yaw, pitch, hp: P.alive ? P.hp : 20, food: P.food, sat: P.sat, fly: P.fly },
    inv: S.inv.toJSON(), furn: S.furn.toJSON(), chests: S.chests.toJSON(), changes: S.world.exportChanges(),
  };
}
function saveLocal() {
  if (!S.world || S.loading || !SAVE_KEY[S.mode]) return false;
  return lsSet(SAVE_KEY[S.mode], JSON.stringify(stateData()));
}
function loadLocal(mode) { try { const d = JSON.parse(lsGet(SAVE_KEY[mode]) || 'null'); return d && d.v === 2 ? d : null; } catch (e) { return null; } }
function toMenu() {
  releaseInput();
  if (UI.isOpen()) UI.close();
  $('dead').hidden = true; $('pause').hidden = true;
  startGame('menu');
  P.x = S.spawn.x; P.z = S.spawn.z; P.y = S.spawn.y + 8;
  showStart();
  syncHud();
}
function showStart() {
  $('start').hidden = false; $('modes').hidden = false; $('modeChoice').hidden = true;
  renderPicker($('skinList'), $('skinName'));
  if (!S.world || S.mode !== 'menu') { startGame('menu'); P.y = S.spawn.y + 8; }
  syncHud();
}
addEventListener('visibilitychange', () => { if (document.hidden) saveLocal(); });
addEventListener('pagehide', () => saveLocal());

/* menú de inicio */
let choiceMode = null, confirmNew = false;
function chooseMode(mode) {
  const saved = loadLocal(mode);
  if (!saved) { startGame(mode); return; }
  choiceMode = mode; confirmNew = false;
  $('modes').hidden = true; $('modeChoice').hidden = false;
  $('mcText').textContent = (mode === 'survival' ? 'Tenés un mundo de supervivencia guardado' : 'Tenés un mundo creativo guardado') + (mode === 'survival' ? ' (día ' + (Math.floor(saved.time) + 1) + ').' : '.');
  $('mcNew').textContent = 'Mundo nuevo';
}
$('mSurv').addEventListener('click', () => chooseMode('survival'));
$('mCrea').addEventListener('click', () => chooseMode('creative'));
$('mcContinue').addEventListener('click', () => startGame(choiceMode, { data: loadLocal(choiceMode) }));
$('mcNew').addEventListener('click', () => {
  if (!confirmNew) { confirmNew = true; $('mcNew').textContent = 'Tocá de nuevo: se borra el mundo guardado'; return; }
  lsDel(SAVE_KEY[choiceMode]); startGame(choiceMode);
});
$('mcBack').addEventListener('click', () => { $('modes').hidden = false; $('modeChoice').hidden = true; });
$('playOnline').addEventListener('click', () => NET.openOnline());

/* ---------- mundos en la nube ---------- */
const wMsg = t => { $('wMsg').textContent = t; };
function openWorlds() { $('pause').hidden = true; $('worlds').hidden = false; wMsg('Cargando lista…'); refreshWorlds(); }
function closeWorlds() { $('worlds').hidden = true; $('pause').hidden = false; }
async function refreshWorlds() {
  const ul = $('wList');
  try {
    const r = await fetch('/api/mundos'); if (!r.ok) throw 0;
    const rows = await r.json(); ul.textContent = '';
    wMsg(rows.length ? 'Tocá un mundo para abrirlo.' : 'Todavía no hay mundos guardados.');
    for (const m of rows) {
      const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
      const n = document.createElement('span'); n.textContent = m.nombre;
      const d = document.createElement('small'); d.textContent = new Date(m.actualizado.replace(' ', 'T') + 'Z').toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
      b.append(n, d); b.addEventListener('click', () => loadWorld(m.nombre)); li.append(b); ul.append(li);
    }
  } catch (e) { wMsg('No se pudo conectar con el servidor.'); }
}
async function saveWorld() {
  const nombre = $('wName').value.trim();
  if (!nombre) { wMsg('Escribí un nombre para el mundo.'); $('wName').focus(); return; }
  wMsg('Guardando…');
  try {
    const r = await fetch('/api/mundos/' + encodeURIComponent(nombre), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ semilla: S.seed, estado: stateData() }) });
    if (!r.ok) throw r.status;
    wMsg('Guardado como «' + nombre + '».'); refreshWorlds();
  } catch (e) { wMsg(e === 413 ? 'El mundo es demasiado grande para guardarlo en la nube.' : 'No se pudo guardar. Revisá la conexión y probá de nuevo.'); }
}
async function loadWorld(nombre) {
  wMsg('Abriendo «' + nombre + '»…');
  try {
    const r = await fetch('/api/mundos/' + encodeURIComponent(nombre)); if (!r.ok) throw 0;
    const m = await r.json(), d = JSON.parse(m.datos);
    if (!d || d.v !== 2) { wMsg('Ese mundo es de la versión anterior de CubeWorld y no se puede abrir.'); return; }
    $('worlds').hidden = true; $('pause').hidden = true;
    startGame(d.mode === 'creative' ? 'creative' : 'survival', { data: d });
  } catch (e) { wMsg('No se pudo abrir ese mundo.'); }
}
$('pWorlds').addEventListener('click', openWorlds);
$('wClose').addEventListener('click', closeWorlds);
$('wSave').addEventListener('click', saveWorld);
$('wName').addEventListener('keydown', e => { if (e.key === 'Enter') saveWorld(); });

/* ---------- conexión con las otras partes ---------- */
UI.initUI({
  inv: S.inv, furnaces: S.furn, chests: S.chests, isTouch,
  drop: st => { if (S.mobs) S.mobs.drop(st.id, st.n, st.d, P.x, P.y + 1.2, P.z, -Math.sin(yaw) * 3, 3, -Math.cos(yaw) * 3).age = -1; },
  select: i => select(i),
  closeInventory: () => closeInventory(),
  onCraft: id => toast('Hiciste: ' + itemName(id)),
});
NET.initNet({
  scene, isTouch,
  startOnline: m => { $('online').hidden = true; startGame('online', { seed: m.seed, flat: m.cambios }); },
  stopOnline: () => { toMenu(); $('start').hidden = true; },
  remoteBlock: (x, y, z, b) => { if (S.world && S.mode === 'online') S.world.setRemote(x, y, z, b); },
  getPos: () => ({ x: P.x, y: P.y, z: P.z, yaw }),
  refreshHud: () => syncHud(),
  releaseInput: () => { releaseInput(); syncHud(); },
  tryLock: () => { syncHud(); tryLock(); },
  showStart: () => showStart(),
});

/* ---------- cámara: primera persona, desde atrás o de frente ---------- */
function placeCamera(bob, dt) {
  const ex = P.x, ey = P.y + EYE, ez = P.z;
  const third = view > 0 && inGame() && S.mode !== 'menu';
  if (me) {
    me.visible = third && P.alive;
    if (me.visible) {
      me.position.set(P.x, P.y, P.z); me.rotation.y = yaw;
      const mov = Math.hypot(P.vx, P.vz) > .4 && P.ground;
      me.userData.ph += dt * (mov ? 11 : 2.5);
      me.userData.cuerpo.position.y = Math.abs(Math.sin(me.userData.ph)) * (mov ? .09 : .025);
      meLightT -= dt;
      if (meLightT <= 0 && S.world) {
        meLightT = .25;
        const L = S.world.lightAt(P.x, P.y + .6, P.z, S.dayF);
        for (const [m, base] of meMats) m.color.copy(base).multiplyScalar(L);
      }
    }
  }
  if (!third) { camera.position.set(ex, ey + bob, ez); camera.rotation.set(pitch, yaw, 0); return; }
  // desde atrás: detrás de los ojos; de frente: delante del personaje, un poco más arriba y mirándolo
  let ox = ex, oy = ey, oz = ez, vx, vy, vz;
  if (view === 1) { const d = lookDir(); vx = -d.x; vy = -d.y; vz = -d.z; }
  else {
    oy = P.y + 1.1;
    const e = Math.max(-.25, Math.min(1.1, .3 - pitch));
    vx = -Math.sin(yaw) * Math.cos(e); vy = Math.sin(e); vz = -Math.cos(yaw) * Math.cos(e);
  }
  // se acerca si hay una pared en el medio
  let dist = view === 1 ? 4 : 3.6;
  for (let t = .3; t <= dist; t += .1) {
    const b = S.world.get(Math.floor(ox + vx * t), Math.floor(oy + vy * t), Math.floor(oz + vz * t));
    if (b && b !== B.WATER && BLOCKS[b] && (BLOCKS[b].opaque || b === UNLOADED)) { dist = Math.max(.3, t - .3); break; }
  }
  camera.position.set(ox + vx * dist, oy + vy * dist, oz + vz * dist);
  if (view === 1) camera.rotation.set(pitch, yaw, 0);
  else camera.lookAt(ox, oy, oz);
}

/* ---------- bucle ---------- */
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

const mobCtx = {
  player: P, survival: false, day: 1,
  damagePlayer: (dmg, x, z, why) => damagePlayer(dmg, x, z, why),
  pickup: it => { const left = S.inv.add(it.id, it.n, it.d); if (left < it.n) UI.renderHotbar(); return left; },
};
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const W = S.world;
  if (W) {
    if (S.loading) {
      W.update(P.x, P.z, 8, 6);
      S.loadT += dt;
      const need = W.offsets.filter(o => o[2] <= 9).length, have = W.chunks.size;
      $('loadBar').firstElementChild.style.width = Math.min(100, have / need * 100) + '%';
      if (W.readyAround(P.x, P.z) && S.loadT > .3) finishLoading();
    } else {
      if (S.sleeping > 0) { S.sleeping -= dt; if (S.sleeping <= 0) wakeUp(); }
      const active = S.playing && !(S.paused && S.mode !== 'online') && !(S.sleeping > 0);
      if (active && P.alive) stepPlayer(dt);
      if (active) stepSurvival(dt);
      W.update(P.x, P.z, isTouch ? 1 : 2, isTouch ? 1 : 2);
      mobCtx.survival = survival(); mobCtx.day = S.dayF;
      if ((active || S.mode === 'menu') && S.mobs) S.mobs.update(dt, mobCtx);
      if (active) S.furn.tick(dt);
      if (active && S.mode !== 'online') S.time += dt / DAY_LEN;
      if (S.mode !== 'menu') interact(dt);
      S.saveT += dt; if (S.saveT > 30) { S.saveT = 0; saveLocal(); }
    }
  }
  if (S.mode === 'menu') yaw += dt * .05;
  const bob = P.ground && Math.hypot(P.vx, P.vz) > .5 && !reduceMotion ? Math.sin(now / 95) * .04 : 0;
  placeCamera(bob, dt);
  updateSky();
  if (!reduceMotion) for (const c of clouds.children) {
    c.position.x += dt * .8;
    if (c.position.x - P.x > 200) c.position.x -= 400; if (c.position.x - P.x < -200) c.position.x += 400;
    if (c.position.z - P.z > 200) c.position.z -= 400; if (c.position.z - P.z < -200) c.position.z += 400;
  }
  NET.netTick(dt);
  S.hudT -= dt; if (S.hudT <= 0) { S.hudT = .15; UI.updateStats(P, inGame() && survival() && P.alive, S.inv); refreshHud(); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

resize();
toMenu();
requestAnimationFrame(frame);
window.__cw = { S, P, startGame, look: (y, p) => { yaw = y; pitch = p; }, openInventory };   // para probar desde la consola
