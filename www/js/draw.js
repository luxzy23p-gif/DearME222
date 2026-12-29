// Penggambaran (canvas 800x400) untuk tiga permainan. Tidak mengubah keadaan permainan.
(function (root) {
  'use strict';
  const OS = root.OS;
  const { Cycle, Climb, Jog, clamp } = OS;
  const W = 800, H = 400;

  // ---------- alat bantu ----------
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  function mix(a, b, t) {
    const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
    const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
    return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function sky(c, top, bottom) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function ridge(c, scroll, base, amp, color, seed) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      const wx = x + scroll;
      c.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(wx * 0.004 + seed)) - amp * 0.5 * Math.sin(wx * 0.011 + seed * 2.3));
    }
    c.lineTo(W, H); c.fill();
  }
  function cloud(c, x, y, s, a) {
    c.fillStyle = 'rgba(255,255,255,' + a + ')';
    c.beginPath(); c.ellipse(x, y, 34 * s, 11 * s, 0, 0, 7); c.ellipse(x + 22 * s, y - 7 * s, 22 * s, 10 * s, 0, 0, 7);
    c.ellipse(x - 20 * s, y - 4 * s, 18 * s, 9 * s, 0, 0, 7); c.fill();
  }
  function clouds(c, scroll, a) {
    for (let i = 0; i < 6; i++) {
      const x = ((i * 190 - scroll * (0.05 + i * 0.01)) % 1100 + 1100) % 1100 - 150;
      cloud(c, x, 50 + (i % 3) * 32, 0.8 + (i % 2) * 0.4, a);
    }
  }
  function pine(c, x, y, s, col) {
    c.fillStyle = '#5b3a22'; c.fillRect(x - 2 * s, y - 8 * s, 4 * s, 8 * s);
    c.fillStyle = col;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x, y - (30 + i * 0) * s + i * 9 * s); c.lineTo(x - (13 - i * 2) * s, y - (8 - i * 0) * s - i * 3 * s + 0); c.lineTo(x + (13 - i * 2) * s, y - 8 * s - i * 3 * s); c.fill(); }
  }
  function round(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function limb(c, x1, y1, x2, y2, w, col) {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
  /** Titik lutut untuk dua tulang (arah tekuk ke depan, +x). */
  function ik(hx, hy, fx, fy, l1, l2, dir) {
    let dx = fx - hx, dy = fy - hy;
    let d = Math.hypot(dx, dy);
    const maxd = l1 + l2 - 0.01;
    if (d > maxd) { fx = hx + dx / d * maxd; fy = hy + dy / d * maxd; dx = fx - hx; dy = fy - hy; d = maxd; }
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const mx = hx + dx * a / d, my = hy + dy * a / d;
    return { kx: mx + (dy / d) * h * dir, ky: my - (dx / d) * h * dir, fx, fy };
  }
  function text(c, s, x, y, size, col, align, bold) {
    c.font = (bold === false ? '' : 'bold ') + size + 'px system-ui, sans-serif';
    c.textAlign = align || 'left'; c.fillStyle = col || '#fff'; c.fillText(s, x, y);
  }
  function bar(c, x, y, w, h, frac, col, label, icon) {
    c.fillStyle = 'rgba(0,0,0,.45)'; round(c, x, y, w, h, h / 2); c.fill();
    const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
    if (fw > 1) { c.fillStyle = col; round(c, x + 2, y + 2, fw, h - 4, (h - 4) / 2); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; round(c, x, y, w, h, h / 2); c.stroke();
    if (label) text(c, label, x + w / 2, y + h - 3.5, h - 5, '#fff', 'center');
    if (icon) text(c, icon, x - 4, y + h - 3, h, '#fff', 'right');
  }
  function panel(c, x, y, w, h) { c.fillStyle = 'rgba(8,20,30,.5)'; round(c, x, y, w, h, 10); c.fill(); }
  const fmtTime = (t) => { const s = Math.max(0, Math.floor(t)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function progressTrack(c, frac, markers, x, y, w, col) {
    c.fillStyle = 'rgba(0,0,0,.45)'; round(c, x, y, w, 8, 4); c.fill();
    c.fillStyle = col; round(c, x, y, Math.max(8, w * clamp(frac, 0, 1)), 8, 4); c.fill();
    for (const m of markers || []) { c.fillStyle = '#fff'; c.fillRect(x + w * m - 1, y - 2, 2, 12); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w * clamp(frac, 0, 1), y + 4, 7, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 3; c.stroke();
  }


  const V = OS.View3D, Ch = OS.Char;
  const player = () => OS.draw.player || Ch.make('m');
  const FOOT = 300;
  const statusOf = (st) => (st > 66 ? 'Segar' : st > 33 ? 'Lelah' : 'Capek');
  const statusCol = (st) => (st > 66 ? '#6ee89a' : st > 33 ? '#ffd966' : '#ff7a6a');
  const clockAt = (min) => { const m = Math.floor(min) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  // panel kiri-atas gaya contoh: jam + lokasi, status + detak jantung, tujuan
  function hudLeft(c, o) {
    panel(c, 10, 8, 196, 86);
    text(c, o.clock, 22, 40, 30, '#fff');
    text(c, o.place, 22, 58, 12, '#cfe6ff', 'left', false);
    text(c, o.status, 22, 82, 15, statusCol(o.stamina));
    text(c, '\u2764 ' + Math.round(o.hr), 112, 82, 15, o.hrCol || '#ff8a9a');
    panel(c, 10, 100, 196, 26);
    text(c, o.goal, 20, 118, 12, '#fff');
  }
  function hudRight(c, o) {
    panel(c, 596, 8, 194, 44);
    text(c, '\u{1F43E} Rik Rik', 606, 26, 12, '#ffd966');
    text(c, o.rikText, 606, 44, 12, '#fff', 'left', false);
  }
  function hudTrack(c, label, frac, marks, col) {
    const x = 250, w = 300;
    panel(c, x - 10, 8, w + 20, 40);
    text(c, label, x + w / 2, 26, 12, '#fff', 'center');
    progressTrack(c, frac, marks, x, 34, w, col);
  }
  function rikText(gap) { const g = Math.round(Math.abs(gap)); return g < 3 ? 'di samping Anda' : g + ' m di ' + (gap > 0 ? 'depan' : 'belakang'); }

  function drawPlayerFn(s, anim, gear, extra) {
    return (c, info) => {
      const ch = player();
      Ch.drawBack(c, ch, info.x, info.y, info.k / 100, Object.assign({ gear }, anim));
      if (extra) extra(c, info);
    };
  }

  // =====================================================================
  // BERSEPEDA
  // =====================================================================
  const bendOf = (z) => 6 * Math.sin(z / 140) + 3 * Math.sin(z / 53 + 1);
  function cycle(c, s, t) {
    const objs = [];
    s.obstacles.forEach((o, i) => { if (!o.hit) objs.push({ z: o.x, lat: 0, kind: i % 2 ? 'rock' : 'cone', id: i }); });
    s.bottles.forEach((b, i) => { if (!b.taken) objs.push({ z: b.x, lat: 0, kind: 'bottle', id: i }); });
    for (let m = 250; m < s.len; m += 250) objs.push({ z: m, lat: 3.2, kind: 'sign', label: m + ' m', id: m });
    objs.push({ z: s.len, lat: 0, kind: 'arch', label: 'FINISH', col: '#d63a3a', half: 2.6, id: 1 });
    const rikX = Math.min(s.len, s.t * 6.6);
    objs.push({ z: rikX, lat: 1.0, kind: 'npc', id: 1, gear: 'cycle', label: 'Rik Rik' });
    const sc = {
      pz: s.x, hOf: (z) => Cycle.heightAt(z), curveOf: bendOf, roadHalf: 2.3, maxZ: 150, t, playerZ: 4.5, footY: FOOT,
      sky: ['#5aa9f0', '#dff2ff'], far: ['#9ec4d6', '#7fb596'], grass: ['#62b050', '#59a548'], path: ['#6e727c', '#737781'],
      edge: '#e3dccb', stripe: 6, centerLine: true, sideStep: 6,
      side: (za, q) => {
        const o = [];
        if (V.hash(q * 3.1) < 0.8) o.push({ kind: 'pine', lat: -(6 + V.hash(q) * 6), dz: V.hash(q + 5) * 3, id: q });
        if (V.hash(q * 5.7) < 0.8) o.push({ kind: 'pine', lat: 6 + V.hash(q + 9) * 6, dz: V.hash(q + 3) * 3, id: q + 400 });
        return o;
      },
      objects: objs,
      drawPlayer: drawPlayerFn(s, { ph: s.x * 1.1, lift: s.y * 100, moving: s.v > 0.4 }, 'cycle'),
    };
    V.render(c, sc);
    // garis kecepatan
    if (s.v > 11) { c.strokeStyle = 'rgba(255,255,255,' + clamp((s.v - 11) / 16, 0, 0.45) + ')'; c.lineWidth = 2; for (let i = 0; i < 10; i++) { const a = V.hash(i + Math.floor(t * 14)) * Math.PI * 2, r1 = 200 + V.hash(i) * 40; c.beginPath(); c.moveTo(400 + Math.cos(a) * r1, 190 + Math.sin(a) * r1 * 0.6); c.lineTo(400 + Math.cos(a) * (r1 + 60), 190 + Math.sin(a) * (r1 + 60) * 0.6); c.stroke(); } }
    const hr = 70 + (s.v / 19) * 60 + (100 - s.stamina) * 0.3;
    hudLeft(c, { clock: clockAt(13 * 60 + 22 + s.t / 6), place: 'Jalur Perbukitan', status: statusOf(s.stamina), stamina: s.stamina, hr, goal: 'Menuju Finish ' + Math.max(0, Math.round(s.len - s.x)) + ' m' });
    hudTrack(c, Math.round(s.x) + ' / ' + s.len + ' m', s.x / s.len, null, '#2d9cdb');
    hudRight(c, { rikText: rikText(rikX - s.x) });
    panel(c, 596, 58, 194, 54);
    text(c, Math.round(s.v * 3.6) + '', 608, 96, 34, '#fff');
    text(c, 'km/jam', 608 + (s.v * 3.6 >= 10 ? 52 : 28), 96, 12, '#cfe', 'left', false);
    text(c, 'Gigi ' + s.gear, 740, 80, 15, '#ffd966', 'center');
    text(c, '\u{1F4A7} ' + s.water, 740, 100, 13, '#bfe3ff', 'center');
    bar(c, 14, 134, 150, 13, s.stamina / 100, s.stamina > 30 ? '#4cd964' : '#ff5a4d', 'Tenaga');
  }

  // =====================================================================
  // MUNCAK
  // =====================================================================
  function skyColors(min) {
    const h = min / 60;
    const keys = [[5, '#26335f', '#f2a27a'], [7, '#6fb4ff', '#ffe2b8'], [11, '#5aa9f5', '#d8f0ff'], [15.5, '#5aa9f5', '#ffe9c4'], [17.5, '#d4673a', '#ffb066'], [19, '#1d2349', '#5a3a63']];
    let a = keys[0], b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) if (h >= keys[i][0] && h <= keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; }
    const t = clamp((h - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1);
    return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
  }

  function drawHiker(c, s, t, gx, gy, slopeAng) {
    c.save(); c.translate(gx, gy); c.rotate(slopeAng * 0.35);
    const ph = s.moving ? s.p * s.mountain.walkSec * 6 : 0;
    const resting = !s.moving;
    const hip = { x: 0, y: -26 };
    const body = s.jacket ? '#e8553d' : '#3d8bd9';
    for (let k = 0; k < 2; k++) {
      const a = ph + k * Math.PI;
      const fx = Math.sin(a) * 11, fy = -Math.max(0, Math.cos(a)) * 7;
      const f = ik(hip.x, hip.y, fx, fy, 14, 13, 1);
      limb(c, hip.x, hip.y, f.kx, f.ky, 5, k ? '#4a3a2c' : '#3b2f24'); limb(c, f.kx, f.ky, f.fx, f.fy, 4.5, k ? '#4a3a2c' : '#3b2f24');
      c.fillStyle = '#222'; c.fillRect(f.fx - 2, f.fy - 2, 8, 4);
    }
    const lean = resting ? 0 : 6;
    limb(c, hip.x, hip.y, hip.x + lean, -46, 9, body);
    c.fillStyle = '#c5612b'; round(c, hip.x + lean - 13, -48, 10, 22, 4); c.fill(); // ransel
    c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(hip.x + lean + 3, -53, 5.5, 0, 7); c.fill();
    c.fillStyle = '#d63a3a'; c.beginPath(); c.arc(hip.x + lean + 3, -55, 6.2, Math.PI, 0); c.fill(); c.fillRect(hip.x + lean + 3, -56, 8, 2);
    const sw = Math.sin(ph) * 5;
    limb(c, hip.x + lean, -44, hip.x + lean + 10 + sw, -30, 3.5, '#e3a02c');
    limb(c, hip.x + lean + 10 + sw, -30, hip.x + lean + 16 + sw, 0, 2.5, '#8b6b3a'); // tongkat
    c.restore();
  }


  function climb(c, s, t) {
    const m = s.mountain, Lm = m.walkSec * 3, N = s.cum.length - 1;
    const pz = s.p * Lm;
    const hOf = (z) => { const f = clamp(z / Lm, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)); return 0.3 * Lm * (s.cum[i] + (s.cum[i + 1] - s.cum[i]) * (f - i)) / N + Math.max(0, z - Lm) * 0.05; };
    const altF = Climb.altAt(s, s.p) / m.gain;
    const [top, bot] = skyColors(s.min);
    const h = s.min / 60;
    const sunT = clamp((h - 5.5) / 13, 0, 1);
    const grassA = mix('#56a850', '#8e9298', clamp(altF * 1.5, 0, 1)), grassB = mix('#4d9d49', '#868a91', clamp(altF * 1.5, 0, 1));
    const objs = [];
    Climb.POSTS.forEach((q, k) => objs.push({ z: q * Lm, lat: 2.6, kind: 'post', label: 'Pos ' + (k + 1), id: k }));
    objs.push({ z: Lm, lat: 1.8, kind: 'flag', id: 1 });
    [0.1, 0.32, 0.58, 0.81].forEach((q, i) => objs.push({ z: q * Lm, lat: (i % 2 ? 1.5 : -1.5), kind: 'npc', still: true, gear: 'hike', id: i + 2 }));
    const rikP = Math.min(1, s.t / (m.walkSec * 1.3));
    objs.push({ z: rikP * Lm, lat: 0.9, kind: 'npc', id: 1, gear: 'hike', label: 'Rik Rik', still: !s.moving });
    const sc = {
      pz, hOf, curveOf: (z) => 5 * Math.sin(z / 45) + 2.5 * Math.sin(z / 19 + 2), roadHalf: 1.25, maxZ: 90, t, playerZ: 4.5, footY: FOOT,
      sky: [top, bot], far: [mix('#8fa7c4', top, 0.25), mix('#6f8f9a', bot, 0.2)], grass: [grassA, grassB], path: ['#cdac78', '#c6a673'],
      edge: '#8a6a45', stripe: 5, sideStep: 5,
      sun: { x: 60 + sunT * 680, y: 150 - Math.sin(sunT * Math.PI) * 110, col: h < 17.5 ? '#fff3b0' : '#ffd08a' },
      side: (za, q) => {
        const f = za / Lm, o = [];
        const kind = (f > 0.62 && V.hash(q * 1.7) < 0.7) ? 'bare' : (f < 0.8 ? 'pine' : null);
        if (kind && V.hash(q * 3.3) < 0.8) o.push({ kind, lat: -(4.2 + V.hash(q) * 5), dz: V.hash(q + 5) * 2, id: q });
        if (kind && V.hash(q * 6.1) < 0.8) o.push({ kind, lat: 4.2 + V.hash(q + 9) * 5, dz: V.hash(q + 3) * 2, id: q + 400 });
        return o;
      },
      objects: objs,
      drawPlayer: drawPlayerFn(s, { ph: pz * 3.4, moving: s.moving }, 'hike', (c2, info) => {
        if (s.dodge > 0) { c2.fillStyle = 'rgba(120,200,255,.25)'; c2.beginPath(); c2.arc(info.x, info.y - 80, 70, 0, 7); c2.fill(); }
      }),
    };
    V.render(c, sc);
    // salju di dekat puncak
    if (altF > 0.75) { c.fillStyle = 'rgba(255,255,255,' + clamp((altF - 0.75) * 2.2, 0, 0.5) + ')'; c.fillRect(0, 0, W, H); }
    // batu jatuh
    if (s.rock > 0) {
      const f = 1 - s.rock / 1.4, hx = 400;
      const ry = -40 + (FOOT - 70 + 40) * f * f, rr = 12 + 22 * f * f;
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(hx, FOOT + 2, 14 + 30 * f, 5 + 5 * f, 0, 0, 7); c.fill();
      c.fillStyle = '#7b7b84'; c.beginPath(); c.arc(hx, ry, rr, 0, 7); c.fill(); c.fillStyle = '#9b9ba5'; c.beginPath(); c.arc(hx - rr * 0.3, ry - rr * 0.3, rr * 0.45, 0, 7); c.fill();
      if (Math.floor(t * 8) % 2 === 0) { c.fillStyle = '#ffcc33'; c.beginPath(); c.moveTo(400, 150); c.lineTo(378, 190); c.lineTo(422, 190); c.fill(); text(c, '!', 400, 186, 24, '#222', 'center'); }
    }
    if (s.fog > 0) { const a = clamp(Math.min(s.fog, 3) / 3, 0, 1) * 0.55; c.fillStyle = 'rgba(235,240,245,' + a + ')'; c.fillRect(0, 0, W, H); }
    if (h > 16.5) { c.fillStyle = 'rgba(20,20,60,' + clamp((h - 16.5) * 0.35, 0, 0.5) + ')'; c.fillRect(0, 0, W, H); }
    if (s.stumble > 0) { c.fillStyle = 'rgba(255,60,40,' + clamp(s.stumble * 0.25, 0, 0.3) + ')'; c.fillRect(0, 0, W, H); }
    climbHud(c, s, t, rikP * Lm - pz, Lm);
  }

  function climbHud(c, s, t, rikGap, Lm) {
    const steep = Climb.steepAt(s.p);
    const hr = 78 + (s.moving ? steep * 45 : 0) + (100 - s.stamina) * 0.45;
    hudLeft(c, { clock: Climb.clock(s.min), place: s.mountain.name, status: statusOf(s.stamina), stamina: s.stamina, hr, goal: 'Menuju Puncak ' + Math.max(0, Math.round((1 - s.p) * Lm)) + ' m' });
    hudTrack(c, s.mountain.name + '  ' + Math.round(s.p * 100) + '%', s.p, Climb.POSTS, '#8ad24a');
    hudRight(c, { rikText: rikText(rikGap) });
    panel(c, 596, 58, 194, 56);
    text(c, Math.round(Climb.altAt(s, s.p)) + ' m', 606, 80, 16, '#ffd966');
    text(c, Math.round(Climb.tempAt(s)) + '\u00B0C', 690, 80, 14, Climb.tempAt(s) < 12 ? '#9fd4ff' : '#fff');
    text(c, '\u{1F4A7}' + s.water + '  \u{1F36B}' + s.food, 606, 104, 13, '#fff');
    text(c, s.jacket ? '\u{1F9E5} jaket' : '', 700, 104, 12, '#ffb199');
    bar(c, 14, 134, 110, 12, s.stamina / 100, s.stamina > 30 ? '#4cd964' : '#ff5a4d', 'Tenaga');
    bar(c, 132, 134, 100, 12, s.thirst / 100, s.thirst > 25 ? '#4fb3ff' : '#ff8a4d', 'Haus');
    const left = Climb.DEADLINE_MIN - s.min;
    if (left < 180 && left > 0) text(c, 'Hari mulai gelap! Segera ke puncak', 400, 138, 14, '#ffcc66', 'center');
    if (s.postMsg > 0) text(c, 'Pos! Bekal diisi ulang', 400, 94, 16, '#b6ff9a', 'center');
    if (s.stumble > 0) text(c, 'Tersandung!', 400, 72, 18, '#ff8a7a', 'center');
    if (s.rock > 0) text(c, 'BATU! Tekan HINDAR', 400, 116, 18, '#ffe066', 'center');
  }

  // =====================================================================
  // JOGGING
  // =====================================================================
  function jog(c, s, t) {
    const objs = [];
    s.obstacles.forEach((o, i) => { if (!o.hit) objs.push({ z: o.x, lat: 0, kind: ['cone', 'rock', 'puddle'][o.kind % 3], id: i }); });
    for (let m = 250; m < s.len; m += 250) objs.push({ z: m, lat: 3.4, kind: 'sign', label: m + ' m', id: m });
    for (let m = 120; m < s.len; m += 260) objs.push({ z: m, lat: -3.6, kind: 'bench', id: m });
    objs.push({ z: s.len, lat: 0, kind: 'arch', label: 'FINISH', col: '#d6457a', half: 2.8, id: 1 });
    const rikX = Math.min(s.len, s.t * 3.3);
    objs.push({ z: rikX, lat: 1.1, kind: 'npc', id: 1, gear: 'jog', label: 'Rik Rik' });
    const sc = {
      pz: s.x, hOf: (z) => 1.2 * Math.sin(z / 60), curveOf: (z) => 4 * Math.sin(z / 80) + 2 * Math.sin(z / 31 + 1), roadHalf: 2.4, maxZ: 110, t, playerZ: 4.5, footY: FOOT,
      sky: ['#9fd0f5', '#ffeaf3'], far: ['#d3b4cc', '#c39cb8'], grass: ['#86c46c', '#7dbb65'], path: ['#bdb6a9', '#c3bcae'],
      edge: '#8a8478', stripe: 3, sideStep: 5,
      side: (za, q) => {
        const o = [];
        if (V.hash(q * 3.1) < 0.9) o.push({ kind: 'sakura', lat: -(5 + V.hash(q) * 5), dz: V.hash(q + 5) * 2, id: q });
        if (V.hash(q * 5.7) < 0.9) o.push({ kind: 'sakura', lat: 5 + V.hash(q + 9) * 5, dz: V.hash(q + 3) * 2, id: q + 400 });
        if (q % 2 === 0) { o.push({ kind: 'lantern', lat: -3.2, id: q }); o.push({ kind: 'lantern', lat: 3.2, id: q + 1 }); }
        return o;
      },
      petals: true,
      objects: objs,
      drawPlayer: drawPlayerFn(s, { ph: s.x * 2.3, lift: s.y * 100, moving: s.v > 0.3 }, 'jog'),
    };
    V.render(c, sc);
    hudLeft(c, { clock: clockAt(7 * 60 + s.t / 6), place: 'Taman Sakura', status: statusOf(s.stamina), stamina: s.stamina, hr: s.hr, hrCol: Jog.inZone(s.hr) ? '#5be37d' : (s.hr > Jog.ZONE_HI ? '#ff6a5a' : '#ffd966'), goal: 'Menuju Finish ' + Math.max(0, Math.round(s.len - s.x)) + ' m' });
    hudTrack(c, Math.round(s.x) + ' / ' + s.len + ' m', s.x / s.len, null, '#f28c28');
    hudRight(c, { rikText: rikText(rikX - s.x) });
    // zona detak jantung
    panel(c, 596, 58, 194, 62);
    const gx = 606, gw = 174, gy = 70, lo = 80, hi = 200, px = (v) => gx + (clamp(v, lo, hi) - lo) / (hi - lo) * gw;
    c.fillStyle = 'rgba(255,255,255,.18)'; round(c, gx, gy, gw, 10, 5); c.fill();
    c.fillStyle = 'rgba(80,220,120,.7)'; c.fillRect(px(Jog.ZONE_LO), gy, px(Jog.ZONE_HI) - px(Jog.ZONE_LO), 10);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(px(s.hr), gy + 13); c.lineTo(px(s.hr) - 5, gy + 20); c.lineTo(px(s.hr) + 5, gy + 20); c.fill();
    text(c, 'Zona hijau 135-160', gx, gy + 34, 10, '#b6ffc8', 'left', false);
    text(c, (s.v * 3.6).toFixed(1) + ' km/jam   \u{1F4A7}' + s.water, gx, gy + 50, 11, '#fff', 'left', false);
    bar(c, 14, 134, 130, 13, s.stamina / 100, s.stamina > 30 ? '#4cd964' : '#ff5a4d', 'Tenaga');
    const nxt = s.lastSide === 'L' ? 'KANAN' : 'KIRI';
    if (s.t < 25 || s.cadence < 1) text(c, 'Ketuk bergantian: ' + (s.lastSide ? nxt : 'KIRI') + ' dulu', 400, 120, 16, '#fff', 'center');
    if (s.stumble > 0) text(c, 'Tersandung!', 400, 145, 18, '#ff8a7a', 'center');
  }

  OS.draw = { cycle, climb, jog, W, H, fmtTime, player: null };
})(typeof window !== 'undefined' ? window : globalThis);
