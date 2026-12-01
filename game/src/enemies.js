// Emberfall Isle — the night's threat.
// One clear job: the gloom wolves. Where they spawn, how they hunt, how
// they bite, and what they drop when the axe finds them.

function spawnWolf(G, x, y) {
  const w = {
    x: x, y: y, r: CFG.WOLF_RADIUS,
    hp: CFG.WOLF_HP, maxHp: CFG.WOLF_HP,
    speed: CFG.WOLF_SPEED,
    biteTimer: 0, // cooldown between bites
    wanderAngle: Math.random() * Math.PI * 2,
    wanderTimer: 0,
    flash: 0, // white flash after a hit
    kx: 0, ky: 0, // knockback velocity, decays each tick
    state: 'hunt',
  };
  G.wolves.push(w);
  return w;
}

// How many wolves the coming night should bring.
function wolvesForNight(day) {
  return Math.min(CFG.WOLVES_MAX, CFG.WOLVES_BASE + (day - 1) * CFG.WOLVES_PER_DAY);
}

// Drop wolves at the island's edge, out of sight, at nightfall.
function spawnNightWolves(G) {
  const rng = G.rng;
  const n = wolvesForNight(G.day);
  for (let i = 0; i < n; i++) {
    const ang = rand(rng, 0, Math.PI * 2);
    const x = G.world.width / 2 + Math.cos(ang) * (G.world.islandRx * 0.92);
    const y = G.world.height / 2 + Math.sin(ang) * (G.world.islandRy * 0.92);
    spawnWolf(G, x, y);
  }
  setMessage(G, 'Night ' + G.day + ': ' + n + ' gloom wolves are hunting!', 4);
  AudioSys.play('howl');
}

// Is a point inside any campfire's light?
function inFirelight(G, x, y) {
  for (let i = 0; i < G.structures.length; i++) {
    const s = G.structures[i];
    if (s.kind !== 'fire') continue;
    const dx = x - s.x;
    const dy = y - s.y;
    const r = CFG.FIRE_LIGHT * (G.weather.rain > 0.4 ? 0.8 : 1);
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

// A wolf takes a hit from the axe. Knockback, flash, and death drops.
function wolfTakeHit(G, wolf, dmg, fromX, fromY) {
  wolf.hp -= dmg;
  wolf.flash = 1;
  const dx = wolf.x - fromX;
  const dy = wolf.y - fromY;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  wolf.kx += (dx / d) * 260;
  wolf.ky += (dy / d) * 260;
  AudioSys.play('hit');
  if (wolf.hp <= 0) {
    wolf.hp = 0;
    G.score.kills += 1;
    playerAddItem(G.player, 'meat', CFG.WOLF_MEAT_DROP);
    playerAddItem(G.player, 'fibre', CFG.WOLF_FIBRE_DROP);
    addFloater(G, wolf.x, wolf.y - 22, '+' + CFG.WOLF_MEAT_DROP + ' Raw meat, +1 Fibre', '#ffb703');
    addParticles(G, wolf.x, wolf.y, 16, '#8d99ae');
    AudioSys.play('wolfdown');
    removeFrom(G.wolves, wolf);
  }
}

// Chase the player, bite when close, wander when far. Firelight slows
// them; spikes hurt them; walls stop them.
function updateWolves(G, dt) {
  const p = G.player;
  const isNight = G.timeOfDay >= CFG.DUSK_END;
  for (let i = G.wolves.length - 1; i >= 0; i--) {
    const w = G.wolves[i];
    if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 4);
    if (w.biteTimer > 0) w.biteTimer -= dt;

    // Knockback decays.
    w.x += w.kx * dt;
    w.y += w.ky * dt;
    w.kx *= Math.pow(0.001, dt);
    w.ky *= Math.pow(0.001, dt);

    // At dawn the wolves give up and melt away at the treeline.
    if (!isNight && G.timeOfDay < CFG.DAY_END) {
      const cx = G.world.width / 2;
      const cy = G.world.height / 2;
      const dx = w.x - cx;
      const dy = w.y - cy;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      w.x += (dx / d) * 90 * dt;
      w.y += (dy / d) * 90 * dt;
      if (d > G.world.islandRx * 0.95) removeFrom(G.wolves, w);
      continue;
    }

    // Hunt: chase when the player is near, wander otherwise.
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    let speed = isNight ? CFG.WOLF_SPEED : CFG.WOLF_SPEED_DAY;
    if (inFirelight(G, w.x, w.y)) speed *= CFG.FIRE_WOLF_SLOW;
    let mx = 0;
    let my = 0;
    if (d < 520 && !p.dead) {
      mx = dx / d;
      my = dy / d;
    } else {
      w.wanderTimer -= dt;
      if (w.wanderTimer <= 0) {
        w.wanderTimer = rand(G.rng, 1.5, 3.5);
        w.wanderAngle = rand(G.rng, 0, Math.PI * 2);
      }
      mx = Math.cos(w.wanderAngle);
      my = Math.sin(w.wanderAngle);
    }
    w.x += mx * speed * dt;
    w.y += my * speed * dt;
    worldCollide(G.world, w);
    collideStructures(G, w);

    // Spikes: standing on them hurts.
    for (let s = 0; s < G.structures.length; s++) {
      const st = G.structures[s];
      if (st.kind !== 'spikes') continue;
      const sdx = w.x - st.x;
      const sdy = w.y - st.y;
      if (sdx * sdx + sdy * sdy < (st.r + w.r) * (st.r + w.r)) {
        w.hp -= CFG.SPIKE_DAMAGE * dt;
        if (w.hp <= 0) {
          G.score.kills += 1;
          playerAddItem(G.player, 'meat', CFG.WOLF_MEAT_DROP);
          addFloater(G, w.x, w.y - 22, 'Wolf fell to your spikes! +' + CFG.WOLF_MEAT_DROP + ' Raw meat', '#ffb703');
          removeFrom(G.wolves, w);
          break;
        }
      }
    }
    if (G.wolves.indexOf(w) === -1) continue;

    // Bite: close enough, cooled down, and the player can be hurt.
    if (d < w.r + p.r + 6 && w.biteTimer <= 0 && p.hurtTimer <= 0 && !p.dead) {
      w.biteTimer = CFG.WOLF_BITE_COOLDOWN;
      p.health -= CFG.WOLF_DAMAGE;
      p.hurtTimer = 0.8;
      G.cam.shake = Math.max(G.cam.shake, 7);
      addParticles(G, p.x, p.y, 12, '#e63946');
      addFloater(G, p.x, p.y - 26, '-' + CFG.WOLF_DAMAGE + ' HP', '#e63946');
      AudioSys.play('hurt');
      if (p.health <= 0) {
        p.health = 0;
        p.dead = true;
        G.screen = 'dead';
        AudioSys.play('death');
      }
    }
  }
}
