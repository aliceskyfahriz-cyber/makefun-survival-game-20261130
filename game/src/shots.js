// Emberfall Isle — staged shots and the self-test.
// One clear job: put the real game into a real, reachable state for a
// screenshot (start / play / night / build), and prove the game works
// headlessly. A staged shot uses the game's own functions — give items,
// place structures, spawn wolves — never a painted backdrop.

// Try to place a structure near (cx, cy), spiralling out until a free
// spot is found. Returns the structure or null.
function placeNear(G, kind, cx, cy) {
  const recipe = recipeById(kind);
  for (let r = 0; r <= 220; r += 30) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2 + r;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r * 0.8;
      const s = placeStructure(G, kind, x, y, true);
      if (s) return s;
    }
  }
  return null;
}

// Put the game into a named state for a screenshot. Every state is one
// the player could reach by playing: real inventory, real structures,
// real wolves, real time of day.
function applyShot(G, name) {
  const p = G.player;
  const sx = G.world.spawn.x;
  const sy = G.world.spawn.y;
  G.message = '';
  G.messageTimer = 0;
  if (name === 'start') {
    G.screen = 'title';
    G.time = 0.06 * CFG.DAY_LENGTH;
    G.timeOfDay = 0.06;
    p.x = sx;
    p.y = sy;
    G.cam.x = sx;
    G.cam.y = sy;
    return;
  }
  G.screen = 'playing';
  if (name === 'play') {
    // A bright morning, mid-gather: pack half full, a fire already lit,
    // a wolf closing in, the axe mid-swing.
    G.time = 0.28 * CFG.DAY_LENGTH;
    p.x = sx + 40;
    p.y = sy + 30;
    playerAddItem(p, 'wood', 12);
    playerAddItem(p, 'stone', 8);
    playerAddItem(p, 'fibre', 4);
    playerAddItem(p, 'berry', 5);
    playerAddItem(p, 'meat', 1);
    placeNear(G, 'fire', p.x + 110, p.y + 60);
    placeNear(G, 'wall', p.x - 90, p.y + 80);
    placeNear(G, 'spikes', p.x + 150, p.y - 50);
    const w = spawnWolf(G, p.x + 260, p.y - 90);
    p.face = Math.atan2(w.y - p.y, w.x - p.x);
    p.swingAnim = 0.6;
    p.swingAngle = p.face;
    G.score.gathered = 14;
  } else if (name === 'night') {
    // Deep night at a lit camp: fire, shelter and walls up, three wolves
    // in the dark, the bars showing the night's cost.
    G.time = 0.86 * CFG.DAY_LENGTH;
    p.x = sx + 20;
    p.y = sy + 10;
    p.health = 78;
    p.hunger = 62;
    playerAddItem(p, 'wood', 9);
    playerAddItem(p, 'stone', 6);
    playerAddItem(p, 'fibre', 3);
    playerAddItem(p, 'berry', 4);
    playerAddItem(p, 'meat', 2);
    playerAddItem(p, 'torch', 2);
    placeNear(G, 'fire', p.x + 80, p.y + 60);
    placeNear(G, 'shelter', p.x - 130, p.y + 90);
    placeNear(G, 'wall', p.x - 50, p.y - 100);
    placeNear(G, 'wall', p.x + 160, p.y + 100);
    placeNear(G, 'spikes', p.x + 110, p.y - 70);
    spawnWolf(G, p.x + 200, p.y - 140);
    spawnWolf(G, p.x - 220, p.y + 60);
    const w3 = spawnWolf(G, p.x + 160, p.y + 180);
    p.face = Math.atan2(w3.y - p.y, w3.x - p.x);
    G.score.gathered = 31;
    G.score.kills = 2;
    G.score.built = 4;
    setMessage(G, 'Night 1: 3 gloom wolves are hunting!', 4);
  } else if (name === 'build') {
    // A settled afternoon base: fire, shelter, a wall ring, spikes at
    // the gaps, a full pack, the build ghost out for one more wall.
    G.time = 0.45 * CFG.DAY_LENGTH;
    p.x = sx + 30;
    p.y = sy + 20;
    playerAddItem(p, 'wood', 24);
    playerAddItem(p, 'stone', 14);
    playerAddItem(p, 'fibre', 9);
    playerAddItem(p, 'berry', 8);
    playerAddItem(p, 'meat', 2);
    playerAddItem(p, 'cooked', 3);
    playerAddItem(p, 'torch', 1);
    placeNear(G, 'fire', p.x + 60, p.y + 50);
    placeNear(G, 'shelter', p.x - 110, p.y - 60);
    placeNear(G, 'wall', p.x - 170, p.y + 10);
    placeNear(G, 'wall', p.x - 170, p.y - 90);
    placeNear(G, 'wall', p.x + 170, p.y + 10);
    placeNear(G, 'wall', p.x + 170, p.y + 90);
    placeNear(G, 'spikes', p.x + 10, p.y + 150);
    placeNear(G, 'spikes', p.x + 150, p.y - 110);
    p.face = -0.5;
    G.buildSel = 'wall';
    G.buildMenu = true;
    Input.mouse.x = CFG.VIEW_W / 2 + 130;
    Input.mouse.y = CFG.VIEW_H / 2 - 60;
    G.score.gathered = 52;
    G.score.built = 8;
  }
  // Keep the clock and its phase in step, or the first tick would see
  // timeOfDay jump from 0 and fire a false dusk or dawn.
  G.timeOfDay = G.time / CFG.DAY_LENGTH;
  G.cam.x = p.x;
  G.cam.y = p.y;
}

// ---- The self-test: ?selftest=1 ----
// Runs the game's own update loop headlessly and checks the loop holds:
// the world grows, the axe gathers, crafting and cooking work, a wolf
// can be killed, a full day passes, and both endings trigger. Results
// land in window.__selftest and in a hidden <pre> for --dump-dom.
function runSelfTest() {
  const lines = [];
  let passed = 0;
  let failed = 0;
  function check(name, fn) {
    try {
      const detail = fn();
      passed++;
      lines.push('PASS ' + name + (detail ? ' — ' + detail : ''));
    } catch (e) {
      failed++;
      lines.push('FAIL ' + name + ' — ' + (e && e.message ? e.message : e));
    }
  }
  function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'assertion failed');
  }
  function fresh() {
    const t = newGame(7);
    t.screen = 'playing';
    t.ctx = G.ctx;
    return t;
  }

  check('world grows resources', () => {
    const t = fresh();
    assert(t.world.trees.length > 50, 'only ' + t.world.trees.length + ' trees');
    assert(t.world.rocks.length > 20, 'only ' + t.world.rocks.length + ' rocks');
    assert(t.world.bushes.length > 20, 'only ' + t.world.bushes.length + ' bushes');
    return t.world.trees.length + ' trees, ' + t.world.rocks.length + ' rocks, ' + t.world.bushes.length + ' bushes';
  });

  check('player moves with keys', () => {
    const t = fresh();
    const x0 = t.player.x;
    Input.keys['KeyD'] = true;
    for (let i = 0; i < 20; i++) update(t, 0.05);
    delete Input.keys['KeyD'];
    assert(t.player.x > x0 + 50, 'moved only ' + (t.player.x - x0).toFixed(1) + 'px');
    return 'moved ' + (t.player.x - x0).toFixed(0) + 'px right';
  });

  check('axe gathers wood from a tree', () => {
    const t = fresh();
    const tree = t.world.trees[0];
    t.player.x = tree.x - 40;
    t.player.y = tree.y;
    t.player.face = 0;
    for (let i = 0; i < 8 && t.world.trees.indexOf(tree) !== -1; i++) {
      t.player.swingTimer = 0;
      playerSwing(t);
    }
    assert(t.player.inv.wood >= 3, 'only ' + t.player.inv.wood + ' wood after felling');
    return t.player.inv.wood + ' wood in pack';
  });

  check('campfire crafts and stands', () => {
    const t = fresh();
    playerAddItem(t.player, 'wood', 10);
    playerAddItem(t.player, 'stone', 10);
    const s = placeStructure(t, 'fire', t.player.x + 60, t.player.y + 40, false);
    assert(s !== null, 'could not place campfire');
    assert(t.structures.length === 1, 'structures: ' + t.structures.length);
    assert(t.player.inv.wood === 5, 'wood not spent: ' + t.player.inv.wood);
    return 'fire placed, 5 wood + 3 stone spent';
  });

  check('cooking turns raw meat into cooked meat', () => {
    const t = fresh();
    playerAddItem(t.player, 'wood', 10);
    playerAddItem(t.player, 'stone', 10);
    placeStructure(t, 'fire', t.player.x + 60, t.player.y + 40, false);
    playerAddItem(t.player, 'meat', 2);
    const n = cookNearFire(t);
    assert(n === 2, 'cooked ' + n);
    assert(t.player.inv.cooked === 2, 'cooked in pack: ' + t.player.inv.cooked);
    return '2 raw -> 2 cooked';
  });

  check('a wolf can be killed and drops meat', () => {
    const t = fresh();
    const w = spawnWolf(t, t.player.x + 50, t.player.y);
    t.player.face = 0;
    for (let i = 0; i < 12 && t.wolves.indexOf(w) !== -1; i++) {
      t.player.swingTimer = 0;
      playerSwing(t);
    }
    assert(t.wolves.indexOf(w) === -1, 'wolf still alive at ' + w.hp + 'hp');
    assert(t.score.kills === 1, 'kills: ' + t.score.kills);
    assert(t.player.inv.meat >= 2, 'meat: ' + t.player.inv.meat);
    return 'killed in <=12 swings, +2 meat +1 fibre';
  });

  check('a full day passes and night brings wolves', () => {
    const t = fresh();
    t.player.health = 10000; // this check is about the clock, not the fight
    let maxWolves = 0;
    const ticks = Math.ceil(CFG.DAY_LENGTH / (1 / 30)) + 30;
    for (let i = 0; i < ticks; i++) {
      update(t, 1 / 30);
      if (t.wolves.length > maxWolves) maxWolves = t.wolves.length;
      if (t.screen !== 'playing') break;
    }
    assert(t.day === 2, 'day is ' + t.day);
    assert(maxWolves >= 2, 'max wolves seen: ' + maxWolves);
    return 'day 2 reached, ' + maxWolves + ' wolves at night';
  });

  check('surviving five nights wins', () => {
    const t = fresh();
    t.player.health = 10000;
    t.day = 5;
    t.time = CFG.DAY_LENGTH - 1;
    for (let i = 0; i < 120 && t.screen === 'playing'; i++) update(t, 0.5);
    assert(t.screen === 'won', 'screen is ' + t.screen);
    return 'dawn of day 6 -> won';
  });

  check('death ends the game', () => {
    const t = fresh();
    t.player.health = 1;
    t.player.hunger = 0;
    for (let i = 0; i < 60 && t.screen === 'playing'; i++) update(t, 0.1);
    assert(t.screen === 'dead', 'screen is ' + t.screen);
    return 'starved at 1hp -> dead';
  });

  check('render runs without throwing', () => {
    const t = fresh();
    applyShot(t, 'play');
    render(t);
    return '1280x720 frame drawn';
  });

  const result = { passed: passed, failed: failed, lines: lines };
  window.__selftest = result;
  let pre = document.getElementById('selftest');
  if (!pre) {
    pre = document.createElement('pre');
    pre.id = 'selftest';
    pre.style.display = 'none';
    document.body.appendChild(pre);
  }
  pre.textContent = 'SELFTEST passed=' + passed + ' failed=' + failed + '\n' + lines.join('\n');
  return result;
}
