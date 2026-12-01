// Emberfall Isle — tuning and constants.
// One clear job: every number the game balances on lives here, so a
// balance change never means hunting through the other files.

const CFG = {
  // Canvas the game draws into (screenshots are taken at this size).
  VIEW_W: 1280,
  VIEW_H: 720,

  // The island the player survives on.
  WORLD_W: 2600,
  WORLD_H: 1800,
  ISLAND_RX: 1180,
  ISLAND_RY: 800,

  // A full day, in seconds of real play. Dawn starts each day.
  DAY_LENGTH: 150,
  DAY_END: 0.62, // timeOfDay 0..DAY_END is daylight
  DUSK_END: 0.72, // ..DUSK_END is dusk, the rest is night
  DAYS_TO_WIN: 5, // survive this many nights; dawn of day 6 is the win

  // The castaway.
  PLAYER_RADIUS: 13,
  PLAYER_SPEED: 175,
  PLAYER_SPRINT: 258,
  PLAYER_MAX_HEALTH: 100,
  PLAYER_MAX_HUNGER: 100,
  PLAYER_MAX_STAMINA: 100,
  HUNGER_DRAIN: 100 / 300, // a full belly lasts about five minutes
  STARVE_DAMAGE: 2.2, // health lost per second on an empty stomach
  HEALTH_REGEN: 1.1, // per second, only while well fed
  STAMINA_DRAIN: 26, // per second while sprinting
  STAMINA_REGEN: 18, // per second while not sprinting

  // The axe: one swing, one target.
  SWING_RANGE: 78,
  SWING_ARC: 1.9, // radians of arc around the aim direction
  SWING_DAMAGE: 34,
  SWING_COOLDOWN: 0.45,

  // What a swing takes from the island.
  TREE_HITS: 3,
  TREE_YIELD: 1,
  TREE_FELL_BONUS: 2,
  ROCK_HITS: 4,
  ROCK_YIELD: 1,
  ROCK_BREAK_BONUS: 2,
  BUSH_HITS: 2,
  BUSH_YIELD: 1, // berries per hit
  BUSH_CLEAR_BONUS: 1, // fibre when the bush is picked clean

  // Food.
  BERRY_HUNGER: 12,
  COOKED_HUNGER: 38,
  COOKED_HEAL: 6,
  MEAT_HUNGER: 16,

  // The night's threat.
  WOLF_HP: 50,
  WOLF_SPEED: 118,
  WOLF_SPEED_DAY: 70,
  WOLF_DAMAGE: 12,
  WOLF_BITE_COOLDOWN: 1.0,
  WOLF_RADIUS: 15,
  WOLF_MEAT_DROP: 2,
  WOLF_FIBRE_DROP: 1,
  WOLVES_BASE: 2, // wolves on night one
  WOLVES_PER_DAY: 1, // one more each later night
  WOLVES_MAX: 7,

  // Fire: light, cooking, and a little safety.
  FIRE_LIGHT: 240,
  FIRE_WOLF_SLOW: 0.55, // wolves move this much slower inside firelight
  FIRE_WOLF_AVOID: 0.0, // (wolves still come; the fire only slows them)

  // Building.
  BUILD_RANGE: 150, // structures must be placed this close to the player
  WALL_HP: 60,
  SPIKE_HP: 40,
  SPIKE_DAMAGE: 9, // damage per second to a wolf standing on spikes
  SHELTER_HP: 120,
  SHELTER_HEAL: 30, // health restored by sleeping the night away
  SHELTER_HUNGER_COST: 20, // hunger spent while sleeping

  // Weather.
  RAIN_CHANCE_PER_DAY: 0.25,
  RAIN_MIN: 20,
  RAIN_MAX: 40,

  // How far the camera looks ahead of the player.
  CAMERA_LOOKAHEAD: 26,
};
