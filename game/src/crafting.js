// Emberfall Isle — making things.
// One clear job: recipes, placing structures, cooking at the campfire,
// and what the structures do while they stand.

// Recipes, in build-menu order. cost is paid from the inventory;
// key selects the recipe while playing.
const RECIPES = [
  { id: 'fire', name: 'Campfire', key: '1', cost: { wood: 5, stone: 3 }, r: 26, hp: 0,
    desc: 'Light, warmth and a place to cook. Slows wolves.' },
  { id: 'wall', name: 'Wooden wall', key: '2', cost: { wood: 3 }, r: 18, hp: CFG.WALL_HP,
    desc: 'Blocks wolves. They must go around.' },
  { id: 'spikes', name: 'Spike trap', key: '3', cost: { wood: 2, stone: 1 }, r: 20, hp: CFG.SPIKE_HP,
    desc: 'Hurts wolves that step on it.' },
  { id: 'shelter', name: 'Shelter', key: '4', cost: { wood: 8, fibre: 4 }, r: 30, hp: CFG.SHELTER_HP,
    desc: 'Sleep through the night. Restores health.' },
  { id: 'torch', name: 'Torch', key: '5', cost: { wood: 1, fibre: 1 }, r: 0, hp: 0,
    desc: 'Carried light for the dark hours.' },
];

function recipeById(id) {
  for (let i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) return RECIPES[i];
  return null;
}

function recipeCostText(recipe) {
  const parts = [];
  for (const id in recipe.cost) parts.push(recipe.cost[id] + ' ' + ITEM_NAMES[id]);
  return parts.join(' + ');
}

// Can the player afford this recipe right now?
function canAfford(G, recipe) {
  for (const id in recipe.cost) {
    if (!playerHas(G.player, id, recipe.cost[id])) return false;
  }
  return true;
}

// Is a spot free for a structure of this radius? Not on water, not on a
// resource, not on another structure, and on dry land.
function spotFree(G, x, y, r) {
  if (!isLand(G.world, x, y) || inPond(G.world, x, y)) return false;
  const solids = G.world.trees.concat(G.world.rocks, G.world.bushes);
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    const dx = x - s.x;
    const dy = y - s.y;
    if (dx * dx + dy * dy < (r + s.r) * (r + s.r)) return false;
  }
  for (let i = 0; i < G.structures.length; i++) {
    const s = G.structures[i];
    const dx = x - s.x;
    const dy = y - s.y;
    if (dx * dx + dy * dy < (r + s.r + 6) * (r + s.r + 6)) return false;
  }
  return true;
}

// Place a structure. `free` skips the cost (used only by staged shots).
// Returns the structure, or null when it cannot be placed.
function placeStructure(G, kind, x, y, free) {
  const recipe = recipeById(kind);
  if (!recipe) return null;
  if (kind === 'torch') {
    if (!free && !canAfford(G, recipe)) {
      setMessage(G, 'Need ' + recipeCostText(recipe) + ' for a Torch.', 2);
      return null;
    }
    if (!free) for (const id in recipe.cost) playerTake(G.player, id, recipe.cost[id]);
    playerAddItem(G.player, 'torch', 1);
    G.score.built += 1;
    setMessage(G, 'Torch crafted — carry light into the night.', 2.5);
    AudioSys.play('craft');
    return { kind: 'torch', x: x, y: y, r: 0, hp: 0 };
  }
  if (!spotFree(G, x, y, recipe.r)) {
    setMessage(G, 'No room there — pick open ground.', 2);
    return null;
  }
  if (!free && !canAfford(G, recipe)) {
    setMessage(G, 'Need ' + recipeCostText(recipe) + ' for a ' + recipe.name + '.', 2.5);
    return null;
  }
  if (!free) for (const id in recipe.cost) playerTake(G.player, id, recipe.cost[id]);
  const s = { kind: kind, x: x, y: y, r: recipe.r, hp: recipe.hp, flicker: Math.random() * 10 };
  G.structures.push(s);
  G.score.built += 1;
  addParticles(G, x, y, 14, '#ffd166');
  setMessage(G, recipe.name + ' built!', 2);
  AudioSys.play('craft');
  return s;
}

// Cook every raw meat in the pack at the nearest campfire.
function cookNearFire(G) {
  const p = G.player;
  let fire = null;
  for (let i = 0; i < G.structures.length; i++) {
    const s = G.structures[i];
    if (s.kind !== 'fire') continue;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    if (dx * dx + dy * dy < 130 * 130) { fire = s; break; }
  }
  if (!fire) {
    setMessage(G, 'Stand by a campfire to cook.', 2.5);
    return 0;
  }
  if (p.inv.meat <= 0) {
    setMessage(G, 'No raw meat to cook — hunt a wolf first.', 2.5);
    return 0;
  }
  const n = p.inv.meat;
  p.inv.meat = 0;
  p.inv.cooked += n;
  addFloater(G, fire.x, fire.y - 34, 'Cooked ' + n + ' meat!', '#ffd166');
  addParticles(G, fire.x, fire.y - 10, 12, '#ff9f1c');
  AudioSys.play('cook');
  return n;
}

// Sleep in a shelter: the night is skipped, the body mends.
function sleepInShelter(G) {
  const p = G.player;
  let shelter = null;
  for (let i = 0; i < G.structures.length; i++) {
    const s = G.structures[i];
    if (s.kind !== 'shelter') continue;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    if (dx * dx + dy * dy < 110 * 110) { shelter = s; break; }
  }
  if (!shelter) {
    setMessage(G, 'Stand by your shelter to sleep.', 2.5);
    return false;
  }
  if (G.timeOfDay < CFG.DUSK_END) {
    setMessage(G, 'Too early to sleep — the night has not come.', 2.5);
    return false;
  }
  G.wolves.length = 0;
  advanceToDawn(G);
  p.health = Math.min(CFG.PLAYER_MAX_HEALTH, p.health + CFG.SHELTER_HEAL);
  p.hunger = Math.max(0, p.hunger - CFG.SHELTER_HUNGER_COST);
  setMessage(G, 'You slept through the night. Day ' + G.day + ' begins.', 4);
  AudioSys.play('dawn');
  return true;
}

// Structures at work: campfires flicker, spikes wear down.
function updateStructures(G, dt) {
  for (let i = G.structures.length - 1; i >= 0; i--) {
    const s = G.structures[i];
    s.flicker += dt * 7;
    if (s.kind === 'spikes' && s.hp > 0) {
      // Spikes slowly break as wolves bleed on them; handled by damage.
    }
    if (s.hp !== 0 && s.hp <= 0) {
      addParticles(G, s.x, s.y, 12, '#8a5a2b');
      removeFrom(G.structures, s);
    }
  }
}

// A wall takes a beating from a wolf pressing on it.
function damageStructure(G, s, dmg) {
  if (s.hp === 0) return;
  s.hp -= dmg;
  if (s.hp <= 0) {
    addParticles(G, s.x, s.y, 14, '#8a5a2b');
    addFloater(G, s.x, s.y - 24, 'Your wall broke!', '#e63946');
    AudioSys.play('break');
    removeFrom(G.structures, s);
  }
}
