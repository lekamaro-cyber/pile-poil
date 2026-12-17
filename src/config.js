// Ultimate Football : réglages du jeu. Distances en mètres, vitesses en m/s, durées en secondes.
// Repère : x dans la longueur du terrain (-52,5 à +52,5), z dans la largeur (-34 à +34), y vers le haut.
// La caméra filme depuis le côté z positif : à l'écran, la droite est +x et le haut de l'écran est -z.

export const VERSION = '0.6.1';

// Vitesse du jeu : le temps du match passe 15 % plus vite que le temps réel (jeu plus vif, physique inchangée)
export const GAME_SPEED = 1.15;

export const PITCH = {
  length: 105, width: 68,
  goalWidth: 7.32, goalHeight: 2.44, goalDepth: 2.0, netBackHeight: 1.9, postRadius: 0.06,
  penaltyDepth: 16.5, penaltyWidth: 40.32,
  goalAreaDepth: 5.5, goalAreaWidth: 18.32,
  penaltySpot: 11, circleRadius: 9.15, cornerRadius: 1, lineWidth: 0.12,
};
PITCH.halfL = PITCH.length / 2;
PITCH.halfW = PITCH.width / 2;

export const BALL = {
  radius: 0.11,
  gravity: 9.81,
  drag: 0.0075,         // freinage de l'air ∝ vitesse² (valeur d'un vrai ballon frappé fort : il file)
  rollFriction: 0.85,   // freinage constant quand le ballon roule sur l'herbe (m/s²)
  rollDamping: 0.06,    // freinage proportionnel à la vitesse quand il roule (par seconde)
  restitution: 0.62,    // rebond sur la pelouse : part de la vitesse verticale gardée
  bounceFriction: 0.55, // frottement au rebond : il freine la glissade du ballon et le fait tourner (vraie physique)
  slideFriction: 0.4,   // frottement du ballon qui glisse sur l'herbe sans rouler (il se met vite à rouler)
  postRestitution: 0.7, // rebond sur les poteaux et la barre
};

export const PLAYER = {
  radius: 0.38,
  jogSpeed: 5.0, runSpeed: 6.9, sprintSpeed: 8.7,
  dribbleFactor: 0.92,  // vitesse avec le ballon au pied (fraction de la vitesse normale)
  // démarrage, freinage et virage (m/s²) : un joueur ne change pas de direction d'un coup, il freine et s'appuie
  // sur ses appuis ; turnSpeed : rotation du corps (rad/s)
  accel: 12, brake: 20, lateral: 20, turnSpeed: 8,
  controlRange: 0.9,    // distance pied-ballon pour contrôler un ballon libre
  maxControlSpeed: 24,  // au-delà, le ballon rebondit sur le joueur au lieu d'être contrôlé
  // Conduite de balle par petites touches : le ballon est poussé devant à (vitesse du joueur + base + gain × vitesse)
  // quand il revient près du pied ; trop loin (keep), le ballon est perdu ; à l'arrêt, le joueur le bloque (stop).
  dribble: { base: 1.2, gain: 0.25, touchEvery: 0.14, keep: 2.4, stop: 1.1, foot: 0.45, kickReach: 1.25 },
  kickNoPickup: 0.3,    // après une frappe, le tireur ne peut pas reprendre le ballon tout de suite
  slide: { speed: 9.5, time: 0.55, recover: 0.55, reach: 1.05 },  // tacle glissé
  poke: { time: 0.26, speed: 4.5 },  // tacle debout : le pied part vers le ballon (portée et rythme : DIFFICULTIES)
};

// Effet du ballon (effet Magnus) : accélération = magnus × (rotation × vitesse). Réglage « réaliste » (choisi pour le
// jeu) : avec l'effet maximal, un coup franc de 25 m dévie d'environ 2 m. maxSide : effet sur le côté, maxTop : effet
// coupé (le ballon plonge), maxBack : rétro (il flotte), en radians par seconde (60 ≈ 10 tours par seconde).
// decay : perte de rotation par seconde en l'air ; rollDecay : au sol ; bounceKeep : rotation gardée à chaque rebond.
export const SPIN = { magnus: 0.0026, maxSide: 60, maxTop: 45, maxBack: 30, decay: 0.12, rollDecay: 3, bounceKeep: 0.45 };

// Tir : vitesse selon la puissance, hauteur visée au niveau du but (tir tendu à faible puissance)
export const SHOT = { minSpeed: 16, maxSpeed: 34, chargeTime: 0.9, height: 0.12, heightPerPower: 0.95 };
export const PASS = { minSpeed: 8, maxSpeed: 28, arriveSpeed: 8.5, chargeTime: 0.9 };
// Gardien : vitesse de déplacement, temps de réaction, vitesse et durée du plongeon, vitesse au-delà de laquelle
// il ne peut plus capter le ballon (il le repousse), temps avant de relancer. Ses arrêts sont de vrais chocs.
export const KEEPER = { speed: 5.6, reaction: 0.22, diveSpeed: 5.5, diveTime: 0.6, catchSpeed: 19, holdTime: 1.1 };
export const AI = { shootRange: 24, passPressure: 3.2 };

// Difficulté : ce qui change pour l'équipe adverse (et un peu pour les gardiens)
//   oppSpeed : vitesse des adversaires · pokeReach : portée de la jambe pour chiper le ballon (m), pokeEvery :
//   délai entre deux essais
//   pressers : nombre d'adversaires qui pressent ton porteur · shotError : imprécision de leurs tirs (×)
//   pressure : distance à laquelle ils passent le ballon sous pression · oppKeeper / ourKeeper : niveau des
//   gardiens (× : réflexes et vitesse de plongeon ; les arrêts eux-mêmes sont de vrais chocs ballon-corps)
export const DIFFICULTIES = {
  easy:   { label: 'Facile',    oppSpeed: 0.86, pokeReach: 0.75, pokeEvery: 1.0, pressers: 1, shotError: 1.8, pressure: 2.2, oppKeeper: 0.82, ourKeeper: 1.15 },
  normal: { label: 'Normal',    oppSpeed: 0.95, pokeReach: 0.9, pokeEvery: 0.7, pressers: 1, shotError: 1.25, pressure: 3.0, oppKeeper: 1.0, ourKeeper: 1.0 },
  hard:   { label: 'Difficile', oppSpeed: 1.02, pokeReach: 1.0, pokeEvery: 0.55, pressers: 2, shotError: 0.95, pressure: 3.6, oppKeeper: 1.1, ourKeeper: 0.95 },
  legend: { label: 'Légende',   oppSpeed: 1.1, pokeReach: 1.15, pokeEvery: 0.4, pressers: 2, shotError: 0.6, pressure: 4.5, oppKeeper: 1.25, ourKeeper: 0.88 },
};
export const MATCH = { goalPause: 2.8, outPause: 1.1, kickoffPass: 0.6 };

// Coups de pied arrêtés (coups francs et penalties). Le but visé est toujours celui de droite (x = +52,5).
//   wallDistance : distance du mur au ballon (règle : 9,15 m) · wallSpacing : écart entre deux joueurs du mur
//   wallRadius, wallHeight : volume d'un joueur du mur · wallJumpSpeed : vitesse du saut (pic ≈ 0,29 m)
//   runSpeed : élan du tireur · penaltySpot : point de penalty (11 m) · drawMin : longueur minimale d'un tracé (px)
export const SETPIECE = {
  wallDistance: 9.15, wallSpacing: 0.52, wallRadius: 0.24, wallHeight: 1.84, wallJumpSpeed: 2.4,
  runSpeed: 4.4, penaltySpot: 11, drawMin: 40, resultPause: 2.2, maxFlight: 5,
  diveDrag: 0.9,  // freinage du gardien en l'air pendant un plongeon (par seconde) : il vole presque librement
};
// Niveau du gardien et du tireur de l'ordinateur (coups de pied arrêtés)
//   reaction : temps avant de bouger après la frappe (s) · dive : vitesse du plongeon (× KEEPER.diveSpeed)
//   shuffle : pas chassés avant de plonger (m/s) · guess : au penalty, chance de plonger dès la frappe d'un côté
//   choisi d'avance (les vrais gardiens le font presque toujours : un penalty arrive en moins d'une demi-seconde)
//   learn : il retient tes côtés préférés au penalty (0 à 1) · spinRead : part de l'effet qu'il voit venir
//   wallJump : chance que chaque joueur du mur saute · kickError : imprécision du tireur de l'ordinateur (m)
//   read : chance que le tireur voie ton plongeon trop tôt et tire de l'autre côté
export const SET_LEVELS = {
  easy:   { label: 'Facile',    reaction: 0.34, dive: 0.86, shuffle: 2.4, guess: 0.75, learn: 0,   spinRead: 0.35, wallJump: 0.6, kickError: 0.85, read: 0.15 },
  normal: { label: 'Normal',    reaction: 0.27, dive: 0.95, shuffle: 3.0, guess: 0.85, learn: 0.3, spinRead: 0.5,  wallJump: 0.8, kickError: 0.6,  read: 0.35 },
  hard:   { label: 'Difficile', reaction: 0.22, dive: 1.03, shuffle: 3.4, guess: 0.9, learn: 0.6, spinRead: 0.65, wallJump: 0.9, kickError: 0.45, read: 0.6 },
  legend: { label: 'Légende',   reaction: 0.17, dive: 1.1,  shuffle: 3.8, guess: 0.95, learn: 0.9, spinRead: 0.8,  wallJump: 1,   kickError: 0.32, read: 0.85 },
};

// Clubs fictifs (aucun logo ni maillot réel). keeperKit : tenue du gardien.
export const TEAMS = [
  {
    id: 'rivermont', name: 'FC Rivermont', short: 'RIV', color: '#D7263D',
    kit: { shirt: '#D7263D', shorts: '#F4F4F4', socks: '#D7263D', trim: '#FFFFFF' },
    keeperKit: { shirt: '#22B573', shorts: '#14351F', socks: '#22B573', trim: '#0E2A18', gloves: '#F2F2F2' },
  },
  {
    id: 'portazur', name: 'Port Azur SC', short: 'PAZ', color: '#2B6CD4',
    kit: { shirt: '#2B6CD4', shorts: '#0E1E3A', socks: '#F4F4F4', trim: '#0E1E3A' },
    keeperKit: { shirt: '#F2C14E', shorts: '#2A2A2A', socks: '#F2C14E', trim: '#2A2A2A', gloves: '#F2F2F2' },
  },
];

// Formation 4-4-2, vue de l'équipe qui attaque vers la droite :
//   x : 0 = son propre but, 1 = but adverse ; z : -1 = son côté gauche, +1 = son côté droit
export const FORMATIONS = {
  '4-4-2': [
    { role: 'GK', x: 0.03, z: 0 },
    { role: 'LB', x: 0.2, z: -0.65 }, { role: 'CB', x: 0.17, z: -0.22 }, { role: 'CB', x: 0.17, z: 0.22 }, { role: 'RB', x: 0.2, z: 0.65 },
    { role: 'LM', x: 0.42, z: -0.7 }, { role: 'CM', x: 0.38, z: -0.22 }, { role: 'CM', x: 0.38, z: 0.22 }, { role: 'RM', x: 0.42, z: 0.7 },
    { role: 'ST', x: 0.6, z: -0.18 }, { role: 'ST', x: 0.6, z: 0.18 },
  ],
};
export const DEFENDERS = ['LB', 'CB', 'RB'];
export const SKIN_TONES = ['#F1C7A5', '#E0AC86', '#C68B5E', '#9A6440', '#6E4528'];
export const HAIR_COLORS = ['#20160F', '#4A3020', '#7A5232', '#C9A36A', '#111111'];
