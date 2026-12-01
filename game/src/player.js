// Emberfall Isle — the castaway.
// One clear job: the player's body, needs and pack. Movement, hunger and
// health, the axe swing that both fights and gathers, and eating.

// Item ids the inventory can hold, in HUD order.
const ITEMS = ['wood', 'stone', 'fibre', 'berry', 'meat', 'cooked', 'torch'];
const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  fibre: 'Fibre',
  berry: 'Berries',
  meat: 'Raw meat',
  cooked: 'Cooked meat',
  torch: 'Torch',
};

function createPlayer(x, y) {
  return {
    x: x, y: y, r: CFG.PLAYER_RADIUS,
    vx: 0, vy: 0, face: 0, // face is the aim angle, in radians
    moving: false, sprinting: false,
    health: CFG.PLAYER_MAX_HEALTH,
    hunger: CFG.PLAYER_MAX_HUNGER,
    stamina: CFG.PLAYER_MAX_STAMINA,
    swingTimer: 0, // cooldown left on the axe
    swingAnim: 0, // swing animation progress, 1 -> 0
    swingAngle: 0, // the aim the current swing was made at
    hurtTimer: 0, // brief invulnerability after a bite
    inv: { wood: 0, stone: 0, fibre: 0, berry: 0, meat: 0, cooked: 0, torch: 0 },
    dead: false,
  };
}

// Add n of an item, capped at 99 a stack. Returns how many were added.
function playerAddItem(player, id, n) {
  const before = player.inv[id] || 0;
  player.inv[id] = Math.min(99, before + n);
  return player.inv[id] - before;
}

function playerHas(player, id, n) {
  return (player.inv[id] || 0) >= n;
}

function playerTake(player, id, n) {
  if (!playerHas(player, id, n)) return false;
  player.inv[id] -= n;
  return true;
}

// Eat the best food on hand: cooked meat first, then berries.
function playerEat(G) {
  const p = G.player;
  if (p.inv.cooked > 0) {
    p.inv.cooked--;
    p.hunger = Math.min(CFG.PLAYER_MAX_HUNGER, p.hunger + CFG.COOKED_HUNGER);
    p.health = Math.min(CFG.PLAYER_MAX_HEALTH, p.health + CFG.COOKED_HEAL);
    addFloater(G, p.x, p.y - 24, 'Yum! +' + CFG.COOKED_HUNGER + ' hunger', '#ffd166');
    AudioSys.play('eat');
    return 'cooked';
  }
  if (p.inv.berry > 0) {
    p.inv.berry--;
    p.hunger = Math.min(CFG.PLAYER_MAX_HUNGER, p.hunger + CFG.BERRY_HUNGER);
    addFloater(G, p.x, p.y - 24, '+' + CFG.BERRY_HUNGER + ' hunger', '#ff8fa3');
    AudioSys.play('eat');
    return 'berry';
  }
  setMessage(G, 'Nothing to eat — gather berries or hunt.', 2.5);
  return null;
}

// One axe swing: hits the nearest wolf or harvestable thing inside the
// arc in front of the player. Returns what was hit, or null.
function playerSwing(G) {
  const p = G.player;
  if (p.swingTimer > 0 || G.screen !== 'playing') return null;
  p.swingTimer = CFG.SWING_COOLDOWN;
  p.swingAnim = 1;
  p.swingAngle = p.face;
  AudioSys.play('swing');

  const range = CFG.SWING_RANGE;
  // Wolves first: the closest one inside the arc.
  let bestWolf = null;
  let bestWolfD = range + 20;
  for (let i = 0; i < G.wolves.length; i++) {
    const w = G.wolves[i];
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > bestWolfD + w.r) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > CFG.SWING_ARC) continue;
    bestWolf = w;
    bestWolfD = d;
  }
  if (bestWolf) {
    wolfTakeHit(G, bestWolf, CFG.SWING_DAMAGE, p.x, p.y);
    G.cam.shake = Math.max(G.cam.shake, 4);
    addParticles(G, bestWolf.x, bestWolf.y, 10, '#ffd166');
    return { hit: 'wolf', ent: bestWolf };
  }

  // Otherwise the island itself: trees, rocks, bushes.
  const res = nearestResource(G.world, p.x, p.y, range, p.face);
  if (res) {
    const e = res.ent;
    e.hp -= 1;
    G.score.gathered += 1;
    addParticles(G, e.x, e.y - 8, 8, res.kind === 'tree' ? '#8a5a2b' : res.kind === 'rock' ? '#9aa0a6' : '#ff8fa3');
    AudioSys.play(res.kind === 'rock' ? 'chip' : 'chop');
    if (res.kind === 'tree') {
      playerAddItem(p, 'wood', CFG.TREE_YIELD);
      addFloater(G, e.x, e.y - 26, '+1 Wood', '#d9a05b');
      if (e.hp <= 0) {
        playerAddItem(p, 'wood', CFG.TREE_FELL_BONUS);
        addFloater(G, e.x, e.y - 44, 'Tree felled! +' + CFG.TREE_FELL_BONUS + ' Wood', '#ffd166');
        removeFrom(G.world.trees, e);
        addParticles(G, e.x, e.y, 18, '#7ec850');
        AudioSys.play('fell');
      }
    } else if (res.kind === 'rock') {
      playerAddItem(p, 'stone', CFG.ROCK_YIELD);
      addFloater(G, e.x, e.y - 26, '+1 Stone', '#c8ccd0');
      if (e.hp <= 0) {
        playerAddItem(p, 'stone', CFG.ROCK_BREAK_BONUS);
        addFloater(G, e.x, e.y - 44, 'Rock broken! +' + CFG.ROCK_BREAK_BONUS + ' Stone', '#e8ecf0');
        removeFrom(G.world.rocks, e);
        addParticles(G, e.x, e.y, 18, '#9aa0a6');
        AudioSys.play('break');
      }
    } else {
      playerAddItem(p, 'berry', CFG.BUSH_YIELD);
      addFloater(G, e.x, e.y - 26, '+1 Berries', '#ff8fa3');
      if (e.hp <= 0) {
        playerAddItem(p, 'fibre', CFG.BUSH_CLEAR_BONUS);
        addFloater(G, e.x, e.y - 44, 'Bush cleared! +1 Fibre', '#a8e063');
        removeFrom(G.world.bushes, e);
        addParticles(G, e.x, e.y, 14, '#ff8fa3');
      }
    }
    return { hit: res.kind, ent: e };
  }

  return { hit: 'air' };
}

// Remove an element from an array by identity.
function removeFrom(arr, el) {
  const i = arr.indexOf(el);
  if (i !== -1) arr.splice(i, 1);
}

// Move the player with the keys, drain hunger, and keep the body in the
// world. Called every tick while the game is playing.
function updatePlayer(G, dt) {
  const p = G.player;
  if (p.dead) return;

  // Movement: WASD or arrows, sprint with Shift while stamina lasts.
  let mx = 0;
  let my = 0;
  if (Input.isDown('KeyW') || Input.isDown('ArrowUp')) my -= 1;
  if (Input.isDown('KeyS') || Input.isDown('ArrowDown')) my += 1;
  if (Input.isDown('KeyA') || Input.isDown('ArrowLeft')) mx -= 1;
  if (Input.isDown('KeyD') || Input.isDown('ArrowRight')) mx += 1;
  const wantSprint = Input.isDown('ShiftLeft') || Input.isDown('ShiftRight');
  p.sprinting = wantSprint && p.stamina > 1 && (mx !== 0 || my !== 0);
  const speed = p.sprinting ? CFG.PLAYER_SPRINT : CFG.PLAYER_SPEED;
  if (mx !== 0 || my !== 0) {
    const len = Math.sqrt(mx * mx + my * my);
    p.vx = (mx / len) * speed;
    p.vy = (my / len) * speed;
    p.moving = true;
  } else {
    p.vx = 0;
    p.vy = 0;
    p.moving = false;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  worldCollide(G.world, p);
  collideStructures(G, p);

  // Aim follows the mouse.
  const m = Input.mouseWorld(G);
  p.face = Math.atan2(m.y - p.y, m.x - p.x);

  // Stamina: sprint drains it, standing still fills it.
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - CFG.STAMINA_DRAIN * dt);
  else p.stamina = Math.min(CFG.PLAYER_MAX_STAMINA, p.stamina + CFG.STAMINA_REGEN * dt);

  // Hunger and health.
  p.hunger = Math.max(0, p.hunger - CFG.HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.health -= CFG.STARVE_DAMAGE * dt;
  } else if (p.hunger > 50) {
    p.health = Math.min(CFG.PLAYER_MAX_HEALTH, p.health + CFG.HEALTH_REGEN * dt);
  }
  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
    G.screen = 'dead';
    AudioSys.play('death');
  }

  if (p.swingTimer > 0) p.swingTimer -= dt;
  if (p.swingAnim > 0) p.swingAnim = Math.max(0, p.swingAnim - dt * 3.2);
  if (p.hurtTimer > 0) p.hurtTimer -= dt;
}

// A circle body against solid structures (walls and shelters block;
// campfires and spikes do not).
function collideStructures(G, body) {
  for (let i = 0; i < G.structures.length; i++) {
    const s = G.structures[i];
    if (s.kind !== 'wall' && s.kind !== 'shelter') continue;
    const dx = body.x - s.x;
    const dy = body.y - s.y;
    const rr = s.r + body.r - 2;
    const d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 0.01) {
      const d = Math.sqrt(d2);
      body.x = s.x + (dx / d) * rr;
      body.y = s.y + (dy / d) * rr;
    }
  }
}
