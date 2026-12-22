/* ============================================
   Funções utilitárias (não dependem de estado interno)
   ============================================ */

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// XP necessário para o jogador subir do nível atual
function need() {
  return thresholds[level - 1] ?? (thresholds.at(-1) + (level - 15) * 220);
}

// XP necessário para um NPC subir de nível lv
function npcNeed(lv) {
  return thresholds[lv - 1] ?? (thresholds.at(-1) + (lv - 15) * 220);
}

// Ponto aleatório em qualquer lugar da arena
function randPoint() {
  const a = rand(0, Math.PI * 2);
  const r = Math.sqrt(Math.random()) * (arenaR - 35);
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

// Ponto aleatório longe da borda (para NPCs não "grudarem" na parede)
function randPointInner() {
  const a = rand(0, Math.PI * 2);
  const r = Math.sqrt(Math.random()) * (arenaR - 200);
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

// Onde o objeto estará em `lead` segundos, se mantiver a velocidade
function predictPos(obj, lead) {
  return { x: obj.x + (obj.vx || 0) * lead, y: obj.y + (obj.vy || 0) * lead };
}

// Move um objeto em direção a um alvo com interpolação suave de velocidade
function moveToward(obj, target, speed, dt, turnRate = 2.2) {
  const dx = target.x - obj.x;
  const dy = target.y - obj.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  const desiredX = dx / d * speed;
  const desiredY = dy / d * speed;
  const blend = 1 - Math.exp(-turnRate * dt);
  obj.vx += (desiredX - obj.vx) * blend;
  obj.vy += (desiredY - obj.vy) * blend;
  obj.x += obj.vx * dt;
  obj.y += obj.vy * dt;
}

// Cria partículas de "explosão" ao redor de (x, y)
function burst(x, y, color, n = 8) {
  const count = Math.max(2, Math.round(n * QUALITY.burstScale));
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(0.5, 2.5);
    particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.35, 0.8),
      max: 0.8,
      color
    });
  }
}

// Atualiza os números do HUD (nível, contagem, plânctons, pontos, barra)
function updateHud() {
  $('level').textContent = level;
  $('count').textContent = jellies.filter(j => j.player).length;
  $('food').textContent = eaten;
  $('score').textContent = score;
  const n = need();
  $('progressText').textContent = `${eaten} / ${n}`;
  $('progress').style.width = Math.min(100, eaten / n * 100) + '%';
}

// Aplica o nível atual a todas as águas-vivas do jogador
function syncPlayerLevels() {
  for (const j of jellies) {
    if (j.player) j.level = level;
  }
}