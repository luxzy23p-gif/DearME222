// Karakter: gambar kartun (vektor) dari depan (layar pilih karakter) dan dari belakang (dalam permainan).
// Satuan gambar: 1 unit = 1 cm, titik asal di telapak kaki (tengah), tinggi badan sekitar 170.
(function (root) {
  'use strict';
  const OS = root.OS;

  const SKINS = ['#f6d7bd', '#e8b98f', '#c58c5f', '#8d5a3a'];
  const HAIRS = ['#16161c', '#3a2418', '#7a4a2a', '#a8323c', '#4b5fa8'];
  const TOPS = ['#6b1f2a', '#2c3e66', '#1f6f5a', '#c26a1f', '#d8d8de', '#6a3d8f', '#c23a5a', '#22252e'];
  const BOTTOMS = ['#1c1c22', '#27324f', '#8a7a58', '#55565e'];

  const PRESETS = {
    m: { sex: 'm', name: 'Raka', skin: SKINS[0], hair: HAIRS[0], top: TOPS[0], bottom: BOTTOMS[0], shoes: '#f4f4f6' },
    f: { sex: 'f', name: 'Nara', skin: SKINS[0], hair: HAIRS[0], top: TOPS[0], bottom: BOTTOMS[0], shoes: '#f4f4f6' },
  };
  const make = (sex) => Object.assign({}, PRESETS[sex === 'f' ? 'f' : 'm']);
  const NPC = [
    { sex: 'm', skin: SKINS[1], hair: HAIRS[1], top: '#3d7ad9', bottom: '#27324f', shoes: '#eee' },
    { sex: 'f', skin: SKINS[2], hair: HAIRS[0], top: '#e8553d', bottom: '#1c1c22', shoes: '#eee' },
    { sex: 'm', skin: SKINS[3], hair: HAIRS[0], top: '#2fa36b', bottom: '#55565e', shoes: '#eee' },
  ];

  function shade(hex, f) {
    const n = (i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f)));
    return '#' + [1, 3, 5].map((i) => n(i).toString(16).padStart(2, '0')).join('');
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
  function line(c, x1, y1, x2, y2, w, col) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

  // ---------------------------------------------------------------------
  // DARI BELAKANG (dalam permainan). anim: {ph: fase langkah (rad), lift: tinggi lompat (cm), gear: 'hike'|'jog'|'cycle'}
  // ---------------------------------------------------------------------
  function drawBack(c, ch, x, y, s, anim) {
    anim = anim || {};
    const ph = anim.ph || 0, gear = anim.gear || 'jog';
    const m = ch.sex === 'm';
    c.save(); c.translate(x, y - (anim.lift || 0)); c.scale(s, s);
    // bayangan
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, (anim.lift || 0), 34, 7, 0, 0, 7); c.fill();
    if (gear === 'cycle') { drawBackCycle(c, ch, ph, anim); c.restore(); return; }

    const sh = m ? 24 : 19, wa = m ? 19 : 14, hipY = -92, shY = -142;
    const sw = Math.sin(ph), cw = Math.cos(ph);
    const stride = anim.moving === false ? 0 : 1;
    // kaki
    for (let k = 0; k < 2; k++) {
      const sgn = k ? 1 : -1, up = Math.max(0, (k ? sw : -sw)) * 12 * stride;
      const lx = sgn * (m ? 9 : 8);
      const legTop = hipY, legBot = -up;
      if (m) {
        c.fillStyle = shade(ch.bottom, k ? 0.9 : 1); rr(c, lx - 10, legTop, 20, legBot - legTop - 6, 6); c.fill();
        ell(c, lx, legBot - 3, 10, 6, ch.shoes);
        c.fillStyle = shade(ch.shoes, 0.8); c.fillRect(lx - 10, legBot - 1, 20, 2.5);
      } else {
        c.fillStyle = ch.skin; rr(c, lx - 5.5, -66, 11, 36 - up, 5); c.fill();
        c.fillStyle = ch.shoes; rr(c, lx - 8, -30 - up, 16, 30, 5); c.fill();
        c.fillStyle = shade(ch.shoes, 0.78); c.fillRect(lx - 8, -22 - up, 16, 2); c.fillRect(lx - 8, -14 - up, 16, 2);
        c.fillStyle = shade(ch.shoes, 0.9); c.fillRect(lx - 9, -4 - up, 18, 4);
      }
    }
    // rok / pinggang
    if (!m) {
      c.fillStyle = ch.bottom; c.beginPath(); c.moveTo(-wa, hipY - 6); c.lineTo(wa, hipY - 6); c.lineTo(wa + 12, -62); c.lineTo(-wa - 12, -62); c.closePath(); c.fill();
      c.strokeStyle = shade(ch.bottom, 1.5); c.lineWidth = 1;
      for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 4.5, hipY - 4); c.lineTo(i * 6.8, -63); c.stroke(); }
    } else {
      c.fillStyle = ch.bottom; rr(c, -wa, hipY - 10, wa * 2, 14, 5); c.fill();
      c.fillStyle = shade(ch.bottom, 1.4); c.fillRect(-wa, hipY - 6, wa * 2, 2);
    }
    // ransel hike di belakang badan digambar setelah torso
    // lengan (belakang badan: ayun berlawanan)
    const arm = (side) => {
      const a = (side ? sw : -sw) * 8 * stride;
      const ax = side * (sh + 2), hy = -96 + (side ? -a : a) * 0.6;
      line(c, side * (sh - 3), shY + 6, ax + side * 1.5, hy, 10.5, m ? ch.top : ch.top);
      c.fillStyle = shade(ch.top, 0.8); c.beginPath(); c.arc(ax + side * 1.5, hy, 5.4, 0, 7); c.fill();
      c.fillStyle = ch.skin; c.beginPath(); c.arc(ax + side * 1.5, hy + 4, 4.4, 0, 7); c.fill();
      return [ax + side * 1.5, hy + 4];
    };
    c.save();
    // torso
    c.fillStyle = ch.top;
    c.beginPath(); c.moveTo(-sh, shY + 4); c.quadraticCurveTo(0, shY - 4, sh, shY + 4); c.lineTo(wa + 2, hipY - 4); c.lineTo(-wa - 2, hipY - 4); c.closePath(); c.fill();
    if (m) { // hoodie: tudung & ujung bawah
      c.fillStyle = shade(ch.top, 0.82); c.beginPath(); c.ellipse(0, shY - 1, 15, 9, 0, 0, 7); c.fill();
      c.fillStyle = shade(ch.top, 0.9); c.fillRect(-wa - 2, hipY - 12, wa * 2 + 4, 9);
      c.strokeStyle = shade(ch.top, 1.6); c.lineWidth = 1.4; c.beginPath(); c.moveTo(-8, shY + 14); c.lineTo(8, shY + 14); c.moveTo(-6, shY + 24); c.lineTo(6, shY + 24); c.stroke();
    } else { // off-shoulder: bahu terbuka
      c.fillStyle = ch.skin; c.beginPath(); c.moveTo(-sh + 1, shY + 1); c.quadraticCurveTo(0, shY - 7, sh - 1, shY + 1); c.lineTo(sh - 2, shY + 9); c.quadraticCurveTo(0, shY + 3, -sh + 2, shY + 9); c.closePath(); c.fill();
      c.fillStyle = shade(ch.bottom, 1.2); c.fillRect(-wa - 1, hipY - 8, wa * 2 + 2, 4);
    }
    c.restore();
    const hl = arm(-1), hr = arm(1);
    // leher & kepala (dari belakang: rambut)
    c.fillStyle = ch.skin; rr(c, -5, shY - 12, 10, 14, 3); c.fill();
    drawHairBack(c, ch, m);
    // perlengkapan menurut mode
    if (gear === 'hike') {
      c.fillStyle = '#c5612b'; rr(c, -21, shY + 2, 42, 52, 10); c.fill();
      c.fillStyle = '#a24c1d'; rr(c, -16, shY + 26, 32, 22, 6); c.fill();
      c.fillStyle = '#3a3f4c'; rr(c, -21, shY + 14, 42, 6, 2); c.fill();
      c.fillStyle = '#d98b3a'; rr(c, -12, shY - 5, 24, 10, 5); c.fill();
      c.fillStyle = '#5b6470'; rr(c, -23, shY + 50, 46, 11, 5); c.fill(); // matras gulung
      line(c, hr[0] + 2, hr[1], hr[0] + 8, 0, 2.4, '#d95a1e'); // tongkat
      line(c, hr[0] + 2, hr[1], hr[0] + 3, hr[1] + 8, 4, '#222');
    } else {
      c.fillStyle = '#ff7a3d'; c.fillRect(-12, shY - 25, 24, 4.5); // ikat kepala
      c.fillStyle = '#2f3544'; rr(c, -10, hipY - 12, 20, 9, 4); c.fill(); // tas pinggang kecil
    }
    c.restore();
  }

  function drawHairBack(c, ch, m) {
    const hc = ch.hair, hl = shade(ch.hair, 1.9);
    const cy = -158;
    if (m) {
      ell(c, 0, cy, 13.5, 14.5, hc);
      c.fillStyle = hc;
      for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 4 - 3, cy - 10); c.lineTo(i * 4.6, cy - 21 + Math.abs(i) * 1.5); c.lineTo(i * 4 + 3, cy - 10); c.fill(); }
      c.beginPath(); c.moveTo(-9, cy + 8); c.lineTo(-4, cy + 20); c.lineTo(0, cy + 11); c.lineTo(5, cy + 19); c.lineTo(9, cy + 8); c.fill();
      c.strokeStyle = hl; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-7, cy - 6); c.quadraticCurveTo(-2, cy - 12, 5, cy - 8); c.stroke();
    } else {
      ell(c, 0, cy, 14.5, 15, hc);
      // rambut panjang bergelombang sampai pinggang
      c.fillStyle = hc; c.beginPath(); c.moveTo(-15, cy + 2); c.quadraticCurveTo(-24, -120, -19, -96);
      c.quadraticCurveTo(-14, -86, -8, -92); c.quadraticCurveTo(-3, -84, 3, -91); c.quadraticCurveTo(9, -84, 15, -93); c.quadraticCurveTo(24, -112, 15, cy + 2); c.closePath(); c.fill();
      c.strokeStyle = hl; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-6, cy - 8); c.quadraticCurveTo(-12, -130, -8, -104); c.moveTo(7, cy - 8); c.quadraticCurveTo(12, -128, 9, -102); c.stroke();
      c.fillStyle = '#f4f4ff'; c.beginPath(); c.arc(-11, cy - 6, 3, 0, 7); c.arc(-14, cy - 3, 2.4, 0, 7); c.fill(); // jepit kupu-kupu
    }
  }

  function drawBackCycle(c, ch, ph, anim) {
    const m = ch.sex === 'm';
    const sw = Math.sin(ph);
    // roda belakang (dari belakang tampak tipis & tinggi)
    c.fillStyle = '#16161a'; c.beginPath(); c.ellipse(0, -34, 5, 34, 0, 0, 7); c.fill();
    c.fillStyle = '#6a6a72'; c.beginPath(); c.ellipse(0, -34, 2, 30, 0, 0, 7); c.fill();
    c.fillStyle = '#c0392b'; rr(c, -3, -78, 6, 40, 3); c.fill(); // rangka
    c.fillStyle = '#222'; rr(c, -8, -82, 16, 6, 3); c.fill(); // sadel
    line(c, -23, -104, 23, -104, 3.2, '#222'); c.fillStyle = '#111'; c.fillRect(-27, -107, 7, 6); c.fillRect(20, -107, 7, 6); // setang
    // kaki mengayuh
    for (let k = 0; k < 2; k++) {
      const sg = k ? 1 : -1, d = (k ? sw : -sw) * 13;
      const fy = -22 + d, fx = sg * 11;
      c.strokeStyle = m ? ch.bottom : ch.skin; c.lineWidth = 11; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sg * 8, -80); c.lineTo(fx, fy - 18); c.stroke();
      if (!m) { c.strokeStyle = ch.bottom; c.lineWidth = 12; c.beginPath(); c.moveTo(sg * 8, -80); c.lineTo(sg * 10, -66); c.stroke(); }
      c.strokeStyle = m ? ch.bottom : ch.skin; c.lineWidth = 9; c.beginPath(); c.moveTo(fx, fy - 18); c.lineTo(fx, fy); c.stroke();
      ell(c, fx, fy + 2, 8, 4.5, ch.shoes);
    }
    // badan condong ke depan
    const sh = m ? 22 : 18;
    c.fillStyle = ch.top; c.beginPath(); c.moveTo(-sh, -118); c.quadraticCurveTo(0, -125, sh, -118); c.lineTo(11, -78); c.lineTo(-11, -78); c.closePath(); c.fill();
    if (!m) { c.fillStyle = ch.skin; c.beginPath(); c.moveTo(-sh + 1, -118); c.quadraticCurveTo(0, -124, sh - 1, -118); c.lineTo(sh - 2, -112); c.quadraticCurveTo(0, -117, -sh + 2, -112); c.fill(); }
    // lengan ke setang
    line(c, -sh + 2, -116, -23, -104, 9, ch.top); line(c, sh - 2, -116, 23, -104, 9, ch.top);
    ell(c, -23, -104, 4.5, 4.5, ch.skin); ell(c, 23, -104, 4.5, 4.5, ch.skin);
    // kepala + helm
    c.fillStyle = ch.skin; rr(c, -4.5, -130, 9, 10, 3); c.fill();
    if (!m) { c.fillStyle = ch.hair; c.beginPath(); c.moveTo(-12, -140); c.quadraticCurveTo(-19, -108, -14, -84); c.quadraticCurveTo(0, -78, 14, -84); c.quadraticCurveTo(19, -108, 12, -140); c.fill(); }
    ell(c, 0, -139, 13, 12, ch.hair);
    const hc = '#2a6bd6'; c.fillStyle = hc; c.beginPath(); c.ellipse(0, -142, 15, 12.5, 0, Math.PI, 0); c.fill();
    c.fillRect(-15, -142, 30, 3); c.fillStyle = shade(hc, 1.5); c.fillRect(-2, -154, 4, 11);
  }

  // ---------------------------------------------------------------------
  // DARI DEPAN (layar pilih karakter)
  // ---------------------------------------------------------------------
  function drawFront(c, ch, x, y, s) {
    const m = ch.sex === 'm';
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 1, 42, 8, 0, 0, 7); c.fill();
    const sh = m ? 25 : 19.5, wa = m ? 19 : 13.5, hipY = -92, shY = -142;
    // kaki + sepatu
    if (m) {
      for (const sg of [-1, 1]) {
        c.fillStyle = ch.bottom; rr(c, sg * 11 - 12.5, hipY, 25, 78, 7); c.fill();
        c.fillStyle = shade(ch.bottom, 1.35); rr(c, sg * 11 - 12.5 + (sg > 0 ? 17 : -1), hipY + 14, 8, 22, 3); c.fill(); // saku cargo
        c.strokeStyle = shade(ch.bottom, 1.5); c.lineWidth = 1; c.beginPath(); c.moveTo(sg * 11, hipY + 20); c.lineTo(sg * 11, -16); c.stroke();
        c.fillStyle = ch.shoes; rr(c, sg * 11 - 13, -14, 26, 14, 6); c.fill();
        c.fillStyle = shade(ch.shoes, 0.78); c.fillRect(sg * 11 - 13, -4, 26, 3.5);
      }
      c.fillStyle = shade(ch.bottom, 0.8); c.fillRect(-wa, hipY + 14, wa * 2, 70);
    } else {
      for (const sg of [-1, 1]) {
        c.fillStyle = ch.skin; rr(c, sg * 8 - 6, -64, 12, 38, 5); c.fill();
        c.fillStyle = ch.shoes; rr(c, sg * 9 - 9.5, -30, 19, 30, 6); c.fill();
        c.fillStyle = shade(ch.shoes, 0.78); c.fillRect(sg * 9 - 9.5, -23, 19, 2); c.fillRect(sg * 9 - 9.5, -15, 19, 2);
        c.fillStyle = shade(ch.shoes, 0.9); c.fillRect(sg * 9 - 11, -5, 22, 5);
      }
      c.fillStyle = ch.bottom; c.beginPath(); c.moveTo(-wa, hipY - 6); c.lineTo(wa, hipY - 6); c.lineTo(wa + 14, -60); c.lineTo(-wa - 14, -60); c.closePath(); c.fill();
      c.strokeStyle = shade(ch.bottom, 1.6); c.lineWidth = 1;
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 3.2, hipY - 4); c.lineTo(i * 6.4, -61); c.stroke(); }
      c.fillStyle = '#2b2b30'; c.fillRect(-wa, hipY - 8, wa * 2, 4); c.fillStyle = '#c9c9d2'; c.fillRect(-2.5, hipY - 8.5, 5, 5);
    }
    // lengan
    for (const sg of [-1, 1]) {
      line(c, sg * (sh - 3), shY + 6, sg * (sh + 3), -96, m ? 12 : 10.5, ch.top);
      c.fillStyle = shade(ch.top, 0.78); c.beginPath(); c.arc(sg * (sh + 3), -96, m ? 6.4 : 5.6, 0, 7); c.fill();
      c.fillStyle = ch.skin; c.beginPath(); c.arc(sg * (sh + 3), -90, 5.3, 0, 7); c.fill();
    }
    // badan
    c.fillStyle = ch.top; c.beginPath(); c.moveTo(-sh, shY + 4); c.quadraticCurveTo(0, shY - 5, sh, shY + 4); c.lineTo(wa + 3, hipY - 2); c.lineTo(-wa - 3, hipY - 2); c.closePath(); c.fill();
    if (m) {
      c.fillStyle = shade(ch.top, 0.8); c.beginPath(); c.moveTo(-15, shY - 1); c.quadraticCurveTo(0, shY + 18, 15, shY - 1); c.lineTo(11, shY - 8); c.lineTo(-11, shY - 8); c.fill();
      c.fillStyle = '#17171c'; c.beginPath(); c.moveTo(-9, shY - 5); c.quadraticCurveTo(0, shY + 10, 9, shY - 5); c.fill();
      c.strokeStyle = '#d8d8e0'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-5, shY + 4); c.lineTo(-6, shY + 22); c.moveTo(5, shY + 4); c.lineTo(6, shY + 22); c.stroke();
      c.fillStyle = shade(ch.top, 0.86); rr(c, -17, hipY - 24, 34, 18, 6); c.fill(); // kantong kanguru
      c.fillStyle = shade(ch.top, 0.9); c.fillRect(-wa - 3, hipY - 8, wa * 2 + 6, 7);
      c.strokeStyle = '#cfc6c8'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-9, shY + 26); c.lineTo(-3, shY + 30); c.lineTo(-10, shY + 33); c.lineTo(-2, shY + 36); c.moveTo(3, shY + 26); c.lineTo(10, shY + 29); c.lineTo(4, shY + 33); c.lineTo(11, shY + 36); c.stroke();
      line(c, -6, shY + 2, 0, shY + 10, 1.2, '#cfcfd8'); line(c, 6, shY + 2, 0, shY + 10, 1.2, '#cfcfd8');
    } else {
      c.fillStyle = ch.skin; c.beginPath(); c.moveTo(-sh + 1, shY + 1); c.quadraticCurveTo(0, shY - 7, sh - 1, shY + 1); c.lineTo(sh - 2, shY + 11); c.quadraticCurveTo(0, shY + 17, -sh + 2, shY + 11); c.closePath(); c.fill();
      c.strokeStyle = '#d8d8e0'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, shY - 2); c.lineTo(0, shY + 12); c.stroke();
      line(c, -2.5, shY + 7, 2.5, shY + 7, 1, '#d8d8e0'); // kalung salib
      c.fillStyle = '#d8d8e0'; c.fillRect(-1, shY + 10, 2, 8); c.fillRect(-3.5, shY + 12.5, 7, 1.8);
    }
    // leher & kepala
    c.fillStyle = ch.skin; rr(c, -5.5, shY - 12, 11, 12, 3); c.fill();
    drawFace(c, ch, m);
    c.restore();
  }

  function drawFace(c, ch, m) {
    const cy = -158;
    const hc = ch.hair, hl = shade(ch.hair, 1.9);
    if (!m) { // rambut belakang panjang
      c.fillStyle = hc; c.beginPath(); c.moveTo(-17, cy - 2); c.quadraticCurveTo(-26, -120, -21, -94); c.lineTo(-10, -96); c.lineTo(-9, -130); c.lineTo(9, -130); c.lineTo(10, -96); c.lineTo(21, -94); c.quadraticCurveTo(26, -120, 17, cy - 2); c.closePath(); c.fill();
    }
    ell(c, 0, cy, 12.4, 14.2, ch.skin);                       // wajah
    ell(c, 0, cy + 6, 9.6, 9.6, ch.skin);
    // mata
    for (const sg of [-1, 1]) {
      const ex = sg * 5.6, ey = cy + 2;
      ell(c, ex, ey, 3.1, 3.6, '#fff'); ell(c, ex, ey + 0.3, 2.5, 3, '#2a1c16'); ell(c, ex - 0.7, ey - 0.8, 0.9, 0.9, '#fff');
      c.strokeStyle = '#1b1b20'; c.lineWidth = 1; c.beginPath(); c.moveTo(ex - 3.5, ey - 3); c.quadraticCurveTo(ex, ey - 4.8, ex + 3.5, ey - 3); c.stroke();
      c.lineWidth = 1.1; c.strokeStyle = shade(ch.hair, 1.1); c.beginPath(); c.moveTo(ex - 3.6, ey - 7); c.lineTo(ex + 3.6, ey - 6.4 + (m ? 0.6 : 0)); c.stroke();
    }
    line(c, 0, cy + 6, 0.6, cy + 8.6, 0.9, shade(ch.skin, 0.8)); // hidung
    c.strokeStyle = m ? '#9a5b52' : '#c9606a'; c.lineWidth = m ? 1 : 1.4; c.beginPath(); c.moveTo(-2.6, cy + 12); c.quadraticCurveTo(0, cy + (m ? 13 : 14), 2.6, cy + 12); c.stroke();
    if (!m) { ell(c, -8, cy + 8, 2.6, 1.6, 'rgba(255,120,130,.35)'); ell(c, 8, cy + 8, 2.6, 1.6, 'rgba(255,120,130,.35)'); }
    // rambut depan
    c.fillStyle = hc;
    if (m) {
      c.beginPath(); c.moveTo(-14, cy + 2); c.quadraticCurveTo(-17, cy - 20, 0, cy - 19); c.quadraticCurveTo(17, cy - 20, 14, cy + 2);
      c.lineTo(11, cy - 6); c.lineTo(8, cy - 1); c.lineTo(4, cy - 9); c.lineTo(0, cy - 2); c.lineTo(-4, cy - 9); c.lineTo(-8, cy - 1); c.lineTo(-11, cy - 6); c.closePath(); c.fill();
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 5 - 3, cy - 15); c.lineTo(i * 5.6, cy - 23 + Math.abs(i)); c.lineTo(i * 5 + 3, cy - 15); c.fill(); }
      c.strokeStyle = hl; c.lineWidth = 1; c.beginPath(); c.moveTo(-6, cy - 14); c.quadraticCurveTo(0, cy - 18, 7, cy - 13); c.stroke();
    } else {
      c.beginPath(); c.moveTo(-15, cy + 12); c.quadraticCurveTo(-18, cy - 22, 0, cy - 19); c.quadraticCurveTo(18, cy - 22, 15, cy + 12);
      c.quadraticCurveTo(12, cy - 2, 7, cy - 8); c.quadraticCurveTo(2, cy - 2, 0, cy - 9); c.quadraticCurveTo(-2, cy - 2, -7, cy - 8); c.quadraticCurveTo(-12, cy - 2, -15, cy + 12); c.closePath(); c.fill();
      c.strokeStyle = hl; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-8, cy - 15); c.quadraticCurveTo(-2, cy - 19, 6, cy - 15); c.stroke();
      c.fillStyle = '#f4f4ff'; c.beginPath(); c.arc(-11.5, cy - 8, 2.8, 0, 7); c.arc(-14.2, cy - 5, 2.2, 0, 7); c.fill();
    }
  }

  OS.Char = { SKINS, HAIRS, TOPS, BOTTOMS, PRESETS, NPC, make, drawBack, drawFront, shade };
})(typeof window !== 'undefined' ? window : globalThis);
