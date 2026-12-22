/* ============================================
   Configurações globais (só constantes)
   ============================================ */

const IS_MOBILE = matchMedia('(pointer: coarse)').matches;
const DPR_CAP = IS_MOBILE ? 1.5 : 2;

// Ajustes de qualidade — desktop vs. mobile (celular usa menos recursos)
const QUALITY = IS_MOBILE ? {
  shadows: false,
  bgSpecks: 12,
  arenaDecor: 6,
  maxParticles: 60,
  planktonCap: 130,
  wildJellyCount: 8,
  predatorCount: 8,
  burstScale: 0.5
} : {
  shadows: true,
  bgSpecks: 45,
  arenaDecor: 22,
  maxParticles: 200,
  planktonCap: 200,
  wildJellyCount: 13,
  predatorCount: 13,
  burstScale: 1
};

// Curva de progressão: XP necessário para cada nível
const thresholds = [10, 25, 45, 70, 100, 140, 190, 250, 320, 400, 500, 620, 760, 920, 1100];

// Definições dos predadores (usadas na criação e no respawn)
const PREDATOR_DEFS = [
  { name: 'Peixe',     level: 2,  color: '#ff967e', r: 12, speed: 62 },
  { name: 'Tartaruga', level: 5,  color: '#e8bd68', r: 18, speed: 48 },
  { name: 'Arraia',    level: 8,  color: '#bd9cff', r: 22, speed: 82 },
  { name: 'Tubarão',   level: 12, color: '#ff6c86', r: 28, speed: 98 }
];

// Configuração da celebração de nível 50
const BDAY_AUDIO_URL   = 'aniversario.mp3';   // arquivo na mesma pasta do index.html
const BDAY_AUDIO_START = 32;                  // segundo onde a música começa (0 = do início)
const BDAY_AUDIO_LOOP  = true;                // repetir enquanto o modal estiver aberto
const BDAY_GIF_URL     = 'https://gifdb.com/images/thumbnail/three-kittens-are-standing-next-to-each-other-with-their-paws-outstretched-n0l91m8gycgdiggm.gif';