// Lanterntide Angler — every tunable number and table in one place.
// The state machine reads these; the renderer only paints what state says.

export const VIEW = { width: 1280, height: 720 };
export const WATER_Y = 408; // the surface line, in view coordinates
export const PIER_X = 268; // where the angler stands
export const ROD_TIP = { x: 356, y: 252 }; // resting rod tip

export const SESSION_SECONDS = 180;
export const BITE_WINDOW = 0.85; // seconds to strike once the bobber dips
export const CATCH_CARD_SECONDS = 2.6;

// Cast distance (0..1 across the water) decides the depth band a fish
// is drawn from: short casts stay in the reeds, long casts reach the deep.
export const DEPTH_BANDS = [
  { id: 'shallows', label: 'the reed shallows', upTo: 0.38 },
  { id: 'midwater', label: 'open midwater', upTo: 0.72 },
  { id: 'deep', label: 'the deep channel', upTo: 1.01 },
];

export function depthBandFor(distance) {
  for (const band of DEPTH_BANDS) {
    if (distance <= band.upTo) return band;
  }
  return DEPTH_BANDS[DEPTH_BANDS.length - 1];
}

// Three places to stand. Later spots are not unlocked with coins — the
// pier is yours all evening — but each one bends the odds and the light.
export const SPOTS = [
  {
    id: 'reeds',
    name: 'Reed Shallows',
    blurb: 'Warm water, eager small fish, the odd surprise in the weeds.',
    rareBoost: 1,
    biteSpeed: 1.25,
    sky: ['#2b3a67', '#7a4a6e', '#e88ca0'],
    water: ['#274b63', '#12293d'],
    hill: '#1d2b45',
  },
  {
    id: 'pier',
    name: 'Lantern Pier',
    blurb: 'The home pier. Balanced water under a row of paper lanterns.',
    rareBoost: 1.35,
    biteSpeed: 1,
    sky: ['#1f2a52', '#5d4470', '#f2a65a'],
    water: ['#1f4258', '#0d2233'],
    hill: '#182238',
  },
  {
    id: 'channel',
    name: 'Deep Channel',
    blurb: 'Slow, dark and patient. Whatever lives here is worth waiting for.',
    rareBoost: 1.9,
    biteSpeed: 0.72,
    sky: ['#141d3d', '#3c3560', '#c97b84'],
    water: ['#17334a', '#081826'],
    hill: '#101a2e',
  },
];

// Baits nudge which species notice the hook. Glowbait is finite: catching
// a rare-or-better fish earns one back, so a good streak feeds itself.
export const BAITS = [
  {
    id: 'crumb',
    name: 'Bread Crumb',
    blurb: 'Everyday bait. Small fish cannot resist it.',
    affinity: { shallows: 1.7, midwater: 1, deep: 0.5 },
    rareBoost: 0.8,
    finite: false,
  },
  {
    id: 'shrimp',
    name: 'River Shrimp',
    blurb: 'A proper meal. Midwater hunters come looking.',
    affinity: { shallows: 0.8, midwater: 1.8, deep: 1.1 },
    rareBoost: 1.25,
    finite: false,
  },
  {
    id: 'glow',
    name: 'Glowbait',
    blurb: 'It shines in dark water. Rare fish investigate; so do legends.',
    affinity: { shallows: 0.5, midwater: 1.1, deep: 2.1 },
    rareBoost: 1.9,
    finite: true,
  },
];

export const RARITIES = {
  common: { label: 'Common', color: '#b8c7d9', stars: 1 },
  uncommon: { label: 'Uncommon', color: '#7fd08c', stars: 2 },
  rare: { label: 'Rare', color: '#5ab0e8', stars: 3 },
  epic: { label: 'Epic', color: '#c792ea', stars: 4 },
  legendary: { label: 'Legendary', color: '#f2c14e', stars: 5 },
};

// fight: how hard it pulls while reeling (0..1). dash: how often it surges.
// size: drawn length in pixels at a typical weight. hue paints the body.
export const SPECIES = [
  { id: 'minnow', name: 'Silver Minnow', rarity: 'common', band: 'shallows', weight: 30, kg: [0.05, 0.3], coins: 4, fight: 0.12, dash: 0.2, size: 34, hue: 205, sat: 25, note: 'A flash of pocket change.' },
  { id: 'perch', name: 'Reed Perch', rarity: 'common', band: 'shallows', weight: 24, kg: [0.2, 0.9], coins: 7, fight: 0.22, dash: 0.3, size: 48, hue: 95, sat: 45, note: 'Striped, spiky, opinionated.' },
  { id: 'gudgeon', name: 'Mud Gudgeon', rarity: 'common', band: 'shallows', weight: 18, kg: [0.1, 0.5], coins: 5, fight: 0.16, dash: 0.15, size: 40, hue: 35, sat: 35, note: 'Tastes of riverbed and patience.' },
  { id: 'koi', name: 'Paper Koi', rarity: 'uncommon', band: 'shallows', weight: 9, kg: [0.6, 2.2], coins: 16, fight: 0.3, dash: 0.35, size: 64, hue: 18, sat: 80, note: 'It folds itself through the reeds like a letter.' },
  { id: 'bream', name: 'Lantern Bream', rarity: 'common', band: 'midwater', weight: 26, kg: [0.4, 1.6], coins: 9, fight: 0.28, dash: 0.25, size: 58, hue: 45, sat: 55, note: 'Its flank catches lantern light and keeps it.' },
  { id: 'trout', name: 'Dusk Trout', rarity: 'uncommon', band: 'midwater', weight: 16, kg: [0.5, 2.4], coins: 15, fight: 0.42, dash: 0.55, size: 66, hue: 265, sat: 40, note: 'Only feeds while the sky is this exact purple.' },
  { id: 'pike', name: 'Needle Pike', rarity: 'rare', band: 'midwater', weight: 7, kg: [1.2, 4.5], coins: 30, fight: 0.58, dash: 0.7, size: 88, hue: 150, sat: 45, note: 'All teeth and bad intentions.' },
  { id: 'eel', name: 'Ribbon Eel', rarity: 'rare', band: 'midwater', weight: 6, kg: [0.8, 3.0], coins: 34, fight: 0.5, dash: 0.45, size: 96, hue: 320, sat: 50, note: 'It ties the line in knots for fun.' },
  { id: 'catfish', name: 'Old Catfish', rarity: 'uncommon', band: 'deep', weight: 15, kg: [2.0, 7.5], coins: 24, fight: 0.55, dash: 0.2, size: 104, hue: 230, sat: 30, note: 'Has seen every angler since the pier was built.' },
  { id: 'sturgeon', name: 'Armored Sturgeon', rarity: 'rare', band: 'deep', weight: 6, kg: [4.0, 12.0], coins: 48, fight: 0.68, dash: 0.3, size: 124, hue: 200, sat: 20, note: 'A living fossil with a grudge.' },
  { id: 'moonfish', name: 'Moonfish', rarity: 'epic', band: 'deep', weight: 2.4, kg: [1.5, 5.0], coins: 90, fight: 0.62, dash: 0.6, size: 92, hue: 55, sat: 85, note: 'It glows faintly, as if it swallowed the moon.' },
  { id: 'leviathan', name: 'The Lantern Leviathan', rarity: 'legendary', band: 'deep', weight: 0.55, kg: [14.0, 26.0], coins: 260, fight: 0.88, dash: 0.8, size: 168, hue: 175, sat: 70, note: 'Every lantern on the pier is lit for this one.' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Score is coins plus a journal bonus: each distinct species is worth a
// flat 25, so variety beats grinding the same minnow all evening.
export const JOURNAL_BONUS_PER_SPECIES = 25;
export const STREAK_BONUS_PER_STEP = 2; // extra coins per consecutive catch
