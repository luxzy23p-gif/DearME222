// Logika murni tiga permainan (tanpa DOM/canvas) supaya bisa diuji dengan node:test.
// Dipakai di browser lewat window.OS dan di Node lewat require.
(function (root) {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /** Pengacak berbiji (xorshift32): hasil sama untuk biji sama. */
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  // =====================================================================
  // BERSEPEDA
  // =====================================================================
  const Cycle = {
    ROUTES: [
      { id: 'short', name: 'Pendek', len: 1000 },
      { id: 'mid', name: 'Sedang', len: 2000 },
      { id: 'long', name: 'Jauh', len: 3000 },
    ],
    GEAR_VMAX: [0, 5, 8, 11.5, 15, 19],
    GEAR_TORQUE: [0, 1.8, 1.45, 1.15, 0.95, 0.8],
    MAX_TAP_RATE: 4.5,

    heightAt(x) {
      return smooth(x / 120) * (14 * Math.sin(x / 170) + 6 * Math.sin(x / 70 + 1.3) + 1.2 * Math.sin(x / 25));
    },
    slopeAt(x) { return (Cycle.heightAt(x + 1) - Cycle.heightAt(x - 1)) / 2; },

    newGame(routeId, seed) {
      const route = Cycle.ROUTES.find((r) => r.id === routeId) || Cycle.ROUTES[0];
      const r = rng(seed || 7);
      const obstacles = [];
      for (let x = 160 + r() * 60; x < route.len - 60; x += 85 + r() * 90) obstacles.push({ x, hit: false });
      const bottles = [];
      for (let x = 200 + r() * 80; x < route.len - 80; x += 220 + r() * 120) bottles.push({ x, taken: false });
      return {
        mode: 'cycle', route, len: route.len, x: 0, v: 0, stamina: 100, gear: 3, water: 2,
        t: 0, y: 0, vy: 0, hits: 0, strokes: 0, lastStrokeT: -99, sinceStroke: 99,
        obstacles, bottles, finished: false, success: false, result: null,
      };
    },

    shift(s, d) { s.gear = clamp(s.gear + d, 1, 5); },

    jump(s) {
      if (s.finished || s.y > 0.01) return false;
      s.vy = 7.5;
      s.stamina = Math.max(0, s.stamina - 2);
      return true;
    },

    drink(s) {
      if (s.finished || s.water <= 0 || s.stamina >= 99) return false;
      s.water -= 1;
      s.stamina = Math.min(100, s.stamina + 30);
      return true;
    },

    /** Satu kayuhan (satu ketukan tombol). */
    pedal(s) {
      if (s.finished) return false;
      const gap = s.t - s.lastStrokeT;
      const rate = gap > 0 ? 1 / gap : 0;
      const cadMult = rate > Cycle.MAX_TAP_RATE ? Cycle.MAX_TAP_RATE / rate : 1;
      const slope = Cycle.slopeAt(s.x);
      const vmax = Cycle.GEAR_VMAX[s.gear];
      const eff = Math.max(0, 1 - s.v / vmax);
      const stam = 0.35 + 0.65 * (s.stamina / 100);
      s.v += 1.05 * Cycle.GEAR_TORQUE[s.gear] * eff * stam * cadMult;
      s.stamina = Math.max(0, s.stamina - (0.5 + Math.max(0, slope) * (3 + s.gear * 1.6)));
      s.strokes += 1;
      s.lastStrokeT = s.t;
      s.sinceStroke = 0;
      return true;
    },

    step(s, input, dt) {
      if (s.finished) return;
      input = input || {};
      s.t += dt;
      s.sinceStroke += dt;
      const slope = Cycle.slopeAt(s.x);
      let a = -9.8 * slope * 0.55 - (0.03 * s.v + 0.0035 * s.v * s.v);
      if (input.brake && s.y <= 0.01) a -= 7;
      s.v = clamp(s.v + a * dt, 0, 22);
      s.x += s.v * dt;

      if (s.y > 0 || s.vy > 0) {
        s.vy -= 20 * dt;
        s.y += s.vy * dt;
        if (s.y <= 0) { s.y = 0; s.vy = 0; }
      }
      for (const o of s.obstacles) {
        if (!o.hit && Math.abs(o.x - s.x) < 0.8 && s.y < 0.6) {
          o.hit = true; s.hits += 1; s.v *= 0.35; s.stamina = Math.max(0, s.stamina - 8);
        }
      }
      for (const b of s.bottles) {
        if (!b.taken && Math.abs(b.x - s.x) < 1.4 && s.y < 1.6) { b.taken = true; s.water = Math.min(3, s.water + 1); }
      }
      s.stamina = Math.min(100, s.stamina + (s.sinceStroke > 0.6 ? 3 : 1) * dt);
      if (s.x >= s.len) Cycle.finish(s);
    },

    parTime(len) { return len / 8.2; },

    finish(s) {
      s.finished = true; s.success = true; s.x = s.len;
      const par = Cycle.parTime(s.len);
      const stars = s.t <= par ? 3 : s.t <= par * 1.25 ? 2 : 1;
      const score = Math.max(0, Math.round(s.len + Math.max(0, par * 1.6 - s.t) * 20 - s.hits * 40));
      s.result = { stars, score, time: s.t, hits: s.hits };
    },
  };

  // =====================================================================
  // MUNCAK
  // =====================================================================
  const Climb = {
    START_MIN: 6 * 60,
    DEADLINE_MIN: 17 * 60 + 30,
    MOUNTAINS: [
      { id: 'bukit', name: 'Bukit Pagi', gain: 700, walkSec: 150 },
      { id: 'gunung', name: 'Gunung Hijau', gain: 1800, walkSec: 300 },
      { id: 'puncak', name: 'Puncak Tinggi', gain: 3000, walkSec: 420 },
    ],
    POSTS: [0.25, 0.5, 0.75],

    steepAt(p) { return 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(p * 17 + 2.1)) + 0.25 * p; },

    newGame(id, seed) {
      const m = Climb.MOUNTAINS.find((x) => x.id === id) || Climb.MOUNTAINS[0];
      const cum = [0];
      const N = 200;
      for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Climb.steepAt((i - 0.5) / N));
      const r = rng(seed || 11);
      return {
        mode: 'climb', mountain: m, p: 0, stamina: 100, water: 3, food: 2, jacket: false,
        min: Climb.START_MIN, timeScale: (Climb.DEADLINE_MIN - Climb.START_MIN) / (m.walkSec * 1.8),
        cum, rand: r, fog: 0, fogCool: 25 + r() * 20, rock: 0, rockCool: 12 + r() * 10, dodge: 0, dodgeCool: 0,
        stumble: 0, avoided: 0, hit: 0, postsSeen: 0, postMsg: 0, thirst: 100, t: 0, moving: false,
        finished: false, success: false, result: null, usedFraction: 0,
      };
    },

    altAt(s, p) {
      p = clamp(p, 0, 1);
      const N = s.cum.length - 1;
      const f = p * N, i = Math.min(N - 1, Math.floor(f));
      return s.mountain.gain * (s.cum[i] + (s.cum[i + 1] - s.cum[i]) * (f - i)) / s.cum[N];
    },

    tempAt(s) {
      const alt = Climb.altAt(s, s.p);
      return 28 - 6.5 * alt / 1000 - (s.min > 16 * 60 + 30 ? 4 : 0);
    },

    speedFactor(steep) { return (1.45 - 0.95 * steep) / 0.86; },

    atPost(s) { return Climb.POSTS.some((q) => Math.abs(q - s.p) < 0.03); },

    drink(s) {
      if (s.finished || s.water <= 0 || s.thirst >= 95) return false;
      s.water -= 1; s.thirst = Math.min(100, s.thirst + 45); return true;
    },
    eat(s) {
      if (s.finished || s.food <= 0 || s.stamina >= 95) return false;
      s.food -= 1; s.stamina = Math.min(100, s.stamina + 28); return true;
    },
    toggleJacket(s) { s.jacket = !s.jacket; return s.jacket; },

    /** Menghindar dari batu jatuh. */
    dodge(s) {
      if (s.finished || s.dodgeCool > 0) return false;
      s.dodge = 0.9; s.dodgeCool = 1.4; s.stamina = Math.max(0, s.stamina - 3);
      return true;
    },

    step(s, input, dt) {
      if (s.finished) return;
      input = input || {};
      s.t += dt;
      s.min += s.timeScale * dt;
      s.dodge = Math.max(0, s.dodge - dt);
      s.dodgeCool = Math.max(0, s.dodgeCool - dt);
      s.postMsg = Math.max(0, s.postMsg - dt);
      const steep = Climb.steepAt(s.p);
      const temp = Climb.tempAt(s);
      s.moving = false;

      // cuaca: kabut datang dan pergi
      if (s.fog > 0) s.fog = Math.max(0, s.fog - dt);
      else { s.fogCool -= dt; if (s.fogCool <= 0) { s.fog = 18 + s.rand() * 14; s.fogCool = 30 + s.rand() * 30; } }

      s.thirst = Math.max(0, s.thirst - 0.25 * dt);
      let drain = 0;
      if (s.stumble > 0) {
        s.stumble = Math.max(0, s.stumble - dt);
      } else if (input.rest) {
        s.stamina = Math.min(100, s.stamina + (Climb.atPost(s) ? 14 : 6) * dt);
      } else if (input.walk) {
        s.moving = true;
        const sf = 0.45 + 0.55 * (s.stamina / 100);
        let v = (1 / s.mountain.walkSec) * Climb.speedFactor(steep) * sf;
        if (s.fog > 0) v *= 0.88;
        if (s.jacket) v *= 0.96;
        s.p = Math.min(1, s.p + v * dt);
        drain = 0.4 + 0.95 * steep;
      }
      if (drain > 0) {
        if (s.thirst < 20) drain *= 1.5;
        if (temp < 12 && !s.jacket) drain += 0.7;
        s.stamina = Math.max(0, s.stamina - drain * dt);
      }

      // pos peristirahatan: bekal terisi lagi saat melewatinya
      while (s.postsSeen < Climb.POSTS.length && s.p >= Climb.POSTS[s.postsSeen]) {
        s.postsSeen += 1; s.water = 3; s.food = 2; s.postMsg = 3;
      }

      // batu jatuh (hanya saat sedang berjalan di jalur tengah)
      if (s.rock > 0) {
        s.rock -= dt;
        if (s.rock <= 0) {
          s.rock = 0;
          if (s.dodge > 0) s.avoided += 1;
          else { s.hit += 1; s.stamina = Math.max(0, s.stamina - 22); s.stumble = 1.2; }
        }
      } else if (s.moving && s.p > 0.06 && s.p < 0.97) {
        s.rockCool -= dt;
        if (s.rockCool <= 0) { s.rock = 1.4; s.rockCool = 14 + s.rand() * 12; }
      }

      if (s.p >= 1) {
        s.finished = true; s.success = true;
        s.usedFraction = (s.min - Climb.START_MIN) / (Climb.DEADLINE_MIN - Climb.START_MIN);
        const stars = s.usedFraction <= 0.7 ? 3 : s.usedFraction <= 0.85 ? 2 : 1;
        s.result = {
          stars, score: Math.max(0, Math.round(1000 * (1 - s.usedFraction) + s.mountain.gain * 0.2 + s.avoided * 50 - s.hit * 40)),
          time: s.t, min: s.min, avoided: s.avoided, hit: s.hit,
        };
      } else if (s.min >= Climb.DEADLINE_MIN) {
        s.finished = true; s.success = false;
        s.result = { stars: 0, score: Math.round(s.p * 300), time: s.t, min: s.min, avoided: s.avoided, hit: s.hit };
      }
    },

    clock(min) {
      const m = Math.floor(min);
      return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    },
  };

  // =====================================================================
  // LARI JOGGING
  // =====================================================================
  const Jog = {
    DISTANCES: [
      { id: 'd500', name: '500 m', len: 500 },
      { id: 'd1000', name: '1 km', len: 1000 },
      { id: 'd2000', name: '2 km', len: 2000 },
    ],
    ZONE_LO: 135,
    ZONE_HI: 160,
    WINDOW: 2.0,

    newGame(id, seed) {
      const d = Jog.DISTANCES.find((x) => x.id === id) || Jog.DISTANCES[1];
      const r = rng(seed || 5);
      const obstacles = [];
      for (let x = 60 + r() * 30; x < d.len - 30; x += 45 + r() * 50) obstacles.push({ x, hit: false, kind: Math.floor(r() * 3) });
      return {
        mode: 'jog', dist: d, len: d.len, x: 0, v: 0, hr: 80, stamina: 100, water: 2, t: 0,
        steps: [], lastSide: null, cadence: 0, y: 0, vy: 0, stumble: 0, hits: 0, wrong: 0,
        zoneSec: 0, obstacles, finished: false, success: false, result: null,
      };
    },

    /** side: 'L' atau 'R'. Langkah sah hanya jika bergantian. */
    tap(s, side) {
      if (s.finished || s.stumble > 0) return false;
      if (s.lastSide === side) { s.wrong += 1; return false; }
      s.lastSide = side;
      s.steps.push(s.t);
      return true;
    },

    jump(s) {
      if (s.finished || s.y > 0.01) return false;
      s.vy = 8; return true;
    },

    drink(s) {
      if (s.finished || s.water <= 0 || s.stamina >= 95) return false;
      s.water -= 1; s.stamina = Math.min(100, s.stamina + 20); return true;
    },

    inZone(hr) { return hr >= Jog.ZONE_LO && hr <= Jog.ZONE_HI; },

    step(s, dt) {
      if (s.finished) return;
      s.t += dt;
      while (s.steps.length && s.t - s.steps[0] > Jog.WINDOW) s.steps.shift();
      s.cadence = s.steps.length / Math.min(Jog.WINDOW, Math.max(s.t, 0.5));
      if (s.stumble > 0) s.stumble = Math.max(0, s.stumble - dt);

      const eff = 0.55 + 0.45 * (s.stamina / 100);
      const target = s.stumble > 0 ? 0.8 : clamp(1.25 * s.cadence, 0, 6.5) * eff;
      s.v += (target - s.v) * Math.min(1, 2.5 * dt);
      s.x += s.v * dt;

      if (s.y > 0 || s.vy > 0) {
        s.vy -= 22 * dt; s.y += s.vy * dt;
        if (s.y <= 0) { s.y = 0; s.vy = 0; }
      }
      for (const o of s.obstacles) {
        if (!o.hit && Math.abs(o.x - s.x) < 0.6 && s.y < 0.35) {
          o.hit = true; s.hits += 1; s.v *= 0.4; s.stamina = Math.max(0, s.stamina - 6); s.stumble = 0.6;
        }
      }

      const hrTarget = Math.min(195, 72 + 22 * s.v * (1 + (100 - s.stamina) / 250));
      s.hr += (hrTarget - s.hr) * Math.min(1, 0.35 * dt);
      if (s.hr > 120) s.stamina = Math.max(0, s.stamina - (s.hr - 120) * 0.004 * dt);
      else s.stamina = Math.min(100, s.stamina + 1 * dt);
      if (Jog.inZone(s.hr)) s.zoneSec += dt;

      if (s.x >= s.len) Jog.finish(s);
    },

    parTime(len) { return len / 3.6; },

    finish(s) {
      s.finished = true; s.success = true; s.x = s.len;
      const par = Jog.parTime(s.len);
      const zonePct = s.t > 0 ? s.zoneSec / s.t : 0;
      const points = (s.t <= par * 1.2 ? 1 : 0) + (zonePct >= 0.5 ? 1 : 0) + (s.hits <= 1 ? 1 : 0);
      const score = Math.max(0, Math.round(s.len * 0.5 + s.zoneSec * 10 + Math.max(0, par * 1.5 - s.t) * 8 - s.hits * 30));
      s.result = { stars: Math.max(1, points), score, time: s.t, zonePct, hits: s.hits };
    },
  };

  const api = { clamp, smooth, rng, Cycle, Climb, Jog };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OS = api;
})(typeof window !== 'undefined' ? window : globalThis);
