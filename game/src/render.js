// Emberfall Isle — everything the eye sees.
// One clear job: draw the world, the light of day and night, the weather,
// the HUD in the same art as the world, and the title, pause and end screens.

// The darkness the night lays over the world, with holes of light punched
// out of it around the player, fires and torches.
const lightCanvas = document.createElement('canvas');
lightCanvas.width = CFG.VIEW_W;
lightCanvas.height = CFG.VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

// How bright the world is, 1 at noon down to 0.22 in the deep night.
function lightLevel(G) {
  const t = G.timeOfDay;
  if (t < CFG.DAY_END) return 1;
  if (t < CFG.DUSK_END) {
    const f = (t - CFG.DAY_END) / (CFG.DUSK_END - CFG.DAY_END);
    return 1 - f * 0.78;
  }
  return 0.22;
}

function phaseName(G) {
  const t = G.timeOfDay;
  if (t < 0.2) return 'Dawn';
  if (t < CFG.DAY_END) return 'Day';
  if (t < CFG.DUSK_END) return 'Dusk';
  return 'Night';
}

function drawWorld(G, ctx) {
  const w = G.world;
  const cam = G.cam;
  const ox = CFG.VIEW_W / 2 - cam.x;
  const oy = CFG.VIEW_H / 2 - cam.y;
  ctx.save();
  ctx.translate(ox, oy);

  // The sea, with slow waves.
  ctx.fillStyle = '#1d4e89';
  ctx.fillRect(cam.x - CFG.VIEW_W / 2 - 40, cam.y - CFG.VIEW_H / 2 - 40, CFG.VIEW_W + 80, CFG.VIEW_H + 80);
  ctx.strokeStyle = 'rgba(120, 190, 235, 0.35)';
  ctx.lineWidth = 2;
  const waveT = G.animTime * 0.7;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    const rr = 0.98 + i * 0.05;
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.2) {
      const px = w.width / 2 + Math.cos(a) * w.islandRx * rr + Math.sin(a * 3 + waveT + i) * 6;
      const py = w.height / 2 + Math.sin(a) * w.islandRy * rr + Math.cos(a * 2 + waveT) * 6;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Sand, then grass, as wobbly ellipses.
  islandPath(ctx, w, 1.0);
  ctx.fillStyle = '#e0c184';
  ctx.fill();
  islandPath(ctx, w, 0.94);
  ctx.fillStyle = '#6fae4e';
  ctx.fill();
  // Grass mottling.
  ctx.fillStyle = 'rgba(93, 156, 66, 0.5)';
  for (let i = 0; i < w.tufts.length; i++) {
    const t = w.tufts[i];
    if (!onScreen(G, t.x, t.y, 40)) continue;
    ctx.fillRect(t.x - 6, t.y - 3, 12, 6);
  }

  // The pond.
  ctx.beginPath();
  ctx.ellipse(w.pond.x, w.pond.y, w.pond.r, w.pond.r * 0.78, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3f8fd2';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w.pond.x, w.pond.y, w.pond.r * 0.8, w.pond.r * 0.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#63b3e8';
  ctx.fill();

  // Flowers.
  for (let i = 0; i < w.flowers.length; i++) {
    const f = w.flowers[i];
    if (!onScreen(G, f.x, f.y, 20)) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass tufts.
  ctx.strokeStyle = '#4e8f3a';
  ctx.lineWidth = 2;
  for (let i = 0; i < w.tufts.length; i++) {
    const t = w.tufts[i];
    if (!onScreen(G, t.x, t.y, 30)) continue;
    ctx.beginPath();
    ctx.moveTo(t.x - 4, t.y);
    ctx.lineTo(t.x - 4 + t.lean * 10, t.y - t.tall);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + t.lean * 6, t.y - t.tall - 2);
    ctx.moveTo(t.x + 4, t.y);
    ctx.lineTo(t.x + 4 + t.lean * 10, t.y - t.tall);
    ctx.stroke();
  }

  drawStructures(G, ctx);
  drawResources(G, ctx);
  drawWolves(G, ctx);
  drawPlayer(G, ctx);
  drawParticles(G, ctx);
  drawFloaters(G, ctx);
  ctx.restore();
}

// The island's wobbly edge as a path, at a scale of the full ellipse.
function islandPath(ctx, w, scale) {
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.12) {
    const wob = 1 + 0.05 * Math.sin(a * 3 + w.seed) + 0.03 * Math.cos(a * 5);
    const px = w.width / 2 + Math.cos(a) * w.islandRx * scale * wob;
    const py = w.height / 2 + Math.sin(a) * w.islandRy * scale * wob;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function onScreen(G, x, y, margin) {
  const cam = G.cam;
  return x > cam.x - CFG.VIEW_W / 2 - margin && x < cam.x + CFG.VIEW_W / 2 + margin &&
    y > cam.y - CFG.VIEW_H / 2 - margin && y < cam.y + CFG.VIEW_H / 2 + margin;
}

function drawResources(G, ctx) {
  const w = G.world;
  const t = G.animTime;
  for (let i = 0; i < w.trees.length; i++) {
    const tr = w.trees[i];
    if (!onScreen(G, tr.x, tr.y, 60)) continue;
    const sway = Math.sin(t * 1.3 + tr.sway) * 2;
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(tr.x - 4, tr.y - 4, 8, 16);
    ctx.fillStyle = '#2f7a3d';
    ctx.beginPath();
    ctx.moveTo(tr.x - 20 + sway, tr.y - 2);
    ctx.lineTo(tr.x + sway, tr.y - 46);
    ctx.lineTo(tr.x + 20 + sway, tr.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c9150';
    ctx.beginPath();
    ctx.moveTo(tr.x - 15 + sway, tr.y - 16);
    ctx.lineTo(tr.x + sway, tr.y - 52);
    ctx.lineTo(tr.x + 15 + sway, tr.y - 16);
    ctx.closePath();
    ctx.fill();
    // Health pips while being chopped.
    if (tr.hp < CFG.TREE_HITS) drawPips(ctx, tr.x, tr.y - 58, tr.hp, CFG.TREE_HITS);
  }
  for (let i = 0; i < w.rocks.length; i++) {
    const r = w.rocks[i];
    if (!onScreen(G, r.x, r.y, 40)) continue;
    ctx.fillStyle = '#8b9096';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r, r.y + r.r * 0.6);
    ctx.lineTo(r.x - r.r * 0.5, r.y - r.r);
    ctx.lineTo(r.x + r.r * 0.6, r.y - r.r * 0.8);
    ctx.lineTo(r.x + r.r, r.y + r.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab0b6';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r * 0.5, r.y - r.r);
    ctx.lineTo(r.x + r.r * 0.2, r.y - r.r * 0.9);
    ctx.lineTo(r.x + r.r * 0.5, r.y - r.r * 0.2);
    ctx.closePath();
    ctx.fill();
    if (r.hp < CFG.ROCK_HITS) drawPips(ctx, r.x, r.y - r.r - 10, r.hp, CFG.ROCK_HITS);
  }
  for (let i = 0; i < w.bushes.length; i++) {
    const b = w.bushes[i];
    if (!onScreen(G, b.x, b.y, 40)) continue;
    ctx.fillStyle = '#3e7d32';
    ctx.beginPath();
    ctx.arc(b.x - 7, b.y, 10, 0, Math.PI * 2);
    ctx.arc(b.x + 7, b.y, 10, 0, Math.PI * 2);
    ctx.arc(b.x, b.y - 7, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e63946';
    for (let k = 0; k < b.berries; k++) {
      const bx = b.x - 9 + (k % 3) * 9;
      const by = b.y - 6 + Math.floor(k / 3) * 8;
      ctx.beginPath();
      ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.hp < CFG.BUSH_HITS) drawPips(ctx, b.x, b.y - 24, b.hp, CFG.BUSH_HITS);
  }
}

function drawPips(ctx, x, y, left, total) {
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < left ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x - (total - 1) * 5 + i * 10, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStructures(G, ctx) {
  const t = G.animTime;
  for (let i = 0; i < G.structures.length; i++) {
    const s = G.structures[i];
    if (!onScreen(G, s.x, s.y, 260)) continue;
    if (s.kind === 'fire') {
      const fl = Math.sin(s.flicker * 2.4) * 3 + Math.sin(s.flicker * 5.1) * 1.5;
      // Stone ring.
      ctx.fillStyle = '#8b9096';
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Logs.
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s.x - 12, s.y + 6);
      ctx.lineTo(s.x + 12, s.y - 6);
      ctx.moveTo(s.x + 12, s.y + 6);
      ctx.lineTo(s.x - 12, s.y - 6);
      ctx.stroke();
      // Flame.
      ctx.fillStyle = '#ff6b35';
      ctx.beginPath();
      ctx.moveTo(s.x - 10, s.y + 2);
      ctx.quadraticCurveTo(s.x - 8, s.y - 22 - fl, s.x, s.y - 30 - fl);
      ctx.quadraticCurveTo(s.x + 8, s.y - 22 - fl, s.x + 10, s.y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(s.x - 5, s.y + 2);
      ctx.quadraticCurveTo(s.x - 4, s.y - 12 - fl, s.x, s.y - 17 - fl);
      ctx.quadraticCurveTo(s.x + 4, s.y - 12 - fl, s.x + 5, s.y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(s.x - 18, s.y - 22, 36, 34);
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 2;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(s.x + k * 12, s.y - 22);
        ctx.lineTo(s.x + k * 12, s.y + 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#a06a35';
      ctx.fillRect(s.x - 20, s.y - 24, 40, 5);
      if (s.hp < CFG.WALL_HP) drawPips(ctx, s.x, s.y - 32, Math.ceil(s.hp / CFG.WALL_HP * 3), 3);
    } else if (s.kind === 'spikes') {
      ctx.fillStyle = '#5c6470';
      for (let k = -1; k <= 1; k++) {
        for (let j = -1; j <= 1; j++) {
          ctx.beginPath();
          ctx.moveTo(s.x + k * 11 - 5, s.y + j * 9 + 5);
          ctx.lineTo(s.x + k * 11, s.y + j * 9 - 8);
          ctx.lineTo(s.x + k * 11 + 5, s.y + j * 9 + 5);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = '#c98f4e';
      ctx.beginPath();
      ctx.moveTo(s.x - 30, s.y + 14);
      ctx.lineTo(s.x, s.y - 30);
      ctx.lineTo(s.x + 30, s.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.moveTo(s.x - 10, s.y + 14);
      ctx.lineTo(s.x, s.y - 8);
      ctx.lineTo(s.x + 10, s.y + 14);
      ctx.closePath();
      ctx.fill();
      if (lightLevel(G) < 0.6) {
        ctx.fillStyle = 'rgba(255, 190, 90, 0.85)';
        ctx.beginPath();
        ctx.moveTo(s.x - 6, s.y + 14);
        ctx.lineTo(s.x, s.y + 0);
        ctx.lineTo(s.x + 6, s.y + 14);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function drawWolves(G, ctx) {
  const t = G.animTime;
  for (let i = 0; i < G.wolves.length; i++) {
    const w = G.wolves[i];
    if (!onScreen(G, w.x, w.y, 60)) continue;
    const run = Math.sin(t * 10 + i * 2) * 3;
    const flash = w.flash > 0;
    ctx.fillStyle = flash ? '#e8ecf0' : '#3a3f4a';
    // Body, head, ears, tail.
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const faceAng = Math.atan2(G.player.y - w.y, G.player.x - w.x);
    const hx = w.x + Math.cos(faceAng) * 16;
    const hy = w.y + Math.sin(faceAng) * 10;
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 7);
    ctx.lineTo(hx - 8, hy - 14);
    ctx.lineTo(hx - 1, hy - 9);
    ctx.moveTo(hx + 6, hy - 7);
    ctx.lineTo(hx + 8, hy - 14);
    ctx.lineTo(hx + 1, hy - 9);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x - 18, w.y - 2);
    ctx.quadraticCurveTo(w.x - 30, w.y - 8 + run, w.x - 26, w.y + 4);
    ctx.closePath();
    ctx.fill();
    // Legs.
    ctx.strokeStyle = flash ? '#e8ecf0' : '#2c3038';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.x - 10, w.y + 8);
    ctx.lineTo(w.x - 10 + run, w.y + 15);
    ctx.moveTo(w.x + 10, w.y + 8);
    ctx.lineTo(w.x + 10 - run, w.y + 15);
    ctx.stroke();
    // Glowing eyes.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(faceAng) * 4 - 3, hy - 2, 2, 0, Math.PI * 2);
    ctx.arc(hx + Math.cos(faceAng) * 4 + 3, hy - 2, 2, 0, Math.PI * 2);
    ctx.fill();
    // Health bar when hurt.
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 16, w.y - 26, 32, 5);
      ctx.fillStyle = '#e63946';
      ctx.fillRect(w.x - 16, w.y - 26, 32 * (w.hp / w.maxHp), 5);
    }
  }
}

function drawPlayer(G, ctx) {
  const p = G.player;
  if (p.dead) return;
  const t = G.animTime;
  const bob = p.moving ? Math.sin(t * 11) * 2 : Math.sin(t * 2) * 0.8;
  const blink = p.hurtTimer > 0 && Math.floor(t * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: orange tunic.
  ctx.fillStyle = '#e07b39';
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b85c22';
  ctx.fillRect(p.x - 13, p.y + 2 + bob * 0.4, 26, 6);
  // Head.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = '#3b2a1a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 17 + bob * 0.4, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  // Eyes look where the axe points.
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 3 - 3, p.y - 14 + bob * 0.4 + Math.sin(p.face) * 2, 1.6, 0, Math.PI * 2);
  ctx.arc(p.x + Math.cos(p.face) * 3 + 3, p.y - 14 + bob * 0.4 + Math.sin(p.face) * 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // The axe, swung by the swing animation.
  const swing = p.swingAnim > 0 ? Math.sin(p.swingAnim * Math.PI) * 1.6 : 0;
  const axeAng = p.swingAngle + swing - 0.8;
  const ax = p.x + Math.cos(axeAng) * 20;
  const ay = p.y + Math.sin(axeAng) * 20;
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd0';
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, Math.PI * 2);
  ctx.fill();
  // Swing arc.
  if (p.swingAnim > 0.4) {
    ctx.strokeStyle = 'rgba(255, 209, 102, ' + (p.swingAnim * 0.8) + ')';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 46, p.swingAngle - 0.9, p.swingAngle + 0.9);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(G, ctx) {
  for (let i = 0; i < G.particles.length; i++) {
    const pt = G.particles[i];
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(G, ctx) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (let i = 0; i < G.floaters.length; i++) {
    const f = G.floaters[i];
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = '#1d1d1d';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// Night darkness with holes of light, then rain and fog on top.
function drawLighting(G, ctx) {
  const light = lightLevel(G);
  const dark = (1 - light) * 0.74;
  if (dark <= 0.01) return;
  lightCtx.clearRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  lightCtx.fillStyle = 'rgba(8, 12, 42, ' + dark + ')';
  lightCtx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const cam = G.cam;
  const toScreen = (x, y) => ({ x: x - cam.x + CFG.VIEW_W / 2, y: y - cam.y + CFG.VIEW_H / 2 });
  function hole(x, y, r, strength) {
    const s = toScreen(x, y);
    const g = lightCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    g.addColorStop(0, 'rgba(0,0,0,' + strength + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(s.x, s.y, r, 0, Math.PI * 2);
    lightCtx.fill();
  }
  const p = G.player;
  hole(p.x, p.y, 150 + (p.inv.torch > 0 ? 90 : 0), 0.9);
  for (let i = 0; i < G.structures.length; i++) {
    const s = G.structures[i];
    if (s.kind === 'fire') hole(s.x, s.y, CFG.FIRE_LIGHT * (G.weather.rain > 0.4 ? 0.8 : 1), 0.95);
    if (s.kind === 'shelter' && light < 0.6) hole(s.x, s.y, 70, 0.6);
  }
  lightCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);

  // Stars, only when it is properly dark.
  if (light < 0.5) {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.5 - light) * 1.4 + ')';
    for (let i = 0; i < 40; i++) {
      const sx = (i * 173.3 + 40) % CFG.VIEW_W;
      const sy = (i * 97.7 + 20) % 300;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function drawWeather(G, ctx) {
  if (G.weather.rain > 0.05) {
    ctx.strokeStyle = 'rgba(174, 205, 235, ' + (0.35 * G.weather.rain) + ')';
    ctx.lineWidth = 1.5;
    const t = G.animTime * 900;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = (i * 197.3 + t) % (CFG.VIEW_W + 40) - 20;
      const y = (i * 131.7 + t * 1.6) % (CFG.VIEW_H + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }
  // Dawn fog.
  const t = G.timeOfDay;
  if ((t < 0.2 || (t > CFG.DAY_END && t < CFG.DUSK_END)) && lightLevel(G) > 0.5) {
    ctx.fillStyle = 'rgba(220, 228, 235, 0.10)';
    ctx.fillRect(0, CFG.VIEW_H - 180, CFG.VIEW_W, 180);
  }
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 22, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y + 6, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y + 6, Math.max(8, w * frac), h, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y + 2);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawItemIcon(ctx, id, x, y, s) {
  const u = s / 24;
  if (id === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x - 10 * u, y - 3 * u, 20 * u, 7 * u);
    ctx.fillStyle = '#d9a05b';
    ctx.beginPath();
    ctx.arc(x + 10 * u, y, 3.5 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'stone') {
    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.moveTo(x - 9 * u, y + 6 * u);
    ctx.lineTo(x - 5 * u, y - 7 * u);
    ctx.lineTo(x + 6 * u, y - 5 * u);
    ctx.lineTo(x + 9 * u, y + 6 * u);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'fibre') {
    ctx.strokeStyle = '#a8e063';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.moveTo(x - 8 * u, y + 7 * u);
    ctx.quadraticCurveTo(x - 4 * u, y - 8 * u, x + 2 * u, y + 6 * u);
    ctx.moveTo(x - 2 * u, y + 7 * u);
    ctx.quadraticCurveTo(x + 3 * u, y - 8 * u, x + 8 * u, y + 5 * u);
    ctx.stroke();
  } else if (id === 'berry') {
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.arc(x - 5 * u, y + 2 * u, 4.5 * u, 0, Math.PI * 2);
    ctx.arc(x + 5 * u, y + 2 * u, 4.5 * u, 0, Math.PI * 2);
    ctx.arc(x, y - 5 * u, 4.5 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'meat') {
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath();
    ctx.ellipse(x, y, 10 * u, 7 * u, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 6 * u, y - 6 * u, 4 * u, 4 * u);
  } else if (id === 'cooked') {
    ctx.fillStyle = '#a05a2c';
    ctx.beginPath();
    ctx.ellipse(x, y, 10 * u, 7 * u, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x + 6 * u, y - 6 * u, 4 * u, 4 * u);
  } else if (id === 'torch') {
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(x, y + 9 * u);
    ctx.lineTo(x, y - 2 * u);
    ctx.stroke();
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(x - 5 * u, y - 2 * u);
    ctx.quadraticCurveTo(x, y - 14 * u, x + 5 * u, y - 2 * u);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHUD(G, ctx) {
  const p = G.player;
  // Top-left: needs.
  bar(ctx, 22, 26, 220, 12, p.health / CFG.PLAYER_MAX_HEALTH, '#e63946', 'HEALTH', Math.ceil(p.health) + '');
  bar(ctx, 22, 66, 220, 12, p.hunger / CFG.PLAYER_MAX_HUNGER, '#ff9f1c', 'HUNGER', Math.ceil(p.hunger) + '');
  bar(ctx, 22, 106, 220, 12, p.stamina / CFG.PLAYER_MAX_STAMINA, '#7ec850', 'STAMINA', Math.ceil(p.stamina) + '');

  // Top-right: day and time.
  ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
  roundRect(ctx, CFG.VIEW_W - 236, 16, 220, 76, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('DAY ' + G.day + ' / ' + CFG.DAYS_TO_WIN, CFG.VIEW_W - 30, 44);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(phaseName(G) + ' — survive ' + CFG.DAYS_TO_WIN + ' nights', CFG.VIEW_W - 30, 68);
  // Sun/moon dial.
  const cx = CFG.VIEW_W - 210;
  const cy = 54;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 16, Math.PI, 0);
  ctx.stroke();
  const ang = Math.PI + G.timeOfDay * Math.PI;
  const sx = cx + Math.cos(ang) * 16;
  const sy = cy - Math.sin(ang) * 16;
  ctx.fillStyle = G.timeOfDay < CFG.DUSK_END ? '#ffd166' : '#cdd7ff';
  ctx.beginPath();
  ctx.arc(sx, sy, 7, 0, Math.PI * 2);
  ctx.fill();

  // Wolf warning.
  const near = G.wolves.filter((w) => {
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    return dx * dx + dy * dy < 420 * 420;
  }).length;
  if (near > 0) {
    ctx.fillStyle = 'rgba(230, 57, 70, 0.85)';
    roundRect(ctx, CFG.VIEW_W - 236, 100, 220, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('! ' + near + ' wolf' + (near > 1 ? 'ves' : '') + ' closing in !', CFG.VIEW_W - 126, 121);
  }

  // Objective line.
  ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
  roundRect(ctx, CFG.VIEW_W / 2 - 190, 16, 380, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Survive ' + CFG.DAYS_TO_WIN + ' nights  •  Kills: ' + G.score.kills + '  •  Gathered: ' + G.score.gathered, CFG.VIEW_W / 2, 36);

  // Message toast.
  if (G.messageTimer > 0) {
    ctx.globalAlpha = Math.min(1, G.messageTimer);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.8)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    const tw = ctx.measureText(G.message).width + 36;
    roundRect(ctx, CFG.VIEW_W / 2 - tw / 2, 56, tw, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText(G.message, CFG.VIEW_W / 2, 79);
    ctx.globalAlpha = 1;
  }

  // Bottom: inventory.
  const slotW = 62;
  const slots = ITEMS.length;
  const totalW = slots * slotW + (slots - 1) * 6;
  let x0 = (CFG.VIEW_W - totalW) / 2;
  const y0 = CFG.VIEW_H - 78;
  for (let i = 0; i < slots; i++) {
    const id = ITEMS[i];
    const x = x0 + i * (slotW + 6);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    roundRect(ctx, x, y0, slotW, 62, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y0, slotW, 62, 8);
    ctx.stroke();
    drawItemIcon(ctx, id, x + slotW / 2, y0 + 26, 24);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(p.inv[id] || 0), x + slotW - 7, y0 + 54);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_NAMES[id], x + slotW / 2, y0 + 76);
  }

  // Build bar, when a build is selected or the menu is open. It sits
  // under the needs bars at the top-left, clear of the inventory.
  if (G.buildSel || G.buildMenu) {
    const bw = 460;
    const bx = 16;
    const by = 148;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
    roundRect(ctx, bx, by, bw, 212, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BUILD  (1-5 to pick, click to place, Esc to close)', bx + 14, by + 24);
    for (let i = 0; i < RECIPES.length; i++) {
      const r = RECIPES[i];
      const ry = by + 50 + i * 34;
      const afford = canAfford(G, r);
      ctx.fillStyle = G.buildSel === r.id ? '#ffd166' : afford ? '#fff' : 'rgba(255,255,255,0.45)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('[' + r.key + '] ' + r.name + '  —  ' + recipeCostText(r), bx + 14, ry);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(r.desc, bx + 14, ry + 15);
    }
  } else if (G.day === 1 && G.timeOfDay < 0.3) {
    // First-morning hint, above the inventory so it covers nothing.
    ctx.fillStyle = 'rgba(10, 14, 22, 0.6)';
    roundRect(ctx, 16, CFG.VIEW_H - 118, 560, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · Click / Space swing · F eat · 1-5 build · Q cook at fire · B sleep in shelter', 28, CFG.VIEW_H - 99);
  }
}

// ---- Screens ----

function drawTitle(G, ctx) {
  ctx.fillStyle = 'rgba(8, 12, 30, 0.55)';
  ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('EMBERFALL ISLE', CFG.VIEW_W / 2, 210);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('A castaway. An island. Five nights.', CFG.VIEW_W / 2, 252);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Gather wood, stone and berries by day. Build a fire before dark.', CFG.VIEW_W / 2, 300);
  ctx.fillText('Gloom wolves hunt at night — your axe, your walls and your fire are all you have.', CFG.VIEW_W / 2, 328);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const pulse = 0.7 + 0.3 * Math.sin(G.animTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('CLICK TO BEGIN', CFG.VIEW_W / 2, 400);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · Mouse aims · Click or Space swings the axe · F eats', CFG.VIEW_W / 2, 452);
  ctx.fillText('1-5 build · Q cooks at a campfire · E sleeps in a shelter · P pauses · M mutes', CFG.VIEW_W / 2, 476);
}

function drawPaused(G, ctx) {
  ctx.fillStyle = 'rgba(8, 12, 30, 0.6)';
  ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', CFG.VIEW_W / 2, 330);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P or click to carry on', CFG.VIEW_W / 2, 372);
}

function drawEnd(G, ctx, won) {
  ctx.fillStyle = won ? 'rgba(20, 50, 25, 0.72)' : 'rgba(40, 8, 12, 0.72)';
  ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(won ? 'YOU SURVIVED!' : 'THE ISLE CLAIMS YOU', CFG.VIEW_W / 2, 260);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    won ? 'Five nights on Emberfall Isle — and dawn breaks on a rescue sail.' : 'The gloom wolves feast, and the fire burns down to embers.',
    CFG.VIEW_W / 2, 306,
  );
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(
    'Days survived: ' + (G.day - (won ? 1 : 0)) + '   •   Wolves defeated: ' + G.score.kills +
    '   •   Gathered: ' + G.score.gathered + '   •   Built: ' + G.score.built,
    CFG.VIEW_W / 2, 356,
  );
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const pulse = 0.7 + 0.3 * Math.sin(G.animTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press R to play again', CFG.VIEW_W / 2, 420);
  ctx.globalAlpha = 1;
}

// The frame: world, light, weather, HUD, then the screen on top.
// Lighting and weather are drawn in screen space, after the camera shake
// transform is undone, so their light holes line up with the world.
function render(G) {
  const ctx = G.ctx;
  ctx.clearRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  ctx.save();
  if (G.cam.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * G.cam.shake, (Math.random() - 0.5) * G.cam.shake);
  }
  drawWorld(G, ctx);
  ctx.restore();
  drawLighting(G, ctx);
  drawWeather(G, ctx);
  if (G.screen === 'playing' || G.screen === 'paused') drawHUD(G, ctx);
  if (G.screen === 'title') drawTitle(G, ctx);
  else if (G.screen === 'paused') drawPaused(G, ctx);
  else if (G.screen === 'dead') drawEnd(G, ctx, false);
  else if (G.screen === 'won') drawEnd(G, ctx, true);

  // Build ghost: the structure under the mouse while building.
  if (G.screen === 'playing' && G.buildSel && G.buildSel !== 'torch') {
    const m = Input.mouseWorld(G);
    const recipe = recipeById(G.buildSel);
    const ok = spotFree(G, m.x, m.y, recipe.r) && canAfford(G, recipe);
    const dx = m.x - G.player.x;
    const dy = m.y - G.player.y;
    const inRange = dx * dx + dy * dy < CFG.BUILD_RANGE * CFG.BUILD_RANGE;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(-G.cam.x + CFG.VIEW_W / 2, -G.cam.y + CFG.VIEW_H / 2);
    ctx.fillStyle = ok && inRange ? '#7ec850' : '#e63946';
    ctx.beginPath();
    ctx.arc(m.x, m.y, recipe.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
