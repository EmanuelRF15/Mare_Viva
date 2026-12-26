/* ============================================
   Música ambiente (background)
   ============================================ */

const AMBIENT_URL = 'songs/ambient.mp3';
const AMBIENT_VOLUME = 0.35;   // 0.0 a 1.0 — mais baixo que os SFX

const ambientAudio = new Audio(AMBIENT_URL);
ambientAudio.loop = true;
ambientAudio.volume = AMBIENT_VOLUME;
ambientAudio.preload = 'auto';

// Sincroniza o estado do ambient com o estado do jogo.
// Chamada a cada frame pelo loop principal.
function syncAmbient() {
  const bdayOpen = !!document.getElementById('bday-overlay');
  const shouldPlay = started && !paused && !dead && !bdayOpen;

  if (shouldPlay) {
    if (ambientAudio.paused) {
      ambientAudio.play().catch(() => {});
    }
  } else {
    if (!ambientAudio.paused) {
      ambientAudio.pause();
    }
  }
}

// Reseta a música (chamada no init / restart) — começa do início
function resetAmbient() {
  ambientAudio.pause();
  ambientAudio.currentTime = 0;
}