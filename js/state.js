/* ============================================
   Estado mutável e referências do DOM
   ============================================ */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

// Dimensões (atualizadas em resize())
let W = innerWidth;
let H = innerHeight;
let DPR = 1;

// Arena circular
let cx = 1500;
let cy = 1500;
let arenaR = 1380;

// Câmera (segue o líder)
let cameraX = cx;
let cameraY = cy;

// Cache do gradiente de fundo
let bgGradCache = null;

// Entradas
let pointer = { x: cx, y: cy };
let pointerDirection = { x: 0, y: 0 };   // direção unitária (para movimento contínuo)
let pointerActive = false; 

// Entidades
let jellies = [];
let planktons = [];
let predators = [];
let particles = [];
let predatorRespawns = [];
let tapRipple = null;

// Jogador
let level = 1;
let eaten = 0;
let score = 0;

// Estados do jogo
let paused = false;
let dead = false;
let started = false;
let last = 0;
let spawnClock = 0;
let notice = '';
let noticeTime = 0;
let level50Shown = false;

// Ajusta o texto de dica para mobile
if (IS_MOBILE) {
  $('hint').textContent = 'Arraste o dedo para nadar · Coma plânctons e cresça';
}