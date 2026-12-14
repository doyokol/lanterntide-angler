// The whole game as a DOM-free state machine. Input calls the verbs
// (press, release, aim, chooseSpot, chooseBait), update(dt) advances time,
// and the renderer reads whatever is here. Because nothing in this file
// touches the document, the same code runs under Node for the self-test
// that plays thousands of simulated evenings before anyone ships it.

import {
  BAITS,
  BITE_WINDOW,
  CATCH_CARD_SECONDS,
  JOURNAL_BONUS_PER_SPECIES,
  RARITIES,
  SESSION_SECONDS,
  SPECIES,
  SPOTS,
  STREAK_BONUS_PER_STEP,
  depthBandFor,
} from './config.js';
import { makeRng } from './random.js';

// Phases: title -> aim -> charging -> flying -> waiting -> bite ->
// reeling -> caught -> aim ... and end when the evening runs out.
// 'message' is a brief overlay phase for escapes and snapped lines.
export function createGame(seed = 1207) {
  const rng = makeRng(seed);
  const game = {
    seed,
    rng,
    phase: 'title',
    timeLeft: SESSION_SECONDS,
    elapsed: 0,
    coins: 0,
    casts: 0,
    catches: 0,
    escapes: 0,
    streak: 0,
    bestStreak: 0,
    glowbait: 3,
    spotIndex: 1,
    baitIndex: 0,
    aim: 0.55, // target cast distance 0..1
    charge: 0, // 0..1 while holding
    chargeDir: 1,
    bobber: null, // {x, y, distance, band}
    flight: null, // {t, dur, fromX, fromY, toX, toY}
    waitTimer: 0,
    nibbleTimer: 0,
    nibbling: false,
    biteTimer: 0,
    hooked: null, // the fish on the line, see rollFish
    reel: null, // {progress, tension, strain, slack, surge, surgeTimer, holding}
    card: null, // last catch, shown as a card
    cardTimer: 0,
    message: '',
    messageTimer: 0,
    journal: {}, // speciesId -> {count, bestKg}
    log: [], // recent events, newest first, for the side panel
    ripples: [], // {x, y, r, alpha} purely cosmetic, advanced here
    shadows: [], // ambient fish silhouettes drifting under the surface
    events: [], // sound cues drained by the audio layer each frame
    frozen: false, // screenshot scenes set this to hold a frame still
  };
  seedShadows(game);
  return game;
}

function seedShadows(game) {
  game.shadows = [];
  for (let i = 0; i < 9; i++) {
    game.shadows.push({
      x: game.rng.range(420, 1220),
      y: game.rng.range(452, 668),
      vx: game.rng.range(-14, 14) || 8,
      size: game.rng.range(26, 74),
      hue: game.rng.int(160, 280),
      phase: game.rng.range(0, Math.PI * 2),
    });
  }
}

export const spotOf = (game) => SPOTS[game.spotIndex];
export const baitOf = (game) => BAITS[game.baitIndex];

export function scoreOf(game) {
  const distinct = Object.keys(game.journal).length;
  return game.coins + distinct * JOURNAL_BONUS_PER_SPECIES;
}

function say(game, text) {
  game.log.unshift(text);
  if (game.log.length > 6) game.log.length = 6;
}

function cue(game, name) {
  game.events.push(name);
}

export function startEvening(game) {
  const keepSeed = game.seed;
  const fresh = createGame(keepSeed);
  Object.assign(game, fresh);
  game.phase = 'aim';
  say(game, 'The lanterns are lit. First cast is yours.');
}

export function chooseSpot(game, index) {
  if (game.phase !== 'aim' && game.phase !== 'title') return false;
  game.spotIndex = ((index % SPOTS.length) + SPOTS.length) % SPOTS.length;
  say(game, `Moved to ${spotOf(game).name}.`);
  cue(game, 'step');
  return true;
}

export function chooseBait(game, index) {
  if (game.phase !== 'aim' && game.phase !== 'title') return false;
  const next = ((index % BAITS.length) + BAITS.length) % BAITS.length;
  if (BAITS[next].finite && game.glowbait <= 0) {
    say(game, 'No Glowbait left — land a rare fish to earn more.');
    cue(game, 'deny');
    return false;
  }
  game.baitIndex = next;
  say(game, `Baited with ${baitOf(game).name}.`);
  cue(game, 'step');
  return true;
}

export function setAim(game, distance) {
  if (game.phase !== 'aim') return;
  game.aim = Math.min(1, Math.max(0.06, distance));
}

// The one button does everything, like a real rod: press to start the
// cast, release to throw; press to strike; hold and release to reel.
export function press(game) {
  switch (game.phase) {
    case 'title':
      startEvening(game);
      cue(game, 'start');
      break;
    case 'aim':
      game.phase = 'charging';
      game.charge = 0;
      game.chargeDir = 1;
      cue(game, 'charge');
      break;
    case 'bite':
      strike(game);
      break;
    case 'reeling':
      game.reel.holding = true;
      break;
    case 'caught':
      dismissCard(game);
      break;
    case 'end':
      startEvening(game);
      cue(game, 'start');
      break;
    default:
      break;
  }
}

export function release(game) {
  if (game.phase === 'charging') {
    castLine(game);
  } else if (game.phase === 'reeling') {
    game.reel.holding = false;
  }
}

function castLine(game) {
  const power = game.charge;
  // Where it lands blends the aim point with the charge: a full-power
  // throw overshoots, a timid one falls short of the mark.
  const distance = clamp01(game.aim * 0.45 + power * 0.62 + game.rng.range(-0.02, 0.02));
  const toX = 430 + distance * 760;
  game.flight = { t: 0, dur: 0.55 + distance * 0.35, fromX: 356, fromY: 252, toX, toY: 408 };
  game.pendingDistance = distance;
  game.phase = 'flying';
  game.casts += 1;
  if (baitOf(game).finite) {
    game.glowbait = Math.max(0, game.glowbait - 1);
  }
  cue(game, 'cast');
}

function landBobber(game) {
  const distance = game.pendingDistance;
  const band = depthBandFor(distance);
  game.bobber = { x: game.flight.toX, y: 408, distance, band: band.id, bandLabel: band.label };
  game.flight = null;
  game.phase = 'waiting';
  const spot = spotOf(game);
  // Better bait and livelier spots shorten the wait; the deep is patient.
  const patience = game.rng.range(2.2, 6.5) / spot.biteSpeed;
  game.waitTimer = patience * (band.id === 'deep' ? 1.35 : band.id === 'shallows' ? 0.8 : 1);
  game.nibbleTimer = game.rng.range(0.7, 1.6);
  game.nibbling = false;
  splash(game, game.bobber.x, 408, 3);
  say(game, `Bobber down in ${band.label}.`);
  cue(game, 'plop');
}

// Pick the fish that bites, honouring depth band, bait affinity and the
// spot's rare boost. Neighbouring bands leak in at low weight so a cast
// on the boundary is never a dead zone.
export function rollFish(game) {
  const band = game.bobber.band;
  const bait = baitOf(game);
  const spot = spotOf(game);
  const rows = SPECIES.map((species) => {
    const bandFactor = species.band === band ? 1 : 0.12;
    const rareFactor = species.rarity === 'common' ? 1 : bait.rareBoost * spot.rareBoost;
    return {
      species,
      weight: species.weight * bandFactor * bait.affinity[species.band] * rareFactor,
    };
  });
  const { species } = game.rng.weighted(rows);
  const kg = game.rng.range(species.kg[0], species.kg[1]);
  const sizeScale = 0.8 + ((kg - species.kg[0]) / Math.max(0.01, species.kg[1] - species.kg[0])) * 0.45;
  return { species, kg, sizeScale, isNew: !game.journal[species.id] };
}

function strike(game) {
  // Striking inside the window hooks the fish; the bite phase only lasts
  // BITE_WINDOW seconds, so reaching here at all means the timing was ok,
  // but a very late strike can still tear the hook free on a wary fish.
  const lateness = 1 - game.biteTimer / BITE_WINDOW;
  const fish = game.hooked;
  const tearChance = lateness * 0.35 * (0.5 + fish.species.fight);
  if (game.rng.chance(tearChance)) {
    loseFish(game, `The ${fish.species.name} tore free at the strike.`);
    cue(game, 'escape');
    return;
  }
  game.phase = 'reeling';
  game.reel = {
    progress: 0.08,
    tension: 42,
    strain: 0,
    slack: 0,
    surge: 0,
    surgeTimer: game.rng.range(0.8, 1.8),
    holding: false,
    fishX: game.bobber.x,
    fishY: 470 + game.rng.range(0, 90),
  };
  say(game, `Hooked! Something ${fish.species.fight > 0.6 ? 'heavy' : 'lively'} is on.`);
  cue(game, 'hook');
}

function loseFish(game, text) {
  game.escapes += 1;
  game.streak = 0;
  game.hooked = null;
  game.reel = null;
  game.bobber = null;
  game.message = text;
  game.messageTimer = 1.6;
  game.phase = 'message';
  say(game, text);
}

function landFish(game) {
  const fish = game.hooked;
  const { species } = fish;
  game.catches += 1;
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  const streakBonus = Math.min(10, (game.streak - 1) * STREAK_BONUS_PER_STEP);
  const earned = species.coins + streakBonus;
  game.coins += earned;
  const entry = game.journal[species.id] ?? { count: 0, bestKg: 0 };
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, fish.kg);
  game.journal[species.id] = entry;
  if (RARITIES[species.rarity].stars >= 3) {
    game.glowbait += 1;
  }
  game.card = { ...fish, earned, streakBonus, streak: game.streak };
  game.cardTimer = CATCH_CARD_SECONDS;
  game.phase = 'caught';
  game.hooked = null;
  game.reel = null;
  game.bobber = null;
  splash(game, 430, 408, 6);
  say(game, `Landed a ${species.name} — ${fish.kg.toFixed(2)} kg, +${earned} coins.`);
  cue(game, species.rarity === 'legendary' ? 'legend' : 'catch');
}

function dismissCard(game) {
  game.card = null;
  game.phase = game.timeLeft > 0 ? 'aim' : 'end';
  if (game.phase === 'end') cue(game, 'end');
}

function splash(game, x, y, count) {
  for (let i = 0; i < count; i++) {
    game.ripples.push({ x: x + game.rng.range(-14, 14), y, r: game.rng.range(4, 12), alpha: 0.7 });
  }
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function update(game, dt) {
  if (game.frozen || dt <= 0) return;
  game.elapsed += dt;
  advanceAmbient(game, dt);

  if (game.phase !== 'title' && game.phase !== 'end') {
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      if (game.phase !== 'caught') {
        game.phase = 'end';
        game.hooked = null;
        game.reel = null;
        game.bobber = null;
        cue(game, 'end');
        say(game, 'The last lantern gutters out. Evening over.');
        return;
      }
    }
  }

  switch (game.phase) {
    case 'charging': {
      // The power needle sweeps up and bounces off the top, so holding
      // forever is a choice, not a free perfect cast.
      game.charge += game.chargeDir * dt * 1.15;
      if (game.charge >= 1) {
        game.charge = 1;
        game.chargeDir = -1;
      } else if (game.charge <= 0) {
        game.charge = 0;
        game.chargeDir = 1;
      }
      break;
    }
    case 'flying': {
      game.flight.t += dt;
      if (game.flight.t >= game.flight.dur) landBobber(game);
      break;
    }
    case 'waiting': {
      game.waitTimer -= dt;
      game.nibbleTimer -= dt;
      if (game.nibbleTimer <= 0) {
        game.nibbling = !game.nibbling;
        game.nibbleTimer = game.nibbling ? 0.28 : game.rng.range(0.6, 1.8);
        if (game.nibbling) {
          splash(game, game.bobber.x, 408, 1);
          cue(game, 'nibble');
        }
      }
      if (game.waitTimer <= 0) {
        game.hooked = rollFish(game);
        game.phase = 'bite';
        game.biteTimer = BITE_WINDOW;
        game.nibbling = false;
        splash(game, game.bobber.x, 408, 4);
        cue(game, 'bite');
      }
      break;
    }
    case 'bite': {
      game.biteTimer -= dt;
      if (game.biteTimer <= 0) {
        const name = game.hooked.species.name;
        loseFish(game, `Too slow — the ${name} spat the hook.`);
        cue(game, 'escape');
      }
      break;
    }
    case 'reeling':
      updateReel(game, dt);
      break;
    case 'caught': {
      game.cardTimer -= dt;
      if (game.cardTimer <= 0) dismissCard(game);
      break;
    }
    case 'message': {
      game.messageTimer -= dt;
      if (game.messageTimer <= 0) {
        game.phase = game.timeLeft > 0 ? 'aim' : 'end';
      }
      break;
    }
    default:
      break;
  }
}

function updateReel(game, dt) {
  const reel = game.reel;
  const fish = game.hooked.species;
  // The fish surges in bursts; between bursts it tires and can be wound in.
  reel.surgeTimer -= dt;
  if (reel.surgeTimer <= 0) {
    reel.surge = game.rng.chance(0.35 + fish.dash * 0.5) ? game.rng.range(0.6, 1) : 0;
    reel.surgeTimer = game.rng.range(0.7, 1.6);
    if (reel.surge > 0) cue(game, 'surge');
  }
  const pull = fish.fight * (0.55 + reel.surge * 0.9);
  if (reel.holding) {
    reel.tension += (46 + pull * 55) * dt;
    // Winding against a surging fish gains almost nothing and strains
    // the line; winding while it rests is how the fish comes in.
    const gain = (1 - reel.surge * 0.82) * (0.16 - fish.fight * 0.07);
    reel.progress += Math.max(0.012, gain) * dt * 3.1;
    if (game.rng.chance(dt * 9)) cue(game, 'reel');
  } else {
    reel.tension -= 68 * dt;
    reel.progress -= pull * 0.028 * dt;
  }
  reel.tension = Math.min(130, Math.max(0, reel.tension));
  reel.progress = Math.min(1, Math.max(0, reel.progress));

  // Danger at both ends of the gauge: pinned in the red, the line
  // strains toward snapping; left slack while the fish runs, the hook
  // works loose. The green middle is where evenings are won.
  if (reel.tension > 92) reel.strain += dt * (reel.tension - 92) / 36;
  else reel.strain = Math.max(0, reel.strain - dt * 0.7);
  if (reel.tension < 14 && reel.surge > 0) reel.slack += dt;
  else reel.slack = Math.max(0, reel.slack - dt * 1.4);

  // The fish is drawn swimming toward the pier as progress grows.
  const startX = game.bobber ? game.bobber.x : 900;
  reel.fishX = startX + (452 - startX) * reel.progress;
  reel.fishY = 500 - reel.progress * 62 + Math.sin(game.elapsed * 3.1) * 10;

  if (reel.strain >= 1) {
    loseFish(game, `Snap! The line parted on the ${fish.name}.`);
    cue(game, 'snap');
  } else if (reel.slack >= 1.45) {
    loseFish(game, `Slack line — the ${fish.name} shook the hook.`);
    cue(game, 'escape');
  } else if (reel.progress >= 1) {
    landFish(game);
  }
}

function advanceAmbient(game, dt) {
  for (const ripple of game.ripples) {
    ripple.r += dt * 26;
    ripple.alpha -= dt * 0.55;
  }
  game.ripples = game.ripples.filter((r) => r.alpha > 0);
  for (const shadow of game.shadows) {
    shadow.x += shadow.vx * dt;
    shadow.phase += dt * 2.2;
    if (shadow.x < 400) shadow.vx = Math.abs(shadow.vx);
    if (shadow.x > 1240) shadow.vx = -Math.abs(shadow.vx);
  }
  if (game.phase === 'waiting' && game.rng.chance(dt * 0.5)) {
    splash(game, game.rng.range(460, 1200), 408, 1);
  }
}
