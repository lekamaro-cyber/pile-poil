// Chocs du ballon contre les corps des joueurs (joueurs de champ, mur, gardien). Chaque partie du corps est une
// « gélule » : un segment A-B épaissi d'un rayon r. Le ballon rebondit selon l'angle du choc, la vitesse du corps
// et la souplesse de la partie touchée : aucune part de hasard, c'est la géométrie qui décide.
import { BALL, KEEPER } from '../config.js';

const R = BALL.radius;

// Le ballon touche-t-il la gélule ? Renvoie null, ou { nx, ny, nz } (direction du choc, vers le ballon),
// s (0 = point A, 1 = point B) et la profondeur d'enfoncement.
export function capsuleHit(pos, ax, ay, az, bx, by, bz, r) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const L2 = abx * abx + aby * aby + abz * abz;
  let s = L2 > 1e-9 ? ((pos.x - ax) * abx + (pos.y - ay) * aby + (pos.z - az) * abz) / L2 : 0;
  s = Math.max(0, Math.min(1, s));
  const cx = ax + abx * s, cy = ay + aby * s, cz = az + abz * s;
  let nx = pos.x - cx, ny = pos.y - cy, nz = pos.z - cz;
  const d = Math.hypot(nx, ny, nz), min = r + R;
  if (d >= min) return null;
  if (d < 1e-6) {
    nx = -1;
    ny = 0;
    nz = 0;
  } else {
    nx /= d;
    ny /= d;
    nz /= d;
  }
  return { nx, ny, nz, s, depth: min - d, cx, cy, cz };
}

// Rebond : restitution = part de la vitesse « dans le corps » renvoyée ; keep = part de la vitesse le long du
// corps gardée ; spinKeep = rotation gardée. bodyVel : vitesse du corps (un gardien qui plonge, un pied qui
// tacle poussent le ballon). Renvoie false si le ballon s'éloignait déjà (pas de choc).
export function bounceOff(ball, hit, restitution, keep, spinKeep, bodyVel = null) {
  const p = ball.pos, v = ball.vel;
  p.x += hit.nx * hit.depth;
  p.y += hit.ny * hit.depth;
  p.z += hit.nz * hit.depth;
  if (p.y < R) p.y = R;
  const bx = bodyVel ? bodyVel.x : 0, by = bodyVel ? bodyVel.y : 0, bz = bodyVel ? bodyVel.z : 0;
  let rx = v.x - bx, ry = v.y - by, rz = v.z - bz;  // vitesse du ballon vue du corps
  const vn = rx * hit.nx + ry * hit.ny + rz * hit.nz;
  if (vn >= 0) return false;
  const tx = rx - vn * hit.nx, ty = ry - vn * hit.ny, tz = rz - vn * hit.nz;
  rx = tx * keep - vn * restitution * hit.nx;
  ry = ty * keep - vn * restitution * hit.ny;
  rz = tz * keep - vn * restitution * hit.nz;
  v.set(rx + bx, ry + by, rz + bz);
  ball.spin.multiplyScalar(spinKeep);
  return true;
}

// ---------- Joueur de champ : jambes et buste (une gélule), tête (une petite boule) ----------
export function playerHit(pos, p) {
  const y0 = p.lift + 0.12, y1 = p.lift + 1.5;
  return capsuleHit(pos, p.pos.x, y0, p.pos.z, p.pos.x, y1, p.pos.z, 0.2)
    || capsuleHit(pos, p.pos.x, p.lift + 1.72, p.pos.z, p.pos.x, p.lift + 1.72, p.pos.z, 0.12);
}

// ---------- Gardien ----------
// Direction « vers le haut du corps », selon sa bascule (plongeon) et son orientation
export function bodyAxis(p) {
  const r = p.pose.roll, h = p.heading;
  return { x: -Math.sin(r) * Math.cos(h), y: Math.cos(r), z: Math.sin(r) * Math.sin(h) };
}
// Hanches du gardien (pivot du corps)
function hips(k) {
  return { x: k.pos.x, y: k.lift + 0.95 + k.pose.bob, z: k.pos.z };
}

// Gardien debout : ses mains vont vers un ballon qui arrive près de lui (6 m/s au plus). active : un tir arrive.
export function updateHands(k, ball, dt, active) {
  if (!k.hand) k.hand = { x: 0, y: 0, z: 0 };
  const hd = k.hand, b = ball;
  let tx = 0, ty = 0, tz = 0;
  if (active && k.state === 'run') {
    const u = bodyAxis(k), P = hips(k);
    const cx = P.x + u.x * 0.45, cy = P.y + u.y * 0.45, cz = P.z + u.z * 0.45;
    const dx = b.pos.x - cx, dy = b.pos.y - cy, dz = b.pos.z - cz, d = Math.hypot(dx, dy, dz);
    const coming = b.vel.x * (k.pos.x - b.pos.x) + b.vel.z * (k.pos.z - b.pos.z) > 0;
    if (d < 2.4 && coming) {
      const s = Math.min(0.95, d) / (d || 1);
      tx = dx * s;
      ty = dy * s;
      tz = dz * s;
    }
  }
  const ex = tx - hd.x, ey = ty - hd.y, ez = tz - hd.z, e = Math.hypot(ex, ey, ez), max = 6 * dt;
  const f = e > max ? max / e : 1;
  hd.x += ex * f;
  hd.y += ey * f;
  hd.z += ez * f;
  k.reach = Math.min(1, Math.hypot(hd.x, hd.y, hd.z) / 0.95);
}

// Le ballon touche-t-il le gardien ? Renvoie null, ou { hit, catchable, fingertip, kv } :
// catchable : dans les mains et pas trop fort (il peut le capter) ; fingertip : du bout des doigts en plongeon ;
// kv : vitesse du corps à cet endroit.
export function keeperContact(ball, k) {
  const b = ball, u = bodyAxis(k), P = hips(k);
  const diving = k.state === 'dive', airborne = k.lift > 0.02;
  const top = diving || airborne ? 1.08 : 0.82;
  const parts = [[P.x - u.x * 0.92, P.y - u.y * 0.92, P.z - u.z * 0.92, P.x + u.x * top, P.y + u.y * top, P.z + u.z * top, diving ? 0.2 : 0.24, 'body']];
  const hd = k.hand || { x: 0, y: 0, z: 0 };
  if (!diving && Math.hypot(hd.x, hd.y, hd.z) > 0.05) {
    const cx = P.x + u.x * 0.45, cy = P.y + u.y * 0.45, cz = P.z + u.z * 0.45;
    parts.push([cx, cy, cz, cx + hd.x, cy + hd.y, cz + hd.z, 0.13, 'hands']);
  }
  for (const [ax, ay, az, bx, by, bz, r, part] of parts) {
    const hit = capsuleHit(b.pos, ax, ay, az, bx, by, bz, r);
    if (!hit) continue;
    const kv = { x: k.vel.x, y: k.liftV, z: k.vel.z };
    const rel = Math.hypot(b.vel.x - kv.x, b.vel.y - kv.y, b.vel.z - kv.z);
    const atHands = part === 'hands' || hit.s > 0.62;
    const fingertip = diving && hit.s > 0.9;
    return { hit, kv, fingertip, hands: atHands, catchable: atHands && !fingertip && rel < KEEPER.catchSpeed * (diving ? 0.8 : 1) };
  }
  return null;
}
// Le ballon renvoyé par le gardien : gants souples (il amortit), corps un peu plus dur, bout des doigts : il dévie
export function keeperDeflect(ball, c) {
  if (c.fingertip) return bounceOff(ball, c.hit, 0.2, 0.85, 0.5, c.kv);
  if (c.hands) return bounceOff(ball, c.hit, 0.22, 0.5, 0.3, c.kv);
  return bounceOff(ball, c.hit, 0.32, 0.55, 0.3, c.kv);
}
// Ballon tenu dans les mains : devant la poitrine (ou au bout des bras en plongeon)
export function holdPoint(k, out) {
  const u = bodyAxis(k), P = hips(k);
  const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
  out.set(P.x + u.x * 0.6 + fx * 0.25, Math.max(R, P.y + u.y * 0.6), P.z + u.z * 0.6 + fz * 0.25);
  return out;
}
