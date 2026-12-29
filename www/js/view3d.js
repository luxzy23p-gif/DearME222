// Tampilan 3D semu dari belakang karakter: jalur berperspektif, bukit, pohon, lentera, benda di jalur.
(function (root) {
  'use strict';
  const OS = root.OS;
  const { clamp } = OS;
  const W = 800, H = 400;
  const F = 420, CAM_H = 1.6, HORIZON = 150;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function mix(a, b, t) {
    const p = (h, i) => parseInt(h.slice(i, i + 2), 16);
    return '#' + [1, 3, 5].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
  }
  function skyFill(c, top, bot, hy) {
    const g = c.createLinearGradient(0, 0, 0, hy + 30); g.addColorStop(0, top); g.addColorStop(1, bot);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function ridge(c, scroll, base, amp, color, seed) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      const wx = x + scroll;
      c.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(wx * 0.005 + seed)) - amp * 0.5 * Math.sin(wx * 0.013 + seed * 2.3));
    }
    c.lineTo(W, H); c.fill();
  }
  function cloud(c, x, y, s, a) {
    c.fillStyle = 'rgba(255,255,255,' + a + ')';
    c.beginPath(); c.ellipse(x, y, 34 * s, 11 * s, 0, 0, 7); c.ellipse(x + 22 * s, y - 7 * s, 22 * s, 10 * s, 0, 0, 7); c.ellipse(x - 20 * s, y - 4 * s, 18 * s, 9 * s, 0, 0, 7); c.fill();
  }

  // ---------- benda di tepi & di jalur (k = piksel per meter di kedalaman itu) ----------
  const draw = {
    sakura(c, x, y, k, o) {
      const id = o.id, j = hash(id), h = 6.5 + j * 2;
      c.fillStyle = '#3a2a2a'; c.beginPath(); c.moveTo(x - 0.35 * k, y); c.lineTo(x - 0.22 * k, y - h * 0.55 * k); c.lineTo(x + 0.22 * k, y - h * 0.55 * k); c.lineTo(x + 0.35 * k, y); c.fill();
      c.lineWidth = Math.max(1, 0.18 * k); c.strokeStyle = '#3a2a2a';
      c.beginPath(); c.moveTo(x, y - h * 0.45 * k); c.lineTo(x - 1.6 * k, y - h * 0.8 * k); c.moveTo(x, y - h * 0.5 * k); c.lineTo(x + 1.7 * k, y - h * 0.82 * k); c.stroke();
      const cols = ['#e9a9c8', '#f3c6dc', '#d98fb5', '#f8dbe8'];
      for (let i = 0; i < 9; i++) {
        const a = hash(id * 13 + i), b = hash(id * 7 + i * 3);
        c.fillStyle = cols[i % 4]; c.beginPath();
        c.ellipse(x + (a - 0.5) * 5.2 * k, y - (h * 0.8 + (b - 0.4) * 2.2) * k, (1.5 + a) * k, (1.1 + b * 0.7) * k, 0, 0, 7); c.fill();
      }
    },
    pine(c, x, y, k, o) {
      const id = o.id, j = hash(id), h = 6 + j * 4, w = 1.6 + j;
      c.fillStyle = '#5b3a22'; c.fillRect(x - 0.25 * k, y - 1.4 * k, 0.5 * k, 1.4 * k);
      const cols = ['#2f7a3a', '#2a6a34', '#38864a'];
      for (let i = 0; i < 3; i++) {
        c.fillStyle = cols[(id + i) % 3]; c.beginPath();
        c.moveTo(x, y - h * k + i * h * 0.22 * k); c.lineTo(x - (w - i * 0.35) * k, y - (1.2 + i * h * 0.1) * k); c.lineTo(x + (w - i * 0.35) * k, y - (1.2 + i * h * 0.1) * k); c.fill();
      }
    },
    bare(c, x, y, k, o) { // batu besar di ketinggian
      const id = o.id, j = hash(id);
      c.fillStyle = '#8f9299'; c.beginPath(); c.moveTo(x - 1.6 * k, y); c.lineTo(x - 1.1 * k, y - 1.6 * k); c.lineTo(x + 0.3 * k, y - (2 + j) * k); c.lineTo(x + 1.5 * k, y - 0.9 * k); c.lineTo(x + 1.8 * k, y); c.fill();
      c.fillStyle = '#b3b6bd'; c.beginPath(); c.moveTo(x - 1.1 * k, y - 1.6 * k); c.lineTo(x + 0.3 * k, y - (2 + j) * k); c.lineTo(x - 0.2 * k, y - 0.9 * k); c.fill();
    },
    lantern(c, x, y, k) {
      c.fillStyle = '#b5402f'; c.fillRect(x - 0.1 * k, y - 2.6 * k, 0.2 * k, 2.6 * k);
      c.fillStyle = '#5a3a2a'; c.fillRect(x - 0.42 * k, y - 3.35 * k, 0.84 * k, 0.8 * k);
      c.fillStyle = '#ffe9a6'; c.fillRect(x - 0.32 * k, y - 3.27 * k, 0.64 * k, 0.64 * k);
      c.fillStyle = '#b5402f'; c.beginPath(); c.moveTo(x - 0.62 * k, y - 3.35 * k); c.lineTo(x, y - 3.85 * k); c.lineTo(x + 0.62 * k, y - 3.35 * k); c.fill();
    },
    rock(c, x, y, k) {
      c.fillStyle = '#6d6d75'; c.beginPath(); c.moveTo(x - 0.8 * k, y); c.lineTo(x - 0.5 * k, y - 0.8 * k); c.lineTo(x + 0.2 * k, y - 0.95 * k); c.lineTo(x + 0.85 * k, y); c.fill();
      c.fillStyle = '#8b8b94'; c.beginPath(); c.moveTo(x - 0.5 * k, y - 0.8 * k); c.lineTo(x + 0.2 * k, y - 0.95 * k); c.lineTo(x, y - 0.4 * k); c.fill();
    },
    puddle(c, x, y, k) {
      c.fillStyle = '#6fa3d6'; c.beginPath(); c.ellipse(x, y - 0.05 * k, 1.5 * k, 0.28 * k, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(x - 0.4 * k, y - 0.1 * k, 0.5 * k, 0.07 * k, 0, 0, 7); c.fill();
    },
    bench(c, x, y, k) {
      c.fillStyle = '#8a5a30'; c.fillRect(x - 0.9 * k, y - 0.75 * k, 1.8 * k, 0.12 * k); c.fillRect(x - 0.9 * k, y - 1.3 * k, 1.8 * k, 0.1 * k);
      c.fillRect(x - 0.8 * k, y - 0.75 * k, 0.1 * k, 0.75 * k); c.fillRect(x + 0.7 * k, y - 0.75 * k, 0.1 * k, 0.75 * k); c.fillRect(x - 0.8 * k, y - 1.3 * k, 0.1 * k, 0.55 * k); c.fillRect(x + 0.7 * k, y - 1.3 * k, 0.1 * k, 0.55 * k);
    },
    cone(c, x, y, k) {
      c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(x, y - 0.9 * k); c.lineTo(x - 0.32 * k, y); c.lineTo(x + 0.32 * k, y); c.fill();
      c.fillStyle = '#fff'; c.fillRect(x - 0.18 * k, y - 0.5 * k, 0.36 * k, 0.12 * k);
    },
    bottle(c, x, y, k, o, t) {
      const yy = y - 1.2 * k + Math.sin(t * 4) * 0.08 * k;
      c.fillStyle = '#4fb3ff'; c.fillRect(x - 0.16 * k, yy - 0.3 * k, 0.32 * k, 0.6 * k); c.fillStyle = '#fff'; c.fillRect(x - 0.1 * k, yy - 0.42 * k, 0.2 * k, 0.14 * k);
    },
    post(c, x, y, k, o) {
      const label = o.label;
      c.fillStyle = '#7a4a2a'; c.fillRect(x - 1.4 * k, y - 2 * k, 2.8 * k, 2 * k);
      c.fillStyle = '#b5532e'; c.beginPath(); c.moveTo(x - 1.8 * k, y - 2 * k); c.lineTo(x, y - 3.4 * k); c.lineTo(x + 1.8 * k, y - 2 * k); c.fill();
      c.fillStyle = '#ffe9a6'; c.fillRect(x - 0.3 * k, y - 1.5 * k, 0.6 * k, 0.8 * k);
      if (k > 12) { c.fillStyle = '#fff'; c.font = 'bold ' + Math.round(0.6 * k) + 'px system-ui'; c.textAlign = 'center'; c.fillText(label, x, y - 3.7 * k); }
    },
    sign(c, x, y, k, o) {
      const label = o.label;
      c.fillStyle = '#eee'; c.fillRect(x - 0.05 * k, y - 2 * k, 0.1 * k, 2 * k);
      c.fillStyle = '#f5f5f5'; c.fillRect(x - 0.7 * k, y - 2.6 * k, 1.4 * k, 0.7 * k);
      if (k > 12) { c.fillStyle = '#333'; c.font = 'bold ' + Math.round(0.42 * k) + 'px system-ui'; c.textAlign = 'center'; c.fillText(label, x, y - 2.08 * k); }
    },
    arch(c, x, y, k, o) {
      const label = o.label, col = o.col, half = o.half;
      c.fillStyle = '#555'; c.fillRect(x - (half + 0.4) * k, y - 4.4 * k, 0.4 * k, 4.4 * k); c.fillRect(x + half * k, y - 4.4 * k, 0.4 * k, 4.4 * k);
      c.fillStyle = col; c.fillRect(x - (half + 0.4) * k, y - 4.8 * k, (half * 2 + 0.8) * k, 1.1 * k);
      if (k > 8) { c.fillStyle = '#fff'; c.font = 'bold ' + Math.round(0.8 * k) + 'px system-ui'; c.textAlign = 'center'; c.fillText(label, x, y - 3.95 * k); }
    },
    flag(c, x, y, k) {
      c.fillStyle = '#ddd'; c.fillRect(x - 0.06 * k, y - 4 * k, 0.12 * k, 4 * k);
      c.fillStyle = '#e23b3b'; c.beginPath(); c.moveTo(x, y - 4 * k); c.lineTo(x + 1.7 * k, y - 3.5 * k); c.lineTo(x, y - 3 * k); c.fill();
      if (k > 8) { c.fillStyle = '#fff'; c.font = 'bold ' + Math.round(0.7 * k) + 'px system-ui'; c.textAlign = 'center'; c.fillText('PUNCAK', x, y - 4.3 * k); }
    },
    npc(c, x, y, k, o, t) {
      const ch = OS.Char.NPC[(o.id | 0) % 3];
      OS.Char.drawBack(c, ch, x, y, k / 100, { ph: o.still ? 0 : t * 6 + (o.id | 0), moving: !o.still, gear: o.gear || 'jog' });
      if (o.label && k > 14) { c.font = 'bold ' + Math.max(9, Math.round(0.19 * k)) + 'px system-ui'; c.textAlign = 'center'; c.fillStyle = 'rgba(0,0,0,.5)'; const w = c.measureText(o.label).width + 10; c.fillRect(x - w / 2, y - 2.2 * k, w, 0.3 * k + 2); c.fillStyle = '#fff'; c.fillText(o.label, x, y - 2.2 * k + 0.22 * k + 1); }
    },
  };

  /**
   * scene: {
   *  theme, pz, hOf(z), curveOf(z), roadHalf, maxZ, t, objects:[{z, lat, kind, ...}],
   *  sky:[top,bot], grass:[a,b], path:[a,b], edge, stripe (panjang bidang), centerLine,
   *  side(zAbs, k) -> {kind, lat} daftar benda tepi, petals, pitch
   * }
   * Mengembalikan {playerY, playerX, yAt(z)} untuk menggambar karakter.
   */
  function render(c, sc) {
    const pz = sc.pz, t = sc.t || 0;
    const h0 = sc.hOf(pz), c0 = sc.curveOf(pz + sc.playerZ);
    const ahead = (z) => sc.hOf(pz + z) - h0;
    const FOOT = sc.footY || 300;
    // horizon dipasang supaya telapak kaki karakter selalu di FOOT; tanjakan/turunan terlihat dari bentuk jalur
    const hy = FOOT - (CAM_H - ahead(sc.playerZ)) * F / sc.playerZ;

    // sampel kedalaman (dekat -> jauh)
    const zs = [], ys = [], xs = [], ws = [];
    let z = 1.6;
    while (z < sc.maxZ) {
      zs.push(z);
      const y = hy + (CAM_H - ahead(z)) * F / z;
      ys.push(y); xs.push(W / 2 + (sc.curveOf(pz + z) - c0) * F / z); ws.push(sc.roadHalf * F / z);
      z *= 1.05;
    }
    let hz = H;
    for (const y of ys) if (y < hz) hz = y;
    hz = clamp(hz, 40, 330);

    skyFill(c, sc.sky[0], sc.sky[1], hz);
    if (sc.sun) { c.fillStyle = sc.sun.col; c.beginPath(); c.arc(sc.sun.x, sc.sun.y, 24, 0, 7); c.fill(); }
    for (let i = 0; i < 5; i++) { const x = ((i * 210 - pz * 1.2 - c0 * 8) % 1100 + 1100) % 1100 - 150; cloud(c, x, 36 + (i % 3) * 26, 0.8 + (i % 2) * 0.4, 0.8); }
    ridge(c, pz * 0.6 + c0 * 10, hz + 8, 55, sc.far[0], 1.3);
    ridge(c, pz * 1.2 + c0 * 16, hz + 18, 36, sc.far[1], 3.1);
    c.fillStyle = sc.grass[0]; c.fillRect(0, hz + 14, W, H - hz);
    const n = zs.length;
    let clip = H + 4;
    const visFrom = new Array(n).fill(false);
    // gambar dari dekat ke jauh, hanya bagian yang belum tertutup
    for (let i = 0; i < n - 1; i++) {
      const yn = ys[i], yf = ys[i + 1];
      if (yf >= clip) continue;
      visFrom[i] = true;
      const yb = Math.min(yn, clip);
      const band = Math.floor((pz + zs[i]) / sc.stripe) & 1;
      c.fillStyle = sc.grass[band]; c.fillRect(0, yf, W, yb - yf + 1);
      const xn = xs[i], xf = xs[i + 1], wn = ws[i], wf = ws[i + 1];
      c.fillStyle = sc.edge; c.beginPath(); c.moveTo(xf - wf * 1.08, yf); c.lineTo(xf + wf * 1.08, yf); c.lineTo(xn + wn * 1.08, yb); c.lineTo(xn - wn * 1.08, yb); c.fill();
      c.fillStyle = sc.path[band]; c.beginPath(); c.moveTo(xf - wf, yf); c.lineTo(xf + wf, yf); c.lineTo(xn + wn, yb); c.lineTo(xn - wn, yb); c.fill();
      if (sc.centerLine && band === 0) { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.moveTo(xf - wf * 0.03, yf); c.lineTo(xf + wf * 0.03, yf); c.lineTo(xn + wn * 0.03, yb); c.lineTo(xn - wn * 0.03, yb); c.fill(); }
      clip = yf;
    }
    const idxAt = (zz) => { let lo = 0; while (lo < n - 1 && zs[lo + 1] <= zz) lo++; return lo; };
    const screenAt = (zz, lat) => {
      const i = idxAt(zz), u = (zz - zs[i]) / Math.max(1e-6, (zs[Math.min(n - 1, i + 1)] - zs[i]));
      const j = Math.min(n - 1, i + 1), uu = clamp(u, 0, 1);
      const y = ys[i] + (ys[j] - ys[i]) * uu, x = xs[i] + (xs[j] - xs[i]) * uu, k = F / zz;
      return { x: x + lat * k, y, k, vis: visFrom[i] };
    };

    // daftar benda: tepi (dibuat dari kedalaman) + benda permainan
    const list = [];
    const step = sc.sideStep;
    const first = Math.ceil((pz + 2) / step);
    for (let q = first; q * step < pz + sc.maxZ; q++) {
      const za = q * step;
      const side = sc.side(za, q);
      for (const s of side) list.push({ z: za - pz + (s.dz || 0), lat: s.lat, kind: s.kind, id: s.id === undefined ? q : s.id });
    }
    for (const o of sc.objects) { const zz = o.z - pz; if (zz > 2 && zz < sc.maxZ) list.push(Object.assign({}, o, { z: zz })); }
    list.sort((a, b) => b.z - a.z);
    let drew = false;
    const info = { x: W / 2, y: FOOT, k: F / sc.playerZ, hy, hz };
    for (const o of list) {
      if (!drew && o.z < sc.playerZ) { drew = true; if (sc.drawPlayer) sc.drawPlayer(c, info); }
      const p = screenAt(o.z, o.lat || 0);
      if (!p.vis || p.k < 1.2) continue;
      const fade = clamp((sc.maxZ - o.z) / (sc.maxZ * 0.25), 0, 1);
      c.globalAlpha = fade;
      const d = draw[o.kind];
      if (d) d(c, p.x, p.y, p.k, o, t);
      c.globalAlpha = 1;
    }
    if (!drew && sc.drawPlayer) sc.drawPlayer(c, info);
    if (sc.petals) {
      c.fillStyle = 'rgba(255,214,230,.85)';
      for (let i = 0; i < 26; i++) {
        const px = ((hash(i) * W + t * (18 + i % 5 * 6) + Math.sin(t + i) * 20) % W + W) % W, py = ((hash(i + 40) * H + t * (30 + i % 4 * 9)) % H + H) % H;
        c.beginPath(); c.ellipse(px, py, 3, 1.8, t + i, 0, 7); c.fill();
      }
    }
    return { x: W / 2, y: FOOT, k: F / sc.playerZ, hy, hz, screenAt };
  }

  OS.View3D = { render, mix, hash, W, H, F, CAM_H, HORIZON };
})(typeof window !== 'undefined' ? window : globalThis);
