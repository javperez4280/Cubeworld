/* Modo en línea: cuentas de S Juegos, partidas, buscador de usuarios, chat y los demás jugadores. */
const $ = id => document.getElementById(id);
let ctx = null;
let online = false, net = null, netInfo = null, token = '', myName = '', lastSend = 0, lobbyTimer = null, ultimaLista = '';
const others = new Map();
function store(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
function load(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
token = load('cw_token'); myName = load('cw_name');

export const isOnline = () => online;
export const onlineInfo = () => netInfo;
export const playerCount = () => others.size + 1;

async function api(path, opt) {
  let r, d = {};
  try { r = await fetch(path, opt); } catch (e) { return { err: 'No se pudo conectar con el servidor. Revisá tu internet.', status: 0 }; }
  try { d = await r.json(); } catch (e) {}
  if (!r.ok && !d.err) d.err = 'No se pudo conectar con el servidor.';
  d.status = r.status;
  return d;
}
function show(view) {
  $('online').hidden = !view;
  $('vLogin').hidden = view !== 'login';
  $('vLobby').hidden = view !== 'lobby';
  clearInterval(lobbyTimer);
  if (view === 'lobby') { $('meName').textContent = myName; $('lobbyMsg').textContent = ''; ultimaLista = ''; pintarPjs(); refreshPartidas(); lobbyTimer = setInterval(refreshPartidas, 5000); }
  if (view === 'login') { $('uName').value = myName; $('loginMsg').textContent = ''; setTimeout(() => $(myName ? 'uPass' : 'uName').focus(), 50); }
}
export async function openOnline() {
  $('start').hidden = true;
  if (!token) { show('login'); return; }
  const d = await api('/api/yo?token=' + encodeURIComponent(token));
  if (d.ok) { myName = d.name; show('lobby'); } else { if (d.status === 401) { token = ''; store('cw_token', null); } show('login'); }
}
async function login(crear) {
  const name = $('uName').value.trim(), pass = $('uPass').value;
  if (name.length < 2) { $('loginMsg').textContent = 'El nombre tiene que tener al menos 2 letras.'; return; }
  if (pass.length < 4) { $('loginMsg').textContent = 'La contraseña tiene que tener al menos 4 caracteres.'; return; }
  $('loginMsg').textContent = crear ? 'Creando cuenta…' : 'Entrando…';
  const d = await api('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, pass, crear }) });
  if (!d.ok) { $('loginMsg').textContent = d.err; return; }
  token = d.token; myName = d.name; store('cw_token', token); store('cw_name', myName); $('uPass').value = '';
  show('lobby');
}
function li(title, sub, dotClass, btnText, onClick) {
  const el = document.createElement('li');
  const dot = document.createElement('span'); dot.className = 'dot ' + (dotClass || '');
  const info = document.createElement('div'); info.className = 'info';
  const b = document.createElement('b'); b.textContent = title;
  const s = document.createElement('small'); s.textContent = sub;
  info.append(b, s); el.append(dot, info);
  if (btnText) { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = btnText; bt.addEventListener('click', onClick); el.append(bt); }
  return el;
}
async function refreshPartidas() {
  const d = await api('/api/partidas');
  // sin cambios no se redibuja: así un toque en «Entrar» no se pierde porque la lista se renovó justo en ese momento
  const firma = JSON.stringify(d.err ? [d.err] : d.lista);
  if (firma === ultimaLista) return;
  ultimaLista = firma;
  const ul = $('pList');
  ul.textContent = '';
  if (d.err) { ul.append(li(d.err, '')); return; }
  if (!d.lista.length) { ul.append(li('No hay partidas todavía', 'Creá la primera.')); return; }
  for (const p of d.lista) {
    const lleno = p.jugadores >= p.max;
    const sub = 'Código ' + p.code + ' · Creada por ' + p.host + ' · ' + p.jugadores + '/' + p.max + ' jugadores' + (p.nombres.length ? ' · ' + p.nombres.slice(0, 4).join(', ') : '');
    ul.append(li(p.nombre, sub, p.jugadores ? 'on' : '', lleno ? 'Llena' : 'Entrar', () => { if (!lleno) joinPartida(p.code); }));
  }
}
async function crearPartida() {
  $('lobbyMsg').textContent = 'Creando…';
  const d = await api('/api/partidas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, nombre: $('newName').value }) });
  if (d.err) { $('lobbyMsg').textContent = d.err; if (String(d.err).includes('Sesión')) show('login'); return; }
  $('newName').value = ''; joinPartida(d.code);
}
const limpiarCodigo = v => String(v || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
async function entrarConCodigo() {
  const code = limpiarCodigo($('joinCode').value);
  if (code.length !== 4) { $('lobbyMsg').textContent = 'El código son 4 letras.'; return; }
  $('lobbyMsg').textContent = 'Buscando la partida ' + code + '…';
  const d = await api('/api/codigo/' + code);
  if (d.status === 404) { $('lobbyMsg').textContent = 'Esa partida no existe. Revisá el código.'; return; }
  if (!d.ok) { $('lobbyMsg').textContent = d.err; return; }
  $('joinCode').value = '';
  joinPartida(code);
}
// el WebSocket que no se abre no dice por qué: se averigua preguntando
async function porQueNoEntro(code) {
  const d = await api('/api/codigo/' + code);
  if (d.status === 404) return 'Esa partida no existe. Revisá el código.';
  if (!d.ok) return d.err;
  const y = await api('/api/yo?token=' + encodeURIComponent(token));
  if (y.status === 401) { token = ''; store('cw_token', null); show('login'); $('loginMsg').textContent = 'Tu sesión venció. Entrá de nuevo.'; return ''; }
  if (d.jugadores >= d.max) return 'La partida «' + d.nombre + '» está llena (' + d.jugadores + '/' + d.max + ').';
  return 'No pude entrar a la partida ' + code + '. Probá de nuevo.';
}
let searchT = null;
async function buscar() {
  const q = $('uSearch').value.trim(), ul = $('uList');
  if (!q) { ul.textContent = ''; $('searchMsg').textContent = ''; return; }
  const d = await api('/api/usuarios?q=' + encodeURIComponent(q));
  if (q !== $('uSearch').value.trim()) return;
  ul.textContent = '';
  if (d.err) { $('searchMsg').textContent = d.err; return; }
  $('searchMsg').textContent = d.lista.length ? '' : 'No hay usuarios con ese nombre.';
  for (const u of d.lista) {
    if (u.partida) ul.append(li(u.name, 'En la partida «' + u.partida.nombre + '»', 'on', u.name === myName ? null : 'Unirme', () => joinPartida(u.partida.code)));
    else if (u.bodrio) ul.append(li(u.name, 'Conectado en otro juego', 'away'));
    else ul.append(li(u.name, 'Desconectado', ''));
  }
}
function tab(t) {
  $('tabP').setAttribute('aria-pressed', t === 'p'); $('tabU').setAttribute('aria-pressed', t === 'u');
  $('pPartidas').hidden = t !== 'p'; $('pUsuarios').hidden = t !== 'u';
  if (t === 'u') setTimeout(() => $('uSearch').focus(), 50);
}

/* personajes (skins), en 3D y gratis para todos */
const PJ = {
  brasa: { name: 'Brasa', color: '#ff6a3d', dark: '#cc4520' }, chispa: { name: 'Chispa', color: '#ffb627', dark: '#d98a14' },
  vela: { name: 'Vela', color: '#9b6bff', dark: '#6f45d1' }, filo: { name: 'Filo', color: '#3fd0d8', dark: '#1f8f9c' },
  tosca: { name: 'Tosca', color: '#3fbf9f', dark: '#268a71' }, ronin: { name: 'Ronin', color: '#d1477f', dark: '#932f5c' }
};
const PJ_KEYS = ['brasa', 'chispa', 'vela', 'filo', 'tosca', 'ronin'];
let miPj = load('cw_pj'); if (!PJ[miPj]) miPj = 'brasa';
function modeloPJ(type) {
  const D = PJ[type] || PJ.brasa, root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const R = .45, cy = R + .05, top = cy + R;
  const add = (geo, color, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, M(color)); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; };
  add(new THREE.SphereGeometry(R, 28, 20), D.color, 0, cy, 0);
  add(new THREE.SphereGeometry(R * 1.012, 28, 10, 0, Math.PI * 2, Math.PI * .62, Math.PI * .38), D.dark, 0, cy, 0);
  const eyeY = cy + (type === 'vela' ? .02 : type === 'filo' ? .03 : .07);
  for (const s of [-1, 1]) {
    const w = add(new THREE.SphereGeometry(.1, 14, 10), '#ffffff', s * .15, eyeY, -R * .86); w.scale.set(1, 1.3, .55);
    add(new THREE.SphereGeometry(.048, 10, 8), '#2a1d2e', s * .15, eyeY - .01, -R * .93);
  }
  if (type === 'brasa') {
    add(new THREE.ConeGeometry(.14, .46, 14), '#ffd23f', 0, top + .13, 0);
    add(new THREE.ConeGeometry(.1, .3, 12), '#ffd23f', -.14, top + .02, 0, 0, 0, .4);
    add(new THREE.ConeGeometry(.1, .3, 12), '#ffd23f', .14, top + .02, 0, 0, 0, -.4);
  }
  if (type === 'chispa') {
    for (const s of [-1, 0, 1]) add(new THREE.ConeGeometry(.08, .32, 10), '#fff1a8', s * .16, top + .04 - Math.abs(s) * .05, 0, 0, 0, -s * .35);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(.15, .03, .03), '#2a1d2e', s * .14, eyeY + .17, -R * .86, 0, 0, s * .4);
  }
  if (type === 'vela') {
    add(new THREE.CylinderGeometry(.48, .48, .04, 24), '#4b2fa0', 0, top - .1, 0);
    add(new THREE.ConeGeometry(.32, .6, 20), '#4b2fa0', .02, top + .18, 0, 0, 0, -.12);
    add(new THREE.SphereGeometry(.065, 12, 10), '#ffd23f', .06, top + .48, 0);
  }
  if (type === 'filo') {
    const b = add(new THREE.CylinderGeometry(.418, .418, .13, 28, 1, true), '#1f5f7a', 0, cy + .2, 0); b.material.side = THREE.DoubleSide;
    add(new THREE.ConeGeometry(.06, .32, 8), '#1f5f7a', -.08, cy + .12, R * .95, -1.9, 0, .3);
    add(new THREE.ConeGeometry(.06, .28, 8), '#1f5f7a', .08, cy + .08, R * .95, -1.9, 0, -.4);
  }
  if (type === 'tosca') for (const s of [-1, 1]) add(new THREE.ConeGeometry(.085, .32, 12), '#fff7e6', s * .3, top - .06, 0, 0, 0, -s * .55);
  if (type === 'ronin') {
    add(new THREE.SphereGeometry(.15, 14, 12), '#932f5c', 0, top + .05, .06);
    add(new THREE.ConeGeometry(.06, .3, 10), '#932f5c', .12, top + .18, .06, 0, 0, -.7);
  }
  const sh = new THREE.Mesh(new THREE.CircleGeometry(.45, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .22, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = .02; root.add(sh);
  root.userData.cuerpo = g;
  return root;
}
let miniR = null; const miniCache = {};
function miniatura(type) {
  if (miniCache[type]) return miniCache[type];
  if (!miniR) {
    miniR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); miniR.setSize(112, 112, false);
    miniR.sc = new THREE.Scene(); miniR.sc.add(new THREE.HemisphereLight(0xffffff, 0x665544, .9));
    const l = new THREE.DirectionalLight(0xffffff, .6); l.position.set(-1, 2, -2); miniR.sc.add(l);
    miniR.cam = new THREE.PerspectiveCamera(32, 1, .1, 20); miniR.cam.position.set(.9, 1.25, -2.7); miniR.cam.lookAt(0, .62, 0);
  }
  const m = modeloPJ(type); miniR.sc.add(m); miniR.render(miniR.sc, miniR.cam); miniR.sc.remove(m);
  return miniCache[type] = miniR.domElement.toDataURL();
}
function pintarPjs() {
  const box = $('pjList'); box.textContent = '';
  for (const k of PJ_KEYS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pj'; b.title = PJ[k].name;
    const im = document.createElement('img'); im.alt = ''; im.src = miniatura(k);
    const n = document.createElement('span'); n.textContent = PJ[k].name;
    b.append(im, n); b.setAttribute('aria-pressed', k === miPj);
    b.addEventListener('click', () => { miPj = k; store('cw_pj', k); pintarPjs(); });
    box.append(b);
  }
  $('pjName').textContent = PJ[miPj].name;
}

/* jugadores de otros */
function cartel(n) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = 'bold 30px sans-serif'; const w = Math.min(250, g.measureText(n).width + 24);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect((256 - w) / 2, 10, w, 44); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 33);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  sp.scale.set(1.4, .35, 1); return sp;
}
function addOther(d) {
  if (others.has(d.name) || d.name === myName) return;
  const g = new THREE.Group();
  const pj = PJ[d.pj] ? d.pj : 'brasa';
  const mod = modeloPJ(pj); mod.scale.setScalar(1.25);
  const tag = cartel(d.name); tag.position.y = 2.1;
  g.add(mod, tag);
  g.position.set(d.x || 0, d.y || 0, d.z || 0);
  ctx.scene.add(g); others.set(d.name, { g, mod, cuerpo: mod.userData.cuerpo, ph: Math.random() * 6, yaw: d.yaw || 0, t: { x: d.x || 0, y: d.y || 0, z: d.z || 0, yaw: d.yaw || 0 } });
}
function removeOther(n) { const o = others.get(n); if (o) { ctx.scene.remove(o.g); others.delete(n); } }
function clearOthers() { for (const n of [...others.keys()]) removeOther(n); }

function chatLine(name, txt) {
  const el = document.createElement('div');
  if (name) { const b = document.createElement('b'); b.textContent = name + ': '; el.append(b); }
  el.append(document.createTextNode(txt));
  const log = $('chatLog'); log.append(el); while (log.children.length > 6) log.firstChild.remove();
  setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 700); }, 9000);
}
export function message(txt) { chatLine(null, txt); }
export function openChat() {
  if (!online) return;
  ctx.releaseInput();
  $('chatBox').hidden = false; $('chatIn').focus();
}
function closeChat() { $('chatBox').hidden = true; $('chatIn').value = ''; ctx.tryLock(); }
function sendNet(o) { if (net && net.readyState === 1) net.send(JSON.stringify(o)); }
export function sendBlock(x, y, z, b) { if (online) sendNet({ t: 'bloque', x, y, z, b }); }

function joinPartida(code) {
  if (net) { try { net.close(); } catch (e) {} }
  $('lobbyMsg').textContent = 'Entrando a la partida ' + code + '…';
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/partida/' + code + '?token=' + encodeURIComponent(token) + '&pj=' + encodeURIComponent(miPj));
  net = ws; let entro = false;
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.t === 'init') {
      entro = true; online = true; netInfo = m; myName = m.yo;
      show(null); clearOthers();
      ctx.startOnline(m);
      m.jugadores.forEach(addOther);
      ctx.refreshHud();
      chatLine(null, 'Entraste a «' + m.nombre + '». ' + (ctx.isTouch ? 'Tocá Chat para hablar.' : 'Apretá T para chatear.'));
    } else if (m.t === 'pos') {
      if (!others.has(m.name)) addOther(m);
      const o = others.get(m.name); if (o) o.t = m;
    } else if (m.t === 'bloque') ctx.remoteBlock(m.x, m.y, m.z, m.b);
    else if (m.t === 'entra') { const p = ctx.getPos(); addOther({ name: m.name, pj: m.pj, x: p.x, y: p.y, z: p.z }); ctx.refreshHud(); chatLine(null, m.name + ' entró a la partida.'); }
    else if (m.t === 'sale') { removeOther(m.name); ctx.refreshHud(); chatLine(null, m.name + ' salió de la partida.'); }
    else if (m.t === 'chat') chatLine(m.name, m.txt);
  };
  ws.onclose = ev => {
    if (net !== ws) return;
    net = null;
    const estaba = online; online = false; clearOthers();
    if (!entro) { porQueNoEntro(code).then(t => { if (t) $('lobbyMsg').textContent = t; }); return; }
    if (estaba) {
      ctx.stopOnline();
      show('lobby');
      $('lobbyMsg').textContent = ev.code === 4000 ? 'Entraste a esa partida desde otro lado.' : (ev.code === 1000 ? '' : 'Se cortó la conexión con la partida.');
    }
  };
}
export function leavePartida() {
  const ws = net; net = null; online = false;
  if (ws) { try { ws.close(1000); } catch (e) {} }
  clearOthers(); ctx.stopOnline(); show('lobby');
}
export function netTick(dt) {
  if (!online) return;
  const now = performance.now();
  if (now - lastSend > 100) { lastSend = now; const p = ctx.getPos(); sendNet({ t: 'pos', x: p.x, y: p.y, z: p.z, yaw: p.yaw }); }
  const k = Math.min(1, dt * 10);
  others.forEach(o => {
    const g = o.g, t = o.t;
    g.position.x += (t.x - g.position.x) * k; g.position.y += (t.y - g.position.y) * k; g.position.z += (t.z - g.position.z) * k;
    let dy = t.yaw - o.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); o.yaw += dy * k; o.mod.rotation.y = o.yaw;
    const mov = Math.hypot(t.x - g.position.x, t.z - g.position.z) > .03;
    o.ph += dt * (mov ? 11 : 2.5); o.cuerpo.position.y = Math.abs(Math.sin(o.ph)) * (mov ? .09 : .025);
  });
}

export function initNet(c) {
  ctx = c;
  $('doLogin').addEventListener('click', () => login(false));
  $('doCreate').addEventListener('click', () => login(true));
  $('uPass').addEventListener('keydown', e => { if (e.key === 'Enter') login(false); });
  $('uName').addEventListener('keydown', e => { if (e.key === 'Enter') $('uPass').focus(); });
  $('backStart1').addEventListener('click', () => { show(null); ctx.showStart(); });
  $('backStart2').addEventListener('click', () => { show(null); ctx.showStart(); });
  $('logout').addEventListener('click', () => { token = ''; store('cw_token', null); show('login'); });
  $('doNew').addEventListener('click', crearPartida);
  $('newName').addEventListener('keydown', e => { if (e.key === 'Enter') crearPartida(); });
  $('doJoin').addEventListener('click', entrarConCodigo);
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') entrarConCodigo(); });
  $('joinCode').addEventListener('input', e => { const v = limpiarCodigo(e.target.value); if (v !== e.target.value) e.target.value = v; });
  $('tabP').addEventListener('click', () => tab('p'));
  $('tabU').addEventListener('click', () => tab('u'));
  $('uSearch').addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(buscar, 250); });
  $('leave').addEventListener('click', leavePartida);
  $('chatBtn').addEventListener('click', openChat);
  $('chatIn').addEventListener('keydown', e => {
    if (e.key === 'Enter') { const t = $('chatIn').value.trim(); if (t) sendNet({ t: 'chat', txt: t }); closeChat(); }
    if (e.key === 'Escape') closeChat();
  });
}
