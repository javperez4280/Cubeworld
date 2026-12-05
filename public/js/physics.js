/* Choques con los bloques, para el jugador, los mobs y los ítems tirados. */
import { B } from './blocks.js';
import { isSolid } from './world.js';

export function collides(world, x, y, z, hw, h) {
  for (let bx = Math.floor(x - hw); bx <= Math.floor(x + hw - 1e-4); bx++)
    for (let by = Math.floor(y); by <= Math.floor(y + h - 1e-4); by++)
      for (let bz = Math.floor(z - hw); bz <= Math.floor(z + hw - 1e-4); bz++)
        if (isSolid(world.get(bx, by, bz))) return true;
  return false;
}

/* mueve la entidad e = {x,y,z,vx,vy,vz,hw,h}; deja e.ground, e.hitWall, e.hitSpeed */
export function moveEnt(world, e, dt) {
  const n = Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy), Math.abs(e.vz)) * dt / 0.05) || 1;
  const h = dt / n;
  e.ground = false; e.hitWall = false; e.hitSpeed = 0;
  for (let i = 0; i < n; i++) {
    e.x += e.vx * h;
    if (collides(world, e.x, e.y, e.z, e.hw, e.h)) { e.x -= e.vx * h; e.hitWall = true; e.hitSpeed = Math.max(e.hitSpeed, Math.abs(e.vx)); e.vx = 0; }
    e.z += e.vz * h;
    if (collides(world, e.x, e.y, e.z, e.hw, e.h)) { e.z -= e.vz * h; e.hitWall = true; e.hitSpeed = Math.max(e.hitSpeed, Math.abs(e.vz)); e.vz = 0; }
    e.y += e.vy * h;
    if (collides(world, e.x, e.y, e.z, e.hw, e.h)) { e.y -= e.vy * h; if (e.vy < 0) e.ground = true; e.landSpeed = e.vy; e.vy = 0; }
  }
}

export const inWater = (world, x, y, z) => world.get(Math.floor(x), Math.floor(y), Math.floor(z)) === B.WATER;
