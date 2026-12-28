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

  // =====================================================================
  // BERSEPEDA
  // =====================================================================
  const SX = 12, SY = 4, PX = 170, BASE = 300;
  function cycleGroundY(s, wx) { return BASE - (Cycle.heightAt(wx) - Cycle.heightAt(s.x)) * SY - (s.y > 0 ? 0 : 0); }

  function drawBike(c, s, t) {
    const gy = cycleGroundY(s, s.x);
    const ang = Math.atan2(cycleGroundY(s, s.x + 1.2) - cycleGroundY(s, s.x - 1.2), 2.4 * SX);
    c.save(); c.translate(PX, gy - 13 - s.y * 18); c.rotate(ang);
    const wheel = (wx) => {
      c.strokeStyle = '#1b1b1b'; c.lineWidth = 3.2; c.beginPath(); c.arc(wx, 0, 13, 0, 7); c.stroke();
      c.strokeStyle = '#9aa'; c.lineWidth = 1;
      for (let i = 0; i < 6; i++) { const a = s.x * 0.95 + i * Math.PI / 3; c.beginPath(); c.moveTo(wx, 0); c.lineTo(wx + Math.cos(a) * 12, Math.sin(a) * 12); c.stroke(); }
    };
    wheel(-19); wheel(19);
    const col = '#e23b3b';
    limb(c, -19, 0, -8, -20, 3, col); limb(c, -8, -20, 14, -22, 3, col); limb(c, -19, 0, 0, 3, 3, col);
    limb(c, 0, 3, -8, -20, 3, col); limb(c, 14, -22, 19, 0, 3, col); limb(c, 14, -22, 12, -28, 3, '#333');
    const ph = s.x * 2.2;
    const hip = { x: -8, y: -24 };
    for (let k = 0; k < 2; k++) {
      const a = ph + k * Math.PI;
      const f = ik(hip.x, hip.y, Math.cos(a) * 9, 3 + Math.sin(a) * 9, 17, 17, 1);
      limb(c, hip.x, hip.y, f.kx, f.ky, 5, k ? '#2c3e66' : '#22305a'); limb(c, f.kx, f.ky, f.fx, f.fy, 4.5, k ? '#2c3e66' : '#22305a');
      c.fillStyle = '#111'; c.fillRect(f.fx - 2, f.fy - 1, 7, 3);
    }
    limb(c, hip.x, hip.y, 4, -43, 7, '#f2b134');
    limb(c, 4, -42, 13, -26, 4, '#e3a02c');
    c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(8, -50, 5.5, 0, 7); c.fill();
    c.fillStyle = '#2a6bd6'; c.beginPath(); c.arc(8, -52, 6.4, Math.PI, 0); c.fill();
    c.restore();
  }

  function cycle(c, s, t) {
    const scroll = s.x * SX;
    sky(c, '#7fc8ff', '#dff3ff');
    c.fillStyle = '#ffe9a6'; c.beginPath(); c.arc(660, 70, 28, 0, 7); c.fill();
    clouds(c, scroll, 0.85);
    ridge(c, scroll * 0.08, 250, 70, '#a9c8d8', 1.2);
    ridge(c, scroll * 0.18, 285, 50, '#7fae9a', 3.1);
    // tanah
    c.beginPath(); c.moveTo(0, H);
    for (let sx = 0; sx <= W + 6; sx += 6) c.lineTo(sx, cycleGroundY(s, s.x + (sx - PX) / SX));
    c.lineTo(W, H); c.closePath(); c.fillStyle = '#4f9a47'; c.fill();
    // pohon & tiang kilometer
    const x0 = Math.floor(s.x - PX / SX - 4), x1 = Math.ceil(s.x + (W - PX) / SX + 4);
    for (let wx = x0 - (x0 % 13); wx < x1; wx += 13) {
      const j = hash(wx);
      if (j < 0.55) continue;
      const sx = PX + (wx + j * 6 - s.x) * SX;
      const gy = cycleGroundY(s, wx + j * 6) - 6;
      pine(c, sx, gy - 4, 0.9 + j * 0.5, j > 0.8 ? '#2f7a3a' : '#2a6a34');
    }
    // jalan
    c.beginPath();
    for (let sx = -6; sx <= W + 6; sx += 6) { const y = cycleGroundY(s, s.x + (sx - PX) / SX); sx < 0 ? c.moveTo(sx, y) : c.lineTo(sx, y); }
    c.strokeStyle = '#4a4a52'; c.lineWidth = 12; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = '#7a7a84'; c.lineWidth = 2; c.stroke();
    // kilometer & garis start/finish
    for (let m = Math.ceil(x0 / 100) * 100; m < x1; m += 100) {
      if (m <= 0 || m >= s.len) continue;
      const sx = PX + (m - s.x) * SX, gy = cycleGroundY(s, m);
      c.fillStyle = '#fff'; c.fillRect(sx - 1, gy - 26, 2, 22); c.fillStyle = '#fff'; round(c, sx - 14, gy - 40, 28, 14, 4); c.fill();
      text(c, m + 'm', sx, gy - 29, 10, '#222', 'center');
    }
    for (const [wx, lab, col] of [[0, 'START', '#2d9cdb'], [s.len, 'FINISH', '#e23b3b']]) {
      const sx = PX + (wx - s.x) * SX;
      if (sx < -60 || sx > W + 60) continue;
      const gy = cycleGroundY(s, wx);
      c.fillStyle = '#444'; c.fillRect(sx - 40, gy - 70, 4, 70); c.fillRect(sx + 36, gy - 70, 4, 70);
      c.fillStyle = col; c.fillRect(sx - 40, gy - 74, 80, 18); text(c, lab, sx, gy - 60, 13, '#fff', 'center');
    }
    for (const o of s.obstacles) {
      if (o.hit && PX + (o.x - s.x) * SX < -20) continue;
      const sx = PX + (o.x - s.x) * SX; if (sx < -20 || sx > W + 20) continue;
      const gy = cycleGroundY(s, o.x);
      c.fillStyle = '#6d6d75'; c.beginPath(); c.moveTo(sx - 10, gy - 4); c.lineTo(sx - 5, gy - 17); c.lineTo(sx + 4, gy - 19); c.lineTo(sx + 11, gy - 4); c.fill();
      c.fillStyle = '#8b8b94'; c.beginPath(); c.moveTo(sx - 5, gy - 17); c.lineTo(sx + 4, gy - 19); c.lineTo(sx, gy - 10); c.fill();
    }
    for (const b of s.bottles) {
      if (b.taken) continue;
      const sx = PX + (b.x - s.x) * SX; if (sx < -20 || sx > W + 20) continue;
      const gy = cycleGroundY(s, b.x) - 30 + Math.sin(t * 4 + b.x) * 3;
      c.fillStyle = '#4fb3ff'; round(c, sx - 5, gy - 12, 10, 22, 4); c.fill(); c.fillStyle = '#fff'; c.fillRect(sx - 3, gy - 16, 6, 5);
      c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(sx - 3, gy - 7, 2, 10);
    }
    drawBike(c, s, t);
    if (s.v > 10) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const y = 120 + hash(i + Math.floor(t * 8)) * 170, x = 60 + hash(i * 3 + Math.floor(t * 8)) * 500; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + s.v * 2, y); c.stroke(); } }
    cycleHud(c, s, t);
  }

  function cycleHud(c, s, t) {
    panel(c, 10, 8, 250, 62);
    text(c, Math.round(s.v * 3.6) + '', 22, 50, 38, '#fff');
    text(c, 'km/jam', 22 + (s.v * 3.6 >= 10 ? 52 : 28), 50, 12, '#cfe', 'left', false);
    text(c, 'Gigi ' + s.gear, 150, 28, 16, '#ffd966');
    text(c, 'Waktu ' + fmtTime(s.t), 150, 48, 13, '#fff');
    text(c, '\u{1F4A7} ' + s.water, 150, 65, 12, '#bfe3ff');
    bar(c, 24, 76, 190, 14, s.stamina / 100, s.stamina > 30 ? '#4cd964' : '#ff5a4d', 'Tenaga');
    // profil rute + posisi
    const x = 280, w = 330, y = 14;
    panel(c, x - 10, 8, w + 20, 40);
    text(c, Math.round(s.x) + ' / ' + s.len + ' m', x + w / 2, 26, 12, '#fff', 'center');
    progressTrack(c, s.x / s.len, null, x, 34, w, '#2d9cdb');
  }

  // =====================================================================
  // MUNCAK
  // =====================================================================
  const trailCache = {};
  function trail(s) {
    const key = s.mountain.id;
    if (trailCache[key]) return trailCache[key];
    const N = 400, X = [0], Y = [0];
    const L = 2600;
    for (let i = 1; i <= N; i++) {
      const p = (i - 0.5) / N, dx = L / N;
      const steep = Climb.steepAt(p);
      X.push(X[i - 1] + dx); Y.push(Y[i - 1] - dx * (0.18 + steep * 0.62));
    }
    return (trailCache[key] = { X, Y, N });
  }
  function trailPos(tr, p) {
    p = clamp(p, 0, 1); const f = p * tr.N, i = Math.min(tr.N - 1, Math.floor(f));
    return { x: tr.X[i] + (tr.X[i + 1] - tr.X[i]) * (f - i), y: tr.Y[i] + (tr.Y[i + 1] - tr.Y[i]) * (f - i) };
  }
  function trailYAtX(tr, x) {
    if (x <= 0) return tr.Y[0] + (x) * 0.0;
    if (x >= tr.X[tr.N]) return tr.Y[tr.N];
    const i = Math.min(tr.N - 1, Math.floor(x / (tr.X[1])));
    return tr.Y[i] + (tr.Y[i + 1] - tr.Y[i]) * ((x - tr.X[i]) / (tr.X[i + 1] - tr.X[i]));
  }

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
    const tr = trail(s);
    const pos = trailPos(tr, s.p);
    const camX = pos.x - 300, camY = pos.y - 230; // hiker di (300, 230)... lalu +offset ground
    const [top, bot] = skyColors(s.min);
    sky(c, top, bot);
    const h = s.min / 60;
    // matahari / bulan
    const sunT = clamp((h - 5.5) / 13, 0, 1);
    const sx = 60 + sunT * 680, sy = 330 - Math.sin(sunT * Math.PI) * 280;
    c.fillStyle = h < 17.5 ? '#fff3b0' : '#ffd08a'; c.beginPath(); c.arc(sx, sy, 24, 0, 7); c.fill();
    clouds(c, camX, 0.7);
    // gunung jauh (ikut kemajuan sedikit)
    const prog = s.p;
    ridge(c, camX * 0.05, 270 + prog * 60, 110, '#8fa7c4', 0.7);
    ridge(c, camX * 0.12, 310 + prog * 50, 80, '#6f8f9a', 2.4);
    // tanah jalur
    c.beginPath(); c.moveTo(0, H);
    for (let px = 0; px <= W + 8; px += 8) c.lineTo(px, trailYAtX(tr, camX + px) - camY);
    c.lineTo(W, H); c.closePath();
    const altF = Climb.altAt(s, s.p) / s.mountain.gain;
    c.fillStyle = mix('#4a9a49', '#8a8f96', clamp(altF * 1.4, 0, 1)); c.fill();
    // pohon / batu menurut ketinggian
    for (let i = 0; i < 90; i++) {
      const wx = i * 29 + hash(i) * 20; const rel = wx - camX;
      if (rel < -30 || rel > W + 30) continue;
      const wy = trailYAtX(tr, wx) - camY;
      const frac = wx / tr.X[tr.N];
      if (hash(i * 7) < 0.15 + frac * 0.4 && frac > 0.55) { c.fillStyle = '#9aa0a8'; c.beginPath(); c.moveTo(rel - 8, wy + 8); c.lineTo(rel - 3, wy - 6); c.lineTo(rel + 7, wy - 4); c.lineTo(rel + 10, wy + 8); c.fill(); continue; }
      if (frac < 0.75) pine(c, rel, wy + 12, 0.9 + hash(i * 3) * 0.7, frac < 0.45 ? '#2f7a3a' : '#3b6a52');
    }
    // salju di dekat puncak
    if (altF > 0.7) { c.fillStyle = 'rgba(255,255,255,.75)'; for (let px = 0; px < W; px += 8) { const wy = trailYAtX(tr, camX + px) - camY; if (camX + px > tr.X[tr.N] * 0.8) c.fillRect(px, wy, 8, 6); } }
    // jalur
    c.beginPath();
    for (let px = -8; px <= W + 8; px += 8) { const y = trailYAtX(tr, camX + px) - camY; px < 0 ? c.moveTo(px, y) : c.lineTo(px, y); }
    c.strokeStyle = '#c9a874'; c.lineWidth = 7; c.lineJoin = 'round'; c.stroke();
    // pos
    for (let k = 0; k < Climb.POSTS.length; k++) {
      const pp = trailPos(tr, Climb.POSTS[k]); const rx = pp.x - camX, ry = pp.y - camY;
      if (rx < -60 || rx > W + 60) continue;
      c.fillStyle = '#7a4a2a'; c.fillRect(rx - 16, ry - 28, 32, 22); c.fillStyle = '#b5532e'; c.beginPath(); c.moveTo(rx - 20, ry - 28); c.lineTo(rx, ry - 44); c.lineTo(rx + 20, ry - 28); c.fill();
      c.fillStyle = '#ffe9a6'; c.fillRect(rx - 4, ry - 22, 8, 10);
      text(c, 'Pos ' + (k + 1), rx, ry - 50, 12, '#fff', 'center');
    }
    // puncak
    const top0 = trailPos(tr, 1); const tx = top0.x - camX, ty = top0.y - camY;
    if (tx > -40 && tx < W + 40) { c.fillStyle = '#ddd'; c.fillRect(tx - 1.5, ty - 50, 3, 50); c.fillStyle = '#e23b3b'; c.beginPath(); c.moveTo(tx + 1, ty - 50); c.lineTo(tx + 30, ty - 42); c.lineTo(tx + 1, ty - 34); c.fill(); text(c, 'PUNCAK', tx, ty - 58, 13, '#fff', 'center'); }
    // pendaki
    const ahead = trailPos(tr, Math.min(1, s.p + 0.004)), behind = trailPos(tr, Math.max(0, s.p - 0.004));
    const ang = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const hx = 300, hy = pos.y - camY;
    // batu jatuh
    if (s.rock > 0) {
      const f = 1 - s.rock / 1.4;
      const ry = -40 + (hy - 18 + 40) * f * f;
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(hx + 6, hy + 2, 18 * f + 4, 4, 0, 0, 7); c.fill();
      c.fillStyle = '#7b7b84'; c.beginPath(); c.arc(hx + 6, ry, 11, 0, 7); c.fill(); c.fillStyle = '#9b9ba5'; c.beginPath(); c.arc(hx + 3, ry - 3, 5, 0, 7); c.fill();
      if (Math.floor(t * 8) % 2 === 0) { c.fillStyle = '#ffcc33'; c.beginPath(); c.moveTo(hx + 6, hy - 112); c.lineTo(hx - 12, hy - 80); c.lineTo(hx + 24, hy - 80); c.fill(); text(c, '!', hx + 6, hy - 84, 22, '#222', 'center'); }
    }
    if (s.dodge > 0) { c.fillStyle = 'rgba(120,200,255,.25)'; c.beginPath(); c.arc(hx, hy - 28, 40, 0, 7); c.fill(); }
    drawHiker(c, s, t, hx, hy, ang);
    // kabut
    if (s.fog > 0) { const a = clamp(Math.min(s.fog, 3) / 3, 0, 1) * 0.55; c.fillStyle = 'rgba(235,240,245,' + a + ')'; c.fillRect(0, 0, W, H); }
    // malam / senja
    if (h > 16.5) { c.fillStyle = 'rgba(20,20,60,' + clamp((h - 16.5) * 0.35, 0, 0.5) + ')'; c.fillRect(0, 0, W, H); }
    if (s.stumble > 0) { c.fillStyle = 'rgba(255,60,40,' + clamp(s.stumble * 0.25, 0, 0.3) + ')'; c.fillRect(0, 0, W, H); }
    climbHud(c, s, t);
  }

  function climbHud(c, s, t) {
    panel(c, 10, 8, 262, 78);
    text(c, Climb.clock(s.min), 22, 40, 30, '#fff');
    text(c, Math.round(Climb.altAt(s, s.p)) + ' m', 118, 30, 16, '#ffd966');
    text(c, Math.round(Climb.tempAt(s)) + '\u00B0C', 118, 48, 14, Climb.tempAt(s) < 12 ? '#9fd4ff' : '#fff');
    text(c, '\u{1F4A7}' + s.water + '  \u{1F36B}' + s.food, 188, 30, 13, '#fff');
    text(c, s.jacket ? '\u{1F9E5} jaket' : '', 188, 48, 12, '#ffb199');
    bar(c, 24, 56, 118, 12, s.stamina / 100, s.stamina > 30 ? '#4cd964' : '#ff5a4d', 'Tenaga');
    bar(c, 152, 56, 108, 12, s.thirst / 100, s.thirst > 25 ? '#4fb3ff' : '#ff8a4d', 'Haus');
    const x = 290, w = 310;
    panel(c, x - 10, 8, w + 20, 40);
    text(c, s.mountain.name + '  ' + Math.round(s.p * 100) + '%', x + w / 2, 26, 12, '#fff', 'center');
    progressTrack(c, s.p, Climb.POSTS, x, 34, w, '#8ad24a');
    const left = Climb.DEADLINE_MIN - s.min;
    if (left < 180 && left > 0) text(c, 'Hari mulai gelap! Segera ke puncak', 560, 70, 14, '#ffcc66', 'center');
    if (s.postMsg > 0) text(c, 'Pos! Bekal diisi ulang', 560, 86, 16, '#b6ff9a', 'center');
    if (s.stumble > 0) text(c, 'Tersandung!', 560, 124, 18, '#ff8a7a', 'center');
    if (s.rock > 0) text(c, 'BATU! Tekan HINDAR', 560, 104, 18, '#ffe066', 'center');
  }

  // =====================================================================
  // JOGGING
  // =====================================================================
  const JX = 40, JPX = 260, JGY = 236;
  function drawRunner(c, s, t) {
    const ph = s.x * 2.7;
    const gy = JGY - s.y * 22;
    c.save(); c.translate(JPX, gy);
    const lean = clamp(s.v * 1.6, 0, 9);
    const hip = { x: 0, y: -30 };
    for (let k = 0; k < 2; k++) {
      const a = ph + k * Math.PI;
      const fx = Math.sin(a) * 17 - 2, fy = s.y > 0.05 ? -10 - k * 6 : -Math.max(0, Math.cos(a)) * 13;
      const f = ik(hip.x, hip.y, fx, fy, 16, 15, 1);
      limb(c, hip.x, hip.y, f.kx, f.ky, 6, k ? '#3a3f55' : '#2b2f44'); limb(c, f.kx, f.ky, f.fx, f.fy, 5, k ? '#3a3f55' : '#2b2f44');
      c.fillStyle = '#fff'; c.fillRect(f.fx - 2, f.fy - 3, 9, 4);
    }
    limb(c, hip.x, hip.y, hip.x + lean, -52, 10, '#f28c28');
    c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(hip.x + lean + 3, -60, 6.4, 0, 7); c.fill();
    c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(hip.x + lean + 3, -62, 6.6, Math.PI * 0.95, Math.PI * 2.1); c.fill();
    for (let k = 0; k < 2; k++) {
      const a = ph + Math.PI * (k + 1);
      const ex = hip.x + lean + 4 + Math.sin(a) * 10, ey = -34 + Math.cos(a) * 2;
      limb(c, hip.x + lean + 1, -48, ex, ey, 4, k ? '#f0a95c' : '#e3a02c');
    }
    c.restore();
  }

  function jog(c, s, t) {
    const scroll = s.x * JX;
    sky(c, '#8fd1ff', '#f4fbff');
    c.fillStyle = '#fff2b0'; c.beginPath(); c.arc(130, 76, 26, 0, 7); c.fill();
    clouds(c, scroll, 0.9);
    ridge(c, scroll * 0.1, 190, 55, '#b3d4cf', 0.4);
    // pohon taman (dua lapis)
    for (let layer = 0; layer < 2; layer++) {
      const sp = layer ? 0.55 : 0.3, k = layer ? 34 : 52;
      const start = Math.floor(scroll * sp / k);
      for (let i = start - 1; i < start + Math.ceil(W / k) + 2; i++) {
        const j = hash(i + layer * 100);
        const x = i * k - scroll * sp + j * 16;
        const sz = (layer ? 1.15 : 0.8) * (0.9 + j * 0.5), y = layer ? 232 : 212;
        c.fillStyle = '#6b4423'; c.fillRect(x - 3 * sz, y - 28 * sz, 6 * sz, 30 * sz);
        c.fillStyle = layer ? '#3a9a4a' : '#5ab06a'; c.beginPath(); c.arc(x, y - 40 * sz, 22 * sz, 0, 7); c.arc(x + 14 * sz, y - 30 * sz, 15 * sz, 0, 7); c.arc(x - 13 * sz, y - 30 * sz, 14 * sz, 0, 7); c.fill();
      }
    }
    // rumput + jalan
    c.fillStyle = '#5fae52'; c.fillRect(0, 226, W, H - 226);
    c.fillStyle = '#b9805a'; c.fillRect(0, JGY, W, 70);
    c.fillStyle = '#a56f4b'; c.fillRect(0, JGY, W, 4);
    c.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 14; i++) { const x = ((i * 70 - scroll) % 980 + 980) % 980 - 90; c.fillRect(x, JGY + 36, 38, 3); }
    // marka jarak tiap 100 m
    for (let m = Math.ceil((s.x - JPX / JX) / 100) * 100; m < s.x + (W - JPX) / JX + 2; m += 100) {
      if (m < 0 || m > s.len) continue;
      const sx = JPX + (m - s.x) * JX;
      c.fillStyle = '#fff'; c.fillRect(sx - 1.5, JGY - 30, 3, 30); c.fillStyle = '#f5f5f5'; round(c, sx - 20, JGY - 48, 40, 18, 5); c.fill(); text(c, m + ' m', sx, JGY - 35, 11, '#333', 'center');
    }
    for (const [wx, lab, col] of [[0, 'START', '#2d9cdb'], [s.len, 'FINISH', '#e23b3b']]) {
      const sx = JPX + (wx - s.x) * JX; if (sx < -60 || sx > W + 60) continue;
      c.fillStyle = '#555'; c.fillRect(sx - 50, JGY - 84, 5, 84); c.fillRect(sx + 45, JGY - 84, 5, 84);
      c.fillStyle = col; c.fillRect(sx - 50, JGY - 88, 100, 20); text(c, lab, sx, JGY - 73, 14, '#fff', 'center');
    }
    for (const o of s.obstacles) {
      const sx = JPX + (o.x - s.x) * JX; if (sx < -30 || sx > W + 30) continue;
      if (o.kind === 0) { c.fillStyle = '#5b8fc4'; c.beginPath(); c.ellipse(sx, JGY + 6, 30, 6, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(sx - 6, JGY + 4, 10, 2, 0, 0, 7); c.fill(); }
      else if (o.kind === 1) { c.fillStyle = '#8a5a30'; c.fillRect(sx - 18, JGY - 18, 36, 6); c.fillRect(sx - 16, JGY - 12, 4, 14); c.fillRect(sx + 12, JGY - 12, 4, 14); c.fillRect(sx - 18, JGY - 32, 36, 5); }
      else { c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(sx, JGY - 26); c.lineTo(sx - 10, JGY + 2); c.lineTo(sx + 10, JGY + 2); c.fill(); c.fillStyle = '#fff'; c.fillRect(sx - 6, JGY - 14, 12, 4); }
    }
    drawRunner(c, s, t);
    if (s.v > 4.5) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { const y = 150 + hash(i + Math.floor(t * 9)) * 130, x = 70 + hash(i * 3 + Math.floor(t * 9)) * 120; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40, y); c.stroke(); } }
    jogHud(c, s, t);
  }

  function jogHud(c, s, t) {
    panel(c, 10, 8, 262, 86);
    // detak jantung
    const hrCol = Jog.inZone(s.hr) ? '#5be37d' : (s.hr > Jog.ZONE_HI ? '#ff6a5a' : '#ffd966');
    text(c, '\u2764 ' + Math.round(s.hr), 22, 40, 28, hrCol);
    text(c, 'bpm', 118, 40, 12, '#cfe', 'left', false);
    text(c, (s.v * 3.6).toFixed(1) + ' km/jam', 168, 30, 14, '#fff');
    text(c, fmtTime(s.t), 168, 48, 14, '#cfe');
    // zona
    const gx = 22, gw = 236, gy = 52;
    const lo = 80, hi = 200, px = (v) => gx + (clamp(v, lo, hi) - lo) / (hi - lo) * gw;
    c.fillStyle = 'rgba(255,255,255,.18)'; round(c, gx, gy, gw, 10, 5); c.fill();
    c.fillStyle = 'rgba(80,220,120,.7)'; c.fillRect(px(Jog.ZONE_LO), gy, px(Jog.ZONE_HI) - px(Jog.ZONE_LO), 10);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(px(s.hr), gy + 13); c.lineTo(px(s.hr) - 5, gy + 20); c.lineTo(px(s.hr) + 5, gy + 20); c.fill();
    text(c, 'Zona hijau 135-160', gx, gy + 31, 10, '#b6ffc8', 'left', false);
    bar(c, 280, 18, 140, 13, s.stamina / 100, s.stamina > 30 ? '#4cd964' : '#ff5a4d', 'Tenaga');
    text(c, '\u{1F4A7} ' + s.water, 430, 30, 13, '#bfe3ff');
    const x = 470, w = 230;
    panel(c, x - 10, 40, w + 20, 40);
    text(c, Math.round(s.x) + ' / ' + s.len + ' m', x + w / 2, 58, 12, '#fff', 'center');
    progressTrack(c, s.x / s.len, null, x, 66, w, '#f28c28');
    const nxt = s.lastSide === 'L' ? 'KANAN' : 'KIRI';
    if (s.t < 25 || s.cadence < 1) text(c, 'Ketuk bergantian: ' + (s.lastSide ? nxt : 'KIRI') + ' dulu', 400, 120, 16, '#fff', 'center');
    if (s.stumble > 0) text(c, 'Tersandung!', 400, 145, 18, '#ff8a7a', 'center');
  }

  OS.draw = { cycle, climb, jog, W, H, fmtTime };
})(typeof window !== 'undefined' ? window : globalThis);
