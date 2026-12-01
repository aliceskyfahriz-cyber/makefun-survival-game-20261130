// Emberfall Isle — seeded randomness.
// One clear job: every random choice in the game flows from a seed, so a
// world (and a screenshot) can be replayed exactly by naming its seed.

// mulberry32: small, fast, and good enough for a game world.
function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A float in [min, max).
function rand(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max].
function randi(rng, min, max) {
  return Math.floor(rand(rng, min, max + 1));
}

// One element of an array, picked uniformly.
function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// True with probability p.
function chance(rng, p) {
  return rng() < p;
}

// A stable hash of a short string, for turning a word into a seed.
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
