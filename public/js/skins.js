/* Personajes (skins): Brasa, Chispa, Vela, Filo, Tosca y Ronin, en 3D y gratis para todos. */
export const PJ = {
  brasa: { name: 'Brasa', color: '#ff6a3d', dark: '#cc4520' }, chispa: { name: 'Chispa', color: '#ffb627', dark: '#d98a14' },
  vela: { name: 'Vela', color: '#9b6bff', dark: '#6f45d1' }, filo: { name: 'Filo', color: '#3fd0d8', dark: '#1f8f9c' },
  tosca: { name: 'Tosca', color: '#3fbf9f', dark: '#268a71' }, ronin: { name: 'Ronin', color: '#d1477f', dark: '#932f5c' }
};
export const PJ_KEYS = ['brasa', 'chispa', 'vela', 'filo', 'tosca', 'ronin'];
function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
let miPj = lsGet('cw_pj'); if (!PJ[miPj]) miPj = 'brasa';
const listeners = [];
export const getSkin = () => miPj;
export function setSkin(k) { if (!PJ[k]) return; miPj = k; lsSet('cw_pj', k); listeners.forEach(f => f(k)); }
export const onSkinChange = f => listeners.push(f);
export function modeloPJ(type) {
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
/* grilla para elegir personaje; se usa en el menú de inicio y en el modo en línea */
export function renderPicker(box, label) {
  box.textContent = '';
  for (const k of PJ_KEYS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pj'; b.title = PJ[k].name;
    const im = document.createElement('img'); im.alt = ''; im.src = miniatura(k);
    const n = document.createElement('span'); n.textContent = PJ[k].name;
    b.append(im, n); b.setAttribute('aria-pressed', k === miPj);
    b.addEventListener('click', () => { setSkin(k); renderPicker(box, label); });
    box.append(b);
  }
  if (label) label.textContent = PJ[miPj].name;
}
