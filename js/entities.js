/* ============================================
   Fábricas de entidades
   ============================================ */

function makeJelly(x, y, lv = 1, player = true) {
  return {
    x, y,
    vx: 0, vy: 0,
    level: lv,
    xp: 0,
    r: 11.5,
    phase: rand(0, 6.28),
    player
  };
}

function makePredator(def, lvl, pt) {
  pt = pt || randPointInner();
  return {
    x: pt.x, y: pt.y,
    level: lvl,
    xp: 0,
    name: def.name,
    color: def.color,
    r: def.r,
    speed: def.speed,
    phase: rand(0, 6.28),
    vx: 0, vy: 0,
    wanderTarget: randPointInner(),
    wanderTimer: rand(1, 4),
    eatCd: 0
  };
}

// Agenda o respawn de um predador (mesmo tipo) após um tempo
function schedulePredatorRespawn(p) {
  const def = PREDATOR_DEFS.find(d => d.name === p.name) || PREDATOR_DEFS[0];
  // ← MUDANÇA: timer mais curto (era 8-16 s)
  predatorRespawns.push({ def, timer: rand(5, 12) });
}

// Alimenta um NPC — dá `xpAmount` de XP (padrão: 1 por plâncton consumido)
// ← MUDANÇA: parâmetro xpAmount (antes só adicionava 1)
function feedNpc(npc, xpAmount = 1) {
  npc.xp = (npc.xp || 0) + xpAmount;
  while (npc.xp >= npcNeed(npc.level) && npc.level < 50) {
    npc.xp -= npcNeed(npc.level);
    npc.level++;
  }
}