// Deterministic screenshot scenes, reached with ?shot=<name>&seed=<n>.
// Each scene drives the real state machine into a photogenic moment —
// a mid-fight fish, a catch card, the journal — then freezes time so a
// headless browser captures the same frame on every run. Nothing here
// fakes pixels: it is the game, paused at a good moment.

import { SPECIES, speciesById } from './config.js';
import { press, release, setAim, update } from './state.js';

function tick(game, seconds, step = 1 / 60) {
  let left = seconds;
  while (left > 0) {
    update(game, Math.min(step, left));
    left -= step;
  }
}

// Play honestly until a fish is hooked: cast, wait out the bite, strike.
function playUntilHooked(game) {
  press(game); // title -> aim
  setAim(game, 0.82);
  press(game); // start charging
  tick(game, 0.72);
  release(game); // cast into the deep
  for (let i = 0; i < 60 * 30 && game.phase !== 'bite'; i++) tick(game, 1 / 60);
  if (game.phase === 'bite') press(game); // strike
}

export function applyShot(game, name) {
  switch (name) {
    case 'title':
      game.elapsed = 2.4; // let the lanterns and stars settle
      break;
    case 'aim': {
      press(game);
      setAim(game, 0.66);
      game.coins = 84;
      game.catches = 5;
      game.streak = 3;
      game.journal = { perch: { count: 2, bestKg: 0.71 }, trout: { count: 1, bestKg: 1.84 }, bream: { count: 2, bestKg: 1.2 } };
      game.log = ['Landed a Dusk Trout — 1.84 kg, +17 coins.', 'Bobber down in open midwater.'];
      game.elapsed = 41;
      game.timeLeft = 118;
      break;
    }
    case 'fight': {
      playUntilHooked(game);
      if (game.phase === 'reeling') {
        // Dress the fight: a handsome fish, tension in the yellow.
        const moonfish = speciesById('moonfish');
        game.hooked = { species: moonfish, kg: 3.42, sizeScale: 1.12, isNew: true };
        game.reel.progress = 0.46;
        game.reel.tension = 74;
        game.reel.surge = 0.8;
        game.reel.holding = true;
        game.reel.fishX = 760;
        game.reel.fishY = 472;
        game.coins = 132;
        game.catches = 7;
        game.streak = 4;
        game.timeLeft = 96;
        game.log = ['Hooked! Something heavy is on.', 'Landed a Needle Pike — 2.61 kg, +34 coins.'];
      }
      game.elapsed = 84;
      break;
    }
    case 'catch': {
      playUntilHooked(game);
      if (game.phase === 'reeling') {
        const leviathan = speciesById('leviathan');
        game.hooked = { species: leviathan, kg: 19.6, sizeScale: 1.18, isNew: true };
        game.reel.progress = 0.995;
        game.reel.tension = 48;
        game.reel.surge = 0;
        game.reel.holding = true;
        tick(game, 0.3); // let the real landing code build the card
        game.coins = 412;
        game.catches = 11;
        game.timeLeft = 57;
      }
      game.elapsed = 123;
      break;
    }
    case 'journal': {
      press(game);
      game.journal = {};
      for (const species of SPECIES.slice(0, 8)) {
        game.journal[species.id] = { count: 1 + (species.name.length % 3), bestKg: species.kg[1] * 0.72 };
      }
      game.coins = 268;
      game.catches = 14;
      game.timeLeft = 64;
      game.elapsed = 116;
      break;
    }
    default:
      break;
  }
  game.frozen = true;
  game.events.length = 0;
  return name === 'journal';
}
