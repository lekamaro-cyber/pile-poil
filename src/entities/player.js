// Joueur : silhouette humanoïde arrondie (buste galbé, membres en gélules, tête, mains, crampons), couleurs par
// sommet et matériau physique (lumière et ombres en temps réel) ; déplacement (accélération, virages, sauts) et
// animations calculées : course, frappe, tacle glissé, plongeon, célébration.
import * as THREE from 'three';
import { PLAYER, KEEPER } from '../config.js';
import { merge, canvasTexture } from '../engine/geometry.js';

const geoCache = new Map();
let material = null;
const mat = () => material || (material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }));
function geo(key, build) {
  if (!geoCache.has(key)) geoCache.set(key, merge(build(), true));
  return geoCache.get(key);
}
const cap = (r, len, x, y, z) => new THREE.CapsuleGeometry(r, len, 4, 12).translate(x, y, z);
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);
const tube = (r1, r2, h, x, y, z, sz = 1) => new THREE.CylinderGeometry(r1, r2, h, 16, 1, true).scale(1, 1, sz).translate(x, y, z);
// Buste : profil tourné (taille fine, poitrine et épaules larges), aplati d'avant en arrière
function torso() {
  const pts = [[0.001, 0.07], [0.16, 0.07], [0.165, 0.16], [0.19, 0.3], [0.215, 0.42], [0.21, 0.5], [0.17, 0.57], [0.08, 0.615], [0.001, 0.62]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 18).scale(1, 1, 0.62);
}

// Morceaux du corps (repère local : le joueur regarde vers +z)
const trunkGeo = (kit, skin, hair) => geo(`trunk|${kit.shirt}|${kit.shorts}|${kit.trim}|${skin}|${hair}`, () => [
  { geometry: tube(0.165, 0.18, 0.23, 0, -0.035, 0, 0.72), color: kit.shorts },                  // short
  { geometry: new THREE.CircleGeometry(0.165, 16).rotateX(Math.PI / 2).scale(1, 1, 0.72).translate(0, -0.15, 0), color: kit.shorts },
  { geometry: tube(0.163, 0.166, 0.04, 0, 0.075, 0, 0.66), color: kit.trim },                     // ceinture
  { geometry: torso(), color: kit.shirt },                                                     // maillot
  { geometry: tube(0.062, 0.07, 0.035, 0, 0.6, 0, 0.9), color: kit.trim },                       // col
  { geometry: ball(0.066, 0.2, 0.52, 0, 1, 0.85, 0.95), color: kit.shirt },                       // épaules
  { geometry: ball(0.066, -0.2, 0.52, 0, 1, 0.85, 0.95), color: kit.shirt },
  { geometry: tube(0.048, 0.054, 0.11, 0, 0.66, 0.005), color: skin },                            // cou
  { geometry: ball(0.108, 0, 0.8, 0.008, 0.92, 1.1, 1.0), color: skin },                           // tête
  { geometry: new THREE.SphereGeometry(0.113, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.95, 1.08, 1.04).translate(0, 0.812, -0.006), color: hair },
  { geometry: ball(0.022, 0.1, 0.79, 0.0, 0.6, 1, 1), color: skin },                              // oreilles
  { geometry: ball(0.022, -0.1, 0.79, 0.0, 0.6, 1, 1), color: skin },
  { geometry: ball(0.018, 0, 0.785, 0.108, 0.8, 1, 1.1), color: skin },                           // nez
]);
const thighGeo = (kit, skin) => geo(`thigh|${kit.shorts}|${skin}`, () => [
  { geometry: tube(0.088, 0.083, 0.17, 0, -0.06, 0), color: kit.shorts },
  { geometry: new THREE.CircleGeometry(0.083, 12).rotateX(Math.PI / 2).translate(0, -0.145, 0), color: kit.shorts },
  { geometry: cap(0.068, 0.24, 0, -0.27, 0.005), color: skin },
]);
const shinGeo = (kit) => geo(`shin|${kit.socks}`, () => [
  { geometry: cap(0.056, 0.3, 0, -0.19, -0.005), color: kit.socks },
  { geometry: ball(0.062, 0, -0.415, 0.045, 1, 0.75, 2.0), color: '#151515' },                    // chaussure
  { geometry: ball(0.06, 0, -0.44, 0.045, 1.05, 0.25, 2.05), color: '#E9E9E9' },                  // semelle
]);
const upperArmGeo = (kit, skin) => geo(`uarm|${kit.shirt}|${skin}`, () => [
  { geometry: tube(0.062, 0.058, 0.13, 0, -0.06, 0), color: kit.shirt },                          // manche
  { geometry: new THREE.CircleGeometry(0.058, 12).rotateX(Math.PI / 2).translate(0, -0.125, 0), color: kit.shirt },
  { geometry: cap(0.046, 0.19, 0, -0.15, 0), color: skin },
]);
const foreArmGeo = (kit, skin) => geo(`farm|${skin}|${kit.gloves || skin}`, () => [
  { geometry: cap(0.041, 0.17, 0, -0.11, 0), color: skin },
  { geometry: ball(kit.gloves ? 0.06 : 0.045, 0, -0.255, 0.008, 0.8, 1.15, 0.65), color: kit.gloves || skin },
]);

// Numéro dans le dos du maillot (une petite image par équipe et par numéro)
const numberTex = new Map();
function numberMesh(number, color) {
  const key = `${number}|${color}`;
  if (!numberTex.has(key)) {
    const t = canvasTexture(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = color;
      g.font = '900 50px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(number), w / 2, h / 2 + 3);
    });
    numberTex.set(key, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  }
  const m = new THREE.Mesh(numberGeo || (numberGeo = new THREE.PlaneGeometry(0.2, 0.2)), numberTex.get(key));
  m.position.set(0, 0.34, -0.128);
  m.rotation.y = Math.PI;
  return m;
}
let numberGeo = null;

const KICK_TIME = 0.38;
const TOUCH_TIME = 0.22;
const fwd = new THREE.Vector3();
const smooth = (cur, target, k) => cur + (target - cur) * k;

export class Player {
  // team : 0 (équipe du joueur) ou 1 ; slot : poste dans la formation ; kit : couleurs
  constructor({ team, slot, number, kit, skin, hair, name }) {
    this.team = team;
    this.slot = slot;
    this.role = slot.role;
    this.isKeeper = slot.role === 'GK';
    this.number = number;
    this.name = name;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.want = { x: 0, z: 0, speed: 0 };
    this.faceAt = null;
    this.state = 'run';        // run | slide | recover | dive | stun | celebrate
    this.stateT = 0;
    this.timers = { noPickup: 0, kick: 0, touch: 0 };
    this.poke = null;          // pied lancé vers le ballon (tacle debout)
    this.speedMul = 1;         // vitesse selon la difficulté (adversaires)
    this.touchCool = 0;
    this.phase = Math.random() * 6;
    this.slideHit = false;
    this.diveRoll = 0;
    this.isUser = false;
    this.lift = 0;             // hauteur des pieds au-dessus de la pelouse (saut, plongeon en hauteur)
    this.liftV = 0;
    this.reach = 0;            // gardien debout qui tend les bras vers le ballon (0 à 1)
    this.strafe = false;       // true : se déplace sans se retourner (pas chassés du gardien, mur)
    this.diveDrag = 2.4;       // freinage pendant un plongeon (par seconde)
    // Pose courante (lissée)
    this.pose = { hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, shL: 0, shR: 0, elL: 0, elR: 0, armOut: 0.1, lean: 0, roll: 0, bob: 0 };
    this.build(kit, skin, hair);
  }

  build(kit, skin, hair) {
    const m = mat();
    const part = (g) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = 0.95;
    this.root.add(this.body);
    this.body.add(part(trunkGeo(kit, skin, hair)));
    this.body.add(numberMesh(this.number, kit.trim));
    const leg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.095, -0.08, 0);
      hip.add(part(thighGeo(kit, skin)));
      const knee = new THREE.Group();
      knee.position.y = -0.42;
      knee.add(part(shinGeo(kit)));
      hip.add(knee);
      this.body.add(hip);
      return [hip, knee];
    };
    const arm = (side) => {
      const sh = new THREE.Group();
      sh.position.set(side * 0.255, 0.52, 0);
      sh.add(part(upperArmGeo(kit, skin)));
      const el = new THREE.Group();
      el.position.y = -0.27;
      el.add(part(foreArmGeo(kit, skin)));
      sh.add(el);
      this.body.add(sh);
      return [sh, el];
    };
    [this.hipL, this.kneeL] = leg(1);
    [this.hipR, this.kneeR] = leg(-1);
    [this.shL, this.elL] = arm(1);
    [this.shR, this.elR] = arm(-1);
    const s = 0.96 + Math.random() * 0.08;
    this.root.scale.setScalar(s);
  }

  forward(out = fwd) {
    return out.set(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  // ---------- Ordres de déplacement (donnés par les commandes ou l'IA à chaque image) ----------
  move(dx, dz, speed) {
    const d = Math.hypot(dx, dz);
    if (d < 1e-4 || speed <= 0) {
      this.want.speed = 0;
      return;
    }
    this.want.x = dx / d;
    this.want.z = dz / d;
    this.want.speed = speed * this.speedMul;
  }
  moveTo(x, z, speed, arrive = 0.4) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < arrive) return this.move(0, 0, 0);
    this.move(dx, dz, d < 2.5 ? Math.min(speed, 1.2 + d * 1.6) : speed);  // on ralentit en arrivant
  }
  face(x, z) {
    this.faceAt = { x, z };
  }
  reset(x, z, heading) {
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.heading = heading;
    this.want.speed = 0;
    this.state = 'run';
    this.stateT = 0;
    this.timers.noPickup = 0;
    this.timers.kick = 0;
    this.poke = null;
    this.receiveT = 0;
    this.lift = 0;
    this.liftV = 0;
    this.reach = 0;
    this.root.position.copy(this.pos);
    this.root.rotation.y = heading;
  }

  // ---------- Actions ----------
  kick() {
    this.timers.kick = KICK_TIME;
  }
  // Petite touche de balle pendant la conduite
  touch() {
    this.timers.touch = TOUCH_TIME;
  }
  startSlide(dx, dz) {
    const d = Math.hypot(dx, dz) || 1;
    this.state = 'slide';
    this.stateT = PLAYER.slide.time;
    this.slideHit = false;
    this.heading = Math.atan2(dx / d, dz / d);
    this.vel.set((dx / d) * PLAYER.slide.speed, 0, (dz / d) * PLAYER.slide.speed);
  }
  // Plongeon du gardien : side = direction en z (-1 ou 1). roll : bascule du corps (0 = debout, 1,57 = à
  // l'horizontale) ; up : vitesse vers le haut au départ (plongeon en hauteur) ; time : durée du plongeon.
  dive(side, speed, roll = 1.35, up = 0, time = KEEPER.diveTime) {
    this.state = 'dive';
    this.stateT = time;
    this.vel.set(0, 0, side * speed);
    // côté vers lequel le corps bascule, selon l'orientation du gardien
    const leftX = Math.cos(this.heading), leftZ = -Math.sin(this.heading);
    this.diveRoll = (leftX * 0 + leftZ * side) > 0 ? -roll : roll;
    if (up > 0 && this.lift <= 0.001) this.liftV = up;
  }
  // Saut sur place (mur, gardien) : v = vitesse vers le haut au départ
  jump(v) {
    if (this.lift <= 0.001) this.liftV = v;
  }
  stun(t) {
    if (this.state === 'slide' || this.state === 'dive') return;
    this.state = 'stun';
    this.stateT = t;
  }
  celebrate(t) {
    this.state = 'celebrate';
    this.stateT = t;
  }

  // ---------- Mise à jour : déplacement puis animation ----------
  update(dt) {
    for (const k in this.timers) this.timers[k] = Math.max(0, this.timers[k] - dt);
    if (this.stateT > 0) {
      this.stateT -= dt;
      if (this.stateT <= 0) {
        this.stateT = 0;
        if (this.state === 'slide') {
          this.state = 'recover';
          this.stateT = PLAYER.slide.recover;
        } else {
          this.state = 'run';
        }
      }
    }

    if (this.state === 'slide' || this.state === 'dive') {
      const k = Math.max(0, 1 - dt * (this.state === 'slide' ? 1.8 : this.diveDrag));
      this.vel.x *= k;
      this.vel.z *= k;
    } else {
      let cap = this.want.speed;
      if (this.state === 'stun') cap = Math.min(cap, 1.2);
      if (this.state === 'recover') cap = Math.min(cap, 2.2);
      if (this.state === 'celebrate') cap = Math.min(cap, 3);
      const tx = this.want.x * cap, tz = this.want.z * cap;
      let dx = tx - this.vel.x, dz = tz - this.vel.z;
      const cur = Math.hypot(this.vel.x, this.vel.z);
      if (cur > 0.6) {
        // Comme un vrai coureur : dans le sens de la course il accélère ou freine ; sur le côté, il tourne en
        // s'appuyant sur ses appuis (accélération latérale limitée). Il ne change pas de direction d'un coup.
        const ux = this.vel.x / cur, uz = this.vel.z / cur;
        let along = dx * ux + dz * uz, px = dx - along * ux, pz = dz - along * uz;
        along = Math.max(-PLAYER.brake * dt, Math.min(PLAYER.accel * dt, along));
        const pl = Math.hypot(px, pz), maxL = PLAYER.lateral * dt;
        if (pl > maxL) {
          px *= maxL / pl;
          pz *= maxL / pl;
        }
        dx = along * ux + px;
        dz = along * uz + pz;
        this.lateralAcc = (px * -uz + pz * ux) / Math.max(dt, 1e-4);
        this.accelNow = along / Math.max(dt, 1e-4);
      } else {
        const dv = Math.hypot(dx, dz), max = PLAYER.accel * dt;
        if (dv > max) {
          dx *= max / dv;
          dz *= max / dv;
        }
        this.lateralAcc = 0;
        this.accelNow = Math.hypot(dx, dz) / Math.max(dt, 1e-4);
      }
      this.vel.x += dx;
      this.vel.z += dz;
    }
    if (this.poke && (this.poke.t += dt) > PLAYER.poke.time) this.poke = null;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    if (this.lift > 0 || this.liftV > 0) {  // en l'air : gravité
      this.liftV -= 9.81 * dt;
      this.lift = Math.max(0, this.lift + this.liftV * dt);
      if (this.lift === 0) this.liftV = 0;
    }

    // Orientation : dans le sens de la course, sinon vers le point regardé
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (this.state !== 'slide' && this.state !== 'dive') {
      let target = null;
      if (this.poke) target = Math.atan2(this.poke.x, this.poke.z);
      else if (speed > 1.2 && this.want.speed > 0 && !this.strafe) target = Math.atan2(this.vel.x, this.vel.z);
      else if (this.faceAt) target = Math.atan2(this.faceAt.x - this.pos.x, this.faceAt.z - this.pos.z);
      if (target !== null) {  // le corps tourne en douceur, et jamais plus vite que turnSpeed (pas de toupie)
        const d = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
        const max = PLAYER.turnSpeed * dt;
        this.heading += Math.max(-max, Math.min(max, d * Math.min(1, 14 * dt) * 3));
      }
    }
    this.root.position.set(this.pos.x, this.lift, this.pos.z);
    this.root.rotation.y = this.heading;
    this.animate(dt, speed);
  }

  animate(dt, speed) {
    // Foulées : la fréquence suit la vitesse (environ 1 m par pas en trottinant, 1,6 m en sprint) : pas de patinage
    const amp = Math.min(1, speed / 4.5);
    this.phase += dt * Math.PI * 2 * (speed > 0.25 ? 0.9 + speed * 0.2 : 0.5);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const t = {
      hipL: -s * 0.75 * amp, hipR: s * 0.75 * amp,
      kneeL: 0.05 + (0.1 + 0.9 * Math.max(0, c)) * amp, kneeR: 0.05 + (0.1 + 0.9 * Math.max(0, -c)) * amp,
      shL: s * 0.6 * amp, shR: -s * 0.6 * amp,
      elL: -0.35 - 0.7 * amp, elR: -0.35 - 0.7 * amp,
      armOut: 0.1, lean: 0.14 * Math.min(1, speed / 8) + Math.min(0.12, Math.max(0, (this.accelNow || 0) / 80)),
      roll: Math.max(-0.22, Math.min(0.22, -(this.lateralAcc || 0) / 70)), bob: Math.abs(s) * 0.05 * amp,
    };
    if (this.isKeeper && speed < 1.5 && this.state === 'run') {  // gardien : position d'attente
      Object.assign(t, { hipL: -0.35, hipR: -0.35, kneeL: 0.6, kneeR: 0.6, lean: 0.3, shL: -0.7, shR: -0.7, elL: -0.6, elR: -0.6, armOut: 0.35, bob: -0.12 });
    }
    if (this.lift > 0.02 && this.state === 'run') {  // saut : jambes tendues (le gardien lève les bras)
      Object.assign(t, { hipL: 0.05, hipR: 0.05, kneeL: 0.15, kneeR: 0.15, bob: 0 });
      if (this.isKeeper) Object.assign(t, { shL: -2.7, shR: -2.7, elL: -0.1, elR: -0.1, armOut: 0.25, lean: 0 });
    }
    if (this.reach > 0 && this.state === 'run') {  // gardien debout : bras tendus vers le ballon
      Object.assign(t, { shL: -1.5 - this.reach * 0.6, shR: -1.5 - this.reach * 0.6, elL: -0.05, elR: -0.05, armOut: 0.15, lean: 0.1 });
    }
    if (this.timers.kick > 0) {  // frappe : jambe droite armée puis lancée vers l'avant
      const k = 1 - this.timers.kick / KICK_TIME;
      t.hipR = k < 0.35 ? (k / 0.35) * 0.9 : 0.9 - Math.min(1, (k - 0.35) / 0.35) * 2.2;
      t.kneeR = k < 0.35 ? 1.2 : Math.max(0.05, 1.2 - (k - 0.35) * 5);
      t.hipL = -0.15;
      t.kneeL = 0.25;
      t.shL = -0.6;
      t.shR = 0.5;
      t.armOut = 0.5;
      t.lean = -0.08;
    }
    if (this.poke) {  // tacle debout : la jambe droite part vers le ballon puis revient
      const e = Math.sin(Math.min(1, this.poke.t / PLAYER.poke.time) * Math.PI);
      t.hipR = 1.1 * e;
      t.kneeR = 0.6 * (1 - e) + 0.05;
      t.lean = -0.2 * e;
    }
    if (this.timers.touch > 0 && this.timers.kick <= 0) {  // touche de balle : petit coup de pied droit
      const k = 1 - this.timers.touch / TOUCH_TIME;
      t.hipR = k < 0.4 ? 0.25 : 0.25 - Math.min(1, (k - 0.4) / 0.3) * 0.85;
      t.kneeR = k < 0.4 ? 0.6 : 0.15;
    }
    if (this.state === 'slide') {
      Object.assign(t, { hipL: -1.4, hipR: -1.1, kneeL: 0.1, kneeR: 0.7, lean: -1.0, bob: -0.55, shL: -0.2, shR: 0.9, armOut: 0.6 });
    } else if (this.state === 'dive') {
      // le corps descend vers la pelouse d'autant plus que le plongeon est à l'horizontale
      const low = 0.25 + 0.7 * Math.cos(Math.abs(this.diveRoll)) - 0.95;
      Object.assign(t, { hipL: -0.3, hipR: 0.2, kneeL: 0.3, kneeR: 0.5, shL: -2.9, shR: -2.9, elL: 0, elR: 0, armOut: 0.2, roll: this.diveRoll, bob: Math.min(-0.25, low), lean: 0 });
    } else if (this.state === 'celebrate') {
      const j = Math.abs(Math.sin(this.phase * 0.8));
      Object.assign(t, { shL: -2.8, shR: -2.8, elL: -0.2, elR: -0.2, armOut: 0.5, bob: j * 0.25, lean: -0.05 });
    } else if (this.state === 'stun') {
      t.lean = -0.25;
      t.armOut = 0.6;
    }
    const k = Math.min(1, dt * 16), p = this.pose;
    for (const key in t) p[key] = smooth(p[key], t[key], k);
    this.hipL.rotation.x = p.hipL;
    this.hipR.rotation.x = p.hipR;
    this.kneeL.rotation.x = p.kneeL;
    this.kneeR.rotation.x = p.kneeR;
    this.shL.rotation.x = p.shL;
    this.shR.rotation.x = p.shR;
    this.shL.rotation.z = p.armOut;
    this.shR.rotation.z = -p.armOut;
    this.elL.rotation.x = p.elL;
    this.elR.rotation.x = p.elR;
    this.body.rotation.x = p.lean;
    this.body.rotation.z = p.roll;
    this.body.position.y = 0.95 + p.bob;
  }
}
