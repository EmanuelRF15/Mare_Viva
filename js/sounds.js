/* ============================================
   Sistema de efeitos sonoros (SFX)
   ============================================ */

// Cada som é um objeto Audio pré-carregado.
// O caminho é relativo ao index.html — a pasta `songs/` precisa estar
// na mesma pasta do index.html.
const SFX = {
  jellyLost: new Audio('songs/spongebob-boowomp.mp3'),
  gameOver:  new Audio('songs/spongebob-fail.mp3'),
  gameStart: new Audio('songs/spongebob-flute-meme-sound-mp3.mp3'),
  levelUp:   new Audio('songs/spongebob-bubble-transition.mp3')
};

// Volume padrão dos efeitos (0 a 1). Aumente/diminua aqui se quiser.
const SFX_VOLUME = 0.7;

// Preload + volume
Object.values(SFX).forEach(a => {
  a.preload = 'auto';
  a.volume = SFX_VOLUME;
});

// Controle de debounce por som (ms) — evita disparos em rajada
const SFX_LAST_PLAY = {};

/**
 * Toca um efeito sonoro.
 * @param {string} name    Chave em SFX ("levelUp", "jellyLost", "gameOver", "gameStart")
 * @param {number} cooldownMs  Opcional: cooldown em ms para evitar sobreposição
 */
function playSfx(name, cooldownMs = 0) {
  const base = SFX[name];
  if (!base) {
    console.warn('[SFX] som desconhecido:', name);
    return;
  }

  const now = performance.now();
  if (cooldownMs > 0 && SFX_LAST_PLAY[name] && now - SFX_LAST_PLAY[name] < cooldownMs) {
    return; // ignora (debounce)
  }
  SFX_LAST_PLAY[name] = now;

  try {
    if (!base.paused) {
      // Já está tocando → clona para permitir sobreposição
      const clone = base.cloneNode();
      clone.volume = base.volume;
      const p = clone.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      // Parado → rebobina e toca
      base.currentTime = 0;
      const p = base.play();
      if (p && p.catch) p.catch(() => {});
    }
  } catch (e) {
    console.warn('[SFX] falha ao tocar', name, e);
  }
}