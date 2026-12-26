/* ============================================
   Loop principal: init, update, draw, eventos
   ============================================ */

// Notificação de eventos "do mundo" (canibalismo entre predadores)
let worldNotice = '';
let worldNoticeTime = 0;

// ============================================
// Hitbox helpers — elipses orientadas
// ============================================

// Predador é desenhado como elipse com semi-eixos (1.45r × 0.72r),
// rotacionado para apontar na direção da velocidade.
const PRED_ELLIPSE_A = 1.45;
const PRED_ELLIPSE_B = 0.72;

// Raio efetivo do predador em uma direção (vetor unitário dirX, dirY)
function predatorEffectiveRadius(pred, dirX, dirY) {
  const angle = Math.atan2(pred.vy, pred.vx) || 0;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const lx = dirX * cos + dirY * sin;
  const ly = -dirX * sin + dirY * cos;
  const a = pred.r * PRED_ELLIPSE_A;
  const b = pred.r * PRED_ELLIPSE_B;
  const denom = Math.sqrt((b * lx) ** 2 + (a * ly) ** 2);
  return denom > 0.001 ? (a * b) / denom : a;
}

// Verifica se um círculo (cx, cy, cr) sobrepõe a elipse do predador
function predatorOverlapsCircle(pred, cx, cy, cr) {
  const dx = cx - pred.x;
  const dy = cy - pred.y;
  const angle = Math.atan2(pred.vy, pred.vx) || 0;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  const rx = pred.r * PRED_ELLIPSE_A + cr;
  const ry = pred.r * PRED_ELLIPSE_B + cr;
  return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
}

// Jellyfish: campânula centrada em (x, y) raio r; tentáculos até +1.3r abaixo.
// Aproximado por círculo deslocado para baixo + raio expandido.
function jellyEffectiveCircle(jelly) {
  return {
    cx: jelly.x,
    cy: jelly.y + jelly.r * 0.15,
    cr: jelly.r * 1.15
  };
}

// Predador come jellyfish?
function predatorHitsJelly(pred, jelly) {
  const e = jellyEffectiveCircle(jelly);
  return predatorOverlapsCircle(pred, e.cx, e.cy, e.cr);
}

// Predador come predador? Vítima aproximada por círculo de 1.3r
function predatorHitsPredator(eater, prey) {
  return predatorOverlapsCircle(eater, prey.x, prey.y, prey.r * 1.3);
}

// ---------- Inicialização ----------
function init() {
  level = 1;
  eaten = 0;
  score = 0;
  paused = false;
  dead = false;
  cameraX = cx;
  cameraY = cy;
  pointer = { x: cx, y: cy };
  pointerDirection = { x: 0, y: 0 };
  pointerActive = false;
  jellies = [makeJelly(cx, cy, 1, true)];
  planktons = [];
  predators = [];
  particles = [];
  predatorRespawns = [];
  tapRipple = null;
  level50Shown = false;

  resetAmbient(); 

  worldNotice = '';
  worldNoticeTime = 0;

  const bdayOverlay = document.getElementById('bday-overlay');
  if (bdayOverlay) {
    const au = document.getElementById('bday-audio');
    if (au) try { au.pause(); } catch (e) {}
    bdayOverlay.remove();
  }

  for (let i = 0; i < Math.min(120, QUALITY.planktonCap); i++) spawnFood();

  for (let i = 0; i < QUALITY.wildJellyCount; i++) {
    const p = randPointInner();
    const j = makeJelly(p.x, p.y, 1, false);
    j.wanderTarget = randPointInner();
    j.wanderTimer = rand(1, 4);
    jellies.push(j);
  }

  spawnPredatorClusters();
  updateHud();
}

function spawnPredatorClusters() {
  const targetCount = IS_MOBILE ? 12 : 16;
  const clusterCount = 3;
  const centers = [];
  for (let c = 0; c < clusterCount; c++) {
    const a = (c / clusterCount) * Math.PI * 2 + rand(0, 0.6);
    const r = arenaR * (0.45 + rand(-0.1, 0.1));
    centers.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  for (let i = 0; i < targetCount; i++) {
    const def = PREDATOR_DEFS[i % PREDATOR_DEFS.length];
    const center = centers[i % clusterCount];
    const pt = {
      x: center.x + rand(-140, 140),
      y: center.y + rand(-140, 140)
    };
    const dx = pt.x - cx, dy = pt.y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    const maxR = arenaR - def.r - 20;
    if (d > maxR) {
      pt.x = cx + dx / d * maxR;
      pt.y = cy + dy / d * maxR;
    }
    predators.push(makePredator(def, def.level, pt));
  }
}

function spawnFood() {
  const p = randPoint();
  planktons.push({ x: p.x, y: p.y, r: rand(2, 3.7), phase: rand(0, 6.28) });
}

function split() {
  const parent = jellies.find(j => j.player);
  if (!parent) return;
  const a = rand(0, Math.PI * 2);
  jellies.push(makeJelly(
    parent.x + Math.cos(a) * 18,
    parent.y + Math.sin(a) * 18,
    level,
    true
  ));
  notice = 'Sua água-viva se dividiu!';
  noticeTime = 2;
}

function gainLevels(amount, message = 'Seu grupo evoluiu!') {
  const old = level;
  level = Math.min(50, level + amount);
  // ⬇ NOVO: só toca se realmente subiu; debounce de 500 ms para não
  // disparar em rajada se o evolve() chamar gainLevels várias vezes seguidas
  if (level > old) playSfx('levelUp', 500);
  syncPlayerLevels();
  for (let lv = old + 1; lv <= level; lv++) {
    if ([5, 8, 11, 14, 17, 20, 25, 30, 35, 40, 45, 50].includes(lv)) split();
  }
  notice = message;
  noticeTime = 2;
}

function evolve() {
  let guard = 0;
  while (eaten >= need() && level < 50 && guard++ < 50) {
    gainLevels(1, 'Seu grupo ganhou uma nova água-viva!');
  }
}

// ---------- Resize ----------
function resize() {
  DPR = Math.min(devicePixelRatio || 1, DPR_CAP);
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bgGradCache = null;
}
addEventListener('resize', resize);

// ---------- Update ----------
function update(dt) {
  if (paused || dead) return;

  const team = jellies.filter(j => j.player);
  const leader = team[0];
  const swimSpeed = Math.max(90, 175 - (level - 1) * 5);

    // Líder segue a direção do último comando (não o ponto)
  if (leader && pointerActive) {
    // Cria um alvo virtual MUITO longe na direção — o player nunca "chega"
    const target = {
      x: leader.x + pointerDirection.x * 10000,
      y: leader.y + pointerDirection.y * 10000
    };
    moveToward(leader, target, swimSpeed, dt);
  }

  team.forEach((j, i) => {
    if (i === 0) return;
    const angle = (i - 1) * 2.399 + leader.phase * 0.12;
    const ring = 30 + Math.sqrt(i) * 17;
    const target = {
      x: leader.x + Math.cos(angle) * ring,
      y: leader.y + Math.sin(angle) * ring
    };
    moveToward(j, target, swimSpeed * 1.06, dt);
    j.phase += dt * 2;
  });

  for (const j of team) {
    const dx = j.x - cx, dy = j.y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    const max = arenaR - j.r - 8;
    if (d > max) {
      j.x = cx + dx / d * max;
      j.y = cy + dy / d * max;
      j.vx *= 0.4;
      j.vy *= 0.4;
    }
  }

  const wildJellies = jellies.filter(j => !j.player);
  const allNpcs = [...wildJellies, ...predators];

  // ÁGUAS-VIVAS SELVAGENS — fogem de predadores, mas vêm até você
  for (const npc of wildJellies) {
    npc.wanderTimer = (npc.wanderTimer ?? 0) - dt;

    // Detecta ameaça APENAS de predadores (não do jogador)
    let threat = null, threatDist = Infinity;
    for (const pred of predators) {
      if (pred.level <= npc.level) continue;
      const d = dist(npc, pred);
      if (d < 220 && d < threatDist) { threat = pred; threatDist = d; }
    }

    let speed = 65, turn = 1.5;

    if (threat) {
      // Fuga preditiva + blend para o centro (evita encurralar na borda)
      const pred = predictPos(threat, 0.8);
      const dx = npc.x - pred.x, dy = npc.y - pred.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      let fx = dx / d, fy = dy / d;
      const cdx = cx - npc.x, cdy = cy - npc.y;
      const cd = Math.sqrt(cdx * cdx + cdy * cdy) || 1;
      const urgency = Math.max(0, 1 - threatDist / 220);
      fx = fx * 0.85 + (cdx / cd) * 0.15 * urgency;
      fy = fy * 0.85 + (cdy / cd) * 0.15 * urgency;
      npc.wanderTarget = { x: npc.x + fx * 320, y: npc.y + fy * 320 };
      speed = 85; turn = 1.8;
    } else if (team.length > 0) {
      // Sem predador por perto: vem até você
      const near = team.reduce(
        (best, j) => dist(npc, j) < dist(npc, best) ? j : best,
        team[0]
      );
      npc.wanderTarget = { x: near.x, y: near.y };
      if (dist(npc, near) > 400) speed = 85;
    } else if (npc.wanderTimer <= 0 || dist(npc, npc.wanderTarget) < 22) {
      // Fallback (sem time): vagueia pelo centro
      npc.wanderTarget = randPointInner();
      npc.wanderTimer = rand(2.5, 6);
    }

    moveToward(npc, npc.wanderTarget, speed, dt, turn);
    npc.phase = (npc.phase || 0) + dt * 0.8;

    const dr = Math.sqrt((npc.x - cx) ** 2 + (npc.y - cy) ** 2);
    const maxR = arenaR - (npc.r || 12) - 12;
    if (dr > maxR) {
      npc.x = cx + (npc.x - cx) / dr * maxR;
      npc.y = cy + (npc.y - cy) / dr * maxR;
      npc.vx *= 0.4; npc.vy *= 0.4;
      npc.wanderTarget = randPointInner();
    }
  }

  // PREDADORES (IA)
  for (const p of predators) {
    p.wanderTimer = (p.wanderTimer ?? 0) - dt;
    p.eatCd = Math.max(0, (p.eatCd || 0) - dt);

    if (p.levelUpText) {
      p.levelUpText.time -= dt;
      if (p.levelUpText.time <= 0) p.levelUpText = null;
    }

     // ⬇ NOVO: decrementa timers de slow e shock
    if (p.slowTime > 0) p.slowTime -= dt;
    if (p.shockTime > 0) p.shockTime -= dt;

    let threat = null, threatDist = Infinity;
    let prey = null, preyDist = Infinity;

    for (const j of team) {
      const d = dist(p, j);
      if (j.level > p.level && d < 450 && d < threatDist) { threat = j; threatDist = d; }
      if (j.level < p.level && d < 450 && d < preyDist) { prey = j; preyDist = d; }
    }
    for (const other of predators) {
      if (other === p) continue;
      const d = dist(p, other);
      if (other.level > p.level && d < 550 && d < threatDist) { threat = other; threatDist = d; }
      if (other.level < p.level && d < 550 && d < preyDist) { prey = other; preyDist = d; }
    }

    let speed = p.speed, turn = 0.75;
    // ⬇ NOVO: aplica slowdown (50% da velocidade normal)
    if (p.slowTime > 0) speed *= (p.slowFactor || 0.5);

    if (threat && threatDist < 300) {
      const pred = predictPos(threat, 0.7);
      const dx = p.x - pred.x, dy = p.y - pred.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      let fx = dx / d, fy = dy / d;
      const cdx = cx - p.x, cdy = cy - p.y;
      const cd = Math.sqrt(cdx * cdx + cdy * cdy) || 1;
      const urgency = Math.max(0, 1 - threatDist / 300);
      fx = fx * 0.7 + (cdx / cd) * 0.3 * urgency;
      fy = fy * 0.7 + (cdy / cd) * 0.3 * urgency;
      p.wanderTarget = { x: p.x + fx * 320, y: p.y + fy * 320 };
      speed *= 1.15; turn = 1.3;
    } else if (prey && preyDist < 400) {
      const lead = Math.min(0.7, preyDist / Math.max(p.speed * 1.2, 40));
      const pt = predictPos(prey, lead);
      p.wanderTarget = { x: pt.x, y: pt.y };
      speed *= 1.2; turn = 1.5;
    } else if (p.wanderTimer <= 0 || dist(p, p.wanderTarget) < 28) {
      p.wanderTarget = randPointInner();
      p.wanderTimer = rand(3, 7);
    }
    moveToward(p, p.wanderTarget, speed, dt, turn);

    const dr = Math.sqrt((p.x - cx) ** 2 + (p.y - cy) ** 2);
    const maxR = arenaR - p.r - 12;
    if (dr > maxR) {
      p.x = cx + (p.x - cx) / dr * maxR;
      p.y = cy + (p.y - cy) / dr * maxR;
      p.vx *= 0.3; p.vy *= 0.3;
      p.wanderTarget = randPointInner();
    }
    p.phase += dt * 0.45;
  }

  // ALIMENTAÇÃO (plânctons)
  for (let i = planktons.length - 1; i >= 0; i--) {
    const p = planktons[i];
    const playerHit = team.some(j => dist(j, p) < j.r + p.r + 2);
    if (playerHit) {
      planktons.splice(i, 1);
      eaten++;
      score += 10;
      burst(p.x, p.y, '#a8ffcf', 5);
      if (eaten % 4 === 0) spawnFood();
      evolve();
      continue;
    }
    const npcHit = allNpcs.find(npc => dist(npc, p) < (npc.r || 12) + p.r + 2);
    if (npcHit) {
      planktons.splice(i, 1);
      feedNpc(npcHit);
      burst(p.x, p.y, '#8edfff', 4);
    }
  }

  // INCORPORAR ÁGUAS-VIVAS MENORES (agora dá XP!)
  for (let i = jellies.length - 1; i >= 0; i--) {
    const wild = jellies[i];
    if (wild.player) continue;
      const eater = team.find(j => j.level > wild.level && dist(j, wild) < j.r + wild.r * 0.7);
    if (eater) {
      burst(wild.x, wild.y, '#80eaff', 12);
      jellies.splice(i, 1);
      score += 35;

      // ⬇ NOVO: XP proporcional ao nível da água-viva absorvida
      const xp = Math.round(npcNeed(wild.level) * 0.6);
      eaten += xp;
      notice = 'Você incorporou uma água-viva! +' + xp + ' XP';
      noticeTime = 1.8;

      // ⬇ NOVO: evolve() para o XP poder subir de nível na hora
      evolve();

      // Mantém o comportamento antigo de gerar membro
      // (remova esta linha se quiser que absorver só dê XP, sem gerar jelly extra)
      split();
    }
}

  // COLISÃO JOGADOR × PREDADOR — hitbox elíptica do predador vs jelly
  for (const p of [...predators]) {
    if ((p.eatCd || 0) > 0) continue;
    for (let i = jellies.length - 1; i >= 0; i--) {
      const j = jellies[i];
      if (!j.player) continue;
      if (!predatorHitsJelly(p, j)) continue;
      burst(j.x, j.y, p.color, 14);
      p.eatCd = 1.3;
      if (level > p.level) {
        predators.splice(predators.indexOf(p), 1);
        score += p.level * 50;
        const xp = Math.round(npcNeed(p.level) * 0.85);
        eaten += xp;
        notice = 'Você comeu ' + p.name + '! +' + xp + ' XP';
        noticeTime = 2;
        evolve();
        schedulePredatorRespawn(p);
      } else if (j === leader) {
        dead = true;
        $('hint').textContent = 'Um predador alcançou sua líder. Fim de jogo.';
        playSfx('gameOver');
      } else {
        jellies.splice(i, 1);
        notice = '⚡ Uma água-viva foi capturada! O predador tomou um choque!';
        noticeTime = 2;

        playSfx('jellyLost');

        // ⬇ NOVO: slow + shock (usa Math.max para não empilhar se comer várias seguidas)
        p.slowTime = Math.max(p.slowTime || 0, 3.5);
        p.slowFactor = 0.3;
        p.shockTime = Math.max(p.shockTime || 0, 1.5);

        // Explosão elétrica inicial
        burst(p.x, p.y, '#fff58c', 20);
        burst(p.x, p.y, '#ffdd00', 15);
      }
      break;
    }
  }

  // COLISÃO E CANIBALISMO ENTRE PREDADORES
  {
    const eatenSet = new Set();

    for (const p1 of predators) {
      if (eatenSet.has(p1)) continue;
      for (const p2 of predators) {
        if (p1 === p2 || eatenSet.has(p2)) continue;
        if (p1.level <= p2.level) continue;
        if (!predatorHitsPredator(p1, p2)) continue;
        const oldLevel = p1.level;
        burst(p2.x, p2.y, p2.color, 20);
        const xp = Math.round(npcNeed(p1.level) * 0.5);
        feedNpc(p1, xp);
        eatenSet.add(p2);
        schedulePredatorRespawn(p2);

        if (p1.level > oldLevel) {
          p1.levelUpText = { text: 'Nv.' + p1.level + '!', time: 2.5, max: 2.5 };
          burst(p1.x, p1.y, '#a8ffcf', 15);
        }

        worldNotice = p1.name + ' Nv.' + p1.level + ' devorou ' + p2.name;
        worldNoticeTime = 3;
        break;
      }
    }

    // Push-apart usando raio efetivo por direção (elipses não se sobrepõem)
    for (let i = 0; i < predators.length; i++) {
      const p1 = predators[i];
      if (eatenSet.has(p1)) continue;
      for (let j = i + 1; j < predators.length; j++) {
        const p2 = predators[j];
        if (eatenSet.has(p2)) continue;
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 0.01) continue;
        const nx = dx / d;
        const ny = dy / d;
        const r1 = predatorEffectiveRadius(p1, -nx, -ny);
        const r2 = predatorEffectiveRadius(p2, nx, ny);
        const minDist = r1 + r2;
        if (d < minDist) {
          const overlap = (minDist - d) * 0.5;
          p1.x += nx * overlap;
          p1.y += ny * overlap;
          p2.x -= nx * overlap;
          p2.y -= ny * overlap;
        }
      }
    }

    if (eatenSet.size > 0) {
      predators = predators.filter(p => !eatenSet.has(p));
    }
  }

  // RESPAWN DE PREDADORES
  for (let i = predatorRespawns.length - 1; i >= 0; i--) {
    const entry = predatorRespawns[i];
    entry.timer -= dt;
    if (entry.timer <= 0) {
      const def = entry.def;
      const lvl = Math.max(1, Math.min(40, level + Math.round(rand(-2, 2))));
      let pt = randPointInner(), tries = 0;
      while (leader && dist(pt, leader) < 450 && tries++ < 12) pt = randPointInner();
      predators.push(makePredator(def, lvl, pt));
      predatorRespawns.splice(i, 1);
    }
  }

  // RESPAWN DE ÁGUAS-VIVAS SELVAGENS
  if (wildJellies.length < QUALITY.wildJellyCount - 2 && Math.random() < dt * 1.5) {
    const pt = randPointInner();
    const j = makeJelly(pt.x, pt.y, 1, false);
    j.wanderTarget = randPointInner();
    j.wanderTimer = rand(1, 4);
    jellies.push(j);
  }

  spawnClock += dt;
  if (spawnClock > 0.7 && planktons.length < QUALITY.planktonCap) {
    spawnFood();
    spawnClock = 0;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * 60 * dt;
    p.y += p.vy * 60 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  if (noticeTime > 0) noticeTime -= dt;
  if (worldNoticeTime > 0) worldNoticeTime -= dt;
  if (tapRipple) {
    tapRipple.life -= dt;
    if (tapRipple.life <= 0) tapRipple = null;
  }

  if (level >= 50 && !level50Shown) showBirthday();

  updateHud();
}

// ---------- Draw ----------
function drawJelly(j, now, player = false) {
  const pulse = 1 + Math.sin(now * 0.003 + j.phase) * 0.045;
  const r = j.r * pulse;

  ctx.save();
  ctx.translate(j.x, j.y);
  ctx.rotate(Math.sin(now * 0.001 + j.phase) * 0.08);

  if (QUALITY.shadows) {
    ctx.shadowBlur = player ? 18 : 10;
    ctx.shadowColor = player ? '#5beaff' : '#8acfff';
  }

  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 1, 0, 0, r * 1.2);
  grad.addColorStop(0, player ? '#e3ffff' : '#d6faff');
  grad.addColorStop(0.35, player ? '#65ddeb' : '#79c4dc');
  grad.addColorStop(1, player ? '#14718d' : '#315f78');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.quadraticCurveTo(r * 0.85, r * 0.95, r * 0.48, r * 0.62);
  ctx.quadraticCurveTo(0, r * 0.98, -r * 0.48, r * 0.62);
  ctx.quadraticCurveTo(-r * 0.85, r * 0.95, -r, 0);
  ctx.fill();

  if (QUALITY.shadows) ctx.shadowBlur = 0;

  ctx.strokeStyle = player ? '#b8ffff' : '#b6e9ff';
  ctx.lineWidth = 1.4;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(k * r * 0.45, r * 0.52);
    ctx.bezierCurveTo(
      k * r * 0.55, r * 0.95,
      k * r * 0.3, r * 1.1,
      k * r * 0.45 + Math.sin(now * 0.004 + j.phase + k) * 3, r * 1.3
    );
    ctx.stroke();
  }

  ctx.fillStyle = '#062b40';
  ctx.beginPath();
  ctx.arc(-r * 0.27, 0, Math.max(1.5, r * 0.07), 0, 7);
  ctx.arc(r * 0.27, 0, Math.max(1.5, r * 0.07), 0, 7);
  ctx.fill();

  if (player) {
    ctx.strokeStyle = '#c6ffff88';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function getBgGrad() {
  if (!bgGradCache || bgGradCache._w !== W || bgGradCache._h !== H) {
    bgGradCache = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.75);
    bgGradCache.addColorStop(0, '#0b3a52');
    bgGradCache.addColorStop(0.55, '#06283e');
    bgGradCache.addColorStop(1, '#020e1b');
    bgGradCache._w = W;
    bgGradCache._h = H;
  }
  return bgGradCache;
}

function draw(now) {
  const leader = jellies.find(j => j.player);
  if (leader) {
    cameraX += (leader.x - cameraX) * 0.10;
    cameraY += (leader.y - cameraY) * 0.10;
  }

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = getBgGrad();
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < QUALITY.bgSpecks; i++) {
    const x = (i * 173.3 + Math.sin(now * 0.0002 + i) * 35) % W;
    const y = (i * 97.7 + Math.cos(now * 0.00017 + i) * 30) % H;
    ctx.fillStyle = '#9beeff12';
    ctx.beginPath();
    ctx.arc(x, y, 1.2, 0, 7);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(W / 2 - cameraX, H / 2 - cameraY);
  ctx.beginPath();
  ctx.arc(cx, cy, arenaR, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#0a3448';
  ctx.fillRect(cx - arenaR, cy - arenaR, arenaR * 2, arenaR * 2);

  for (let i = 0; i < QUALITY.arenaDecor; i++) {
    const a = i * 2.4;
    const x = cx + Math.cos(a) * arenaR * 0.78;
    const y = cy + Math.sin(a) * arenaR * 0.78;
    ctx.strokeStyle = '#4bb5bd18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.sin(now * 0.0005 + i) * 18, y - 22, x + Math.sin(a) * 24, y - 45);
    ctx.stroke();
  }

  for (const p of planktons) {
    const pulse = 1 + Math.sin(now * 0.004 + p.phase) * 0.22;
    if (QUALITY.shadows) { ctx.shadowBlur = 10; ctx.shadowColor = '#a8ffcf'; }
    ctx.fillStyle = '#a8ffcf';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * pulse, 0, 7);
    ctx.fill();
  }
  if (QUALITY.shadows) ctx.shadowBlur = 0;

  for (const j of jellies) {
    if (!j.player) {
      drawJelly(j, now, false);
      ctx.font = '9px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#bdeeff';
      ctx.fillText('Nv. ' + j.level, j.x, j.y - j.r - 8);
    }
  }

  for (const p of predators) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    if (QUALITY.shadows) { ctx.shadowBlur = 12; ctx.shadowColor = p.color; }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 1.45, p.r * 0.72, 0, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-p.r, 0);
    ctx.lineTo(-p.r * 1.8, -p.r * 0.65);
    ctx.lineTo(-p.r * 1.8, p.r * 0.65);
    ctx.closePath();
    ctx.fill();
    if (QUALITY.shadows) ctx.shadowBlur = 0;
    ctx.fillStyle = '#082337';
    ctx.beginPath();
    ctx.arc(p.r * 0.55, -p.r * 0.15, 2.1, 0, 7);
    ctx.fill();
    ctx.restore();
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe2df';
    ctx.fillText(p.name + ' · Nv.' + p.level, p.x, p.y - p.r - 9);

    // ⬇ NOVO: efeito visual de choque (raios ao redor do predador)
    if (p.shockTime > 0) {
      const t = Math.min(1, p.shockTime / 1.5);
      ctx.save();
      ctx.translate(p.x, p.y);

      // Flash do corpo
      ctx.globalAlpha = t * 0.5;
      ctx.fillStyle = '#fff58c';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.6, p.r * 0.9, Math.atan2(p.vy, p.vx), 0, 7);
      ctx.fill();

      // Raios em ziguezague ao redor
      ctx.globalAlpha = t;
      ctx.strokeStyle = '#fff58c';
      ctx.lineWidth = 2.4;
      if (QUALITY.shadows) { ctx.shadowBlur = 14; ctx.shadowColor = '#ffdd00'; }
      const bolts = 4;
      for (let b = 0; b < bolts; b++) {
        const baseA = (b / bolts) * Math.PI * 2 + now * 0.008;
        const rIn = p.r * 1.2;
        const rOut = p.r * (2.2 + Math.sin(now * 0.02 + b) * 0.3);
        ctx.beginPath();
        ctx.moveTo(Math.cos(baseA) * rIn, Math.sin(baseA) * rIn);
        for (let s = 1; s <= 3; s++) {
          const frac = s / 3;
          const r = rIn + (rOut - rIn) * frac;
          const jitter = Math.sin(s * 2.1 + b * 1.7 + now * 0.03) * 0.35;
          const ang = baseA + jitter;
          ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.stroke();
      }
      if (QUALITY.shadows) ctx.shadowBlur = 0;
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    if (p.levelUpText) {
      const t = p.levelUpText.time / p.levelUpText.max;
      const alpha = Math.min(1, t * 2);
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a8ffcf';
      if (QUALITY.shadows) { ctx.shadowBlur = 10; ctx.shadowColor = '#4fe89c'; }
      const yOffset = (1 - t) * 35;
      ctx.fillText(p.levelUpText.text, p.x, p.y - p.r - 26 - yOffset);
      if (QUALITY.shadows) ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }

  for (const j of jellies) {
    if (j.player) drawJelly(j, now, true);
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.3, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (tapRipple) {
    const a = tapRipple.life / tapRipple.max;
    ctx.strokeStyle = `rgba(117,239,255,${a * 0.9})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(tapRipple.x, tapRipple.y, (1 - a) * 50 + 15, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = '#6eddf766';
  ctx.lineWidth = 3;
  if (QUALITY.shadows) { ctx.shadowBlur = 22; ctx.shadowColor = '#2ed8f6'; }
  ctx.beginPath();
  ctx.arc(cx, cy, arenaR, 0, 7);
  ctx.stroke();
  if (QUALITY.shadows) ctx.shadowBlur = 0;

  if (leader) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px system-ui';
    ctx.fillStyle = '#d9ffff';
    if (QUALITY.shadows) { ctx.shadowBlur = 8; ctx.shadowColor = '#42dff5'; }
    ctx.fillText('NV. ' + level, leader.x, leader.y - leader.r - 13);
    if (QUALITY.shadows) ctx.shadowBlur = 0;
  }

  ctx.restore();

  if (worldNoticeTime > 0) {
    const worldNoticeY = W <= 650 ? 210 : 155;
    const alpha = Math.min(1, worldNoticeTime / 0.5);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px system-ui';
    ctx.fillStyle = '#ffd666';
    if (QUALITY.shadows) { ctx.shadowBlur = 14; ctx.shadowColor = '#ffb300'; }
    ctx.fillText('🌊 ' + worldNotice, W / 2, worldNoticeY);
    if (QUALITY.shadows) ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  if (noticeTime > 0) {
    const noticeY = W <= 650 ? 170 : 95;
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui';
    ctx.fillStyle = '#caffff';
    if (QUALITY.shadows) { ctx.shadowBlur = 14; ctx.shadowColor = '#38dfff'; }
    ctx.fillText(notice, W / 2, noticeY);
    if (QUALITY.shadows) ctx.shadowBlur = 0;
  }

  if (dead) {
    ctx.fillStyle = '#00101b77';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui';
    ctx.fillText('Fim de jogo', W / 2, H / 2 - 12);
    ctx.font = '14px system-ui';
    ctx.fillText('Pontuação: ' + score + ' · Toque em Reiniciar', W / 2, H / 2 + 20);
  }
}

// ---------- Loop ----------
function loop(t) {
  const dt = Math.min((t - last) / 1000 || 0, 0.033);
  last = t;
  update(dt);
  draw(t);
  syncAmbient(); 
  requestAnimationFrame(loop);
}

// ---------- Entrada do usuário ----------
function setPointer(e) {
  const rect = canvas.getBoundingClientRect();
  pointer = {
    x: e.clientX - rect.left - rect.width / 2 + cameraX,
    y: e.clientY - rect.top - rect.height / 2 + cameraY
  };

  // ⬇ NOVO: recalcula a direção do líder para o mouse.
  // Se o mouse estiver muito perto do líder (dead zone), para o movimento.
  const leader = jellies.find(j => j.player);
  if (leader) {
    const dx = pointer.x - leader.x;
    const dy = pointer.y - leader.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 15) {
      pointerDirection.x = dx / d;
      pointerDirection.y = dy / d;
      pointerActive = true;
    } else {
      pointerActive = false;
    }
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  setPointer(e);
  if (e.pointerType === 'touch') {
    tapRipple = { x: pointer.x, y: pointer.y, life: 0.6, max: 0.6 };
  }
});
canvas.addEventListener('pointermove', (e) => setPointer(e));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- Botões ----------
$('start').onclick = () => {
  $('intro').style.display = 'none';
  started = true;
  pointer = { x: cx, y: cy };
  playSfx('gameStart'); 
};

$('pause').onclick = () => {
  if (document.getElementById('bday-overlay')) return;
  paused = !paused;
  $('pause').textContent = paused ? 'Continuar' : 'Pausar';
};

$('restart').onclick = () => {
  init();
  $('intro').style.display = 'none';
  $('pause').textContent = 'Pausar';
};

$('fullscreen').onclick = () => {
  try {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  } catch (e) { console.warn('Fullscreen failed:', e); }
};
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').title = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
});

$('skip').onclick = () => {
  if (level < 50) {
    const old = level;
    level = 50;
    eaten = need();
    syncPlayerLevels();
    for (let lv = old + 1; lv <= 50; lv++) {
      if ([5, 8, 11, 14, 17, 20, 25, 30, 35, 40, 45, 50].includes(lv)) split();
    }
    updateHud();
    level50Shown = false;
  }
  if (!document.getElementById('bday-overlay')) {
    level50Shown = false;
    showBirthday();
  }
};

// ---------- Start ----------
resize();
init();
requestAnimationFrame(loop);