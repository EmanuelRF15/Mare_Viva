/* ============================================
   Celebração de nível 50 (modal + GIF + música)
   ============================================ */

function showBirthday() {
  if (level50Shown) return;
  level50Shown = true;
  paused = true;
  $('pause').textContent = 'Continuar';

  // Cria o overlay e injeta o conteúdo
  const overlay = document.createElement('div');
  overlay.className = 'bday-overlay';
  overlay.id = 'bday-overlay';
  overlay.innerHTML = `
    <div class="bday-modal">
     <h1>🎂 Feliz Aniversário, Docinho! 🎂</h1>
     <div class="bday-media">
      <img class="bday-gif" src="${BDAY_GIF_URL}"
        onerror="this.style.display='none';this.nextElementSibling.style.display='block'"
        alt="Gatinhos dançando">
      <div class="bday-fallback">🐱💃🐱🕺🐱💃🐱</div>
     </div>
     <p>Você chegou ao <b>nível 50</b>! Sua colônia é lendária! ✨</p>
     <audio id="bday-audio" src="${BDAY_AUDIO_URL}" preload="auto" ${BDAY_AUDIO_LOOP ? 'loop' : ''}></audio>
     <p class="bday-hint" id="bday-hint">🎵 Preparando a música de aniversário...</p>
     <p style="font-size:10px;color:#ffa8c8;margin-top:4px" id="bday-debug"></p>
     <div class="bday-buttons">
      <button id="bday-music">🔊 Tocar música</button>
      <button id="bday-close">Continuar nadando</button>
     </div>
    </div>`;
  document.body.appendChild(overlay);

  const audio = document.getElementById('bday-audio');
  const hint = document.getElementById('bday-hint');
  const dbg = document.getElementById('bday-debug');

  const setHint = (msg, color) => { hint.textContent = msg; hint.style.color = color; };
  const setDbg = (msg) => { dbg.textContent = msg; };

  setDbg('Carregando: ' + BDAY_AUDIO_URL);
  try { audio.load(); } catch (e) { console.warn('[Bday] load()', e); }

  audio.addEventListener('loadstart', () => {
    setHint('⏳ Carregando música...', '#ffe0ff');
  });

  audio.addEventListener('loadedmetadata', () => {
    const dur = isFinite(audio.duration) ? audio.duration.toFixed(1) : '?';
    setDbg('Carregou! Duração: ' + dur + 's');
    if (BDAY_AUDIO_START > 0 && isFinite(audio.duration) && BDAY_AUDIO_START < audio.duration) {
      try { audio.currentTime = BDAY_AUDIO_START; } catch (e) {}
    }
  });

  audio.addEventListener('canplay', () => tryPlay());

  audio.addEventListener('playing', () => {
    setHint('🎵 Tocando música de aniversário!', '#a8ffcf');
    setDbg('▶ tocando em ' + audio.currentTime.toFixed(1) + 's');
  });

  audio.addEventListener('error', () => {
    const codes = { 1: 'abortado', 2: 'erro de rede', 3: 'erro de decode', 4: 'formato não suportado ou arquivo não encontrado' };
    const code = audio.error ? audio.error.code : 0;
    setHint('⚠️ Não consegui carregar "' + BDAY_AUDIO_URL + '"', '#ffb8b8');
    setDbg('Erro ' + (code || '?') + ' — ' + (codes[code] || 'verifique o arquivo'));
  });

  // Tenta tocar o áudio (várias vezes, caso a rede demore)
  const tryPlay = () => {
    if (!audio || !audio.paused) return;
    if (BDAY_AUDIO_START > 0 && isFinite(audio.duration) && BDAY_AUDIO_START < audio.duration
        && audio.currentTime < BDAY_AUDIO_START && audio.readyState >= 1) {
      try { audio.currentTime = BDAY_AUDIO_START; } catch (e) {}
    }
    const p = audio.play();
    if (p && p.catch) {
      p.catch((err) => {
        setHint('⚠️ Autoplay bloqueado — clique em "🔊 Tocar música"', '#ffc8ff');
        setDbg('Erro de play: ' + (err.name || '?'));
      });
    }
  };

  setTimeout(tryPlay, 80);
  setTimeout(tryPlay, 800);
  setTimeout(tryPlay, 2200);
  setTimeout(tryPlay, 5000);

  // Qualquer clique no modal (exceto fechar) tenta tocar
  overlay.addEventListener('click', (e) => {
    if (e.target.closest('#bday-close')) return;
    if (audio.paused) tryPlay();
  });

  // Botão "Tocar música" — gesto do usuário, sempre funciona
  document.getElementById('bday-music').onclick = (e) => {
    e.stopPropagation();
    if (audio.readyState >= 1 && BDAY_AUDIO_START > 0
        && isFinite(audio.duration) && BDAY_AUDIO_START < audio.duration) {
      try { audio.currentTime = BDAY_AUDIO_START; } catch (err) {}
    }
    const p = audio.play();
    if (p && p.catch) {
      p.catch((err) => {
        setHint('⚠️ Ainda não toca — veja o console', '#ffb8b8');
        setDbg('Erro: ' + err.name);
      });
    }
  };

  // Botão "Continuar nadando" — para a música e fecha o modal
  document.getElementById('bday-close').onclick = (e) => {
    e.stopPropagation();
    try { audio.pause(); } catch (err) {}
    overlay.remove();
    paused = false;
    $('pause').textContent = 'Pausar';
  };
}