/* El mundo: se genera de a chunks de 16×16 alrededor del jugador y se dibuja en una sola malla por chunk. */
import { BLOCKS, B, UNLOADED, ATLAS_N, atlasCanvas } from './blocks.js';
import { makeNoise, rng } from './noise.js';

export const CS = 16, WH = 96, SEA = 40;
const AREA = CS * CS;
const P = 18, PAREA = P * P;                       // copia con un borde de 1 bloque de los vecinos

const opaque = new Uint8Array(256), solid = new Uint8Array(256), cutout = new Uint8Array(256);
BLOCKS.forEach((d, id) => { if (!d) return; opaque[id] = d.opaque ? 1 : 0; solid[id] = d.solid ? 1 : 0; cutout[id] = d.cutout ? 1 : 0; });
opaque[UNLOADED] = 1; solid[UNLOADED] = 1;
const LIGHT = new Uint8Array(256); BLOCKS.forEach((d, id) => { if (d && d.light) LIGHT[id] = d.light; });
export const isSolid = b => solid[b] === 1;
export const isOpaque = b => opaque[b] === 1;

/* ---------- material con luz de cielo y de antorchas ---------- */
export function makeMaterials() {
  const tex = new THREE.CanvasTexture(atlasCanvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const U = {
    map: { value: tex }, uDay: { value: 1 }, fogColor: { value: new THREE.Color(0x8ec5e8) },
    fogNear: { value: 40 }, fogFar: { value: 80 }, uAlpha: { value: 1 },
  };
  const vs = `attribute float sky; attribute float blk;
    varying vec2 vUv; varying float vSky; varying float vBlk; varying float vDepth;
    void main(){ vUv=uv; vSky=sky; vBlk=blk; vec4 mv=modelViewMatrix*vec4(position,1.0); vDepth=-mv.z; gl_Position=projectionMatrix*mv; }`;
  const fs = `uniform sampler2D map; uniform float uDay; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; uniform float uAlpha;
    varying vec2 vUv; varying float vSky; varying float vBlk; varying float vDepth;
    void main(){
      vec4 t=texture2D(map,vUv);
      if(uAlpha>0.99 && t.a<0.5) discard;
      vec3 L=max(vec3(vSky*uDay), vBlk*vec3(1.0,0.86,0.66));
      L=max(L, vec3(0.07));
      vec3 c=t.rgb*L;
      float f=smoothstep(fogNear,fogFar,vDepth);
      gl_FragColor=vec4(mix(c,fogColor,f), uAlpha>0.99?1.0:uAlpha);
    }`;
  const solidMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs });
  const UW = Object.assign({}, U, { uAlpha: { value: .72 } });
  const waterMat = new THREE.ShaderMaterial({ uniforms: UW, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  return { solid: solidMat, water: waterMat, uniforms: U, waterUniforms: UW };
}

class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.d = new Uint8Array(AREA * WH);
    this.hm = new Int16Array(AREA);                // bloque opaco más alto de cada columna
    this.torches = [];                             // luces: [x,y,z,alcance] locales
    this.mesh = null; this.water = null; this.dirty = true;
  }
}

export class World {
  constructor(seed, scene, mats) {
    this.seed = seed | 0; this.N = makeNoise(this.seed); this.scene = scene; this.mats = mats;
    this.chunks = new Map();
    this.changes = new Map();                      // "cx,cz" -> Map(índice local -> bloque)
    this.urgent = new Set();
    this.renderDist = 5;
    this.offsets = [];
    this.onChange = null;                          // avisa cada bloque puesto/sacado por el jugador
  }
  setRenderDist(r) {
    this.renderDist = r; this.offsets = [];
    const R = r + 1;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dz * dz <= (R + .5) * (R + .5)) this.offsets.push([dx, dz, dx * dx + dz * dz]);
    this.offsets.sort((a, b) => a[2] - b[2]);
  }
  chunk(cx, cz) { return this.chunks.get(cx + ',' + cz); }
  get(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= WH) return 0;
    const c = this.chunks.get((x >> 4) + ',' + (z >> 4));
    if (!c) return UNLOADED;
    return c.d[(x & 15) + CS * ((z & 15) + CS * y)];
  }
  loaded(x, z) { return this.chunks.has((x >> 4) + ',' + (z >> 4)); }
  topY(x, z) {                                     // y del bloque opaco más alto (o -1)
    const c = this.chunks.get((x >> 4) + ',' + (z >> 4));
    return c ? c.hm[(x & 15) + CS * (z & 15)] : -1;
  }
  record(x, y, z, b) {
    const k = (x >> 4) + ',' + (z >> 4);
    let m = this.changes.get(k); if (!m) this.changes.set(k, m = new Map());
    m.set((x & 15) + CS * ((z & 15) + CS * y), b);
  }
  /* cambio que viene de otro jugador: se anota aunque ese chunk no esté cargado */
  setRemote(x, y, z, b) {
    if (y < 0 || y >= WH) return;
    if (this.chunk(x >> 4, z >> 4)) this.set(x, y, z, b, false); else this.record(x, y, z, b);
  }
  /* cambios en lista plana [x,y,z,b, ...] (modo en línea) */
  importFlat(a) { for (let i = 0; i + 3 < a.length; i += 4) this.record(a[i], a[i + 1], a[i + 2], a[i + 3]); }
  set(x, y, z, b, notify = true) {
    if (y < 0 || y >= WH) return;
    const cx = x >> 4, cz = z >> 4, c = this.chunk(cx, cz);
    if (!c) return;
    const lx = x & 15, lz = z & 15, i = lx + CS * (lz + CS * y);
    const old = c.d[i];
    if (old === b) return;
    c.d[i] = b;
    this.record(x, y, z, b);
    if (notify && this.onChange) this.onChange(x, y, z, b);
    // columna de luz
    const ci = lx + CS * lz;
    if (opaque[b] && y > c.hm[ci]) c.hm[ci] = y;
    else if (!opaque[b] && y === c.hm[ci]) { let yy = y - 1; while (yy >= 0 && !opaque[c.d[lx + CS * (lz + CS * yy)]]) yy--; c.hm[ci] = yy; }
    if (LIGHT[old]) c.torches = c.torches.filter(t => !(t[0] === lx && t[1] === y && t[2] === lz));
    if (LIGHT[b]) c.torches.push([lx, y, lz, LIGHT[b]]);
    // qué chunks hay que redibujar
    const light = LIGHT[old] || LIGHT[b] || opaque[old] !== opaque[b];
    const near = light ? 15 : 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (dx && !((dx < 0 && lx < near) || (dx > 0 && lx > 15 - near))) continue;
      if (dz && !((dz < 0 && lz < near) || (dz > 0 && lz > 15 - near))) continue;
      const n = this.chunk(cx + dx, cz + dz);
      if (n) { n.dirty = true; this.urgent.add(n); }
    }
  }

  /* ---------- generación ---------- */
  heightAt(x, z) {
    const N = this.N;
    const cont = N.fbm2(x / 260, z / 260, 4);
    const hills = N.fbm2(x / 70 + 300, z / 70 + 300, 4);
    const mount = N.n2(x / 420 + 900, z / 420 + 900);
    let h = 22 + cont * 40 + Math.pow(Math.max(0, hills - .3), 1.5) * 95 * mount;
    return Math.max(5, Math.min(WH - 14, Math.floor(h)));
  }
  isBeach(h) { return h <= SEA + 1 && h >= SEA - 2; }
  /* biomas: según "temperatura" y "humedad" de cada lugar */
  biomeAt(x, z) {
    const t = this.N.n2(x / 380 + 11.3, z / 380 - 7.7), h = this.N.n2(x / 300 - 40.1, z / 300 + 90.6);
    if (t > .6 && h < .5) return 'desierto';
    if (t < .37) return 'nieve';
    if (h > .6) return 'abedul';
    return 'pradera';
  }
  generate(cx, cz) {
    const c = new Chunk(cx, cz), d = c.d, N = this.N;
    const ox = cx * CS, oz = cz * CS;
    const H = new Int16Array(AREA);
    let maxH = SEA;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) { const h = this.heightAt(ox + x, oz + z); H[x + CS * z] = h; if (h > maxH) maxH = h; }
    // ruido de cuevas en una grilla gruesa (cada 4 bloques) y después se interpola
    const GX = 5, GY = (WH >> 2) + 1;
    const g1 = new Float32Array(GX * GX * GY), g2 = new Float32Array(GX * GX * GY), g3 = new Float32Array(GX * GX * GY);
    for (let gy = 0; gy < GY; gy++) for (let gz = 0; gz < GX; gz++) for (let gx = 0; gx < GX; gx++) {
      const wx = ox + gx * 4, wy = gy * 4, wz = oz + gz * 4, gi = gx + GX * (gz + GX * gy);
      g1[gi] = N.n3(wx / 26, wy / 15, wz / 26);
      g2[gi] = N.n3(wx / 26 + 71.3, wy / 15 + 19.1, wz / 26 + 43.7);
      g3[gi] = N.n3(wx / 44 + 5.1, wy / 22 + 3.3, wz / 44 + 9.3);
    }
    const tri = (g, x, y, z) => {
      const fx = x / 4, fy = y / 4, fz = z / 4, x0 = fx | 0, y0 = fy | 0, z0 = fz | 0, tx = fx - x0, ty = fy - y0, tz = fz - z0;
      const x1 = Math.min(x0 + 1, GX - 1), y1 = Math.min(y0 + 1, GY - 1), z1 = Math.min(z0 + 1, GX - 1);
      const at = (a, b, cc) => g[a + GX * (cc + GX * b)];
      const l = (a, b, t) => a + (b - a) * t;
      return l(l(l(at(x0, y0, z0), at(x1, y0, z0), tx), l(at(x0, y1, z0), at(x1, y1, z0), tx), ty),
               l(l(at(x0, y0, z1), at(x1, y0, z1), tx), l(at(x0, y1, z1), at(x1, y1, z1), tx), ty), tz);
    };
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const h = H[x + CS * z], beach = this.isBeach(h), under = h < SEA - 2;
      const bio = this.biomeAt(ox + x, oz + z), desert = bio === 'desierto', snowy = bio === 'nieve' || h > 80;
      const top = Math.max(h, SEA);
      for (let y = 0; y <= top; y++) {
        let b;
        if (y === 0 || (y <= 2 && N.h3(ox + x, y, oz + z) < .55 - y * .2)) b = B.BEDROCK;
        else if (y <= h) {
          if (y > h - 4) b = y === h ? (beach || under || desert ? B.SAND : snowy ? B.SNOW_GRASS : B.GRASS) : (beach || under || desert ? B.SAND : B.DIRT);
          else if (desert && y > h - 8) b = B.SANDSTONE;
          else b = B.STONE;
          if (y > 3 && !(h <= SEA + 2 && y > h - 7)) {
            const a1 = tri(g1, x, y, z), a2 = tri(g2, x, y, z);
            if ((Math.abs(a1 - .5) < .042 && Math.abs(a2 - .5) < .042) || (y < 38 && tri(g3, x, y, z) > .76)) b = 0;
          }
        } else b = y <= SEA ? (y === SEA && bio === 'nieve' ? B.ICE : B.WATER) : 0;
        d[x + CS * (z + CS * y)] = b;
      }
    }
    // minerales en vetas
    const r = rng(Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ this.seed);
    const veins = [[B.COAL_ORE, 18, 9, 6, 84], [B.COPPER_ORE, 12, 7, 20, 80], [B.IRON_ORE, 11, 7, 4, 60], [B.GRAVEL, 7, 14, 5, 70],
      [B.GOLD_ORE, 3, 6, 4, 30], [B.DIAMOND_ORE, 2, 5, 3, 15], [B.RUBY_ORE, r() < .55 ? 1 : 0, 4, 3, 16]];
    for (const [type, count, size, y0, y1] of veins) for (let n = 0; n < count; n++) {
      let x = r() * CS | 0, y = y0 + (r() * (y1 - y0) | 0), z = r() * CS | 0;
      for (let k = 0; k < size; k++) {
        if (x >= 0 && x < CS && z >= 0 && z < CS && y > 0 && y < WH) { const i = x + CS * (z + CS * y); if (d[i] === B.STONE) d[i] = type; }
        const m = r() * 3 | 0; if (m === 0) x += r() < .5 ? -1 : 1; else if (m === 1) y += r() < .5 ? -1 : 1; else z += r() < .5 ? -1 : 1;
      }
    }
    // árboles y cactus según el bioma (siempre dentro del chunk, así no se cortan en el borde)
    const cbio = this.biomeAt(ox + 8, oz + 8);
    const forest = N.n2(cx / 5 + 50, cz / 5 + 50);
    const put = (x, y, z, b, onlyAir = true) => { if (y < 0 || y >= WH) return; const i = x + CS * (z + CS * y); if (!onlyAir || d[i] === 0) d[i] = b; };
    if (cbio === 'desierto') {
      const n = r() < .7 ? 1 + (r() * 3 | 0) : 0;
      for (let k = 0; k < n; k++) {
        const x = 1 + (r() * 14 | 0), z = 1 + (r() * 14 | 0), g = H[x + CS * z];
        if (g <= SEA + 1 || d[x + CS * (z + CS * g)] !== B.SAND) continue;
        const ch = 1 + (r() * 3 | 0); for (let y = 1; y <= ch; y++) put(x, g + y, z, B.CACTUS);
      }
    } else {
      let trees = Math.floor(forest * 9 - (cbio === 'abedul' ? 1.5 : 3.2)); if (trees < 1 && r() < .25) trees = 1;
      for (let n = 0; n < trees; n++) {
        const x = 2 + (r() * 12 | 0), z = 2 + (r() * 12 | 0), g = H[x + CS * z];
        const ground = d[x + CS * (z + CS * g)];
        if (g <= SEA + 1 || g > WH - 14 || (ground !== B.GRASS && ground !== B.SNOW_GRASS)) continue;
        d[x + CS * (z + CS * g)] = B.DIRT;
        const kind = cbio === 'nieve' ? 'pino' : cbio === 'abedul' || r() < .2 ? 'abedul' : 'roble';
        if (kind === 'pino') {                       // pino: alto y en forma de cono
          const th = 6 + (r() * 3 | 0), topY = g + th;
          const rads = [0, 1, 1, 2, 1, 2, 2];
          for (let k = 0; k < rads.length; k++) {
            const y = topY + 1 - k, rad = rads[k]; if (y <= g + 2) break;
            for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
              if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
              put(x + dx, y, z + dz, B.PINE_LEAVES);
            }
          }
          for (let y = g + 1; y <= topY; y++) put(x, y, z, B.PINE_LOG, false);
          continue;
        }
        const birch = kind === 'abedul', th = (birch ? 5 : 4) + (r() * 3 | 0), topY = g + th;
        const LV = birch ? B.BIRCH_LEAVES : B.LEAVES;
        for (let dy = -2; dy <= 1; dy++) {
          const rad = dy < 0 ? 2 : 1;
          for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
            if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2 && r() < .6) continue;
            if (dy === 1 && Math.abs(dx) + Math.abs(dz) > 1) continue;
            put(x + dx, topY + dy, z + dz, LV);
          }
        }
        for (let y = g + 1; y <= topY; y++) put(x, y, z, birch ? B.BIRCH_LOG : B.LOG, false);
      }
    }
    // lo que cambió el jugador
    const ch = this.changes.get(cx + ',' + cz);
    if (ch) ch.forEach((b, i) => { d[i] = b; });
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      let y = WH - 1; while (y >= 0 && !opaque[d[x + CS * (z + CS * y)]]) y--;
      c.hm[x + CS * z] = y;
    }
    if (ch) ch.forEach((b, i) => { if (LIGHT[b]) { const y = Math.floor(i / AREA), rem = i % AREA; c.torches.push([rem % CS, y, Math.floor(rem / CS), LIGHT[b]]); } });
    this.chunks.set(cx + ',' + cz, c);
    // los vecinos ya dibujados tienen que mirar el borde nuevo
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = this.chunk(cx + dx, cz + dz); if (n && n.mesh) n.dirty = true; }
    return c;
  }

  /* ---------- malla ---------- */
  canMesh(c) {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!this.chunks.has((c.cx + dx) + ',' + (c.cz + dz))) return false;
    return true;
  }
  buildMesh(c) {
    const pad = new Uint8Array(PAREA * WH), hmp = new Int16Array(PAREA);
    const lights = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const n = this.chunk(c.cx + dx, c.cz + dz); if (!n) continue;
      for (const t of n.torches) lights.push(t[0] + dx * CS + 1, t[1], t[2] + dz * CS + 1, t[3] || 9);
      const xa = dx < 0 ? 15 : 0, xb = dx > 0 ? 0 : 15, za = dz < 0 ? 15 : 0, zb = dz > 0 ? 0 : 15;
      for (let lz = za; lz <= zb; lz++) for (let lx = xa; lx <= xb; lx++) {
        const px = lx + dx * CS + 1, pz = lz + dz * CS + 1;
        hmp[px + P * pz] = n.hm[lx + CS * lz];
        for (let y = 0; y < WH; y++) pad[px + P * (pz + P * y)] = n.d[lx + CS * (lz + CS * y)];
      }
    }
    const at = (x, y, z) => y < 0 ? B.BEDROCK : (y >= WH ? 0 : pad[x + P * (z + P * y)]);
    const skyAt = (x, y, z) => { const t = hmp[x + P * z]; if (y > t) return 1; return Math.max(0, .62 * Math.pow(.74, t - y)); };
    const blkAt = (x, y, z) => {
      let m = 0;
      for (let i = 0; i < lights.length; i += 4) {
        const dx = x - lights[i], dy = y - lights[i + 1], dz = z - lights[i + 2], R = lights[i + 3];
        const d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R) continue;
        const v = 1 - Math.sqrt(d2) / R; if (v > m) m = v;
      }
      return m;
    };
    const S = { pos: [], uv: [], sky: [], blk: [], idx: [] }, Wt = { pos: [], uv: [], sky: [], blk: [], idx: [] };
    const AO = [1, .8, .64, .5];
    const SHADE = [.82, .82, 1, .56, .7, .7];          // +x -x +y -y +z -z
    const TS = 1 / ATLAS_N, EPS = .0008;
    // caras: eje (0=x,1=y,2=z), signo
    const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
    const tileUV = (t, u, v) => { const tx = t % ATLAS_N, ty = Math.floor(t / ATLAS_N); return [(tx + EPS * 16 + u * (1 - EPS * 32)) * TS, 1 - (ty + EPS * 16 + (1 - v) * (1 - EPS * 32)) * TS]; };
    const ox = c.cx * CS - 1, oz = c.cz * CS - 1;    // coordenadas de mundo del pad 0,0
    function quad(G, verts, uvs, skies, blks, flip) {
      const base = G.pos.length / 3;
      for (let k = 0; k < 4; k++) { G.pos.push(verts[k][0] + ox, verts[k][1], verts[k][2] + oz); G.uv.push(uvs[k][0], uvs[k][1]); G.sky.push(skies[k]); G.blk.push(blks[k]); }
      if (flip) G.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      else G.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    // caja que no ocupa el bloque entero. mode 'torch': textura centrada y siempre iluminada;
    // si no, textura entera con sombreado por cara (cama, cactus, farol)
    function box(G, x, y, z, x0, y0, z0, x1, y1, z1, t, l, mode = 'torch', tTop = t, bl = 1) {
      const cube = [[x1, 0, 1], [x0, 0, -1], [y1, 1, 1], [y0, 1, -1], [z1, 2, 1], [z0, 2, -1]];
      for (const [p, ax, s] of cube) {
        const u = (ax + 1) % 3, v = (ax + 2) % 3;
        const lo = [x0, y0, z0], hi = [x1, y1, z1];
        const corners = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
        const verts = [], uvs = [];
        for (const [cu, cv] of corners) {
          const q = [0, 0, 0]; q[ax] = p; q[u] = cu ? hi[u] : lo[u]; q[v] = cv ? hi[v] : lo[v];
          verts.push([x + q[0], y + q[1], z + q[2]]);
          const tu = ax === 1 ? q[0] : (ax === 0 ? q[2] : q[0]), tv = ax === 1 ? q[2] : q[1];
          if (mode === 'torch') uvs.push(tileUV(t, tu, ax === 1 ? (tv - .25) : Math.min(1, tv + .25)));
          else uvs.push(tileUV(ax === 1 ? tTop : t, tu, ax === 1 ? tv : Math.min(1, tv + (1 - y1))));
        }
        const k = mode === 'torch' ? 1 : SHADE[ax * 2 + (s > 0 ? 0 : 1)];
        quad(G, verts, uvs, [l * k, l * k, l * k, l * k], [bl * k, bl * k, bl * k, bl * k], false);
      }
    }
    for (let y = 0; y < WH; y++) for (let z = 1; z <= CS; z++) for (let x = 1; x <= CS; x++) {
      const b = pad[x + P * (z + P * y)];
      if (!b) continue;
      const def = BLOCKS[b]; if (!def) continue;
      if (b === B.TORCH) { box(S, x, y, z, 7 / 16, 0, 7 / 16, 9 / 16, 11 / 16, 9 / 16, def.tex[2], skyAt(x, y, z)); continue; }
      if (def.shape) {
        const sk = skyAt(x, y, z), bl = def.light ? 1 : (lights.length ? blkAt(x, y, z) : 0);
        if (def.shape === 'bed') box(S, x, y, z, 0, 0, 0, 1, 9 / 16, 1, def.tex[2], sk, 'full', def.tex[0], bl);
        else if (def.shape === 'cactus') box(S, x, y, z, 1 / 16, 0, 1 / 16, 15 / 16, 1, 15 / 16, def.tex[2], sk, 'full', def.tex[0], bl);
        else if (def.shape === 'lantern') box(S, x, y, z, 4 / 16, 0, 4 / 16, 12 / 16, 13 / 16, 12 / 16, def.tex[2], 1, 'full', def.tex[0], 1);
        continue;
      }
      const isW = b === B.WATER;
      for (let f = 0; f < 6; f++) {
        const [ax, s] = FACES[f];
        const nx = x + (ax === 0 ? s : 0), ny = y + (ax === 1 ? s : 0), nz = z + (ax === 2 ? s : 0);
        const n = at(nx, ny, nz);
        if (isW) { if (n === B.WATER || opaque[n] || (ax === 1 && s < 0 && n)) continue; }
        else { if (opaque[n]) continue; if (n === b && cutout[b]) continue; }
        const u = (ax + 1) % 3, v = (ax + 2) % 3;
        const tex = ax === 1 ? (s > 0 ? def.tex[0] : def.tex[1]) : (ax === 0 && def.tex[3] !== undefined ? def.tex[3] : def.tex[2]);
        const corners = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
        const sky = skyAt(nx, ny, nz), bl = def.glow ? 1 : (lights.length ? blkAt(nx, ny, nz) : 0);
        const verts = [], uvs = [], skies = [], blks = [], aos = [];
        const waterTop = isW && at(x, y + 1, z) !== B.WATER ? .88 : 1;
        for (const [cu, cv] of corners) {
          const q = [x, y, z]; q[ax] += s > 0 ? 1 : 0; q[u] += cu; q[v] += cv;
          if (isW && q[1] === y + 1) q[1] = y + waterTop;
          verts.push(q);
          let ao = 0;
          if (!isW) {
            const a = [nx, ny, nz]; const du = cu ? 1 : -1, dv = cv ? 1 : -1;
            const s1 = [...a]; s1[u] += du; const s2 = [...a]; s2[v] += dv; const s3 = [...a]; s3[u] += du; s3[v] += dv;
            const o1 = opaque[at(s1[0], s1[1], s1[2])], o2 = opaque[at(s2[0], s2[1], s2[2])], o3 = opaque[at(s3[0], s3[1], s3[2])];
            ao = o1 && o2 ? 3 : o1 + o2 + o3;
          }
          aos.push(ao);
          // textura: lados con "arriba" hacia +y
          let tu, tv;
          if (ax === 1) { tu = q[0] - x; tv = q[2] - z; }
          else { tu = ax === 0 ? (s > 0 ? 1 - (q[2] - z) : q[2] - z) : (s > 0 ? q[0] - x : 1 - (q[0] - x)); tv = Math.min(1, q[1] - y); }
          uvs.push(tileUV(tex, tu, tv));
          const k = SHADE[f] * AO[ao];
          skies.push(sky * k); blks.push(bl * k);
        }
        quad(isW ? Wt : S, verts, uvs, skies, blks, aos[0] + aos[2] > aos[1] + aos[3]);
      }
    }
    const make = (G, mat, old) => {
      if (old) { this.scene.remove(old); old.geometry.dispose(); }
      if (!G.idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
      g.setAttribute('sky', new THREE.Float32BufferAttribute(G.sky, 1));
      g.setAttribute('blk', new THREE.Float32BufferAttribute(G.blk, 1));
      g.setIndex(G.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(G.idx, 1) : new THREE.Uint16BufferAttribute(G.idx, 1));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false;
      if (mat.transparent) m.renderOrder = 1;
      this.scene.add(m); return m;
    };
    c.mesh = make(S, this.mats.solid, c.mesh);
    c.water = make(Wt, this.mats.water, c.water);
    c.dirty = false;
  }

  /* ---------- carga y descarga alrededor del jugador ---------- */
  update(px, pz, genBudget = 2, meshBudget = 2) {
    const pcx = Math.floor(px) >> 4, pcz = Math.floor(pz) >> 4;
    for (const c of this.urgent) if (this.canMesh(c)) this.buildMesh(c);
    this.urgent.clear();
    let g = 0, m = 0;
    for (const [dx, dz, d2] of this.offsets) {
      const cx = pcx + dx, cz = pcz + dz;
      let c = this.chunk(cx, cz);
      if (!c) { if (g >= genBudget) continue; c = this.generate(cx, cz); g++; }
      if (c.dirty && m < meshBudget && d2 <= this.renderDist * this.renderDist + this.renderDist && this.canMesh(c)) { this.buildMesh(c); m++; }
    }
    // los lejanos se descartan (se vuelven a generar igual, con los cambios guardados)
    const far = (this.renderDist + 3) * (this.renderDist + 3);
    for (const [k, c] of this.chunks) {
      const dx = c.cx - pcx, dz = c.cz - pcz;
      if (dx * dx + dz * dz > far) {
        if (c.mesh) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); }
        if (c.water) { this.scene.remove(c.water); c.water.geometry.dispose(); }
        this.chunks.delete(k);
      }
    }
    return g + m;
  }
  readyAround(px, pz) {                            // ¿ya está el chunk del jugador y sus vecinos?
    const cx = Math.floor(px) >> 4, cz = Math.floor(pz) >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const c = this.chunk(cx + dx, cz + dz); if (!c || (c.dirty && !dx && !dz)) return false; }
    return true;
  }
  dispose() {
    for (const c of this.chunks.values()) {
      if (c.mesh) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); }
      if (c.water) { this.scene.remove(c.water); c.water.geometry.dispose(); }
    }
    this.chunks.clear();
  }
  /* cambios para guardar: { "cx,cz": [i,b,i,b,...] } */
  exportChanges() { const o = {}; this.changes.forEach((m, k) => { const a = []; m.forEach((b, i) => a.push(i, b)); if (a.length) o[k] = a; }); return o; }
  importChanges(o) { this.changes.clear(); for (const k in o) { const m = new Map(), a = o[k]; for (let i = 0; i < a.length; i += 2) m.set(a[i], a[i + 1]); this.changes.set(k, m); } }
  /* luz en un punto (para que los mobs se vean oscuros en la cueva) */
  lightAt(x, y, z, day) {
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    const t = this.topY(bx, bz);
    let sky = by > t ? 1 : Math.max(0, .62 * Math.pow(.74, t - by));
    let bl = 0;
    const cx = bx >> 4, cz = bz >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = this.chunk(cx + dx, cz + dz); if (!c) continue;
      for (const q of c.torches) {
        const d = Math.hypot(q[0] + (cx + dx) * CS + .5 - x, q[1] + .5 - y, q[2] + (cz + dz) * CS + .5 - z);
        bl = Math.max(bl, 1 - d / (q[3] || 9));
      }
    }
    return Math.max(.07, sky * day, bl);
  }
  /* ¿hay una luz que alcance este punto? (ahí no aparecen monstruos) */
  torchNear(x, y, z, r) {
    const cx = Math.floor(x) >> 4, cz = Math.floor(z) >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = this.chunk(cx + dx, cz + dz); if (!c) continue;
      for (const q of c.torches) if (Math.hypot(q[0] + (cx + dx) * CS - x, q[1] - y, q[2] + (cz + dz) * CS - z) < Math.max(r, q[3] || 0)) return true;
    }
    return false;
  }
}
