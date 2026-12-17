// Service worker (jeu de MMA et Ultimate Football en bonus) : jouer hors ligne et recevoir les mises à jour tout seul.
// Stratégie « réseau d'abord » : avec internet, le jeu prend toujours la dernière version publiée (et en garde
// une copie) ; sans internet, ou si le réseau est trop lent, il utilise la copie gardée.

const CACHE = 'pile-poil-mma1.0-foot0.6.1';
const FILES = [
  './', './index.html', './football.html', './css/style.css', './css/mma.css', './manifest.webmanifest', './lib/three.module.min.js',
  './src/mma/main.js', './src/mma/data.js', './src/mma/fighterModel.js', './src/mma/fighter.js', './src/mma/fight.js',
  './src/mma/ai.js', './src/mma/arena.js', './src/mma/fightCamera.js', './src/mma/input.js', './src/mma/hud.js',
  './src/mma/screens.js', './src/mma/save.js',
  './src/main.js', './src/config.js',
  './src/engine/renderer.js', './src/engine/camera.js', './src/engine/geometry.js',
  './src/world/pitch.js', './src/world/stadium.js', './src/world/lighting.js',
  './src/entities/player.js', './src/entities/ball.js', './src/physics/ballPhysics.js',
  './src/physics/trajectoryFit.js', './src/physics/fitWorker.js', './src/physics/bodies.js',
  './src/ai/simpleAI.js', './src/ai/setPieceAI.js', './src/input/touch.js', './src/input/gesture.js',
  './src/game/match.js', './src/game/setpiece.js', './src/game/training.js', './src/game/shootout.js',
  './src/ui/hud.js', './src/ui/menus.js', './src/ui/setpieceUi.js', './src/save/storage.js',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
];
const SLOW_NETWORK_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

// Les anciennes copies (dont celle d'Ajusto, l'ancien jeu à cette adresse) sont effacées
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function fromCache(request) {
  return caches.match(request, { ignoreSearch: true }).then((res) => res || (request.mode === 'navigate' ? caches.match('./index.html') : undefined));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const network = fetch(request.url, { cache: 'no-cache' }).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return res;
  });
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_NETWORK_MS)).then(() => fromCache(request));
  event.respondWith(
    Promise.race([network, slow])
      .then((res) => res || network)
      .catch(() => fromCache(request).then((res) => res || Response.error())),
  );
});
