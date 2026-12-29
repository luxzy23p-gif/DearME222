// Alur permainan: menu, pilih level, tombol sentuh, loop, jeda, hasil, rekor.
(function () {
  'use strict';
  const OS = window.OS;
  const { Cycle, Climb, Jog } = OS;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const btnsEl = $('btns'), screenEl = $('screen'), pauseBtn = $('pauseBtn'), rotateEl = $('rotate');

  // ---------- penyimpanan rekor & pengaturan ----------
  const KEY = 'outdoorsim.v1';
  let save = { rec: {}, sound: true, last: {}, char: null };
  try { const raw = JSON.parse(localStorage.getItem(KEY) || '{}'); if (raw && typeof raw === 'object') save = Object.assign(save, raw); } catch (e) { /* abaikan */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* abaikan */ } };
  const charOk = (c) => c && (c.sex === 'm' || c.sex === 'f') && ['skin', 'hair', 'top', 'bottom'].every((k) => /^#[0-9a-f]{6}$/i.test(c[k] || ''));
  if (!charOk(save.char)) save.char = OS.Char.make('m');
  save.char = Object.assign(OS.Char.make(save.char.sex), save.char);
  OS.draw.player = save.char;
  const recOf = (mode, lv) => save.rec[mode + ':' + lv] || null;

  // ---------- suara sederhana ----------
  let actx = null;
  function beep(f, d, type, v, slide) {
    if (!save.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      if (slide) o.frequency.linearRampToValueAtTime(f * slide, actx.currentTime + d);
      g.gain.value = v || 0.05; g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + d);
    } catch (e) { /* tanpa suara */ }
  }
  const sfx = {
    pedal: () => beep(260, 0.04, 'square', 0.02), step: () => beep(190, 0.04, 'triangle', 0.05),
    jump: () => beep(300, 0.18, 'sine', 0.06, 2), hit: () => { beep(90, 0.25, 'sawtooth', 0.09); vib(80); },
    drink: () => beep(520, 0.12, 'sine', 0.06, 1.6), warn: () => beep(700, 0.12, 'square', 0.04),
    dodge: () => beep(420, 0.15, 'triangle', 0.06, 1.5), post: () => { beep(523, 0.12); setTimeout(() => beep(659, 0.12), 110); setTimeout(() => beep(784, 0.2), 220); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle', 0.07), i * 140)),
    lose: () => [400, 330, 260].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'sawtooth', 0.05), i * 200)),
  };
  function vib(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* abaikan */ } }

  // ---------- keadaan ----------
  const G = { mode: null, level: null, s: null, running: false, paused: false, endAt: 0, seed: 1, held: {}, t: 0, prev: {} };

  const MODES = {
    cycle: {
      name: 'Bersepeda', icon: '\u{1F6B4}', cls: 'c1', levels: Cycle.ROUTES.map((r) => ({ id: r.id, name: r.name, sub: r.len / 1000 + ' km' })),
      desc: 'Kayuh di jalan berbukit, atur gigi, hindari batu.',
      how: ['Ketuk <b>KAYUH</b> berulang untuk melaju (jangan terlalu cepat, tenaga terkuras).', 'Tanjakan: pakai gigi rendah. Jalan datar/turun: gigi tinggi.', '<b>LOMPAT</b> untuk melewati batu. <b>REM</b> untuk memperlambat. Ambil botol biru, lalu <b>MINUM</b> saat tenaga menipis.'],
      new: () => Cycle.newGame(G.level, G.seed),
    },
    climb: {
      name: 'Muncak', icon: '\u26F0\uFE0F', cls: 'c2', levels: Climb.MOUNTAINS.map((m) => ({ id: m.id, name: m.name, sub: m.gain + ' mdpl' })),
      desc: 'Daki gunung sebelum gelap, jaga tenaga dan bekal.',
      how: ['Tahan <b>JALAN</b> untuk mendaki. Tahan <b>ISTIRAHAT</b> untuk memulihkan tenaga (lebih cepat di pos).', 'Tekan <b>HINDAR</b> saat tanda <b>!</b> muncul agar tidak tertimpa batu. Terlalu dini tidak menolong.', '<b>MINUM</b>/<b>MAKAN</b> memakai bekal; pos mengisinya lagi. Di tempat dingin pakai <b>JAKET</b>. Capai puncak sebelum 17:30.'],
      new: () => Climb.newGame(G.level, G.seed),
    },
    jog: {
      name: 'Lari Jogging', icon: '\u{1F3C3}', cls: 'c3', levels: Jog.DISTANCES.map((d) => ({ id: d.id, name: d.name, sub: 'lari santai' })),
      desc: 'Atur ritme langkah, jaga detak jantung di zona hijau.',
      how: ['Ketuk <b>KIRI</b> lalu <b>KANAN</b> bergantian seperti melangkah. Makin cepat ketukan, makin cepat lari.', 'Jaga detak jantung di <b>zona hijau (135-160)</b>: jangan terlalu pelan, jangan memaksa.', '<b>LOMPAT</b> melewati genangan, bangku, dan kerucut. <b>MINUM</b> memulihkan tenaga.'],
      new: () => Jog.newGame(G.level, G.seed),
    },
  };

  // ---------- ukuran ----------
  function fit() {
    const aw = window.innerWidth, ah = window.innerHeight;
    const w = Math.max(200, Math.min(aw, ah * 2)), h = w / 2;
    stage.style.width = w + 'px'; stage.style.height = h + 'px';
    stage.style.setProperty('--u', (w / 800).toFixed(4));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const portrait = ah > aw * 1.05;
    rotateEl.classList.toggle('hidden', !portrait);
    if (portrait && G.running && !G.paused) pause();
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 150));

  // ---------- tombol di layar ----------
  function addBtn(def) {
    const b = document.createElement('button');
    b.className = 'gb ' + (def.cls || '');
    b.innerHTML = def.label + (def.sub ? '<small>' + def.sub + '</small>' : '');
    const [l, bt, w, h] = def.pos;
    b.style.left = l + '%'; b.style.bottom = bt + '%'; b.style.width = w + '%'; b.style.height = h + '%';
    const down = (e) => { e.preventDefault(); b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ } def.down && def.down(); };
    const up = (e) => { e.preventDefault(); b.classList.remove('down'); def.up && def.up(); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', () => { b.classList.remove('down'); def.up && def.up(); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    btnsEl.appendChild(b); def.el = b;
    return b;
  }
  let btnDefs = [];
  function buildButtons(mode) {
    btnsEl.innerHTML = ''; btnDefs = [];
    const H = G.held;
    const def = (d) => { btnDefs.push(d); addBtn(d); return d; };
    if (mode === 'cycle') {
      def({ id: 'brake', label: 'REM', cls: 'warn', pos: [2, 5, 15, 22], down: () => (H.brake = true), up: () => (H.brake = false), key: ['ArrowDown', 's'] });
      def({ id: 'gdn', label: 'Gigi \u2212', pos: [18, 5, 11, 14], down: () => { Cycle.shift(G.s, -1); }, key: ['z'] });
      def({ id: 'gup', label: 'Gigi +', pos: [30, 5, 11, 14], down: () => { Cycle.shift(G.s, 1); }, key: ['x'] });
      def({ id: 'pedal', label: 'KAYUH', sub: 'ketuk cepat', cls: 'go big', pos: [74, 5, 24, 32], down: () => { if (Cycle.pedal(G.s)) sfx.pedal(); }, key: [' ', 'ArrowRight'] });
      def({ id: 'jump', label: 'LOMPAT', cls: 'blue', pos: [57, 5, 16, 18], down: () => { if (Cycle.jump(G.s)) sfx.jump(); }, key: ['ArrowUp', 'w'] });
      def({ id: 'drink', label: 'MINUM', cls: 'blue', pos: [57, 24, 16, 12], down: () => { if (Cycle.drink(G.s)) sfx.drink(); }, key: ['d'] });
    } else if (mode === 'climb') {
      def({ id: 'dodge', label: 'HINDAR', sub: 'saat ada !', cls: 'warn big', pos: [2, 5, 20, 32], down: () => { if (Climb.dodge(G.s)) sfx.dodge(); }, key: ['ArrowUp', 'w'] });
      def({ id: 'drink', label: 'MINUM', cls: 'blue', pos: [23, 5, 10, 15], down: () => { if (Climb.drink(G.s)) sfx.drink(); }, key: ['d'] });
      def({ id: 'eat', label: 'MAKAN', cls: 'blue', pos: [34, 5, 10, 15], down: () => { if (Climb.eat(G.s)) sfx.drink(); }, key: ['f'] });
      def({ id: 'jacket', label: 'JAKET', pos: [45, 5, 11, 15], down: () => { Climb.toggleJacket(G.s); }, key: ['j'] });
      def({ id: 'rest', label: 'ISTIRAHAT', sub: 'tahan', pos: [57, 5, 16, 18], down: () => (H.rest = true), up: () => (H.rest = false), key: ['r', 'ArrowDown'] });
      def({ id: 'walk', label: 'JALAN', sub: 'tahan', cls: 'go big', pos: [74, 5, 24, 40], down: () => (H.walk = true), up: () => (H.walk = false), key: [' ', 'ArrowRight'] });
    } else {
      def({ id: 'L', label: 'KIRI', sub: 'ketuk bergantian', cls: 'go big', pos: [2, 4, 30, 30], down: () => { if (Jog.tap(G.s, 'L')) sfx.step(); }, key: ['ArrowLeft', 'a'] });
      def({ id: 'jump', label: 'LOMPAT', cls: 'blue', pos: [35, 4, 14, 16], down: () => { if (Jog.jump(G.s)) sfx.jump(); }, key: ['ArrowUp', 'w', ' '] });
      def({ id: 'drink', label: 'MINUM', cls: 'blue', pos: [51, 4, 14, 16], down: () => { if (Jog.drink(G.s)) sfx.drink(); }, key: ['d'] });
      def({ id: 'R', label: 'KANAN', sub: 'ketuk bergantian', cls: 'go big', pos: [68, 4, 30, 30], down: () => { if (Jog.tap(G.s, 'R')) sfx.step(); }, key: ['ArrowRight', 'l'] });
    }
  }
  window.addEventListener('keydown', (e) => {
    if (!G.running || G.paused || e.repeat) { if (e.key === 'Escape' && G.running) G.paused ? resume() : pause(); return; }
    if (e.key === 'Escape') { pause(); return; }
    const d = btnDefs.find((x) => x.key && x.key.includes(e.key));
    if (d) { e.preventDefault(); d.el.classList.add('down'); d.down && d.down(); }
  });
  window.addEventListener('keyup', (e) => {
    const d = btnDefs.find((x) => x.key && x.key.includes(e.key));
    if (d) { d.el.classList.remove('down'); d.up && d.up(); }
  });

  // ---------- layar ----------
  function show(html, light) { screenEl.innerHTML = '<div class="panel">' + html + '</div>'; screenEl.classList.remove('hidden'); screenEl.classList.toggle('light', !!light); }
  function hideScreen() { screenEl.classList.add('hidden'); screenEl.innerHTML = ''; }
  const starStr = (n) => '\u2605'.repeat(n) + '\u2606'.repeat(Math.max(0, 3 - n));

  function menu() {
    G.running = false; G.paused = false; G.show = false; pauseBtn.classList.add('hidden'); btnsEl.innerHTML = '';
    let cards = '';
    for (const k of Object.keys(MODES)) {
      const m = MODES[k];
      const total = m.levels.reduce((a, l) => a + ((recOf(k, l.id) || {}).stars || 0), 0);
      cards += '<button class="card ' + m.cls + '" data-mode="' + k + '"><div class="ic">' + m.icon + '</div><div class="nm">' + m.name + '</div><div class="ds">' + m.desc +
        '</div><div class="bs">\u2605 ' + total + ' / ' + m.levels.length * 3 + '</div></button>';
    }
    show('<h1>OUTDOOR SIM</h1><div class="sub">Pilih petualanganmu</div><div class="cards">' + cards + '</div>' +
      '<div class="tinyrow"><button class="chip" id="chr">\u{1F464} Karakter: ' + save.char.name + '</button><label><input type="checkbox" id="snd" ' + (save.sound ? 'checked' : '') + '> Suara</label></div>', true);
    $('chr').addEventListener('click', charSelect);
    screenEl.querySelectorAll('.card').forEach((b) => b.addEventListener('click', () => levelSelect(b.dataset.mode)));
    $('snd').addEventListener('change', (e) => { save.sound = e.target.checked; persist(); });
  }

  function charSelect() {
    const C = OS.Char;
    let ch = Object.assign({}, save.char);
    const sw = (key, list) => '<div class="sw" data-k="' + key + '">' + list.map((v) => '<i data-v="' + v + '" style="background:' + v + '" class="' + (ch[key] === v ? 'sel' : '') + '"></i>').join('') + '</div>';
    const render = () => {
      show('<h2>Pilih Karakter</h2><div class="chsel"><canvas id="pv" width="360" height="520"></canvas><div class="chctl">' +
        '<div class="row"><button class="chip ' + (ch.sex === 'm' ? 'sel' : '') + '" data-sex="m">Cowok</button><button class="chip ' + (ch.sex === 'f' ? 'sel' : '') + '" data-sex="f">Cewek</button></div>' +
        '<div class="swl">Baju</div>' + sw('top', C.TOPS) + '<div class="swl">Celana / rok</div>' + sw('bottom', C.BOTTOMS) +
        '<div class="swl">Rambut</div>' + sw('hair', C.HAIRS) + '<div class="swl">Kulit</div>' + sw('skin', C.SKINS) +
        '</div></div><div class="row"><button class="btn alt" id="cback">Batal</button><button class="btn" id="csave">Simpan</button></div>');
      const draw = () => { const pc = $('pv').getContext('2d'); pc.clearRect(0, 0, 360, 520); pc.fillStyle = 'rgba(255,255,255,.08)'; pc.beginPath(); pc.ellipse(180, 478, 110, 18, 0, 0, 7); pc.fill(); C.drawFront(pc, ch, 180, 478, 2.55); };
      draw();
      screenEl.querySelectorAll('[data-sex]').forEach((b) => b.addEventListener('click', () => { const keep = { skin: ch.skin, hair: ch.hair, top: ch.top, bottom: ch.bottom }; ch = Object.assign(C.make(b.dataset.sex), keep); render(); }));
      screenEl.querySelectorAll('.sw i').forEach((i) => i.addEventListener('click', () => { ch[i.parentNode.dataset.k] = i.dataset.v; render(); }));
      $('cback').addEventListener('click', menu);
      $('csave').addEventListener('click', () => { save.char = ch; OS.draw.player = ch; persist(); menu(); });
    };
    render();
  }

  function levelSelect(mode) {
    const m = MODES[mode];
    let sel = (save.last && save.last[mode]) || m.levels[0].id;
    if (!m.levels.some((l) => l.id === sel)) sel = m.levels[0].id;
    const render = () => {
      const chips = m.levels.map((l) => {
        const r = recOf(mode, l.id);
        return '<button class="chip ' + (l.id === sel ? 'sel' : '') + '" data-lv="' + l.id + '">' + l.name + '<small>' + l.sub + (r ? ' \u2022 ' + starStr(r.stars) + ' ' + r.score : '') + '</small></button>';
      }).join('');
      show('<h2>' + m.icon + ' ' + m.name + '</h2><div class="how">' + m.how.map((h) => '<p>\u2022 ' + h + '</p>').join('') + '</div><div class="row">' + chips +
        '</div><div class="row"><button class="btn alt" id="back">Kembali</button><button class="btn" id="go">Mulai</button></div>');
      screenEl.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => { sel = b.dataset.lv; render(); }));
      $('back').addEventListener('click', menu);
      $('go').addEventListener('click', () => { save.last = save.last || {}; save.last[mode] = sel; persist(); start(mode, sel); });
    };
    render();
  }

  function start(mode, level) {
    beep(440, 0.05);
    G.mode = mode; G.level = level; G.seed = (Math.random() * 1e6) | 0 || 1;
    G.held = {}; G.s = MODES[mode].new(); G.show = true; G.running = true; G.paused = false; G.endAt = 0; G.t = 0; G.prev = {};
    buildButtons(mode); hideScreen(); pauseBtn.classList.remove('hidden');
  }

  function pause() {
    if (!G.running || G.paused) return;
    G.paused = true; G.held = {};
    btnDefs.forEach((d) => d.el.classList.remove('down'));
    show('<h2>Jeda</h2><div class="row"><button class="btn" id="res">Lanjut</button><button class="btn alt" id="rst">Ulangi</button><button class="btn red" id="mnu">Menu</button></div>');
    $('res').addEventListener('click', resume);
    $('rst').addEventListener('click', () => start(G.mode, G.level));
    $('mnu').addEventListener('click', menu);
  }
  function resume() { if (!G.running) return; G.paused = false; hideScreen(); last = performance.now(); }
  pauseBtn.addEventListener('click', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  function finish() {
    G.running = false; pauseBtn.classList.add('hidden');
    const s = G.s, r = s.result, key = G.mode + ':' + G.level;
    const old = save.rec[key];
    const isNew = s.success && (!old || r.score > old.score);
    if (s.success && isNew) save.rec[key] = { score: r.score, stars: Math.max(r.stars, old ? old.stars : 0), time: r.time };
    else if (s.success && old && r.stars > old.stars) old.stars = r.stars;
    persist();
    let lines = '';
    if (G.mode === 'cycle') lines = '<p>Waktu ' + OS.draw.fmtTime(r.time) + ' \u2022 Jarak ' + s.len + ' m \u2022 Tabrakan ' + r.hits + '</p>';
    else if (G.mode === 'jog') lines = '<p>Waktu ' + OS.draw.fmtTime(r.time) + ' \u2022 Di zona hijau ' + Math.round(r.zonePct * 100) + '% \u2022 Tersandung ' + r.hits + '</p>';
    else lines = s.success ? '<p>Tiba di puncak pukul ' + Climb.clock(r.min) + ' \u2022 Batu dihindari ' + r.avoided + ' \u2022 Tertimpa ' + r.hit + '</p>'
      : '<p>Hari sudah gelap sebelum sampai puncak (' + Math.round(s.p * 100) + '% perjalanan). Coba lebih sering istirahat di pos, tapi jangan terlalu lama.</p>';
    show('<h2>' + (s.success ? 'Selesai!' : 'Kemalaman!') + '</h2>' + (s.success ? '<div class="stars">' + starStr(r.stars) + '</div>' : '') +
      '<p style="font-size:calc(var(--u)*22px)"><b>Skor ' + r.score + '</b></p>' + (s.success && isNew ? '<p class="new">Rekor baru!</p>' : '') + lines +
      '<div class="row"><button class="btn" id="again">Main lagi</button><button class="btn alt" id="menu2">Menu</button></div>');
    $('again').addEventListener('click', () => start(G.mode, G.level));
    $('menu2').addEventListener('click', menu);
    s.success ? sfx.win() : sfx.lose();
  }

  // ---------- loop ----------
  let last = performance.now(), acc = 0;
  function events(s) {
    const p = G.prev;
    if (s.hits !== undefined && p.hits !== undefined && s.hits > p.hits) sfx.hit();
    if (G.mode === 'climb') {
      if (s.hit > (p.hit || 0)) sfx.hit();
      if (s.rock > 0 && !(p.rock > 0)) sfx.warn();
      if (s.postsSeen > (p.postsSeen || 0)) sfx.post();
      p.hit = s.hit; p.rock = s.rock; p.postsSeen = s.postsSeen;
    }
    p.hits = s.hits;
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (G.running && !G.paused) {
      acc += dt;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const s = G.s;
        if (!s.finished) {
          if (G.mode === 'cycle') Cycle.step(s, { brake: G.held.brake }, 1 / 60);
          else if (G.mode === 'climb') Climb.step(s, { walk: G.held.walk, rest: G.held.rest }, 1 / 60);
          else Jog.step(s, 1 / 60);
          events(s);
          if (s.finished) G.endAt = now + 1400;
        }
      }
      G.t += dt;
      if (G.s.finished && G.endAt && now >= G.endAt) { G.endAt = 0; finish(); }
      syncButtons();
    }
    const scale = cv.width / OS.draw.W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (G.show && G.s && G.mode) OS.draw[G.mode](ctx, G.s, G.t);
    else { ctx.fillStyle = '#0f2a3a'; ctx.fillRect(0, 0, 800, 400); drawBackdrop(now / 1000); }
    requestAnimationFrame(frame);
  }
  function drawBackdrop(t) {
    const g = ctx.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#2a5a8a'); g.addColorStop(1, '#f4b266'); ctx.fillStyle = g; ctx.fillRect(0, 0, 800, 400);
    ctx.fillStyle = '#1d3d55'; ctx.beginPath(); ctx.moveTo(0, 400); for (let x = 0; x <= 800; x += 20) ctx.lineTo(x, 280 - 60 * Math.sin(x * 0.012 + t * 0.1) - 30 * Math.sin(x * 0.03)); ctx.lineTo(800, 400); ctx.fill();
  }
  function syncButtons() {
    const s = G.s; if (!s) return;
    for (const d of btnDefs) {
      let dis = false, on = false;
      if (d.id === 'drink') dis = s.water <= 0;
      if (d.id === 'eat') dis = s.food <= 0;
      if (d.id === 'jacket') on = s.jacket;
      if (d.id === 'dodge') dis = s.dodgeCool > 0;
      d.el.classList.toggle('dis', dis); d.el.classList.toggle('on', on);
    }
  }

  OS.debug = { G, start, menu, levelSelect, pause, resume, save: () => save };
  fit(); menu(); requestAnimationFrame(frame);
})();
