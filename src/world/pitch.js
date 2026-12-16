// Terrain : pelouse en shader (bandes de tonte, herbe irrégulière, ombres en temps réel), lignes réglementaires
// (en un seul objet 3D) et deux cages avec filets.
import * as THREE from 'three';
import { PITCH } from '../config.js';
import { merge } from '../engine/geometry.js';

const LINE_Y = 0.012;

// Pelouse : matériau physique de Three.js (lumière, ombres, brume) dont la couleur est calculée pixel par pixel :
// bandes de tonte de 5,8 m, plaques d'herbe plus claires ou plus foncées à plusieurs échelles (bruit), herbe
// un peu plus usée au milieu et devant les buts. Net de près comme de loin, sans grosse image à charger.
function grassMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.halfL = { value: PITCH.halfL };
    shader.uniforms.halfW = { value: PITCH.halfW };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vGround;
        uniform float halfL; uniform float halfW;
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 g = vGround;
        float inside = step(abs(g.x), halfL + 2.5) * step(abs(g.y), halfW + 2.5);
        float stripe = step(0.5, fract((g.x + halfL) / (2.0 * halfL / 18.0) * 0.5));
        float n = vnoise(g * 0.25) * 0.5 + vnoise(g * 1.7) * 0.3 + vnoise(g * 9.0) * 0.2;
        vec3 dark = vec3(0.105, 0.30, 0.10), light = vec3(0.15, 0.39, 0.13);
        vec3 grass = mix(dark, light, stripe * inside + 0.35 * (1.0 - inside));
        grass *= 0.86 + 0.28 * n;
        float wear = exp(-dot(g, g) / 30.0) * 0.12 + exp(-pow(abs(g.x) - (halfL - 5.0), 2.0) / 18.0 - g.y * g.y / 40.0) * 0.14;
        grass = mix(grass, vec3(0.33, 0.33, 0.2), wear * inside);
        diffuseColor.rgb = grass;`);
  };
  return mat;
}

// Morceaux de lignes, tous à plat sur la pelouse
function rect(cx, cz, lx, lz) {
  return new THREE.PlaneGeometry(lx, lz).rotateX(-Math.PI / 2).translate(cx, LINE_Y, cz);
}
// Arc de cercle : centre, rayon, angle central (repère du sol : direction (cos a, -sin a) en x et z)
function arc(cx, cz, r, start, len, seg = 48) {
  const w = PITCH.lineWidth;
  return new THREE.RingGeometry(r - w / 2, r + w / 2, seg, 1, start, len).rotateX(-Math.PI / 2).translate(cx, LINE_Y, cz);
}
function spot(cx, cz) {
  return new THREE.CircleGeometry(0.15, 16).rotateX(-Math.PI / 2).translate(cx, LINE_Y, cz);
}

function lines() {
  const { halfL, halfW, lineWidth: w } = PITCH;
  const parts = [
    rect(0, -halfW, PITCH.length + w, w), rect(0, halfW, PITCH.length + w, w),   // lignes de touche
    rect(-halfL, 0, w, PITCH.width + w), rect(halfL, 0, w, PITCH.width + w),       // lignes de but
    rect(0, 0, w, PITCH.width),                                                    // ligne médiane
    arc(0, 0, PITCH.circleRadius, 0, Math.PI * 2, 72), spot(0, 0),                 // rond central
  ];
  for (const s of [-1, 1]) {
    const pa = halfL - PITCH.penaltyDepth, ga = halfL - PITCH.goalAreaDepth;
    const pw = PITCH.penaltyWidth / 2, gw = PITCH.goalAreaWidth / 2;
    parts.push(
      rect(s * pa, 0, w, PITCH.penaltyWidth + w),                                   // surface de réparation
      rect(s * (halfL + pa) / 2, -pw, PITCH.penaltyDepth, w),
      rect(s * (halfL + pa) / 2, pw, PITCH.penaltyDepth, w),
      rect(s * ga, 0, w, PITCH.goalAreaWidth + w),                                  // surface de but
      rect(s * (halfL + ga) / 2, -gw, PITCH.goalAreaDepth, w),
      rect(s * (halfL + ga) / 2, gw, PITCH.goalAreaDepth, w),
      spot(s * (halfL - PITCH.penaltySpot), 0),                                     // point de penalty
    );
    // Arc de la surface : la partie du cercle de 9,15 m qui dépasse de la surface
    const half = Math.acos((PITCH.penaltyDepth - PITCH.penaltySpot) / PITCH.circleRadius);
    const center = s > 0 ? Math.PI : 0;  // vers le centre du terrain
    parts.push(arc(s * (halfL - PITCH.penaltySpot), 0, PITCH.circleRadius, center - half, half * 2, 32));
    // Arcs de coin
    for (const sz of [-1, 1]) {
      const a = Math.atan2(sz, -s);  // direction vers l'intérieur du terrain
      parts.push(arc(s * halfL, sz * halfW, PITCH.cornerRadius, a - Math.PI / 4, Math.PI / 2, 12));
    }
  }
  const geo = merge(parts.map((g) => ({ geometry: g })), false);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#F4F6F2', roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true;
  return m;
}

// Filet : grille de traits sur les faces arrière, haut et côtés
function netGeometry(s) {
  const { halfL } = PITCH, hw = PITCH.goalWidth / 2, H = PITCH.goalHeight, D = PITCH.goalDepth, BH = PITCH.netBackHeight;
  const pts = [];
  const step = 0.25;
  const seg = (a, b) => pts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  const X = (d) => s * (halfL + d);
  const topAt = (d) => H + (BH - H) * (d / D);
  for (let z = -hw; z <= hw + 1e-6; z += step) {
    seg([X(D), 0, z], [X(D), BH, z]);              // fond (traits verticaux)
    seg([X(0), H, z], [X(D), BH, z]);              // toit
  }
  for (let y = 0; y <= BH + 1e-6; y += step) seg([X(D), y, -hw], [X(D), y, hw]);  // fond (traits horizontaux)
  for (let d = 0; d <= D + 1e-6; d += step) seg([X(d), topAt(d), -hw], [X(d), topAt(d), hw]);  // toit
  for (const z of [-hw, hw]) {                      // côtés
    for (let d = 0; d <= D + 1e-6; d += step) seg([X(d), 0, z], [X(d), topAt(d), z]);
    for (let y = 0; y <= H + 1e-6; y += step) {
      const dMax = y <= BH ? D : D * (H - y) / (H - BH);
      seg([X(0), y, z], [X(Math.max(0, dMax)), y, z]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

function goal(s) {
  const group = new THREE.Group();
  const { halfL } = PITCH, hw = PITCH.goalWidth / 2, H = PITCH.goalHeight, r = PITCH.postRadius;
  const D = PITCH.goalDepth, BH = PITCH.netBackHeight;
  const white = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.35, metalness: 0.1 });
  const frame = [
    new THREE.CylinderGeometry(r, r, H + r, 10).translate(s * halfL, (H + r) / 2, -hw),
    new THREE.CylinderGeometry(r, r, H + r, 10).translate(s * halfL, (H + r) / 2, hw),
    new THREE.CylinderGeometry(r, r, PITCH.goalWidth + 2 * r, 10).rotateX(Math.PI / 2).translate(s * halfL, H, 0),
  ];
  const posts = new THREE.Mesh(merge(frame.map((geometry) => ({ geometry })), false), white);
  posts.castShadow = true;
  posts.receiveShadow = true;
  group.add(posts);
  // Armature arrière (tubes fins gris)
  const back = [
    new THREE.CylinderGeometry(0.03, 0.03, BH, 6).translate(s * (halfL + D), BH / 2, -hw),
    new THREE.CylinderGeometry(0.03, 0.03, BH, 6).translate(s * (halfL + D), BH / 2, hw),
    new THREE.CylinderGeometry(0.03, 0.03, PITCH.goalWidth, 6).rotateX(Math.PI / 2).translate(s * (halfL + D), BH, 0),
  ];
  group.add(new THREE.Mesh(merge(back.map((geometry) => ({ geometry })), false), new THREE.MeshStandardMaterial({ color: '#B8BEC6', roughness: 0.6, metalness: 0.3 })));
  group.add(new THREE.LineSegments(netGeometry(s), new THREE.LineBasicMaterial({ color: '#E9EDF2', transparent: true, opacity: 0.55 })));
  return group;
}

export function buildPitch(scene) {
  // Pelouse (le terrain et ses abords : même matériau, les bandes s'arrêtent au bord du terrain)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(170, 130, 1, 1).rotateX(-Math.PI / 2), grassMaterial());
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(lines());
  scene.add(goal(-1), goal(1));
}
