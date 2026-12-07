/* Mobs (animales y monstruos) con barra de vida, y los ítems que quedan tirados en el piso. */
import { B, I, iconTexture } from './blocks.js';
import { moveEnt, inWater } from './physics.js';
import { WH, isSolid } from './world.js';
const arrowGeo = new THREE.BoxGeometry(.06, .06, .7), arrowMat = new THREE.MeshLambertMaterial({ color: 0x8a6a40 });

const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));

/* ---------- tipos ---------- */
export const TYPES = {
  pollo:   { name: 'Pollo',   hp: 4,  hw: .22, h: .7,  speed: 1.2, passive: true, drops: () => [[I.FEATHER, ri(0, 2)], [I.CHICKEN, 1]] },
  cerdito: { name: 'Cerdito', hp: 10, hw: .42, h: .9,  speed: 1.3, passive: true, drops: () => [[I.PORK, ri(1, 3)]] },
  vaca:    { name: 'Vaca',    hp: 10, hw: .45, h: 1.3, speed: 1.2, passive: true, drops: () => [[I.BEEF, ri(1, 3)], [I.LEATHER, ri(0, 2)]] },
  oveja:   { name: 'Oveja',   hp: 8,  hw: .42, h: 1.2, speed: 1.2, passive: true, drops: () => [[B.WOOL, 1], [I.MUTTON, ri(1, 2)]] },
  zombi:   { name: 'Zombi',   hp: 20, hw: .3,  h: 1.85, speed: 2.4, dmg: 3, drops: () => Math.random() < .08 ? [[I.IRON, 1]] : [[I.STRING, ri(0, 1)]] },
  arana:   { name: 'Araña',   hp: 14, hw: .55, h: .8,  speed: 3.3, dmg: 2, climbs: true, drops: () => [[I.STRING, ri(0, 2)]] },
};
export const PASSIVE = ['pollo', 'cerdito', 'vaca', 'oveja'];

/* ---------- modelos de cajitas ---------- */
function part(g, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z); m.userData.base = new THREE.Color(color); g.add(m); return m;
}
function leg(g, w, h, d, color, x, y, z) {           // pata que gira desde arriba
  const p = new THREE.Group(); p.position.set(x, y, z); g.add(p);
  const m = part(p, w, h, d, color, 0, -h / 2, 0); return p;
}
function buildModel(type) {
  const g = new THREE.Group(), legs = [], arms = [];
  switch (type) {
    case 'pollo':
      part(g, .34, .34, .46, '#f2f2f2', 0, .42, 0);
      part(g, .24, .28, .22, '#f2f2f2', 0, .68, -.24);
      part(g, .1, .07, .12, '#f0a020', 0, .66, -.4);
      part(g, .07, .1, .05, '#d02424', 0, .58, -.36);
      part(g, .05, .05, .02, '#111', -.08, .72, -.36); part(g, .05, .05, .02, '#111', .08, .72, -.36);
      for (const s of [-1, 1]) legs.push(leg(g, .06, .26, .06, '#e0a020', s * .09, .26, 0));
      for (const s of [-1, 1]) part(g, .04, .22, .3, '#e6e6e6', s * .19, .44, .02);
      break;
    case 'cerdito':
      part(g, .62, .5, .86, '#f0a4ac', 0, .58, 0);
      part(g, .46, .44, .4, '#f0a4ac', 0, .66, -.56);
      part(g, .22, .14, .06, '#e07a88', 0, .6, -.78);
      part(g, .06, .06, .02, '#111', -.12, .74, -.77); part(g, .06, .06, .02, '#111', .12, .74, -.77);
      for (const [x, z] of [[-.2, -.28], [.2, -.28], [-.2, .28], [.2, .28]]) legs.push(leg(g, .18, .34, .18, '#e8949e', x, .34, z));
      break;
    case 'vaca':
      part(g, .78, .7, 1.1, '#4a3426', 0, .95, 0);
      part(g, .5, .32, .4, '#efefef', -.16, 1.18, .18); part(g, .3, .3, .3, '#efefef', .26, .9, -.26);
      part(g, .5, .48, .4, '#3a2a1e', 0, 1.08, -.72);
      part(g, .36, .2, .1, '#cbb8a6', 0, .96, -.94);
      for (const s of [-1, 1]) part(g, .08, .16, .08, '#e8e2d4', s * .22, 1.36, -.68);
      part(g, .07, .07, .02, '#111', -.14, 1.16, -.93); part(g, .07, .07, .02, '#111', .14, 1.16, -.93);
      for (const [x, z] of [[-.24, -.36], [.24, -.36], [-.24, .36], [.24, .36]]) legs.push(leg(g, .2, .6, .2, '#3a2a1e', x, .6, z));
      break;
    case 'oveja':
      part(g, .76, .66, 1.0, '#ececec', 0, .86, 0);
      part(g, .4, .4, .4, '#8a7a6e', 0, 1.0, -.62);
      part(g, .46, .2, .3, '#ececec', 0, 1.2, -.54);
      part(g, .07, .07, .02, '#111', -.11, 1.04, -.83); part(g, .07, .07, .02, '#111', .11, 1.04, -.83);
      for (const [x, z] of [[-.22, -.3], [.22, -.3], [-.22, .3], [.22, .3]]) legs.push(leg(g, .18, .55, .18, '#8a7a6e', x, .55, z));
      break;
    case 'zombi':
      part(g, .5, .72, .3, '#2f7f8a', 0, 1.1, 0);
      part(g, .48, .48, .48, '#5f9a4e', 0, 1.7, 0);
      part(g, .1, .08, .02, '#141414', -.11, 1.72, -.25); part(g, .1, .08, .02, '#141414', .11, 1.72, -.25);
      part(g, .2, .06, .02, '#3d6a32', 0, 1.56, -.25);
      for (const s of [-1, 1]) legs.push(leg(g, .23, .74, .26, '#3f3f9a', s * .13, .74, 0));
      for (const s of [-1, 1]) { const a = leg(g, .18, .66, .18, '#5f9a4e', s * .35, 1.42, 0); a.rotation.x = -Math.PI / 2 + .1; arms.push(a); }
      break;
    case 'arana':
      part(g, .8, .5, .9, '#2b2420', 0, .5, .25);
      part(g, .54, .44, .5, '#352c27', 0, .5, -.42);
      for (const x of [-.14, -.05, .05, .14]) part(g, .06, .06, .02, '#d81818', x, .58, -.68);
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
        const p = new THREE.Group(); p.position.set(s * .26, .55, -.25 + k * .2); g.add(p);
        const m = part(p, .9, .07, .07, '#1e1916', s * .45, 0, 0); m.rotation.z = -s * .55;
        p.userData.side = s; legs.push(p);
      }
      break;
  }
  return { g, legs, arms };
}

/* barra de vida arriba de cada mob */
function healthBar() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 10;
  const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sp.scale.set(.8, .125, 1);
  sp.userData = { c, tex };
  return sp;
}
function drawBar(sp, ratio) {
  const { c, tex } = sp.userData, g = c.getContext('2d');
  g.clearRect(0, 0, 64, 10);
  g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, 64, 10);
  g.fillStyle = ratio > .5 ? '#5fd35b' : ratio > .25 ? '#f2c14e' : '#e2493b';
  g.fillRect(2, 2, Math.max(0, Math.round(60 * ratio)), 6);
  tex.needsUpdate = true;
}

export class Mobs {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.list = []; this.items = []; this.arrows = [];
    this.spawnT = 0; this.hostT = 0; this.lightT = 0;
  }
  clear() {
    for (const m of this.list) this.scene.remove(m.g);
    for (const it of this.items) this.scene.remove(it.sp);
    for (const a of this.arrows) this.scene.remove(a.mesh);
    this.list = []; this.items = []; this.arrows = [];
  }
  spawn(type, x, y, z) {
    const T = TYPES[type], { g, legs, arms } = buildModel(type);
    const bar = healthBar(); bar.position.y = T.h + .35; g.add(bar);
    const m = { type, T, g, legs, arms, bar, x, y, z, vx: 0, vy: 0, vz: 0, hw: T.hw, h: T.h, hp: T.hp, yaw: rnd(0, 6.28),
      think: 0, dirX: 0, dirZ: 0, walk: 0, flash: 0, flee: 0, angry: 0, cd: 0, dead: 0, ph: 0 };
    m.meshes = []; g.traverse(o => { if (o.isMesh) m.meshes.push(o); });
    drawBar(bar, 1);
    g.position.set(x, y, z); this.scene.add(g); this.list.push(m);
    return m;
  }
  /* lo que le pega el jugador */
  hit(m, dmg, fromX, fromZ) {
    if (m.dead) return;
    m.hp -= dmg; m.flash = .25;
    const dx = m.x - fromX, dz = m.z - fromZ, l = Math.hypot(dx, dz) || 1;
    m.vx = dx / l * 6; m.vz = dz / l * 6; m.vy = 4.5;
    if (m.T.passive) m.flee = 4; else m.angry = 30;
    drawBar(m.bar, Math.max(0, m.hp / m.T.hp));
    if (m.hp <= 0) {
      m.dead = .6;
      for (const [id, n] of m.T.drops()) if (n > 0) this.drop(id, n, undefined, m.x, m.y + .4, m.z);
    }
  }
  /* el rayo de la mira: ¿le pega a algún mob antes que a un bloque? */
  rayHit(o, d, maxD) {
    let best = null, bt = maxD;
    for (const m of this.list) {
      if (m.dead) continue;
      const mn = [m.x - m.hw, m.y, m.z - m.hw], mx = [m.x + m.hw, m.y + m.h, m.z + m.hw];
      let t0 = 0, t1 = bt, ok = true;
      for (let a = 0; a < 3 && ok; a++) {
        const oa = [o.x, o.y, o.z][a], da = [d.x, d.y, d.z][a];
        if (Math.abs(da) < 1e-9) { if (oa < mn[a] || oa > mx[a]) ok = false; continue; }
        let ta = (mn[a] - oa) / da, tb = (mx[a] - oa) / da; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false;
      }
      if (ok && t0 < bt) { bt = t0; best = m; }
    }
    return best ? { mob: best, t: bt } : null;
  }
  drop(id, n, d, x, y, z, vx, vy, vz) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(id), transparent: true, alphaTest: .3 }));
    sp.scale.set(.42, .42, 1);
    const it = { id, n, d, x, y, z, vx: vx ?? rnd(-1.5, 1.5), vy: vy ?? 3.5, vz: vz ?? rnd(-1.5, 1.5), hw: .12, h: .25, age: 0, sp };
    sp.position.set(x, y + .2, z); this.scene.add(sp); this.items.push(it);
    return it;
  }
  /* flecha disparada por el jugador */
  shoot(x, y, z, vx, vy, vz, dmg) {
    const mesh = new THREE.Mesh(arrowGeo, arrowMat); mesh.position.set(x, y, z);
    this.scene.add(mesh); this.arrows.push({ x, y, z, vx, vy, vz, dmg, mesh, age: 0, stuck: false });
  }
  updateArrows(dt, ctx) {
    const W = this.world, P = ctx.player;
    for (const a of this.arrows) {
      a.age += dt;
      if (!a.stuck) {
        const sp = Math.hypot(a.vx, a.vy, a.vz), n = Math.max(1, Math.ceil(sp * dt / .2)), h = dt / n;
        for (let k = 0; k < n && !a.remove && !a.stuck; k++) {
          a.vy -= 15 * h; a.x += a.vx * h; a.y += a.vy * h; a.z += a.vz * h;
          for (const m of this.list) {
            if (m.dead || a.x < m.x - m.hw - .1 || a.x > m.x + m.hw + .1 || a.z < m.z - m.hw - .1 || a.z > m.z + m.hw + .1 || a.y < m.y || a.y > m.y + m.h) continue;
            this.hit(m, a.dmg, a.x - a.vx * .1, a.z - a.vz * .1); a.remove = true; break;
          }
          if (!a.remove && isSolid(W.get(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z)))) {
            a.x -= a.vx * h * .6; a.y -= a.vy * h * .6; a.z -= a.vz * h * .6; a.stuck = true; a.age = 0;
          }
        }
        if (!a.stuck && !a.remove) { a.mesh.position.set(a.x, a.y, a.z); a.mesh.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz); }
        if (a.age > 12) a.remove = true;
      } else {
        a.mesh.position.set(a.x, a.y, a.z);
        if (ctx.survival && P.alive && a.age > .5 && Math.hypot(P.x - a.x, P.y + .9 - a.y, P.z - a.z) < 1.6 && ctx.pickup({ id: I.ARROW, n: 1 }) === 0) a.remove = true;
        if (a.age > 60) a.remove = true;
      }
      if (a.remove) this.scene.remove(a.mesh);
    }
    this.arrows = this.arrows.filter(a => !a.remove);
  }
  countNear(x, z, r, pred) { let n = 0; for (const m of this.list) if (!m.dead && pred(m) && Math.hypot(m.x - x, m.z - z) < r) n++; return n; }

  /* ctx: { player, survival, day, damagePlayer(dmg, x, z, motivo), pickup(it) -> sobrante } */
  update(dt, ctx) {
    const W = this.world, P = ctx.player;
    this.lightT -= dt;
    const relight = this.lightT <= 0; if (relight) this.lightT = .25;
    for (const m of this.list) {
      if (m.dead) {
        m.dead -= dt; m.g.rotation.z = Math.min(1.5, (0.6 - m.dead) * 4);
        if (m.dead <= 0) { this.scene.remove(m.g); m.remove = true; }
        continue;
      }
      const dx = P.x - m.x, dz = P.z - m.z, dist = Math.hypot(dx, dz);
      if (dist > 96) { this.scene.remove(m.g); m.remove = true; continue; }
      if (!W.loaded(Math.floor(m.x), Math.floor(m.z))) continue;     // quieto hasta que cargue su chunk
      m.think -= dt; m.flee -= dt; m.cd -= dt; m.angry -= dt;
      const T = m.T;
      const dark = ctx.day < .35 || m.y < W.topY(Math.floor(m.x), Math.floor(m.z)) - 3;
      const hunts = !T.passive && ctx.survival && P.alive && dist < 18 && Math.abs(P.y - m.y) < 8 && (dark || m.angry > 0);
      let speed = 0, tx = 0, tz = 0;
      if (hunts) { tx = dx / (dist || 1); tz = dz / (dist || 1); speed = T.speed; }
      else if (m.flee > 0) { tx = -dx / (dist || 1); tz = -dz / (dist || 1); speed = T.speed * 2.2; }
      else {
        if (m.think <= 0) {
          m.think = rnd(2, 6);
          if (Math.random() < .4) { m.dirX = m.dirZ = 0; } else { const a = rnd(0, 6.28); m.dirX = Math.sin(a); m.dirZ = Math.cos(a); }
        }
        tx = m.dirX; tz = m.dirZ; speed = (tx || tz) ? T.speed * .6 : 0;
      }
      // no tirarse al agua profunda ni a un pozo paseando
      if (!hunts && speed > 0) {
        const ax = Math.floor(m.x + tx * (m.hw + .6)), az = Math.floor(m.z + tz * (m.hw + .6)), fy = Math.floor(m.y);
        if (W.get(ax, fy - 1, az) === 0 && W.get(ax, fy - 2, az) === 0 && W.get(ax, fy - 3, az) === 0) { m.dirX = -m.dirX; m.dirZ = -m.dirZ; tx = -tx; tz = -tz; }
      }
      const kb = Math.hypot(m.vx, m.vz) > speed + 1;          // está volando por un golpe
      if (!kb) { m.vx += (tx * speed - m.vx) * Math.min(1, dt * 8); m.vz += (tz * speed - m.vz) * Math.min(1, dt * 8); }
      else { m.vx *= 1 - Math.min(1, dt * 3); m.vz *= 1 - Math.min(1, dt * 3); }
      const wet = inWater(W, m.x, m.y + .3, m.z);
      if (wet) { m.vy = Math.min(m.vy + 18 * dt, 2.2); }
      else m.vy = Math.max(m.vy - 24 * dt, -30);
      moveEnt(W, m, dt);
      if (m.hitWall && (tx || tz)) {
        if (T.climbs) m.vy = 3.6;
        else if (m.ground) m.vy = 7.6;
        else if (!hunts && Math.random() < dt) { m.dirX = -m.dirX; m.dirZ = -m.dirZ; }
      }
      if (m.y < -10) { m.hp = 0; m.dead = .01; continue; }
      // ataque
      if (hunts && m.cd <= 0 && dist < m.hw + .9 && P.y < m.y + m.h && P.y + 1.8 > m.y) {
        m.cd = 1; ctx.damagePlayer(T.dmg, m.x, m.z, T.name);
      }
      // mirar hacia donde va
      const mvx = hunts ? dx : m.vx, mvz = hunts ? dz : m.vz;
      if (Math.hypot(mvx, mvz) > .15) {
        const want = Math.atan2(-mvx, -mvz);
        let d = want - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * Math.min(1, dt * 8);
      }
      // animación
      const sp = Math.hypot(m.vx, m.vz);
      m.ph += dt * (2 + sp * 4);
      const sw = Math.sin(m.ph * 1.6) * Math.min(.7, sp * .35);
      m.legs.forEach((l, k) => {
        if (l.userData.side) l.rotation.y = Math.sin(m.ph * 2 + k) * Math.min(.35, sp * .15);
        else l.rotation.x = (k % 2 ? sw : -sw);
      });
      m.arms.forEach((a, k) => { a.rotation.x = -Math.PI / 2 + .1 + Math.sin(m.ph * 1.6 + k * 3) * .1; });
      m.g.position.set(m.x, m.y, m.z); m.g.rotation.y = m.yaw;
      if (m.flash > 0) m.flash -= dt;
      if (relight || m.flash > 0 || m.wasFlash) {
        const L = m.flash > 0 ? 1 : W.lightAt(m.x, m.y + .5, m.z, ctx.day);
        for (const me of m.meshes) { me.material.color.copy(me.userData.base).multiplyScalar(L); if (m.flash > 0) me.material.color.lerp(new THREE.Color('#ff3030'), .55); }
        m.wasFlash = m.flash > 0;
      }
    }
    this.list = this.list.filter(m => !m.remove);

    // ítems en el piso
    for (const it of this.items) {
      it.age += dt;
      it.vy = Math.max(it.vy - 20 * dt, -20);
      if (inWater(W, it.x, it.y, it.z)) it.vy = Math.min(it.vy + 30 * dt, 1);
      if (W.loaded(Math.floor(it.x), Math.floor(it.z))) moveEnt(W, it, dt);
      if (it.ground) { it.vx *= .8; it.vz *= .8; }
      if (it.age > 0 && it.full) it.full = false;
      it.sp.position.set(it.x, it.y + .22 + Math.sin(it.age * 3) * .06, it.z);
      if (relight) it.sp.material.color.setScalar(W.lightAt(it.x, it.y + .3, it.z, ctx.day));
      const pd = Math.hypot(P.x - it.x, P.y + .8 - it.y, P.z - it.z);
      if (ctx.survival && P.alive && it.age > .5 && pd < 3.2 && !it.full) {      // se acerca solo, como un imán
        const k = 7 / (pd || 1); it.vx = (P.x - it.x) * k; it.vz = (P.z - it.z) * k; it.vy = Math.max(it.vy, (P.y + .8 - it.y) * k);
      }
      if (ctx.survival && P.alive && it.age > .5 && pd < 1.1) {
        const before = it.n; it.n = ctx.pickup(it);
        if (it.n <= 0) it.remove = true; else if (it.n === before) { it.full = true; it.age = -2; }   // inventario lleno
      }
      if (it.age > 300 || it.y < -10) it.remove = true;
      if (it.remove) this.scene.remove(it.sp);
    }
    this.items = this.items.filter(it => !it.remove);

    this.updateArrows(dt, ctx);
    this.spawner(dt, ctx);
  }

  spawner(dt, ctx) {
    const W = this.world, P = ctx.player;
    this.spawnT -= dt; this.hostT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 2.5;
      if (this.countNear(P.x, P.z, 80, m => m.T.passive) < 14) {
        const a = rnd(0, 6.28), d = rnd(20, 46), x = Math.floor(P.x + Math.sin(a) * d), z = Math.floor(P.z + Math.cos(a) * d);
        const type = PASSIVE[ri(0, PASSIVE.length - 1)];
        const n = ri(2, 4);
        for (let k = 0; k < n; k++) {
          const sx = x + ri(-2, 2), sz = z + ri(-2, 2);
          if (!W.loaded(sx, sz)) continue;
          const y = W.topY(sx, sz);
          const gb = W.get(sx, y, sz);
          if (y < 1 || y > WH - 4 || (gb !== B.GRASS && gb !== B.SNOW_GRASS) || W.get(sx, y + 1, sz) !== 0 || W.get(sx, y + 2, sz) !== 0) continue;
          this.spawn(type, sx + .5, y + 1, sz + .5);
        }
      }
    }
    if (!ctx.survival || this.hostT > 0) return;
    this.hostT = 1.2;
    if (this.countNear(P.x, P.z, 64, m => !m.T.passive) >= 10) return;
    const type = Math.random() < .68 ? 'zombi' : 'arana';
    // de noche en la superficie
    if (ctx.day < .35 && Math.random() < .6) {
      const a = rnd(0, 6.28), d = rnd(18, 34), x = Math.floor(P.x + Math.sin(a) * d), z = Math.floor(P.z + Math.cos(a) * d);
      if (W.loaded(x, z)) {
        const y = W.topY(x, z), g = W.get(x, y, z);
        if (y > 0 && g !== B.WATER && g !== B.LEAVES && g !== B.BIRCH_LEAVES && g !== B.PINE_LEAVES && g !== B.ICE && W.get(x, y + 1, z) === 0 && W.get(x, y + 2, z) === 0 && !W.torchNear(x, y, z, 9)) this.spawn(type, x + .5, y + 1, z + .5);
      }
      return;
    }
    // en las cuevas, a cualquier hora
    for (let k = 0; k < 6; k++) {
      const x = Math.floor(P.x + rnd(-22, 22)), z = Math.floor(P.z + rnd(-22, 22)), y = Math.floor(P.y + rnd(-12, 6));
      if (Math.hypot(x - P.x, y - P.y, z - P.z) < 12 || !W.loaded(x, z) || y < 2) continue;
      if (y > W.topY(x, z) - 4) continue;
      const below = W.get(x, y - 1, z);
      if (below === 0 || below === B.WATER || below === B.BEDROCK || W.get(x, y, z) !== 0 || W.get(x, y + 1, z) !== 0) continue;
      if (W.torchNear(x, y, z, 9)) continue;
      this.spawn(type, x + .5, y, z + .5); break;
    }
  }
}
