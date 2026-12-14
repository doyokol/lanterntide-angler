// A tiny seeded random source (mulberry32). Every cast, bite and fish in
// Lanterntide Angler draws from one of these, so a seed in the address bar
// (?seed=1234) replays the same evening of fishing, cast for cast. The
// screenshot scenes lean on that: same seed, same fish, same frame.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range(lo, hi) {
      return lo + next() * (hi - lo);
    },
    int(lo, hi) {
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
    // Weighted choice over [{weight, ...}] rows; returns the row itself.
    weighted(rows) {
      let total = 0;
      for (const row of rows) total += row.weight;
      let roll = next() * total;
      for (const row of rows) {
        roll -= row.weight;
        if (roll <= 0) return row;
      }
      return rows[rows.length - 1];
    },
  };
}

export function seedFromLocation(fallback) {
  try {
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    const raw = params.get('seed');
    if (raw !== null && raw !== '') {
      const n = Number(raw);
      if (Number.isFinite(n)) return Math.floor(Math.abs(n)) % 2147483647;
    }
  } catch {
    // A malformed query string just means the default evening.
  }
  return fallback;
}
