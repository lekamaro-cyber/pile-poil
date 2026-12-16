// Le ballon : sa position, sa vitesse, sa rotation (effet), qui l'a au pied (owner) et qui l'a touché en dernier.
// Sa physique est dans physics/ballPhysics.js.
import * as THREE from 'three';
import { BALL } from '../config.js';
import { canvasTexture } from '../engine/geometry.js';

// Texture du ballon (projection en latitude-longitude) : panneaux à cinq côtés répartis sur toute la sphère
// (positions d'un icosaèdre) et bande orange, la signature du ballon du jeu
function ballTexture() {
  return canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = '#F5F5F0';
    g.fillRect(0, 0, w, h);
    const t = (1 + Math.sqrt(5)) / 2;
    const verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    const toUV = (x, y, z) => {
      const L = Math.hypot(x, y, z);
      return [((Math.atan2(z, x) / (2 * Math.PI)) + 0.5) * w, (Math.acos(y / L) / Math.PI) * h];
    };
    for (const [x, y, z] of verts) {
      const [u, v] = toUV(x, y, z), lat = Math.abs(v / h - 0.5) * Math.PI;
      const sx = 34 / Math.max(0.25, Math.cos(lat)), sy = 34;  // élargi vers les pôles (projection)
      for (const du of [-w, 0, w]) {
        g.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          g.lineTo(u + du + Math.cos(a) * sx, v + Math.sin(a) * sy);
        }
        g.closePath();
        g.fillStyle = '#1B2A4A';
        g.fill();
      }
    }
    g.fillStyle = '#FF7A1A';
    g.fillRect(0, h * 0.5 - 6, w, 12);
  });
}

const axis = new THREE.Vector3();
const spin = new THREE.Quaternion();

export class Ball {
  constructor(scene) {
    this.pos = new THREE.Vector3(0, BALL.radius, 0);
    this.vel = new THREE.Vector3();
    this.spin = new THREE.Vector3();  // rotation du ballon en radians par seconde (effet) ; l'axe suit la règle de la main droite
    this.frameHits = 0;     // nombre de fois où il a touché un poteau ou la barre
    this.owner = null;      // joueur qui contrôle le ballon (conduite de balle, ou gardien qui le tient)
    this.held = false;      // true : dans les mains du gardien (le ballon ne roule plus)
    this.lastTouch = null;  // dernier joueur à l'avoir touché (touches, corners, buts)
    this.inGoal = 0;        // -1 ou 1 : le ballon est entré dans ce but (entre les poteaux, sous la barre)
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL.radius, 32, 22),
      new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.42, metalness: 0 }));
    this.mesh.castShadow = true;
    scene.add(this.mesh);
  }
  place(x, z) {
    this.pos.set(x, BALL.radius, z);
    this.vel.set(0, 0, 0);
    this.spin.set(0, 0, 0);
    this.frameHits = 0;
    this.inGoal = 0;
    this.held = false;
  }
  // Ballon qui part en roulant (passe à terre, touche de balle) : sa rotation suit sa vitesse
  roll() {
    this.spin.set(this.vel.z / BALL.radius, this.spin.y, -this.vel.x / BALL.radius);
  }
  // Dessin : position et rotation réelle du ballon (sa rotation est calculée par la physique)
  sync(dt) {
    this.mesh.position.copy(this.pos);
    const w = this.spin.length();
    if (w > 0.2 && !this.held) {
      axis.copy(this.spin).divideScalar(w);
      spin.setFromAxisAngle(axis, w * dt);
      this.mesh.quaternion.premultiply(spin);
    }
  }
}
