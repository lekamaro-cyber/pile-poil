// IA de base (étape 1) : placement selon la formation, pressing du porteur, couverture, porteur adverse qui
// dribble, passe ou tire, gardiens qui se placent, anticipent les tirs et plongent.
// L'étape 2 la remplacera par une IA collective plus fine (appels, démarquage, marquage, pressing organisé).
import { PITCH, PLAYER, KEEPER, AI, MATCH, DEFENDERS } from '../config.js';
import { simulate } from '../physics/ballPhysics.js';
import { diveTo } from './setPieceAI.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2 = (p, b) => (p.pos.x - b.pos.x) ** 2 + (p.pos.z - b.pos.z) ** 2;

export function updateAI(m, dt) {
  const ball = m.ball, owner = ball.owner;
  for (const team of m.teams) {
    const hasBall = !!owner && owner.team === team.index;
    const attacking = hasBall || (!owner && ball.lastTouch && ball.lastTouch.team === team.index);
    let presser = null, cover = null, presser2 = null;
    if (m.state === 'play' && !hasBall) {
      const ranked = team.players.filter((p) => !p.isKeeper && p !== m.controlled).sort((a, b) => dist2(a, ball) - dist2(b, ball));
      // Celui qui presse garde son rôle tant qu'un coéquipier n'est pas nettement plus près (sinon deux joueurs
      // échangeraient leur rôle à chaque image et partiraient dans tous les sens)
      const prev = team.presserMem;
      if (prev && ranked.includes(prev) && ranked[0] !== prev && Math.sqrt(dist2(prev, ball)) < Math.sqrt(dist2(ranked[0], ball)) + 2.5) {
        ranked.splice(ranked.indexOf(prev), 1);
        ranked.unshift(prev);
      }
      if (team.index === 0 && !m.autoplay) {
        // Équipe du joueur : c'est lui qui presse. Un coéquipier va au ballon libre seulement s'il est nettement plus près.
        const userD = m.controlled ? Math.sqrt(dist2(m.controlled, ball)) : Infinity;
        if (!owner && ranked[0] && Math.sqrt(dist2(ranked[0], ball)) < userD - 4) presser = ranked[0];
        if (owner) cover = ranked[0];
      } else {  // adversaires (et ton équipe en mode démo, où l'ordinateur joue les deux équipes)
        presser = ranked[0];
        cover = owner ? ranked[1] : null;
        // Difficile et Légende : un deuxième adversaire vient aussi presser ton porteur s'il est assez près
        if (owner && team.index === 1 && m.diff.pressers >= 2 && ranked[1] && Math.sqrt(dist2(ranked[1], ball)) < 14) {
          presser2 = ranked[1];
          cover = ranked[2] || null;
        }
      }
    }
    team.presserMem = presser;
    for (const p of team.players) {
      p.pokeCool = Math.max(0, (p.pokeCool || 0) - dt);
      if (p.isKeeper) {
        keeperAI(m, p, dt);
        continue;
      }
      if (p === m.controlled && m.state === 'play') continue;  // dirigé par le joueur
      if (m.state !== 'play') {
        formation(m, team, p, attacking, 0.7);
        continue;
      }
      if (p === owner) {
        carrierAI(m, p, dt);
        continue;
      }
      if (p.receiveT > 0) {  // une passe arrive pour lui : il va à sa rencontre
        p.receiveT -= dt;
        p.moveTo(p.receiveX, p.receiveZ, PLAYER.runSpeed, 0.2);
        p.face(ball.pos.x, ball.pos.z);
        continue;
      }
      if (p === presser || p === presser2) {
        press(m, p);
        continue;
      }
      if (p === cover) {
        coverBall(m, team, p);
        continue;
      }
      formation(m, team, p, attacking, 1);
    }
  }
}

// Place dans le bloc de l'équipe : poste de la formation, décalé selon la position du ballon
function formation(m, team, p, attacking, speedMul) {
  const b = m.ball.pos;
  const prog = b.x * team.dir;  // avancée du ballon vue par l'équipe (+ = vers le but adverse)
  let u = (p.slot.x - 0.5) * PITCH.length * 0.78 + prog * 0.5 + (attacking ? 7 : -3);
  if (!attacking && DEFENDERS.includes(p.role)) u = Math.min(u, prog - 3);  // défenseurs entre le ballon et le but
  if (attacking && p.role === 'ST') u = Math.max(u, Math.min(prog + 9, PITCH.halfL - 12));  // attaquants devant le ballon
  u = clamp(u, -PITCH.halfL + 6, PITCH.halfL - 8);
  const z = clamp(p.slot.z * PITCH.halfW * (attacking ? 0.85 : 0.62) * team.dir + b.z * (attacking ? 0.25 : 0.4), -PITCH.halfW + 2, PITCH.halfW - 2);
  const x = u * team.dir;
  const d = Math.hypot(x - p.pos.x, z - p.pos.z);
  p.moveTo(x, z, (d > 12 ? PLAYER.runSpeed : d > 3 ? PLAYER.jogSpeed : 2.2) * speedMul, 0.8);
  p.face(b.x, b.z);
}

function press(m, p) {
  const b = m.ball;
  const tx = b.pos.x + b.vel.x * 0.25, tz = b.pos.z + b.vel.z * 0.25;
  const d = Math.hypot(tx - p.pos.x, tz - p.pos.z);
  p.moveTo(tx, tz, d > 8 ? PLAYER.sprintSpeed * 0.95 : PLAYER.runSpeed, 0.1);
  if (b.owner && b.owner.team !== p.team) m.tryPoke(p);
}

// Couverture : entre le ballon et son propre but, à 7 m du ballon
function coverBall(m, team, p) {
  const b = m.ball.pos, gx = -team.dir * PITCH.halfL;
  const dx = gx - b.x, dz = -b.z, d = Math.hypot(dx, dz) || 1, r = Math.min(7, d * 0.5);
  p.moveTo(b.x + (dx / d) * r, b.z + (dz / d) * r, PLAYER.runSpeed, 0.5);
  p.face(b.x, b.z);
}

// Porteur du ballon contrôlé par l'IA
function carrierAI(m, p, dt) {
  const team = m.teams[p.team], gx = team.dir * PITCH.halfL;
  p.aiT = (p.aiT || 0) + dt;
  const kickable = m.canKick(p);  // ballon à portée de pied (sinon il continue sa conduite de balle)
  if (m.kickoffT > 0) {  // coup d'envoi : passe en retrait
    if (p.aiT > MATCH.kickoffPass && kickable) m.aiPass(p, 'back');
    else p.move(0, 0, 0);
    return;
  }
  const toGoal = Math.hypot(gx - p.pos.x, p.pos.z);
  let near = null, nearD = Infinity;
  for (const o of m.teams[1 - p.team].players) {
    const d = Math.sqrt(dist2(o, p));
    if (d < nearD) { near = o; nearD = d; }
  }
  const pressure = p.team === 1 ? m.diff.pressure : AI.passPressure;
  // 1. Tirer quand le but est à portée et l'angle correct
  if (kickable && toGoal < AI.shootRange && Math.abs(p.pos.z) < 18 && (toGoal < 17 || nearD < 4 || p.aiT > 0.9)) {
    m.shoot(p, 0.55 + Math.random() * 0.3, null);
    return;
  }
  // 2. Sous pression : passe vers l'avant si possible, en retrait seulement si le défenseur est collé
  if (kickable && nearD < pressure && p.aiT > 0.3) {
    if (m.aiPass(p, 'forward')) return;
    if (nearD < 1.8 && m.aiPass(p, 'any')) return;
  }
  // 3. De temps en temps, une passe qui fait avancer le jeu vers un coéquipier démarqué
  if (kickable && p.aiT > 1.5 && Math.random() < dt * 1.2 && m.aiPass(p, 'forward')) return;
  // Dribble vers le but en s'écartant du défenseur le plus proche
  let dx = gx - p.pos.x, dz = -p.pos.z * 0.3;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d;
  dz /= d;
  if (near && nearD < 5) {
    const ax = p.pos.x - near.pos.x, az = p.pos.z - near.pos.z, ad = Math.hypot(ax, az) || 1;
    dx += (ax / ad) * 0.7;
    dz += (az / ad) * 0.7;
  }
  p.move(dx, dz, PLAYER.runSpeed * PLAYER.dribbleFactor);
}

// Où le ballon va-t-il passer le plan x = planeX ? Même physique que le vrai ballon (gravité, air, effet) ;
// spinRead : part de l'effet que le gardien voit venir
function predictCross(b, planeX, maxT, spinRead) {
  const dir = Math.sign(planeX - b.pos.x) || 1;
  let px = b.pos.x, py = b.pos.y, pz = b.pos.z, pt = 0, res = null;
  const w = { x: b.spin.x * spinRead, y: b.spin.y * spinRead, z: b.spin.z * spinRead };
  simulate(b.pos, b.vel, w, 1 / 120, maxT, (x, y, z, t) => {
    if ((x - planeX) * dir >= 0) {
      const k = (planeX - px) / ((x - px) || 1e-9);
      res = { y: py + (y - py) * k, z: pz + (z - pz) * k, t: pt + (t - pt) * k };
      return true;
    }
    px = x; py = y; pz = z; pt = t;
    return false;
  });
  return res;
}

// Gardien : placement sur la bissectrice, lecture des tirs (il voit le ballon partir, prévoit sa trajectoire
// après un temps de réaction), pas chassés puis plongeon ; sortie sur ballon libre dans la surface.
// Ses arrêts sont de vrais chocs ballon-corps (match.keeperSaves) : il doit vraiment arriver sur le ballon.
function keeperAI(m, k, dt) {
  const team = m.teams[k.team], b = m.ball, s = -team.dir, gx = s * PITCH.halfL, halfGoal = PITCH.goalWidth / 2;
  if (b.owner === k) {  // il a le ballon dans les mains : il relance après un court instant
    k.move(0, 0, 0);
    k.face(0, 0);
    k.holdT = (k.holdT || 0) - dt;
    if (k.holdT <= 0 && m.state === 'play') m.keeperRelease(k);
    return;
  }
  if (k.state === 'dive') return;
  const skill = k.team === 1 ? m.diff.oppKeeper : m.diff.ourKeeper;
  let tx = null, tz = null;
  if (m.state === 'play' && !b.owner && s * b.vel.x > 5) {  // ballon qui vient vers son but
    k.react = (k.react || 0) + dt;
    if (k.react > KEEPER.reaction / skill) {
      const c = predictCross(b, k.pos.x, 1.6, Math.min(0.9, 0.45 * skill));
      if (c && Math.abs(c.z) < halfGoal + 0.6 && c.y < PITCH.goalHeight + 0.4) {
        const dz = c.z - k.pos.z, S = KEEPER.diveSpeed * skill;
        const lat = Math.max(0, Math.abs(dz) - 1.0);
        const tNeed = lat > 0 ? -Math.log(Math.max(0.02, 1 - (lat * 0.9) / S)) / 0.9 : 0.1;
        if (Math.abs(dz) >= 0.7 || c.y >= 2.25) {
          if (c.t <= tNeed + 0.12 || c.t < 0.32) {
            diveTo(k, c.z, c.y, c.t, skill);
            return;
          }
        }
        tx = gx - s * 0.4;
        tz = clamp(c.z, -halfGoal + 0.2, halfGoal - 0.2);
      }
    }
  } else {
    k.react = 0;
  }
  if (tx === null) {
    const dx = b.pos.x - gx, dz = b.pos.z, d = Math.hypot(dx, dz) || 1;
    const r = clamp(d * 0.11, 0.6, 5);
    tx = gx + (dx / d) * r;
    tz = clamp((dz / d) * r, -halfGoal + 0.3, halfGoal - 0.3);
    // Sortie : ballon libre dans sa surface et personne n'est plus près que lui
    const inBox = s * b.pos.x > PITCH.halfL - PITCH.penaltyDepth && Math.abs(b.pos.z) < PITCH.penaltyWidth / 2;
    if (m.state === 'play' && !b.owner && inBox && b.pos.y < 2) {
      const kd = Math.sqrt(dist2(k, b));
      if (m.all.every((q) => q === k || Math.sqrt(dist2(q, b)) > kd - 0.5)) {
        tx = b.pos.x;
        tz = b.pos.z;
      }
    }
  }
  k.strafe = true;
  k.moveTo(tx, tz, KEEPER.speed, 0.15);
  k.face(b.pos.x, b.pos.z);
}
