const test = require('node:test');
const assert = require('node:assert/strict');
const { Cycle, Climb, Jog, rng, clamp } = require('../www/js/logic.js');

const DT = 1 / 60;

test('rng: biji sama menghasilkan urutan sama, biji beda berbeda', () => {
  const a = rng(5), b = rng(5), c = rng(6);
  const sa = [a(), a(), a()], sb = [b(), b(), b()], sc = [c(), c(), c()];
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every((v) => v >= 0 && v < 1));
});

// ---------------- Bersepeda ----------------
test('sepeda: medan mulus di awal dan kemiringan wajar', () => {
  assert.equal(Cycle.heightAt(0), 0);
  for (let x = 0; x < 3000; x += 7) assert.ok(Math.abs(Cycle.slopeAt(x)) < 0.25, 'kemiringan di ' + x);
});

test('sepeda: mengayuh menambah kecepatan dan menguras stamina', () => {
  const s = Cycle.newGame('short', 1);
  Cycle.pedal(s);
  assert.ok(s.v > 0.5);
  assert.ok(s.stamina < 100);
});

test('sepeda: tanpa mengayuh kecepatan turun di tanjakan/hambatan dan tidak negatif', () => {
  const s = Cycle.newGame('short', 1);
  s.v = 6; s.x = 100;
  for (let i = 0; i < 60 * 30; i++) Cycle.step(s, {}, DT);
  assert.ok(s.v >= 0 && s.v < 6);
});

test('sepeda: rem lebih cepat menghentikan sepeda', () => {
  const a = Cycle.newGame('short', 1), b = Cycle.newGame('short', 1);
  a.v = b.v = 8; a.obstacles = b.obstacles = [];
  for (let i = 0; i < 60; i++) { Cycle.step(a, {}, DT); Cycle.step(b, { brake: true }, DT); }
  assert.ok(b.v < a.v - 3);
});

test('sepeda: gigi tinggi lebih cepat di jalan datar, gigi rendah lebih kuat saat mulai', () => {
  const run = (gear) => {
    const s = Cycle.newGame('long', 2); s.gear = gear; s.obstacles = []; s.stamina = 100;
    let tn = 0, first = 0;
    for (let i = 0; i < 60 * 25; i++) {
      if (s.t >= tn) { Cycle.pedal(s); tn = s.t + 1 / 3; s.stamina = 100; }
      Cycle.step(s, {}, DT);
      if (i === 60 * 2) first = s.v;
    }
    return { first, top: s.v };
  };
  const g1 = run(1), g5 = run(5);
  assert.ok(g1.first > g5.first, 'gigi 1 lebih cepat saat mulai');
  assert.ok(g5.top > g1.top, 'gigi 5 lebih cepat di akhir');
});

test('sepeda: mengetuk terlalu cepat (lebih dari batas) tidak menambah tenaga ekstra', () => {
  const a = Cycle.newGame('short', 1), b = Cycle.newGame('short', 1);
  a.t = b.t = 10; a.lastStrokeT = 9.7; b.lastStrokeT = 9.99; // 3,3/dtk vs 100/dtk
  Cycle.pedal(a); Cycle.pedal(b);
  assert.ok(b.v < a.v);
});

test('sepeda: lompat melewati rintangan, tanpa lompat menabrak', () => {
  const ok = Cycle.newGame('short', 1), bad = Cycle.newGame('short', 1);
  for (const s of [ok, bad]) { s.obstacles = [{ x: 50, hit: false }]; s.bottles = []; s.x = 45; s.v = 9; }
  let jumped = false;
  for (let i = 0; i < 60 * 2; i++) {
    if (!jumped && 50 - ok.x < 2.2) { Cycle.jump(ok); jumped = true; }
    Cycle.step(ok, {}, DT); Cycle.step(bad, {}, DT);
  }
  assert.equal(ok.hits, 0);
  assert.equal(bad.hits, 1);
  assert.ok(bad.v < ok.v);
});

test('sepeda: botol air menambah persediaan (maks 3) dan minum memulihkan stamina', () => {
  const s = Cycle.newGame('short', 1);
  s.obstacles = []; s.bottles = [{ x: 10, taken: false }]; s.x = 9; s.v = 5; s.water = 2;
  for (let i = 0; i < 30; i++) Cycle.step(s, {}, DT);
  assert.equal(s.water, 3);
  s.stamina = 40; assert.ok(Cycle.drink(s)); assert.equal(s.water, 2); assert.ok(s.stamina >= 69);
  s.stamina = 100; assert.equal(Cycle.drink(s), false);
});

test('sepeda: sampai garis finis memberi hasil dan bintang menurut waktu', () => {
  const s = Cycle.newGame('short', 1);
  s.obstacles = []; s.x = s.len - 1; s.v = 10;
  Cycle.step(s, {}, 0.5);
  assert.ok(s.finished && s.success);
  assert.equal(s.result.stars, 3);
  const slow = Cycle.newGame('short', 1); slow.t = 400; slow.x = slow.len - 1; slow.v = 5; slow.obstacles = [];
  Cycle.step(slow, {}, 1);
  assert.equal(slow.result.stars, 1);
});

test('sepeda: ganti gigi dibatasi 1..5', () => {
  const s = Cycle.newGame('short', 1);
  for (let i = 0; i < 9; i++) Cycle.shift(s, 1);
  assert.equal(s.gear, 5);
  for (let i = 0; i < 9; i++) Cycle.shift(s, -1);
  assert.equal(s.gear, 1);
});

test('sepeda: rute terbentuk sama untuk biji sama dan bervariasi antar biji', () => {
  const a = Cycle.newGame('mid', 3), b = Cycle.newGame('mid', 3), c = Cycle.newGame('mid', 4);
  assert.deepEqual(a.obstacles.map((o) => o.x), b.obstacles.map((o) => o.x));
  assert.notDeepEqual(a.obstacles.map((o) => o.x), c.obstacles.map((o) => o.x));
  assert.ok(a.obstacles.length > 5 && a.bottles.length > 3);
});

// ---------------- Muncak ----------------
test('muncak: ketinggian naik dari 0 ke tinggi gunung secara mulus', () => {
  for (const m of Climb.MOUNTAINS) {
    const s = Climb.newGame(m.id, 1);
    assert.equal(Math.round(Climb.altAt(s, 0)), 0);
    assert.equal(Math.round(Climb.altAt(s, 1)), m.gain);
    let prev = -1;
    for (let p = 0; p <= 1.0001; p += 0.01) { const a = Climb.altAt(s, p); assert.ok(a >= prev); prev = a; }
  }
});

test('muncak: berjalan menaikkan progres dan menguras stamina; diam tidak', () => {
  const s = Climb.newGame('bukit', 1);
  Climb.step(s, { walk: true }, 1);
  assert.ok(s.p > 0 && s.stamina < 100);
  const t = Climb.newGame('bukit', 1);
  Climb.step(t, {}, 1);
  assert.equal(t.p, 0);
  assert.equal(t.stamina, 100);
});

test('muncak: istirahat memulihkan stamina, lebih cepat di pos', () => {
  const a = Climb.newGame('bukit', 1), b = Climb.newGame('bukit', 1);
  a.stamina = b.stamina = 20; a.p = 0.1; b.p = 0.25; a.postsSeen = b.postsSeen = 3;
  Climb.step(a, { rest: true }, 2); Climb.step(b, { rest: true }, 2);
  assert.ok(a.stamina > 20);
  assert.ok(b.stamina > a.stamina);
});

test('muncak: stamina habis memperlambat jalan tetapi tidak berhenti total', () => {
  const full = Climb.newGame('gunung', 1), empty = Climb.newGame('gunung', 1);
  empty.stamina = 0;
  Climb.step(full, { walk: true }, 1); Climb.step(empty, { walk: true }, 1);
  assert.ok(empty.p > 0 && empty.p < full.p);
});

test('muncak: tanjakan curam lebih lambat daripada landai', () => {
  assert.ok(Climb.speedFactor(0.3) > Climb.speedFactor(0.9));
});

test('muncak: pos mengisi ulang bekal saat dilewati', () => {
  const s = Climb.newGame('bukit', 1);
  s.water = 0; s.food = 0; s.p = 0.249;
  Climb.step(s, { walk: true }, 1);
  assert.equal(s.water, 3);
  assert.equal(s.food, 2);
  assert.equal(s.postsSeen, 1);
});

test('muncak: minum dan makan memakai bekal dan memulihkan', () => {
  const s = Climb.newGame('bukit', 1);
  s.thirst = 30; s.stamina = 30;
  assert.ok(Climb.drink(s) && s.water === 2 && s.thirst === 75);
  assert.ok(Climb.eat(s) && s.food === 1 && s.stamina === 58);
  s.food = 0; assert.equal(Climb.eat(s), false);
});

test('muncak: dingin tanpa jaket menguras lebih banyak, jaket memperlambat sedikit', () => {
  const cold = Climb.newGame('puncak', 1), warm = Climb.newGame('puncak', 1);
  cold.p = warm.p = 0.95; cold.postsSeen = warm.postsSeen = 3; cold.rockCool = warm.rockCool = 99;
  assert.ok(Climb.tempAt(cold) < 12);
  warm.jacket = true;
  Climb.step(cold, { walk: true }, 1); Climb.step(warm, { walk: true }, 1);
  assert.ok(cold.stamina < warm.stamina);
  assert.ok(cold.p > warm.p - 1e-9 && cold.p - 0.95 > warm.p - 0.95);
});

test('muncak: batu jatuh mengenai jika tidak menghindar, aman jika menghindar tepat waktu', () => {
  const hit = Climb.newGame('bukit', 1), safe = Climb.newGame('bukit', 1);
  for (const s of [hit, safe]) { s.rock = 1.0; s.rockCool = 99; s.p = 0.3; s.postsSeen = 1; }
  let dodged = false;
  for (let i = 0; i < 90; i++) {
    if (!dodged && safe.rock < 0.6) { assert.ok(Climb.dodge(safe)); dodged = true; }
    Climb.step(hit, { walk: true }, DT); Climb.step(safe, { walk: true }, DT);
  }
  assert.equal(hit.hit, 1);
  assert.ok(hit.stamina < safe.stamina - 15);
  assert.equal(safe.hit, 0);
  assert.equal(safe.avoided, 1);
});

test('muncak: menghindar terlalu dini tidak menolong dan ada jeda ulang', () => {
  const s = Climb.newGame('bukit', 1);
  s.rock = 1.3; s.rockCool = 99; s.p = 0.3; s.postsSeen = 1;
  assert.ok(Climb.dodge(s));
  assert.equal(Climb.dodge(s), false);
  for (let i = 0; i < 80; i++) Climb.step(s, { walk: true }, DT);
  assert.equal(s.hit, 1);
});

test('muncak: tiba di puncak berhasil; kemalaman gagal', () => {
  const w = Climb.newGame('bukit', 1);
  w.p = 0.999; w.postsSeen = 3; w.rockCool = 99;
  Climb.step(w, { walk: true }, 1);
  assert.ok(w.finished && w.success && w.result.stars >= 1);
  const f = Climb.newGame('bukit', 1);
  f.min = Climb.DEADLINE_MIN - 0.01;
  Climb.step(f, {}, 1);
  assert.ok(f.finished && !f.success && f.result.stars === 0);
});

test('muncak: jam permainan berformat HH:MM', () => {
  assert.equal(Climb.clock(6 * 60), '06:00');
  assert.equal(Climb.clock(17 * 60 + 5.9), '17:05');
});

test('muncak: pemain yang main wajar bisa menyelesaikan ketiganya (bot)', () => {
  for (const m of Climb.MOUNTAINS) {
    const c = Climb.newGame(m.id, 1); let rest = false;
    for (let i = 0; i < 60 * 1200 && !c.finished; i++) {
      if (c.stamina < 25) rest = true; if (c.stamina > 90) rest = false;
      Climb.step(c, { walk: !rest, rest }, DT);
      if (c.rock > 0 && c.rock < 0.7) Climb.dodge(c);
      if (c.stamina < 45) Climb.eat(c);
      if (c.thirst < 45) Climb.drink(c);
      if (Climb.tempAt(c) < 12 && !c.jacket) Climb.toggleJacket(c);
    }
    assert.ok(c.success, m.id + ' harus bisa diselesaikan');
  }
});

// ---------------- Lari jogging ----------------
test('jogging: hanya langkah bergantian yang sah', () => {
  const s = Jog.newGame('d1000', 1);
  assert.ok(Jog.tap(s, 'L'));
  assert.equal(Jog.tap(s, 'L'), false);
  assert.equal(s.wrong, 1);
  assert.ok(Jog.tap(s, 'R'));
  assert.equal(s.steps.length, 2);
});

function runBot(s, cad, jumpWindow = true) {
  let side = 'L', tn = 0;
  for (let i = 0; i < 60 * 900 && !s.finished; i++) {
    if (s.t >= tn) { Jog.tap(s, side); side = side === 'L' ? 'R' : 'L'; tn = s.t + 1 / cad; }
    if (jumpWindow) for (const o of s.obstacles) { const dx = o.x - s.x; if (!o.hit && dx < s.v * 0.4 + 0.3 && dx > s.v * 0.32 - 0.2) Jog.jump(s); }
    if (s.stamina < 40) Jog.drink(s);
    Jog.step(s, DT);
  }
  return s;
}

test('jogging: ritme langkah lebih cepat memberi kecepatan dan detak jantung lebih tinggi', () => {
  const slow = Jog.newGame('d2000', 1), fast = Jog.newGame('d2000', 1);
  slow.obstacles = fast.obstacles = [];
  let a = 'L', b = 'L', ta = 0, tb = 0;
  for (let i = 0; i < 60 * 25; i++) {
    if (slow.t >= ta) { Jog.tap(slow, a); a = a === 'L' ? 'R' : 'L'; ta = slow.t + 1 / 2.2; }
    if (fast.t >= tb) { Jog.tap(fast, b); b = b === 'L' ? 'R' : 'L'; tb = fast.t + 1 / 3.8; }
    Jog.step(slow, DT); Jog.step(fast, DT);
  }
  assert.ok(fast.v > slow.v + 1);
  assert.ok(fast.hr > slow.hr + 10);
});

test('jogging: berhenti mengetuk membuat pelari melambat dan detak jantung turun', () => {
  const s = Jog.newGame('d2000', 1); s.obstacles = [];
  let side = 'L', tn = 0;
  for (let i = 0; i < 60 * 20; i++) { if (s.t >= tn) { Jog.tap(s, side); side = side === 'L' ? 'R' : 'L'; tn = s.t + 1 / 3.5; } Jog.step(s, DT); }
  const v1 = s.v, hr1 = s.hr;
  for (let i = 0; i < 60 * 20; i++) Jog.step(s, DT);
  assert.ok(s.v < 0.3 && s.v < v1);
  assert.ok(s.hr < hr1);
});

test('jogging: zona detak jantung 135-160 dihitung', () => {
  assert.ok(Jog.inZone(135) && Jog.inZone(160));
  assert.ok(!Jog.inZone(134) && !Jog.inZone(161));
});

test('jogging: lompat melewati rintangan; tanpa lompat tersandung', () => {
  const ok = Jog.newGame('d1000', 1), bad = Jog.newGame('d1000', 1);
  for (const s of [ok, bad]) { s.obstacles = [{ x: 20, hit: false, kind: 0 }]; s.x = 15; s.v = 3.5; s.steps = []; }
  let jumped = false, sOk = 'L', sBad = 'L', t1 = 0, t2 = 0;
  for (let i = 0; i < 60 * 3; i++) {
    if (ok.t >= t1) { Jog.tap(ok, sOk); sOk = sOk === 'L' ? 'R' : 'L'; t1 = ok.t + 0.33; }
    if (bad.t >= t2) { Jog.tap(bad, sBad); sBad = sBad === 'L' ? 'R' : 'L'; t2 = bad.t + 0.33; }
    if (!jumped && 20 - ok.x < 1.7) { Jog.jump(ok); jumped = true; }
    Jog.step(ok, DT); Jog.step(bad, DT);
  }
  assert.equal(ok.hits, 0);
  assert.equal(bad.hits, 1);
});

test('jogging: lari ritme sedang sampai garis finis dan dapat bintang', () => {
  const s = runBot(Jog.newGame('d1000', 1), 3.0);
  assert.ok(s.finished && s.success);
  assert.ok(s.result.stars >= 1 && s.result.score > 0);
  assert.ok(s.zoneSec > 0);
});

test('jogging: jarak pendek selesai lebih cepat dari jarak jauh', () => {
  const a = runBot(Jog.newGame('d500', 1), 3.2), b = runBot(Jog.newGame('d1000', 1), 3.2);
  assert.ok(a.t < b.t);
});

test('jogging: minum menambah stamina dan memakai botol', () => {
  const s = Jog.newGame('d1000', 1);
  s.stamina = 50;
  assert.ok(Jog.drink(s) && s.stamina === 70 && s.water === 1);
  s.stamina = 100; assert.equal(Jog.drink(s), false);
});

test('clamp', () => {
  assert.equal(clamp(5, 0, 3), 3); assert.equal(clamp(-1, 0, 3), 0); assert.equal(clamp(2, 0, 3), 2);
});
