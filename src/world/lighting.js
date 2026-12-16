// Lumière du stade : ciel en dégradé (shader), lumière du ciel et du sol, soleil qui projette de vraies ombres
// (carte d'ombres qui suit l'action, plus fine en qualité haute) et brume lointaine.
import * as THREE from 'three';

const SKY_TOP = new THREE.Color('#3E7CC9'), SKY_HORIZON = new THREE.Color('#BFD8EE');

function skyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON },
      sunDir: { value: new THREE.Vector3(-0.45, 0.62, 0.64).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(horizon, top, pow(h, 0.55));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += vec3(1.0, 0.92, 0.75) * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

export class Lighting {
  constructor(scene) {
    scene.background = SKY_HORIZON.clone();
    scene.fog = new THREE.Fog(SKY_HORIZON.clone(), 160, 420);
    scene.add(skyDome());
    this.hemi = new THREE.HemisphereLight('#DCEBFF', '#3F5A2E', 1.15);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#FFF1D6', 2.6);
    this.offset = new THREE.Vector3(-18, 38, 28);  // soleil haut, du côté de la caméra : ombres vers le fond
    this.sun.position.copy(this.offset);
    scene.add(this.sun, this.sun.target);
    const sh = this.sun.shadow;
    sh.bias = -0.0004;
    sh.normalBias = 0.03;
    sh.camera.near = 1;
    sh.camera.far = 140;
    this.area(0, 0, 30, 30);
  }
  // Ombres en temps réel : taille de la carte (0 = désactivées)
  setShadows(size) {
    this.sun.castShadow = size > 0;
    if (size > 0 && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
  }
  // Zone couverte par les ombres : centrée sur l'action (plus elle est petite, plus les ombres sont nettes)
  area(cx, cz, halfX, halfZ) {
    const c = this.sun.shadow.camera, r = Math.max(halfX, halfZ);
    if (c.right !== r) {
      c.left = -r;
      c.right = r;
      c.top = r;
      c.bottom = -r;
      c.updateProjectionMatrix();
    }
    // On cale le centre sur la grille des pixels de la carte : les ombres ne « grésillent » pas en bougeant
    const texel = (2 * r) / this.sun.shadow.mapSize.x;
    cx = Math.round(cx / texel) * texel;
    cz = Math.round(cz / texel) * texel;
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + this.offset.x, this.offset.y, cz + this.offset.z);
  }
}
