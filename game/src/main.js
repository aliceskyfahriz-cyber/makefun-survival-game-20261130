// Emberfall Isle — the game itself.
// One clear job: hold the state, run the tick, and start the loop. The
// other files own their pieces; this file glues them together.

let G = null;
let debugMode = false;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// The live state, for ?debug=1: refreshed every frame so --dump-dom
// shows what the game is doing, not just how it started.
function writeDebug() {
  let pre = document.getElementById('debug');
  if (!pre) {
    pre = document.createElement('pre');
    pre.id = 'debug';
    pre.style.display = 'none';
    document.body.appendChild(pre);
  }
  pre.textContent = JSON.stringify({
    screen: G.screen,
    day: G.day,
    timeOfDay: +G.timeOfDay.toFixed(3),
    health: Math.round(G.player.health),
    hunger: Math.round(G.player.hunger),
    inv: G.player.inv,
    structures: G.structures.map((s) => s.kind),
    wolves: G.wolves.length,
    score: G.score,
    message: G.message,
  });
}

// A fresh game on a fresh island.
function newGame(seed) {
  const world = createWorld(seed);
  return {
    seed: seed,
    rng: makeRng((seed ^ 0x9e3779b9) >>> 0),
    world: world,
    player: createPlayer(world.spawn.x, world.spawn.y),
    wolves: [],
    structures: [],
    particles: [],
    floaters: [],
    time: 0, // seconds into the current day
    timeOfDay: 0, // 0..1 across the day
    day: 1,
    weather: { rain: 0, rainTarget: 0, timer: 0 },
    score: { gathered: 0, kills: 0, built: 0 },
    screen: 'title', // title | playing | paused | dead | won
    buildSel: null, // recipe id being placed, or null
    buildMenu: false,
    message: '',
    messageTimer: 0,
    cam: { x: world.spawn.x, y: world.spawn.y, shake: 0 },
    animTime: 0,
    ctx: null,
    canvas: null,
  };
}

// ---- Small state helpers (used by the other files) ----

function addParticles(G, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    G.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.4 + Math.random() * 0.4, maxLife: 0.8,
      size: 3 + Math.random() * 3, color: color, grav: 160,
    });
  }
}

function addFloater(G, x, y, text, color) {
  G.floaters.push({ x: x, y: y, text: text, color: color, life: 1.4, maxLife: 1.4 });
}

function setMessage(G, text, dur) {
  G.message = text;
  G.messageTimer = dur || 3;
}

// Dawn breaks: the day turns over, the weather is rolled, and the fifth
// dawn is the win.
function advanceToDawn(G) {
  G.time = 0;
  G.timeOfDay = 0;
  G.day += 1;
  G.wolves.length = 0;
  if (G.day > CFG.DAYS_TO_WIN) {
    G.screen = 'won';
    AudioSys.play('win');
    return;
  }
  if (G.rng() < CFG.RAIN_CHANCE_PER_DAY) {
    G.weather.rainTarget = 0.7;
    G.weather.timer = rand(G.rng, CFG.RAIN_MIN, CFG.RAIN_MAX);
  } else {
    G.weather.rainTarget = 0;
    G.weather.timer = 0;
  }
  AudioSys.play('dawn');
  setMessage(G, 'Day ' + G.day + ' — the isle wakes. Gather before dark.', 4);
}

// ---- The tick ----

function update(G, dt) {
  // The clock.
  const prevTOD = G.timeOfDay;
  G.time += dt;
  if (G.time >= CFG.DAY_LENGTH) {
    advanceToDawn(G);
    if (G.screen !== 'playing') return;
  }
  G.timeOfDay = G.time / CFG.DAY_LENGTH;
  if (prevTOD < CFG.DUSK_END && G.timeOfDay >= CFG.DUSK_END) spawnNightWolves(G);
  if (prevTOD < CFG.DAY_END && G.timeOfDay >= CFG.DAY_END) {
    setMessage(G, 'Dusk — get to your fire. The wolves are coming.', 3.5);
  }

  // Weather.
  if (G.weather.timer > 0) {
    G.weather.timer -= dt;
    if (G.weather.timer <= 0) G.weather.rainTarget = 0;
  }
  G.weather.rain += (G.weather.rainTarget - G.weather.rain) * Math.min(1, dt * 0.8);

  // Keys that act once.
  if (Input.wasPressed('KeyP')) {
    G.screen = 'paused';
    AudioSys.play('pickup');
  }
  if (Input.wasPressed('KeyM')) {
    AudioSys.muted = !AudioSys.muted;
    setMessage(G, AudioSys.muted ? 'Sound off.' : 'Sound on.', 1.5);
  }
  if (Input.wasPressed('KeyF')) playerEat(G);
  if (Input.wasPressed('KeyQ')) cookNearFire(G);
  if (Input.wasPressed('KeyE')) sleepInShelter(G);
  if (Input.wasPressed('KeyB')) {
    G.buildMenu = !G.buildMenu;
    if (!G.buildMenu) G.buildSel = null;
  }
  if (Input.wasPressed('Escape')) {
    G.buildSel = null;
    G.buildMenu = false;
  }
  for (let i = 0; i < RECIPES.length; i++) {
    if (Input.wasPressed('Digit' + RECIPES[i].key)) {
      const r = RECIPES[i];
      if (r.id === 'torch') {
        placeStructure(G, 'torch', G.player.x, G.player.y, false);
      } else {
        G.buildSel = G.buildSel === r.id ? null : r.id;
        G.buildMenu = true;
      }
    }
  }
  if (Input.wasPressed('Space')) playerSwing(G);
  if (Input.mouse.down) {
    if (G.buildSel) {
      const m = Input.mouseWorld(G);
      const dx = m.x - G.player.x;
      const dy = m.y - G.player.y;
      if (dx * dx + dy * dy < CFG.BUILD_RANGE * CFG.BUILD_RANGE) {
        placeStructure(G, G.buildSel, m.x, m.y, false);
      }
    } else {
      playerSwing(G);
    }
  }

  // The living world.
  updatePlayer(G, dt);
  updateWolves(G, dt);
  updateStructures(G, dt);
  AudioSys.tick(G, dt);

  // Particles and floating text.
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.grav * dt;
    if (pt.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.life -= dt;
    f.y -= 22 * dt;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
  if (G.messageTimer > 0) G.messageTimer -= dt;

  // The camera follows the player, looking a little way ahead.
  const p = G.player;
  const lookX = p.x + Math.cos(p.face) * CFG.CAMERA_LOOKAHEAD;
  const lookY = p.y + Math.sin(p.face) * CFG.CAMERA_LOOKAHEAD;
  const k = Math.min(1, dt * 5);
  G.cam.x += (lookX - G.cam.x) * k;
  G.cam.y += (lookY - G.cam.y) * k;
  G.cam.x = clamp(G.cam.x, CFG.VIEW_W / 2, CFG.WORLD_W - CFG.VIEW_W / 2);
  G.cam.y = clamp(G.cam.y, CFG.VIEW_H / 2, CFG.WORLD_H - CFG.VIEW_H / 2);
  if (G.cam.shake > 0) G.cam.shake = Math.max(0, G.cam.shake - dt * 22);
}

// ---- The loop ----

let lastT = 0;

function loop(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  G.animTime += dt;

  if (G.screen === 'title') {
    // A slow drift over the dawn island behind the title.
    G.cam.x = G.world.spawn.x + Math.cos(G.animTime * 0.05) * 160;
    G.cam.y = G.world.spawn.y + Math.sin(G.animTime * 0.04) * 110;
    if (Input.wasClicked() || Input.wasPressed('Space') || Input.wasPressed('Enter')) {
      G.screen = 'playing';
      AudioSys.init();
      setMessage(G, 'Day 1 — gather wood, stone and berries before dark.', 5);
      AudioSys.play('dawn');
    }
  } else if (G.screen === 'playing') {
    update(G, dt);
  } else if (G.screen === 'paused') {
    if (Input.wasPressed('KeyP') || Input.wasClicked()) G.screen = 'playing';
    if (Input.wasPressed('KeyR')) restart();
  } else if (G.screen === 'dead' || G.screen === 'won') {
    if (Input.wasPressed('KeyR')) restart();
  }

  render(G);
  if (debugMode) writeDebug();
  Input.endTick();
  requestAnimationFrame(loop);
}

function restart() {
  const seed = Math.floor(Math.random() * 1000000000);
  const ctx = G.ctx;
  const canvas = G.canvas;
  G = newGame(seed);
  G.ctx = ctx;
  G.canvas = canvas;
  G.screen = 'playing';
  window.__game = G;
}

// ---- Start ----

function init() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const seedParam = parseInt(params.get('seed') || '', 10);
  const seed = Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 1000000000);
  G = newGame(seed);
  G.ctx = ctx;
  G.canvas = canvas;
  window.__game = G;
  Input.init(canvas);

  const shot = params.get('shot');
  if (shot) applyShot(G, shot);
  if (params.get('selftest') === '1') runSelfTest();
  debugMode = params.get('debug') === '1';
  if (debugMode) writeDebug();

  lastT = performance.now();
  requestAnimationFrame(loop);
}

document.addEventListener('DOMContentLoaded', init);
