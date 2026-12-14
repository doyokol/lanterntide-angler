// Keyboard, mouse and touch, all funnelled into the same handful of
// verbs on the state machine. The layout mirrors the rod: one big button
// (Space, click, or tap-and-hold) casts, strikes and reels; the arrow
// keys move the aim marker; 1/2/3 pick bait and Q/E walk the pier.

import { press, release, setAim, chooseBait, chooseSpot } from './state.js';
import { unlockAudio, setMuted, isMuted } from './audio.js';

export function attachInput(canvas, game, view) {
  let held = false;
  let journalOpen = false;

  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * view.width;
    const y = ((event.clientY - rect.top) / rect.height) * view.height;
    return { x, y };
  };

  const aimFromPointer = (event) => {
    const { x } = toView(event);
    // The water spans roughly x 430..1190; map that onto cast distance.
    setAim(game, (x - 430) / 760);
  };

  const down = (event) => {
    unlockAudio();
    if (held) return;
    held = true;
    if (game.phase === 'aim') aimFromPointer(event);
    press(game);
  };
  const up = () => {
    if (!held) return;
    held = false;
    release(game);
  };

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture?.(event.pointerId);
    down(event);
  });
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointermove', (event) => {
    if (game.phase === 'aim' && !held) aimFromPointer(event);
  });

  globalThis.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      unlockAudio();
      if (!held) {
        held = true;
        press(game);
      }
    } else if (key === 'arrowleft' || key === 'a') {
      setAim(game, game.aim - 0.06);
    } else if (key === 'arrowright' || key === 'd') {
      setAim(game, game.aim + 0.06);
    } else if (key === '1' || key === '2' || key === '3') {
      chooseBait(game, Number(key) - 1);
    } else if (key === 'q') {
      chooseSpot(game, game.spotIndex - 1);
    } else if (key === 'e') {
      chooseSpot(game, game.spotIndex + 1);
    } else if (key === 'j' || key === 'tab') {
      event.preventDefault();
      journalOpen = !journalOpen;
    } else if (key === 'm') {
      setMuted(!isMuted());
    }
  });
  globalThis.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      held = false;
      release(game);
    }
  });

  return {
    get journalOpen() {
      return journalOpen;
    },
    closeJournal() {
      journalOpen = false;
    },
  };
}
