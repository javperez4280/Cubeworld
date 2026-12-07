/* Bloques, ítems, recetas, horno y texturas (todo dibujado acá, pixel por pixel). */
import { rng } from './noise.js';

export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, LOG: 4, LEAVES: 5, SAND: 6, BRICK: 7, COBBLE: 8, PLANKS: 9,
  COAL_ORE: 10, IRON_ORE: 11, GOLD_ORE: 12, DIAMOND_ORE: 13, BEDROCK: 14, WATER: 15,
  TABLE: 16, FURNACE: 17, TORCH: 18, GLASS: 19, WOOL: 20,
  SANDSTONE: 21, SNOW_GRASS: 22, SNOW: 23, ICE: 24, CACTUS: 25,
  BIRCH_LOG: 26, BIRCH_PLANKS: 27, BIRCH_LEAVES: 28, PINE_LOG: 29, PINE_PLANKS: 30, PINE_LEAVES: 31,
  GRAVEL: 32, COPPER_ORE: 33, RUBY_ORE: 34, LANTERN: 35, LAMP: 36, BED: 37, CHEST: 38, DOOR: 39, DOOR_OPEN: 40,
};
export const MAX_BLOCK = 40;
export const UNLOADED = 255;            // chunk que todavía no existe: se trata como sólido

export const I = {
  STICK: 100, COAL: 101, IRON: 102, GOLD: 103, DIAMOND: 104, FEATHER: 105, LEATHER: 106, STRING: 107,
  APPLE: 108, GAPPLE: 109, PORK: 110, PORK_C: 111, BEEF: 112, BEEF_C: 113, MUTTON: 114, MUTTON_C: 115,
  CHICKEN: 116, CHICKEN_C: 117,
  PICK: [120, 121, 122, 123], AXE: [124, 125, 126, 127], SHOVEL: [128, 129, 130, 131], SWORD: [132, 133, 134, 135],
  CHEST: [140, 141, 142], WINGS: 150,
  FLINT: 160, COPPER: 161, RUBY: 162, BOW: 163, ARROW: 164, RUBY_SWORD: 165, SPEAR: 166,
};

/* ---------------- bloques ---------------- */
export const BLOCKS = [];
function blk(id, o) {
  BLOCKS[id] = Object.assign({ id, opaque: true, solid: true, cutout: false, liquid: false, light: 0, hard: 1, tool: null, tier: 0, drop: id }, o);
}
// tex: [arriba, abajo, costados, costados en X (opcional)] — índices del atlas
// light: alcance de la luz en bloques (también evita que aparezcan monstruos cerca)
// shape: 'bed' | 'cactus' | 'lantern' para los bloques que no son un cubo entero; hgt: altura para chocar
blk(B.GRASS, { name: 'Pasto', tex: [0, 2, 1], hard: .6, tool: 'pala', drop: B.DIRT });
blk(B.DIRT, { name: 'Tierra', tex: [2, 2, 2], hard: .5, tool: 'pala' });
blk(B.STONE, { name: 'Piedra', tex: [3, 3, 3], hard: 1.5, tool: 'pico', tier: 1, drop: B.COBBLE });
blk(B.LOG, { name: 'Tronco', tex: [5, 5, 4], hard: 2, tool: 'hacha' });
blk(B.LEAVES, { name: 'Hojas', tex: [6, 6, 6], hard: .25, opaque: false, cutout: true, drop: 'hojas' });
blk(B.SAND, { name: 'Arena', tex: [7, 7, 7], hard: .5, tool: 'pala' });
blk(B.BRICK, { name: 'Ladrillos', tex: [8, 8, 8], hard: 2, tool: 'pico', tier: 1 });
blk(B.COBBLE, { name: 'Adoquín', tex: [9, 9, 9], hard: 2, tool: 'pico', tier: 1 });
blk(B.PLANKS, { name: 'Tablas', tex: [10, 10, 10], hard: 2, tool: 'hacha' });
blk(B.COAL_ORE, { name: 'Mineral de carbón', tex: [11, 11, 11], hard: 3, tool: 'pico', tier: 1, drop: I.COAL });
blk(B.IRON_ORE, { name: 'Mineral de hierro', tex: [12, 12, 12], hard: 3, tool: 'pico', tier: 2 });
blk(B.GOLD_ORE, { name: 'Mineral de oro', tex: [13, 13, 13], hard: 3, tool: 'pico', tier: 3 });
blk(B.DIAMOND_ORE, { name: 'Mineral de diamante', tex: [14, 14, 14], hard: 3.5, tool: 'pico', tier: 3, drop: I.DIAMOND });
blk(B.BEDROCK, { name: 'Roca madre', tex: [15, 15, 15], hard: -1, drop: 0 });
blk(B.WATER, { name: 'Agua', tex: [16, 16, 16], opaque: false, solid: false, liquid: true, hard: -1, drop: 0 });
blk(B.TABLE, { name: 'Mesa de crafteo', tex: [17, 10, 18, 19], hard: 2.5, tool: 'hacha' });
blk(B.FURNACE, { name: 'Horno', tex: [22, 22, 20, 21], hard: 3.5, tool: 'pico', tier: 1 });
blk(B.TORCH, { name: 'Antorcha', tex: [23, 23, 23], opaque: false, solid: false, hard: 0, light: 9 });
blk(B.GLASS, { name: 'Vidrio', tex: [24, 24, 24], opaque: false, cutout: true, hard: .3, drop: 0 });
blk(B.WOOL, { name: 'Lana', tex: [25, 25, 25], hard: .8 });
blk(B.SANDSTONE, { name: 'Arenisca', tex: [27, 27, 26], hard: 1.2, tool: 'pico', tier: 1 });
blk(B.SNOW_GRASS, { name: 'Pasto nevado', tex: [28, 2, 29], hard: .6, tool: 'pala', drop: B.DIRT });
blk(B.SNOW, { name: 'Nieve', tex: [28, 28, 28], hard: .4, tool: 'pala' });
blk(B.ICE, { name: 'Hielo', tex: [30, 30, 30], hard: .5, tool: 'pico', drop: 0, slippery: true });
blk(B.CACTUS, { name: 'Cactus', tex: [32, 32, 31], hard: .4, opaque: false, shape: 'cactus', hurts: true });
blk(B.BIRCH_LOG, { name: 'Tronco de abedul', tex: [34, 34, 33], hard: 2, tool: 'hacha' });
blk(B.BIRCH_PLANKS, { name: 'Tablas de abedul', tex: [35, 35, 35], hard: 2, tool: 'hacha' });
blk(B.BIRCH_LEAVES, { name: 'Hojas de abedul', tex: [36, 36, 36], hard: .25, opaque: false, cutout: true, drop: 'hojas' });
blk(B.PINE_LOG, { name: 'Tronco de pino', tex: [38, 38, 37], hard: 2, tool: 'hacha' });
blk(B.PINE_PLANKS, { name: 'Tablas de pino', tex: [39, 39, 39], hard: 2, tool: 'hacha' });
blk(B.PINE_LEAVES, { name: 'Hojas de pino', tex: [40, 40, 40], hard: .25, opaque: false, cutout: true, drop: 'hojas' });
blk(B.GRAVEL, { name: 'Grava', tex: [41, 41, 41], hard: .6, tool: 'pala', drop: 'grava' });
blk(B.COPPER_ORE, { name: 'Mineral de cobre', tex: [42, 42, 42], hard: 3, tool: 'pico', tier: 2 });
blk(B.RUBY_ORE, { name: 'Mineral de rubí', tex: [43, 43, 43], hard: 3.5, tool: 'pico', tier: 3, drop: I.RUBY });
blk(B.LANTERN, { name: 'Farol', tex: [44, 44, 44], opaque: false, solid: false, hard: .5, light: 13, shape: 'lantern' });
blk(B.LAMP, { name: 'Lámpara de cristal', tex: [45, 45, 45], hard: .4, light: 15, glow: true });
blk(B.BED, { name: 'Cama', tex: [46, 10, 47], opaque: false, hard: .3, shape: 'bed', hgt: .56 });
blk(B.CHEST, { name: 'Cofre', tex: [48, 48, 49, 50], hard: 2.5, tool: 'hacha' });
blk(B.DOOR, { name: 'Puerta', tex: [10, 10, 51], opaque: false, cutout: true, hard: 2, tool: 'hacha' });
blk(B.DOOR_OPEN, { name: 'Puerta abierta', tex: [10, 10, 52], opaque: false, solid: false, cutout: true, hard: 2, tool: 'hacha', drop: B.DOOR });

/* ---------------- ítems ---------------- */
export const ITEMS = {};
const it = (id, o) => { ITEMS[id] = Object.assign({ id, stack: 64 }, o); };
it(I.STICK, { name: 'Palo', fuel: 5 });
it(I.COAL, { name: 'Carbón', fuel: 80 });
it(I.IRON, { name: 'Lingote de hierro' });
it(I.GOLD, { name: 'Lingote de oro' });
it(I.DIAMOND, { name: 'Diamante' });
it(I.FEATHER, { name: 'Pluma' });
it(I.LEATHER, { name: 'Cuero' });
it(I.STRING, { name: 'Hilo' });
it(I.APPLE, { name: 'Manzana', food: 4 });
it(I.GAPPLE, { name: 'Manzana dorada', food: 4, heal: 8 });
it(I.PORK, { name: 'Cerdo crudo', food: 3 });
it(I.PORK_C, { name: 'Cerdo asado', food: 8 });
it(I.BEEF, { name: 'Carne cruda', food: 3 });
it(I.BEEF_C, { name: 'Bife', food: 8 });
it(I.MUTTON, { name: 'Cordero crudo', food: 2 });
it(I.MUTTON_C, { name: 'Cordero asado', food: 6 });
it(I.CHICKEN, { name: 'Pollo crudo', food: 2 });
it(I.CHICKEN_C, { name: 'Pollo asado', food: 6 });

export const TIERS = ['madera', 'piedra', 'hierro', 'diamante'];
const TIER_NAME = ['de madera', 'de piedra', 'de hierro', 'de diamante'];
const SPEED = [2, 4, 6, 8.5], DUR = [60, 130, 250, 1500];
const DMG = { pico: [2, 3, 4, 5], hacha: [3, 4, 5, 6], pala: [1.5, 2.5, 3.5, 4.5], espada: [4, 5, 6, 8] };
const TOOL_NAME = { pico: 'Pico', hacha: 'Hacha', pala: 'Pala', espada: 'Espada' };
for (let k = 0; k < 4; k++) {
  for (const [type, ids] of [['pico', I.PICK], ['hacha', I.AXE], ['pala', I.SHOVEL], ['espada', I.SWORD]]) {
    it(ids[k], { name: TOOL_NAME[type] + ' ' + TIER_NAME[k], stack: 1, dur: DUR[k], tool: { type, tier: k + 1, speed: type === 'espada' ? 1.5 : SPEED[k], dmg: DMG[type][k] }, fuel: k === 0 ? 10 : 0 });
  }
}
[['de cuero', 3, 80], ['de hierro', 6, 240], ['de diamante', 8, 500]].forEach(([n, a, d], k) =>
  it(I.CHEST[k], { name: 'Pechera ' + n, stack: 1, dur: d, armor: a, slot: 'pecho' }));
it(I.WINGS, { name: 'Alas de plumas', stack: 1, dur: 240, wings: true, slot: 'espalda' });
it(I.FLINT, { name: 'Pedernal' });
it(I.COPPER, { name: 'Lingote de cobre' });
it(I.RUBY, { name: 'Rubí' });
it(I.BOW, { name: 'Arco', stack: 1, dur: 300, bow: true });
it(I.ARROW, { name: 'Flecha' });
it(I.RUBY_SWORD, { name: 'Espada de rubí', stack: 1, dur: 900, tool: { type: 'espada', tier: 4, speed: 1.5, dmg: 9 } });
it(I.SPEAR, { name: 'Lanza de cobre', stack: 1, dur: 220, tool: { type: 'lanza', tier: 2, speed: 1, dmg: 5.5 }, reach: 2 });

export const isBlock = id => id > 0 && id <= MAX_BLOCK;
export const itemName = id => isBlock(id) ? BLOCKS[id].name : (ITEMS[id] ? ITEMS[id].name : '?');
export const maxStack = id => isBlock(id) ? 64 : (ITEMS[id] ? ITEMS[id].stack : 64);
export const maxDur = id => (ITEMS[id] && ITEMS[id].dur) || 0;
export const fuelOf = id => ({ [B.LOG]: 15, [B.PLANKS]: 15, [B.TABLE]: 15, [B.BIRCH_LOG]: 15, [B.BIRCH_PLANKS]: 15, [B.PINE_LOG]: 15, [B.PINE_PLANKS]: 15, [B.CHEST]: 15, [B.DOOR]: 10 })[id] || (ITEMS[id] && ITEMS[id].fuel) || 0;
export const isLog = id => id === B.LOG || id === B.BIRCH_LOG || id === B.PINE_LOG;
export const isLeaves = id => id === B.LEAVES || id === B.BIRCH_LEAVES || id === B.PINE_LEAVES;

/* lo que sale del horno */
export const SMELT = {
  [B.IRON_ORE]: I.IRON, [B.GOLD_ORE]: I.GOLD, [B.COPPER_ORE]: I.COPPER, [B.BIRCH_LOG]: I.COAL, [B.PINE_LOG]: I.COAL, [B.SNOW]: B.ICE, [B.SAND]: B.GLASS, [B.COBBLE]: B.STONE, [B.LOG]: I.COAL,
  [I.PORK]: I.PORK_C, [I.BEEF]: I.BEEF_C, [I.MUTTON]: I.MUTTON_C, [I.CHICKEN]: I.CHICKEN_C,
};
export const SMELT_TIME = 5;

/* ---------------- recetas ---------------- */
export const RECIPES = [];
const r = (pat, key, out, n = 1) => RECIPES.push({ pat, key, out, n });
const sl = (ins, out, n = 1) => RECIPES.push({ shapeless: ins, out, n });
sl([B.LOG], B.PLANKS, 4);
sl([B.BIRCH_LOG], B.BIRCH_PLANKS, 4);
sl([B.PINE_LOG], B.PINE_PLANKS, 4);
r(['P', 'P'], { P: B.PLANKS }, I.STICK, 4);
r(['PP', 'PP'], { P: B.PLANKS }, B.TABLE);
r(['CCC', 'C C', 'CCC'], { C: B.COBBLE }, B.FURNACE);
r(['C', 'S'], { C: I.COAL, S: I.STICK }, B.TORCH, 4);
r(['SS', 'SS'], { S: B.STONE }, B.BRICK, 4);
r(['HH', 'HH'], { H: I.STRING }, B.WOOL);
[B.PLANKS, B.COBBLE, I.IRON, I.DIAMOND].forEach((M, k) => {
  r(['MMM', ' S ', ' S '], { M, S: I.STICK }, I.PICK[k]);
  r(['MM', 'MS', ' S'], { M, S: I.STICK }, I.AXE[k]);
  r(['M', 'S', 'S'], { M, S: I.STICK }, I.SHOVEL[k]);
  r(['M', 'M', 'S'], { M, S: I.STICK }, I.SWORD[k]);
});
[I.LEATHER, I.IRON, I.DIAMOND].forEach((M, k) => r(['M M', 'MMM', 'MMM'], { M }, I.CHEST[k]));
r(['FSF', 'FSF', 'F F'], { F: I.FEATHER, S: I.STICK }, I.WINGS);
r(['AA', 'AA'], { A: B.SAND }, B.SANDSTONE);
r(['LLL', 'PPP'], { L: B.WOOL, P: B.PLANKS }, B.BED);
r(['PPP', 'P P', 'PPP'], { P: B.PLANKS }, B.CHEST);
r(['PP', 'PP', 'PP'], { P: B.PLANKS }, B.DOOR, 3);
r(['CCC', 'CTC', 'CCC'], { C: I.COPPER, T: B.TORCH }, B.LANTERN);
r(['VVV', 'VRV', 'VVV'], { V: B.GLASS, R: I.RUBY }, B.LAMP, 4);
r([' SH', 'S H', ' SH'], { S: I.STICK, H: I.STRING }, I.BOW);
r(['F', 'S', 'P'], { F: I.FLINT, S: I.STICK, P: I.FEATHER }, I.ARROW, 4);
r(['R', 'R', 'S'], { R: I.RUBY, S: I.STICK }, I.RUBY_SWORD);
r(['  C', ' S ', 'S  '], { C: I.COPPER, S: I.STICK }, I.SPEAR);
r(['OOO', 'OAO', 'OOO'], { O: I.GOLD, A: I.APPLE }, I.GAPPLE);

const PLANK_ALIAS = { [B.BIRCH_PLANKS]: B.PLANKS, [B.PINE_PLANKS]: B.PLANKS };   // cualquier tabla sirve
/* grid: ids (0 = vacío) de n×n. Devuelve {out, n} o null */
export function matchRecipe(grid, n) {
  let x0 = n, y0 = n, x1 = -1, y1 = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (grid[y * n + x]) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const at = (x, y) => PLANK_ALIAS[grid[(y0 + y) * n + x0 + x]] || grid[(y0 + y) * n + x0 + x];
  const items = grid.filter(Boolean).sort((a, b) => a - b);
  for (const R of RECIPES) {
    if (R.shapeless) {
      const want = [...R.shapeless].sort((a, b) => a - b);
      if (want.length === items.length && want.every((v, i) => v === items[i])) return R;
      continue;
    }
    if (R.pat.length !== h || R.pat[0].length !== w) continue;
    for (const mirror of [false, true]) {
      let ok = true;
      for (let y = 0; y < h && ok; y++) for (let x = 0; x < w && ok; x++) {
        const ch = R.pat[y][mirror ? w - 1 - x : x];
        const want = ch === ' ' ? 0 : R.key[ch];
        if (at(x, y) !== want) ok = false;
      }
      if (ok) return R;
    }
  }
  return null;
}

/* ---------------- texturas (atlas de 8×8 tiles de 16 px) ---------------- */
export const ATLAS_N = 8;
export const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = atlasCanvas.height = 16 * ATLAS_N;
const ac = atlasCanvas.getContext('2d');
const R = rng(20251205);
function tile(i, paint) {
  const ox = (i % ATLAS_N) * 16, oy = Math.floor(i / ATLAS_N) * 16;
  const px = (x, y, rgb, v = 0, a = 1) => {
    if (x < 0 || y < 0 || x > 15 || y > 15) return;
    const k = 1 + (R() - .5) * v;
    ac.fillStyle = `rgba(${rgb.map(n => Math.max(0, Math.min(255, n * k | 0))).join(',')},${a})`;
    ac.fillRect(ox + x, oy + y, 1, 1);
  };
  const fill = (rgb, v) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, rgb, v); };
  const clear = (x, y) => ac.clearRect(ox + x, oy + y, 1, 1);
  paint({ px, fill, clear });
}
const stoneBase = t => { t.fill([128, 130, 134], .2); for (let i = 0; i < 14; i++) t.px(R() * 16 | 0, R() * 16 | 0, [96, 98, 102], .1); };
const ore = (rgb, dark) => t => {
  stoneBase(t);
  for (let n = 0; n < 5; n++) {
    const cx = 2 + R() * 11 | 0, cy = 2 + R() * 11 | 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0]]) t.px(cx + dx, cy + dy, (dx + dy) % 2 ? dark : rgb, .15);
  }
};
tile(0, t => t.fill([104, 166, 76], .28));                                                             // pasto arriba
tile(1, t => { t.fill([134, 92, 60], .3); for (let x = 0; x < 16; x++) { const d = 3 + (R() * 3 | 0); for (let y = 0; y < d; y++) t.px(x, y, [104, 166, 76], .25); } });
tile(2, t => t.fill([134, 92, 60], .32));                                                              // tierra
tile(3, stoneBase);                                                                                    // piedra
tile(4, t => { for (let x = 0; x < 16; x++) { const k = x % 4 === 0 ? .72 : 1; for (let y = 0; y < 16; y++) t.px(x, y, [104 * k, 74 * k, 44 * k], .14); } });
tile(5, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) | 0; t.px(x, y, r >= 7 ? [104, 74, 44] : (r % 2 ? [178, 140, 92] : [152, 114, 72]), .1); } });
tile(6, t => { t.fill([60, 128, 56], .45); for (let i = 0; i < 22; i++) t.clear(R() * 16 | 0, R() * 16 | 0); for (let i = 0; i < 16; i++) t.px(R() * 16 | 0, R() * 16 | 0, [36, 84, 34], .1); });
tile(7, t => t.fill([226, 208, 146], .14));                                                            // arena
tile(8, t => { t.fill([196, 186, 170], .1); for (let row = 0; row < 4; row++) { const off = row % 2 ? 4 : 0; for (let b = -1; b < 2; b++) { const x0 = b * 8 + off; for (let y = row * 4; y < row * 4 + 3; y++) for (let x = x0; x < x0 + 7; x++) t.px(x, y, [160, 72, 58], .18); } } });
tile(9, t => { t.fill([112, 112, 116], .1); for (let n = 0; n < 9; n++) { const cx = R() * 14 | 0, cy = R() * 14 | 0, s = 2 + (R() * 3 | 0); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) t.px(cx + x, cy + y, [150, 150, 154], .15); } });
tile(10, t => { for (let y = 0; y < 16; y++) { const k = y % 4 === 3 ? .7 : 1; for (let x = 0; x < 16; x++) t.px(x, y, [182 * k, 140 * k, 86 * k], .12); } for (let y = 0; y < 4; y++) t.px((y * 7 + 3) % 16, y * 4 + 1, [120, 88, 50], 0); });
tile(11, ore([34, 34, 36], [60, 60, 62]));
tile(12, ore([214, 170, 136], [176, 128, 98]));
tile(13, ore([250, 214, 64], [210, 160, 30]));
tile(14, ore([90, 232, 226], [40, 170, 180]));
tile(15, t => { t.fill([62, 62, 64], .5); for (let i = 0; i < 30; i++) t.px(R() * 16 | 0, R() * 16 | 0, [28, 28, 30], .2); });
tile(16, t => { t.fill([52, 104, 196], .12); for (let i = 0; i < 10; i++) { const y = R() * 16 | 0, x = R() * 12 | 0; for (let k = 0; k < 4; k++) t.px(x + k, y, [92, 146, 228], .1); } });
tile(17, t => { t.fill([182, 140, 86], .12); for (let i = 0; i < 16; i++) { t.px(i, 0, [104, 74, 44]); t.px(i, 15, [104, 74, 44]); t.px(0, i, [104, 74, 44]); t.px(15, i, [104, 74, 44]); } for (let i = 3; i < 13; i++) { t.px(i, 7, [120, 88, 50]); t.px(7, i, [120, 88, 50]); } });
tile(18, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, y < 3 ? [150, 108, 64] : [168, 126, 76], .12); for (let y = 4; y < 15; y++) { t.px(2, y, [104, 74, 44]); t.px(13, y, [104, 74, 44]); } });
tile(19, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, y < 3 ? [150, 108, 64] : [168, 126, 76], .12); for (let y = 5; y < 12; y++) { t.px(4, y, [200, 200, 205]); t.px(5, y, [140, 140, 146]); } for (let x = 9; x < 13; x++) t.px(x, 6, [120, 80, 46]); for (let y = 6; y < 13; y++) t.px(11, y, [120, 80, 46]); });
tile(20, t => { t.fill([118, 118, 122], .14); for (let i = 0; i < 16; i++) t.px(i, 0, [86, 86, 90]); });
tile(21, t => { t.fill([118, 118, 122], .14); for (let y = 8; y < 14; y++) for (let x = 3; x < 13; x++) t.px(x, y, [30, 26, 24], .2); for (let x = 4; x < 12; x++) t.px(x, 12, [240, 140, 40], .3); for (let x = 3; x < 13; x++) t.px(x, 3, [70, 70, 74]); });
tile(22, t => { t.fill([132, 132, 136], .12); for (let y = 5; y < 11; y++) for (let x = 5; x < 11; x++) t.px(x, y, [92, 92, 96], .1); });
tile(23, t => { for (let y = 6; y < 16; y++) { t.px(7, y, [120, 84, 48], .1); t.px(8, y, [96, 66, 38], .1); } t.px(7, 4, [255, 214, 90]); t.px(8, 4, [255, 170, 40]); t.px(7, 5, [255, 240, 160]); t.px(8, 5, [255, 200, 60]); t.px(7, 3, [255, 150, 40]); t.px(8, 3, [255, 230, 120]); });
tile(24, t => { for (let i = 0; i < 16; i++) { t.px(i, 0, [210, 236, 240]); t.px(i, 15, [170, 200, 210]); t.px(0, i, [210, 236, 240]); t.px(15, i, [170, 200, 210]); } t.px(4, 3, [240, 250, 255]); t.px(5, 4, [240, 250, 255]); t.px(6, 5, [240, 250, 255]); });
tile(25, t => { t.fill([236, 236, 230], .08); for (let i = 0; i < 30; i++) t.px(R() * 16 | 0, R() * 16 | 0, [214, 214, 206], .05); });

const sand = t => t.fill([226, 208, 146], .14);
tile(26, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, y < 3 ? [220, 200, 140] : (y % 5 === 4 ? [196, 172, 110] : [214, 192, 132]), .08); });
tile(27, t => { t.fill([220, 200, 140], .08); for (let i = 0; i < 16; i++) { t.px(i, 0, [196, 172, 110]); t.px(0, i, [196, 172, 110]); } });
tile(28, t => { t.fill([242, 246, 252], .05); for (let i = 0; i < 14; i++) t.px(R() * 16 | 0, R() * 16 | 0, [214, 226, 240], .05); });
tile(29, t => { t.fill([134, 92, 60], .3); for (let x = 0; x < 16; x++) { const d = 3 + (R() * 3 | 0); for (let y = 0; y < d; y++) t.px(x, y, [242, 246, 252], .05); } });
tile(30, t => { t.fill([150, 196, 240], .08); for (let i = 0; i < 6; i++) { const x = R() * 12 | 0, y = R() * 14 | 0; for (let k = 0; k < 4; k++) t.px(x + k, y + (k >> 1), [214, 236, 255], .05); } });
tile(31, t => { t.fill([72, 140, 60], .15); for (let y = 0; y < 16; y++) { t.px(0, y, [40, 90, 34]); t.px(15, y, [40, 90, 34]); if (y % 4 === 1) { t.px(3, y, [230, 230, 200]); t.px(11, y + 2, [230, 230, 200]); } } });
tile(32, t => { t.fill([86, 150, 70], .12); for (let i = 0; i < 16; i++) { t.px(i, 0, [40, 90, 34]); t.px(i, 15, [40, 90, 34]); } t.px(7, 7, [230, 230, 200]); });
tile(33, t => { t.fill([226, 224, 214], .06); for (let i = 0; i < 9; i++) { const x = R() * 13 | 0, y = R() * 16 | 0; t.px(x, y, [40, 38, 36]); t.px(x + 1, y, [40, 38, 36]); t.px(x + 2, y, [70, 66, 60]); } });
tile(34, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) | 0; t.px(x, y, r >= 7 ? [226, 224, 214] : (r % 2 ? [214, 196, 150] : [196, 178, 130]), .08); } });
tile(35, t => { for (let y = 0; y < 16; y++) { const k = y % 4 === 3 ? .8 : 1; for (let x = 0; x < 16; x++) t.px(x, y, [214 * k, 196 * k, 146 * k], .08); } });
tile(36, t => { t.fill([128, 168, 72], .35); for (let i = 0; i < 22; i++) t.clear(R() * 16 | 0, R() * 16 | 0); });
tile(37, t => { for (let x = 0; x < 16; x++) { const k = x % 3 === 0 ? .7 : 1; for (let y = 0; y < 16; y++) t.px(x, y, [74 * k, 52 * k, 34 * k], .12); } });
tile(38, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) | 0; t.px(x, y, r >= 7 ? [74, 52, 34] : (r % 2 ? [150, 110, 70] : [122, 88, 56]), .1); } });
tile(39, t => { for (let y = 0; y < 16; y++) { const k = y % 4 === 3 ? .72 : 1; for (let x = 0; x < 16; x++) t.px(x, y, [116 * k, 84 * k, 54 * k], .1); } });
tile(40, t => { t.fill([44, 94, 62], .3); for (let i = 0; i < 18; i++) t.clear(R() * 16 | 0, R() * 16 | 0); });
tile(41, t => { t.fill([134, 128, 124], .1); for (let n = 0; n < 22; n++) { const x = R() * 15 | 0, y = R() * 15 | 0, c = [[104, 100, 98], [168, 160, 154], [90, 84, 82]][n % 3]; t.px(x, y, c, .1); t.px(x + 1, y, c, .1); t.px(x, y + 1, c, .1); } });
tile(42, ore([226, 132, 74], [176, 92, 46]));
tile(43, ore([226, 40, 70], [150, 16, 40]));
tile(44, t => { for (let y = 2; y < 15; y++) for (let x = 4; x < 12; x++) { const edge = x === 4 || x === 11 || y === 2 || y === 14; t.px(x, y, edge ? [176, 100, 52] : (y > 4 && y < 13 ? [255, 214, 120] : [196, 120, 64]), .1); } for (let x = 6; x < 10; x++) t.px(x, 1, [140, 80, 40]); });
tile(45, t => { t.fill([255, 236, 176], .06); for (let i = 0; i < 16; i++) { t.px(i, 0, [226, 200, 150]); t.px(i, 15, [226, 200, 150]); t.px(0, i, [226, 200, 150]); t.px(15, i, [226, 200, 150]); } for (let i = 4; i < 12; i++) { t.px(i, 7, [255, 255, 230]); t.px(7, i, [255, 255, 230]); } t.px(7, 7, [230, 40, 70]); t.px(8, 8, [230, 40, 70]); });
tile(46, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, y < 5 ? [240, 240, 236] : [196, 44, 52], .08); for (let x = 0; x < 16; x++) t.px(x, 5, [150, 30, 40]); });
tile(47, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, y < 9 ? [196, 44, 52] : [150, 108, 64], .08); for (let x = 0; x < 16; x++) t.px(x, 9, [120, 84, 48]); });
tile(48, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, (x === 0 || y === 0 || x === 15 || y === 15) ? [104, 70, 36] : [168, 120, 62], .1); });
tile(49, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, (x === 0 || x === 15 || y === 15 || y === 5) ? [104, 70, 36] : [168, 120, 62], .1); });
tile(50, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.px(x, y, (x === 0 || x === 15 || y === 15 || y === 5) ? [104, 70, 36] : [168, 120, 62], .1); for (let y = 4; y < 8; y++) for (let x = 7; x < 9; x++) t.px(x, y, [210, 210, 216]); });
tile(51, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const frame = x < 2 || x > 13 || y === 0 || y === 15 || y === 8; t.px(x, y, frame ? [120, 84, 48] : [170, 126, 76], .1); } for (let y = 2; y < 7; y++) for (let x = 4; x < 12; x++) t.clear(x, y); t.px(12, 10, [210, 200, 120]); });
tile(52, t => { for (let y = 0; y < 16; y++) for (let x = 0; x < 3; x++) t.px(x, y, x === 2 ? [120, 84, 48] : [170, 126, 76], .1); });

/* ---------------- íconos (16×16) ---------------- */
const iconCache = {};
function iconCanvas() { const c = document.createElement('canvas'); c.width = c.height = 16; return c; }
function pixelPainter(g) {
  const set = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  return { set, line, rect };
}
const MAT = ['#a8793e', '#8d8d92', '#e2e2e6', '#5fe8de'], MAT_D = ['#6b4a22', '#56565a', '#9a9aa2', '#1f9e9a'];
const HANDLE = '#7a5428', HANDLE_D = '#4e3416';
function paintItem(id, g) {
  const p = pixelPainter(g);
  const tierOf = arr => arr.indexOf(id);
  const handle = () => { p.line(3, 13, 10, 6, HANDLE); p.line(4, 13, 11, 6, HANDLE_D); };
  let k;
  if ((k = tierOf(I.PICK)) >= 0) { handle(); p.line(3, 4, 7, 2, MAT_D[k]); p.line(8, 2, 13, 7, MAT_D[k]); p.line(4, 3, 7, 1, MAT[k]); p.line(8, 1, 14, 7, MAT[k]); p.rect(7, 2, 3, 2, MAT[k]); return; }
  if ((k = tierOf(I.AXE)) >= 0) { handle(); p.rect(8, 2, 5, 4, MAT[k]); p.rect(11, 5, 3, 3, MAT[k]); p.line(8, 6, 13, 8, MAT_D[k]); return; }
  if ((k = tierOf(I.SHOVEL)) >= 0) { handle(); p.rect(10, 2, 4, 4, MAT[k]); p.line(10, 5, 13, 5, MAT_D[k]); p.set(11, 6, MAT_D[k]); return; }
  if ((k = tierOf(I.SWORD)) >= 0) { p.line(3, 12, 12, 3, MAT[k]); p.line(4, 12, 13, 3, MAT_D[k]); p.line(2, 10, 6, 14, HANDLE_D); p.line(2, 14, 4, 12, HANDLE); p.set(13, 2, MAT[k]); return; }
  if ((k = tierOf(I.CHEST)) >= 0) {
    const c = ['#8a5a30', '#d6d6dc', '#5fe8de'][k], d = ['#5a3818', '#8f8f98', '#1f9e9a'][k];
    p.rect(2, 3, 4, 3, c); p.rect(10, 3, 4, 3, c); p.rect(3, 5, 10, 9, c); p.line(3, 13, 12, 13, d); p.line(8, 6, 8, 12, d); p.rect(6, 3, 4, 2, 'rgba(0,0,0,0)'); return;
  }
  if (id === I.RUBY_SWORD) { p.line(3, 12, 12, 3, '#ff4a6e'); p.line(4, 12, 13, 3, '#a8163a'); p.line(2, 10, 6, 14, HANDLE_D); p.line(2, 14, 4, 12, HANDLE); p.set(13, 2, '#ff9ab0'); return; }
  switch (id) {
    case I.FLINT: p.rect(5, 4, 6, 8, '#3a3a40'); p.rect(4, 6, 8, 5, '#3a3a40'); p.set(6, 5, '#6a6a74'); p.line(5, 11, 10, 11, '#24242a'); return;
    case I.COPPER: p.rect(3, 8, 10, 4, '#e0884a'); p.rect(5, 6, 6, 2, '#e0884a'); p.line(3, 11, 12, 11, '#a0542a'); p.line(5, 6, 10, 6, '#ffc08a'); return;
    case I.RUBY: p.rect(5, 4, 6, 2, '#ff9ab0'); p.rect(3, 6, 10, 2, '#ff4a6e'); p.rect(5, 8, 6, 2, '#d81e4a'); p.rect(7, 10, 2, 2, '#a8163a'); return;
    case I.BOW: for (let i = 0; i < 12; i++) { const a = -1.2 + i * .22; p.set(Math.round(7 + Math.cos(a) * 6) - 3, Math.round(8 + Math.sin(a) * 6), i % 2 ? HANDLE : HANDLE_D); } p.line(4, 2, 4, 14, '#eeeeee'); return;
    case I.ARROW: p.line(3, 13, 11, 5, HANDLE); p.rect(11, 3, 2, 3, '#4a4a52'); p.set(13, 3, '#4a4a52'); p.line(2, 12, 4, 14, '#f4f4f4'); p.line(3, 11, 5, 13, '#dcdcdc'); return;
    case I.SPEAR: p.line(2, 14, 11, 5, HANDLE); p.line(3, 14, 12, 5, HANDLE_D); p.rect(11, 2, 3, 3, '#e0884a'); p.set(14, 1, '#ffc08a'); p.set(12, 4, '#a0542a'); return;
    case I.STICK: p.line(4, 13, 11, 2, HANDLE); p.line(5, 13, 12, 2, HANDLE_D); return;
    case I.COAL: p.rect(4, 5, 8, 7, '#2a2a2c'); p.rect(5, 4, 5, 9, '#2a2a2c'); p.set(6, 6, '#58585c'); p.set(9, 9, '#48484c'); return;
    case I.IRON: case I.GOLD: {
      const c = id === I.IRON ? '#dcdce2' : '#f6d24a', d = id === I.IRON ? '#8f8f98' : '#c08a18';
      p.rect(3, 8, 10, 4, c); p.rect(5, 6, 6, 2, c); p.line(3, 11, 12, 11, d); p.line(5, 6, 10, 6, '#fff'); return;
    }
    case I.DIAMOND: p.rect(5, 4, 6, 2, '#a8fff8'); p.rect(3, 6, 10, 2, '#5fe8de'); p.rect(5, 8, 6, 2, '#2fc8c0'); p.rect(7, 10, 2, 2, '#1f9e9a'); return;
    case I.FEATHER: p.line(4, 13, 11, 3, '#c8c8c8'); for (let i = 0; i < 7; i++) { p.line(5 + i, 11 - i, 7 + i, 11 - i - 1, '#f4f4f4'); } return;
    case I.LEATHER: p.rect(4, 3, 8, 10, '#8a5a30'); p.rect(3, 5, 10, 6, '#8a5a30'); p.set(6, 6, '#6a4220'); p.set(9, 9, '#6a4220'); return;
    case I.STRING: p.line(3, 4, 7, 8, '#eeeeee'); p.line(7, 8, 5, 12, '#eeeeee'); p.line(5, 12, 12, 11, '#eeeeee'); p.line(12, 11, 11, 4, '#dddddd'); return;
    case I.APPLE: case I.GAPPLE: {
      const c = id === I.APPLE ? '#d8322c' : '#f6d24a', d = id === I.APPLE ? '#8e1c18' : '#c08a18';
      p.rect(4, 5, 8, 8, c); p.rect(3, 6, 10, 6, c); p.rect(5, 12, 6, 1, d); p.set(5, 6, '#fff'); p.line(8, 2, 8, 5, '#5a3a1a'); p.rect(9, 3, 2, 1, '#4a9a3a'); return;
    }
    case I.PORK: case I.BEEF: case I.MUTTON: {
      const c = { [I.PORK]: '#f0a0a0', [I.BEEF]: '#c8463e', [I.MUTTON]: '#d86a5e' }[id];
      p.rect(3, 5, 10, 7, c); p.rect(4, 4, 7, 9, c); p.line(5, 7, 10, 7, '#fff2e8'); p.set(11, 10, '#f8e8e0'); return;
    }
    case I.PORK_C: case I.BEEF_C: case I.MUTTON_C: {
      p.rect(3, 5, 10, 7, '#9a5a2c'); p.rect(4, 4, 7, 9, '#9a5a2c'); p.line(5, 7, 10, 7, '#c88a4a'); p.set(11, 10, '#6a3a18'); return;
    }
    case I.CHICKEN: case I.CHICKEN_C: {
      const c = id === I.CHICKEN ? '#f4c8b8' : '#c8843e';
      p.rect(4, 4, 7, 7, c); p.rect(3, 5, 9, 5, c); p.line(10, 10, 13, 13, '#f8f0e8'); p.set(13, 12, '#f8f0e8'); return;
    }
    case I.WINGS:
      for (let s of [-1, 1]) { const x0 = s < 0 ? 7 : 8; for (let i = 0; i < 6; i++) p.line(x0, 3 + i, x0 + s * (6 - i), 4 + i * 1.5 | 0, i % 2 ? '#e8e8e8' : '#ffffff'); }
      p.line(7, 2, 7, 12, HANDLE); p.line(8, 2, 8, 12, HANDLE_D); return;
  }
  p.rect(4, 4, 8, 8, '#f0f');
}
const SIDE_ICON = { [B.GRASS]: 1, [B.LOG]: 4, [B.TABLE]: 19, [B.FURNACE]: 21, [B.SNOW_GRASS]: 29, [B.BIRCH_LOG]: 33, [B.PINE_LOG]: 37, [B.CHEST]: 50, [B.BED]: 46, [B.CACTUS]: 31 };
export function iconURL(id) {
  if (iconCache[id]) return iconCache[id];
  const c = iconCanvas(), g = c.getContext('2d');
  if (isBlock(id)) {
    const t = SIDE_ICON[id] ?? BLOCKS[id].tex[2];
    g.drawImage(atlasCanvas, (t % ATLAS_N) * 16, Math.floor(t / ATLAS_N) * 16, 16, 16, 0, 0, 16, 16);
  } else paintItem(id, g);
  return iconCache[id] = c.toDataURL();
}
const iconTexCache = {};
export function iconTexture(id) {                 // para los ítems tirados en el piso
  if (iconTexCache[id]) return iconTexCache[id];
  const img = new Image(); img.src = iconURL(id);
  const t = new THREE.Texture(img); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  img.onload = () => { t.needsUpdate = true; };
  return iconTexCache[id] = t;
}

/* todo lo que aparece en el inventario del modo creativo */
export const CREATIVE_LIST = [
  B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.LOG, B.PLANKS, B.LEAVES, B.SAND, B.GLASS, B.BRICK, B.WOOL,
  B.COAL_ORE, B.IRON_ORE, B.GOLD_ORE, B.DIAMOND_ORE, B.TABLE, B.FURNACE, B.TORCH, B.WATER, B.BEDROCK,
  B.BIRCH_LOG, B.BIRCH_PLANKS, B.BIRCH_LEAVES, B.PINE_LOG, B.PINE_PLANKS, B.PINE_LEAVES,
  B.SANDSTONE, B.SNOW_GRASS, B.SNOW, B.ICE, B.CACTUS, B.GRAVEL, B.COPPER_ORE, B.RUBY_ORE,
  B.LANTERN, B.LAMP, B.BED, B.CHEST, B.DOOR,
];
