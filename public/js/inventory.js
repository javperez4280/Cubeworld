/* Inventario, horno y lo que se puede equipar. Un casillero es {id, n, d} (d = durabilidad que le queda). */
import { maxStack, maxDur, ITEMS, SMELT, SMELT_TIME, fuelOf } from './blocks.js';

export const newStack = (id, n = 1, d) => ({ id, n, d: d ?? (maxDur(id) || undefined) });
const canStack = (a, b) => a && b && a.id === b.id && maxStack(a.id) > 1;

export class Inventory {
  constructor() {
    this.slots = new Array(36).fill(null);      // 0-8 barra de abajo, 9-35 mochila
    this.equip = { pecho: null, espalda: null };
    this.sel = 0;
  }
  get held() { return this.slots[this.sel]; }
  /* agrega y devuelve cuántos no entraron */
  add(id, n = 1, d) {
    const ms = maxStack(id);
    if (ms > 1) for (let i = 0; i < 36 && n > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === id && s.n < ms) { const k = Math.min(n, ms - s.n); s.n += k; n -= k; }
    }
    for (let i = 0; i < 36 && n > 0; i++) if (!this.slots[i]) {
      const k = Math.min(n, ms); this.slots[i] = newStack(id, k, d); n -= k;
    }
    return n;
  }
  addStack(s) { return s ? this.add(s.id, s.n, s.d) : 0; }
  count(id) { return this.slots.reduce((t, s) => t + (s && s.id === id ? s.n : 0), 0); }
  take(id, n = 1) {
    for (let i = 35; i >= 0 && n > 0; i--) { const s = this.slots[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (s.n <= 0) this.slots[i] = null; } }
    return n <= 0;
  }
  consumeHeld(n = 1) { const s = this.held; if (!s) return; s.n -= n; if (s.n <= 0) this.slots[this.sel] = null; }
  /* gasta durabilidad; devuelve true si se rompió */
  wear(slotObj, setter, amount = 1) {
    if (!slotObj || !maxDur(slotObj.id)) return false;
    slotObj.d = (slotObj.d ?? maxDur(slotObj.id)) - amount;
    if (slotObj.d <= 0) { setter(null); return true; }
    return false;
  }
  wearHeld(amount = 1) { return this.wear(this.held, v => { this.slots[this.sel] = v; }, amount); }
  armor() { const c = this.equip.pecho; return c && ITEMS[c.id] ? ITEMS[c.id].armor || 0 : 0; }
  empty() { this.slots.fill(null); this.equip.pecho = this.equip.espalda = null; }
  all() { return [...this.slots, this.equip.pecho, this.equip.espalda].filter(Boolean); }
  toJSON() { return { slots: this.slots, equip: this.equip, sel: this.sel }; }
  load(o) {
    if (!o) return;
    this.slots = (o.slots || []).slice(0, 36).map(s => s && s.id ? { id: s.id, n: s.n, d: s.d } : null);
    while (this.slots.length < 36) this.slots.push(null);
    this.equip = { pecho: o.equip?.pecho || null, espalda: o.equip?.espalda || null };
    this.sel = o.sel | 0;
  }
}

/* ---------- hornos: uno por bloque, siguen cocinando aunque cierres la ventana ---------- */
export class Furnaces {
  constructor() { this.map = new Map(); }
  get(key) { let f = this.map.get(key); if (!f) this.map.set(key, f = { inp: null, fuel: null, out: null, burn: 0, burnMax: 0, cook: 0 }); return f; }
  remove(key) { const f = this.map.get(key); this.map.delete(key); return f ? [f.inp, f.fuel, f.out].filter(Boolean) : []; }
  tick(dt) {
    for (const f of this.map.values()) {
      const res = f.inp ? SMELT[f.inp.id] : null;
      const fits = res && (!f.out || (f.out.id === res && f.out.n < maxStack(res)));
      if (f.burn <= 0 && fits && f.fuel && fuelOf(f.fuel.id)) {
        f.burn = f.burnMax = fuelOf(f.fuel.id);
        f.fuel.n--; if (f.fuel.n <= 0) f.fuel = null;
      }
      if (f.burn > 0) {
        f.burn -= dt;
        if (fits) {
          f.cook += dt;
          if (f.cook >= SMELT_TIME) {
            f.cook = 0;
            if (f.out) f.out.n++; else f.out = newStack(res, 1);
            f.inp.n--; if (f.inp.n <= 0) f.inp = null;
          }
        } else f.cook = 0;
      } else f.cook = Math.max(0, f.cook - dt * 2);
    }
  }
  toJSON() { return [...this.map].filter(([, f]) => f.inp || f.fuel || f.out); }
  load(a) { this.map = new Map(Array.isArray(a) ? a : []); }
}

/* ---------- cofres: 27 casilleros por bloque ---------- */
export class Chests {
  constructor() { this.map = new Map(); }
  get(key) { let c = this.map.get(key); if (!c) this.map.set(key, c = new Array(27).fill(null)); return c; }
  remove(key) { const c = this.map.get(key); this.map.delete(key); return c ? c.filter(Boolean) : []; }
  toJSON() { return [...this.map].filter(([, a]) => a.some(Boolean)); }
  load(a) { this.map = new Map(Array.isArray(a) ? a : []); }
}

export { canStack };
