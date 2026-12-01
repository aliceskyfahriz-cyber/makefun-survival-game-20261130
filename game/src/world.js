// Emberfall Isle — the island itself.
// One clear job: grow the world from a seed (terrain, pond, trees, rocks,
// berry bushes, tufts) and answer collision questions about it.

// Is a point on dry land? The island is an ellipse with a wobbly edge.
function isLand(world, x, y) {
  const cx = world.width / 2;
  const cy = world.height / 2;
  const nx = (x - cx) / world.islandRx;
  const ny = (y - cy) / world.islandRy;
  const wobble = 1 + 0.07 * Math.sin(x * 0.006 + world.seed) + 0.05 * Math.cos(y * 0.008);
  return nx * nx + ny * ny < wobble * wobble;
}

// Is a point inside the pond?
function inPond(world, x, y) {
  const dx = x - world.pond.x;
  const dy = y - world.pond.y;
  return dx * dx + dy * dy < world.pond.r * world.pond.r;
}

// Grow a fresh island from a seed. Everything placed here is placed by
// the same code the game itself uses, so a staged screenshot shows a
// real island, not a painted one.
function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed: seed,
    width: CFG.WORLD_W,
    height: CFG.WORLD_H,
    islandRx: CFG.ISLAND_RX,
    islandRy: CFG.ISLAND_RY,
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    flowers: [],
    pond: { x: 0, y: 0, r: 130 },
    spawn: { x: CFG.WORLD_W / 2, y: CFG.WORLD_H / 2 },
  };

  // The pond sits off-centre, in the grass.
  world.pond.x = world.width / 2 + rand(rng, -260, 260);
  world.pond.y = world.height / 2 + rand(rng, -200, 220);

  // Scatter helpers: keep a minimum gap so nothing overlaps the spawn.
  function scatter(count, minGap, place) {
    let made = 0;
    let tries = 0;
    while (made < count && tries < count * 40) {
      tries++;
      const x = rand(rng, 120, world.width - 120);
      const y = rand(rng, 120, world.height - 120);
      if (!isLand(world, x, y) || inPond(world, x, y)) continue;
      const dx = x - world.spawn.x;
      const dy = y - world.spawn.y;
      if (dx * dx + dy * dy < minGap * minGap) continue;
      place(x, y);
      made++;
    }
  }

  scatter(95, 130, (x, y) => {
    world.trees.push({
      x: x, y: y, r: rand(rng, 13, 18), hp: CFG.TREE_HITS,
      hue: rand(rng, -8, 10), sway: rand(rng, 0, Math.PI * 2),
    });
  });
  scatter(48, 130, (x, y) => {
    world.rocks.push({
      x: x, y: y, r: rand(rng, 12, 19), hp: CFG.ROCK_HITS,
      shade: rand(rng, -14, 14),
    });
  });
  scatter(42, 110, (x, y) => {
    world.bushes.push({
      x: x, y: y, r: rand(rng, 12, 16), hp: CFG.BUSH_HITS,
      berries: randi(rng, 3, 5),
    });
  });
  scatter(130, 60, (x, y) => {
    world.tufts.push({ x: x, y: y, lean: rand(rng, -0.4, 0.4), tall: rand(rng, 6, 12) });
  });
  scatter(70, 60, (x, y) => {
    world.flowers.push({ x: x, y: y, color: pick(rng, ['#e86a8a', '#f2c14e', '#c77dff', '#ff8c69']) });
  });

  return world;
}

// Push a circle (x, y, radius) out of solid things: trees, rocks, the
// pond's edge and the island's edge. Returns nothing; moves the circle.
function worldCollide(world, body) {
  // Trees and rocks are solid.
  const solids = world.trees.concat(world.rocks);
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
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
  // The pond is wadeable at its edge but not swimmable: keep bodies out
  // of its middle.
  const pdx = body.x - world.pond.x;
  const pdy = body.y - world.pond.y;
  const pr = world.pond.r - 6;
  const pd2 = pdx * pdx + pdy * pdy;
  if (pd2 < pr * pr && pd2 > 0.01) {
    const d = Math.sqrt(pd2);
    body.x = world.pond.x + (pdx / d) * pr;
    body.y = world.pond.y + (pdy / d) * pr;
  }
  // The island's edge: the sea stops everyone.
  const cx = world.width / 2;
  const cy = world.height / 2;
  const nx = (body.x - cx) / world.islandRx;
  const ny = (body.y - cy) / world.islandRy;
  const d = Math.sqrt(nx * nx + ny * ny);
  if (d > 0.97) {
    body.x = cx + (nx / d) * world.islandRx * 0.97;
    body.y = cy + (ny / d) * world.islandRy * 0.97;
  }
}

// The nearest harvestable thing to a point, within maxDist, in front of
// an aim direction (or any direction when aim is null).
function nearestResource(world, x, y, maxDist, aim) {
  let best = null;
  let bestD = maxDist;
  const groups = [
    { list: world.trees, kind: 'tree' },
    { list: world.rocks, kind: 'rock' },
    { list: world.bushes, kind: 'bush' },
  ];
  for (let g = 0; g < groups.length; g++) {
    const list = groups[g].list;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = e.x - x;
      const dy = e.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > bestD + e.r) continue;
      if (aim) {
        const dot = (dx * Math.cos(aim) + dy * Math.sin(aim)) / (d || 1);
        if (dot < 0.25) continue; // must be roughly in front
      }
      best = { kind: groups[g].kind, ent: e, dist: d };
      bestD = d;
    }
  }
  return best;
}
