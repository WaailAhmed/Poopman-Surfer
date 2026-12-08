/* Poopman Surfer — "Govt. Poop High School": the corridor map. Desk-stack wagons (instead of trains),
   blackboard ramps, desk-bench hurdles, blackboard "JHUK JA!" bars, and an endless school corridor with
   lockers, classroom doors, notice boards, a first-floor gallery, skylights and ceiling fans. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, G = PM.G, C = PM.C, PI = Math.PI;
  const DISPLAY = '"Luckiest Guy", "Arial Black", Impact, sans-serif';
  const URDU = '"Noto Nastaliq Urdu", "Urdu Typesetting", "Segoe UI", serif';
  const HAND = '"Baloo 2", "Comic Sans MS", sans-serif';
  const mat = (tex, o) => new T.MeshToonMaterial(Object.assign({ map: tex, gradientMap: PM.grad }, o || {}));
  const grain = (g, w, h, n, a, col = '0,0,0') => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${col},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 1 + Math.random() * 2); } };
  const text = (g, s, x, y, size, color, font = DISPLAY, maxW, align = 'center') => { g.fillStyle = color; g.font = `${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, maxW); };
  function chalkboard(g, x, y, w, h, frame = '#8a5a2b') {
    g.fillStyle = frame; g.fillRect(x - 8, y - 8, w + 16, h + 16);
    g.fillStyle = '#2f5d46'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.beginPath(); g.ellipse(x + Math.random() * w, y + Math.random() * h, 14 + Math.random() * 40, 4 + Math.random() * 10, Math.random(), 0, PI * 2); g.fill(); }
  }
  function poopDoodle(g, x, y, s, col = 'rgba(255,255,255,0.9)') {
    g.strokeStyle = col; g.lineWidth = Math.max(2, s * 0.08); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x, y - i * s * 0.32, s * (0.55 - i * 0.15), s * 0.18, 0, 0, PI * 2); g.stroke(); }
    g.fillStyle = col; for (const d of [-1, 1]) { g.beginPath(); g.arc(x + d * s * 0.16, y - s * 0.32, s * 0.05, 0, PI * 2); g.fill(); }
    g.beginPath(); g.arc(x, y - s * 0.2, s * 0.12, 0.2, PI - 0.2); g.stroke();
  }

  // ======================================================================= desk-stack wagons ("trains")
  const SCHEMES = [
    { panel: '#3f8a5c', dark: '#2a5f3f', msg: 'NO RUNNING!', ur: 'بھاگنا منع ہے' },
    { panel: '#2f63a8', dark: '#1f4374', msg: 'HOMEWORK DUE', ur: 'ہوم ورک کرو' },
    { panel: '#a8402f', dark: '#74291e', msg: '2 + 2 = POOP', ur: 'حساب کا پیریڈ' },
    { panel: '#d3a12f', dark: '#94701c', msg: 'SILENCE PLEASE', ur: 'خاموش رہیں' },
  ];
  const GRAFFITI = ['POOP MAN WAS HERE', 'ALI + SANA', 'BER = LIFE', 'RUN!!', 'MUNAWWAR IS WATCHING', 'TOOT', 'MATHS = PAIN', 'I ❤ BER'];
  function deskSideTex(s, idx) {
    return PM.tex(PM.canvas(1024, 288, (g, w, h) => {
      g.fillStyle = '#231a12'; g.fillRect(0, 0, w, h);
      const r = PM.seeded(17 + idx * 7), tierH = h / 3;
      for (let tier = 0; tier < 3; tier++) {
        const y0 = tier * tierH, off = tier % 2 ? 70 : 0;
        for (let x = -off; x < w; x += 170) {
          const dw = 162;
          g.fillStyle = '#87909a'; g.fillRect(x + 10, y0 + 58, 8, tierH - 58); g.fillRect(x + dw - 18, y0 + 58, 8, tierH - 58); g.fillRect(x + 10, y0 + tierH - 16, dw - 20, 6);
          g.fillStyle = s.panel; g.fillRect(x + 4, y0 + 14, dw - 8, 46);
          g.strokeStyle = s.dark; g.lineWidth = 4; g.strokeRect(x + 7, y0 + 17, dw - 14, 40);
          g.fillStyle = '#cf9257'; g.fillRect(x, y0 + 3, dw, 12); g.fillStyle = '#9c6534'; g.fillRect(x, y0 + 13, dw, 3);
          const k = r();
          if (k < 0.3) text(g, GRAFFITI[Math.floor(r() * GRAFFITI.length)], x + dw / 2, y0 + 38, 15, 'rgba(255,255,255,0.85)', HAND, dw - 20);
          else if (k < 0.42) poopDoodle(g, x + dw / 2, y0 + 50, 30);
          else if (k < 0.55 && tier > 0) { // a school bag hanging off the desk
            const bc = ['#e63946', '#3a86ff', '#ffb703', '#8338ec'][Math.floor(r() * 4)];
            g.fillStyle = bc; PM.roundRect(g, x + 40 + r() * 60, y0 + 42, 46, 40, 10); g.fill();
            g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 48 + r() * 50, y0 + 58, 30, 6);
          }
          if (r() < 0.25) { g.fillStyle = 'rgba(30,40,120,0.55)'; g.beginPath(); g.arc(x + r() * dw, y0 + 20 + r() * 30, 3 + r() * 6, 0, PI * 2); g.fill(); } // ink blot
        }
      }
    }));
  }
  function deskFrontTex(s, idx) {
    return PM.tex(PM.canvas(256, 352, (g, w, h) => {
      g.fillStyle = '#7a4f28'; g.fillRect(0, 0, w, h);
      chalkboard(g, 18, 20, w - 36, 210, '#a06a35');
      text(g, s.msg, w / 2, 62, 30, 'rgba(255,255,255,0.95)', DISPLAY, w - 50);
      text(g, s.ur, w / 2, 112, 26, 'rgba(255,240,170,0.95)', URDU, w - 50);
      poopDoodle(g, w / 2 - 50, 200, 56);
      text(g, 'RUN!', w / 2 + 52, 176, 30, 'rgba(255,190,190,0.95)', DISPLAY);
      g.fillStyle = '#ddd'; g.fillRect(28, 236, 36, 10); g.fillStyle = '#f4e9d0'; g.fillRect(70, 238, 24, 6); // duster + chalk
      // painted "eyes" so you can read it as an incoming wagon
      for (const x of [70, 186]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, 282, 30, 18, 0, 0, PI * 2); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(x + 6, 286, 9, 0, PI * 2); g.fill(); }
      for (let x = -20, i = 0; x < w; x += 24, i++) { g.fillStyle = i % 2 ? '#111' : '#ffcc00'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 24, h); g.lineTo(x + 48, h - 26); g.lineTo(x + 24, h - 26); g.fill(); }
    }), { wrap: false });
  }
  const endTex = PM.tex(PM.canvas(128, 176, (g, w, h) => {
    g.fillStyle = '#b98a57'; g.fillRect(0, 0, w, h); grain(g, w, h, 300, 0.12, '80,40,10');
    g.strokeStyle = '#8b5e33'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
    text(g, 'GOVT.', w / 2, 60, 22, '#3a2410'); text(g, 'SCHOOL', w / 2, 86, 22, '#3a2410'); text(g, 'PROPERTY', w / 2, 112, 18, '#3a2410');
  }), { wrap: false });
  const topTex = PM.tex(PM.canvas(128, 512, (g, w, h) => {
    g.fillStyle = '#c98b4f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 46) { g.fillStyle = '#8a5a2f'; g.fillRect(0, y, w, 4); }
    grain(g, w, h, 500, 0.12, '90,45,10');
    const r = PM.seeded(3);
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(30,40,120,0.45)'; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 7, 0, PI * 2); g.fill(); }
    g.save(); g.translate(64, 260); g.rotate(-PI / 2); text(g, 'POOP MAN', 0, 0, 26, 'rgba(70,35,10,0.7)', HAND); g.restore();
    g.fillStyle = '#5e3a1b'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  }), { wrap: false });
  let deskMats = null;
  const dollyGeo = (() => {
    const b = new PM.Bag();
    b.add(G.box(2.2, 0.16, C.CAR - 0.4), 0x4a4f55, { pos: [0, 0.32, 0] });
    for (const z of [-4.6, -1.6, 1.6, 4.6]) for (const x of [-0.85, 0.85]) {
      b.add(G.cyl(0.15, 0.15, 0.12, 12), 0x222222, { pos: [x, 0.15, z], rot: [0, 0, PI / 2] });
      b.add(G.box(0.08, 0.12, 0.2), 0x9aa2aa, { pos: [x, 0.28, z] });
    }
    b.add(G.box(2.3, 0.08, 0.1), 0xffcc00, { pos: [0, 0.38, C.CAR / 2 - 0.2] });
    return PM.merge(b.parts.map((p) => p.g));
  })();
  function makeDeskWagon() {
    if (!deskMats) {
      const bottom = PM.toon(0x2a2a2a), roof = mat(topTex), end = mat(endTex);
      deskMats = SCHEMES.map((s, i) => { const side = mat(deskSideTex(s, i)), front = mat(deskFrontTex(s, i)); return { lead: [side, side, roof, bottom, front, end], car: [side, side, roof, bottom, end, end] }; });
    }
    const grp = new T.Group();
    const body = new T.Mesh(PM.carGeo, deskMats[0].car); body.castShadow = body.receiveShadow = true;
    grp.add(body, new T.Mesh(dollyGeo, PM.vcToon));
    grp.userData.setScheme = (i, lead) => { body.material = lead ? deskMats[i].lead : deskMats[i].car; };
    return grp;
  }

  // ======================================================================= blackboard ramp
  const rampSlope = PM.tex(PM.canvas(128, 256, (g, w, h) => {
    chalkboard(g, 8, 8, w - 16, h - 16, '#a06a35');
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 5; g.lineCap = 'round';
    for (let y = 40; y < h - 20; y += 64) { g.beginPath(); g.moveTo(w / 2 - 26, y + 24); g.lineTo(w / 2, y); g.lineTo(w / 2 + 26, y + 24); g.stroke(); }
    g.save(); g.translate(w / 2, h / 2); g.rotate(-PI / 2); text(g, 'UPAR CHARHO!', 0, 0, 20, 'rgba(255,240,160,0.9)', DISPLAY); g.restore();
  }), { wrap: false });
  const rampSide = PM.tex(PM.canvas(256, 128, (g, w, h) => {
    g.fillStyle = '#a06a35'; g.fillRect(0, 0, w, h); grain(g, w, h, 300, 0.15, '70,35,10');
    g.strokeStyle = '#6e4420'; g.lineWidth = 6; for (let x = 0; x < w; x += 40) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, 0); g.stroke(); }
    g.strokeStyle = '#5a3418'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
  }), { wrap: false });
  const rampMats = [mat(rampSlope), mat(rampSide)];
  const makeBoardRamp = () => { const m = new T.Mesh(PM.rampGeo, rampMats); m.castShadow = m.receiveShadow = true; return m; };

  // ======================================================================= desk-bench (jump over it)
  const deskFrontTex2 = PM.tex(PM.canvas(512, 112, (g, w, h) => {
    g.fillStyle = '#2f63a8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1f4374'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
    text(g, 'DESK No. 07', 90, h / 2, 26, 'rgba(255,255,255,0.9)', DISPLAY);
    text(g, 'POOP MAN WAS HERE', 330, h / 2 - 12, 24, 'rgba(255,255,255,0.85)', HAND);
    text(g, 'کودو!', 330, h / 2 + 22, 24, 'rgba(255,230,140,0.95)', URDU);
    poopDoodle(g, 470, 76, 40);
  }), { wrap: false });
  const deskBenchGeo = (() => {
    const b = new PM.Bag(), H = C.HURDLE_H, W = C.TW, WOOD = 0xcf9257, WOOD_D = 0x9c6534, STEEL = 0x7d858c;
    b.add(G.box(W, 0.07, 0.56), WOOD, { pos: [0, H - 0.05, -0.02], rot: [-0.09, 0, 0] });
    b.add(G.box(W, 0.03, 0.56), WOOD_D, { pos: [0, H - 0.09, -0.02], rot: [-0.09, 0, 0], outline: false });
    b.add(G.box(W - 0.1, 0.04, 0.42), 0x8a5a2f, { pos: [0, H - 0.27, -0.04] });
    b.add(G.box(W - 0.06, 0.5, 0.04), 0x1f4374, { pos: [0, H - 0.47, 0.2] });
    for (const x of [-W / 2 + 0.07, W / 2 - 0.07]) {
      for (const z of [0.2, -0.24]) b.add(G.cyl(0.03, 0.03, H - 0.08, 8), STEEL, { pos: [x, (H - 0.08) / 2, z] });
      b.add(G.box(0.05, 0.05, 1.0), STEEL, { pos: [x, 0.08, -0.4] });
      for (const z of [-0.5, -0.78]) b.add(G.cyl(0.028, 0.028, 0.46, 8), STEEL, { pos: [x, 0.23, z] });
    }
    b.add(G.box(W, 0.06, 0.34), WOOD, { pos: [0, 0.48, -0.64] }); // the bench
    b.add(G.box(W, 0.22, 0.04), WOOD_D, { pos: [0, 0.72, -0.8] }); // backrest
    // books + a lunch box on top
    for (let i = 0; i < 3; i++) b.add(G.box(0.34 - i * 0.03, 0.06, 0.26), [0xe63946, 0x3a86ff, 0x06d6a0][i], { pos: [0.55, H + 0.03 + i * 0.06, -0.04], rot: [-0.09, 0.2 * i, 0] });
    b.add(G.box(0.3, 0.12, 0.2), 0xffb703, { pos: [-0.6, H + 0.06, -0.06], rot: [-0.09, -0.3, 0] });
    b.add(G.cyl(0.04, 0.04, 0.08, 8), 0x1e2a6e, { pos: [-0.1, H + 0.04, -0.1] }); // inkpot
    return PM.merge(b.parts.map((p) => p.g));
  })();
  const deskFrontMat = mat(deskFrontTex2);
  const makeDeskBench = () => {
    const g = new T.Group();
    const m = new T.Mesh(deskBenchGeo, PM.vcToon); m.castShadow = true;
    const f = new T.Mesh(new T.PlaneGeometry(C.TW - 0.1, 0.46), deskFrontMat); f.position.set(0, C.HURDLE_H - 0.47, 0.225);
    g.add(m, f);
    return g;
  };

  // ======================================================================= blackboard bar (slide under it)
  const overTex = PM.tex(PM.canvas(512, 280, (g, w, h) => {
    chalkboard(g, 12, 12, w - 24, h - 24, '#a06a35');
    text(g, 'JHUK JA!', w / 2, 102, 92, 'rgba(255,255,255,0.95)');
    text(g, '▼ جھک جا ▼', w / 2, 196, 40, 'rgba(255,236,150,0.95)', URDU);
    poopDoodle(g, 70, 240, 44); poopDoodle(g, w - 70, 240, 44);
  }), { wrap: false });
  const overFrame = (() => {
    const b = new PM.Bag(), top = C.OVER_TOP + 0.2;
    for (const x of [-1.24, 1.24]) {
      b.add(G.box(0.14, top, 0.14), 0xa06a35, { pos: [x, top / 2, 0] });
      b.add(G.box(0.14, 0.1, 0.9), 0x7a4f28, { pos: [x, 0.05, 0] });
      for (const z of [0.38, -0.38]) b.add(G.box(0.08, 1.3, 0.08), 0x8a5a2b, { pos: [x, 0.62, z * 0.6], rot: [z > 0 ? 0.32 : -0.32, 0, 0] });
    }
    b.add(G.box(2.62, 0.12, 0.16), 0x7a4f28, { pos: [0, top, 0] });
    b.add(G.box(2.6, C.OVER_TOP - C.OVER_BOT + 0.06, 0.08), 0x6e4420, { pos: [0, (C.OVER_TOP + C.OVER_BOT) / 2, -0.03] });
    b.add(G.box(2.4, 0.05, 0.14), 0x8a5a2b, { pos: [0, C.OVER_BOT - 0.02, 0.04] }); // chalk ledge
    return PM.merge(b.parts.map((p) => p.g));
  })();
  const overMat = mat(overTex);
  const makeBoardBar = () => {
    const g = new T.Group();
    const f = new T.Mesh(overFrame, PM.vcToon); f.castShadow = true;
    const s = new T.Mesh(new T.PlaneGeometry(2.5, C.OVER_TOP - C.OVER_BOT), overMat); s.position.set(0, (C.OVER_TOP + C.OVER_BOT) / 2, 0.02);
    g.add(f, s);
    return g;
  };

  PM.THEMES = PM.THEMES || {};
  PM.THEMES.school = { car: makeDeskWagon, ramp: makeBoardRamp, hurdle: makeDeskBench, over: makeBoardBar, lights: PM.makeHeadlights, schemes: SCHEMES.length, honk: () => PM.audio.bell() };
  PM.THEMES.city = { car: PM.makeCar, ramp: PM.makeRamp, hurdle: PM.makeHurdle, over: PM.makeOverhead, lights: PM.makeHeadlights, schemes: PM.schemeCount, honk: () => PM.audio.horn() };

  // ======================================================================= the corridor
  const WALL_X = 8.6, CEIL = 16, UNIT = 25, UNITS = 12, LOW_H = 4.2;
  const DOORS = [['CLASS 6-B', 'جماعت ششم'], ['STAFF ROOM', 'سٹاف روم'], ['PRINCIPAL', 'پرنسپل'], ['SCIENCE LAB', 'سائنس لیب'], ['LIBRARY', 'لائبریری'],
    ['CANTEEN', 'کینٹین'], ['CHOWKIDAR ROOM', 'چوکیدار'], ['WASHROOM', 'واش روم'], ['CLASS 9-A', 'جماعت نہم'], ['COMPUTER LAB', 'کمپیوٹر لیب']];
  const POSTERS = [
    ['WANTED', 'POOP MAN', '#c81d25', true], ['NO RUNNING', 'IN CORRIDORS!', '#1d4e9e'], ['LOST:', '1 BER  :(', '#2e7d32'], ['SPORTS DAY', 'FRIDAY 9AM', '#e07a1f'],
    ['BER TREE', 'OUT OF BOUNDS', '#8c1c2c'], ['SAFAI', 'NISF IMAN', '#138a8a'], ['EXAMS', 'NEXT WEEK!!', '#5e2a84'], ['BEWARE OF', 'MUNAWWAR', '#333333'],
  ];
  const LOCKER_COLS = ['#2f63a8', '#c0392b', '#e0a526', '#2e8b57', '#8e44ad', '#16a085'];
  function lowerWallTex(v) {
    const PX = 51.2; // pixels per metre
    return PM.tex(PM.canvas(1280, 216, (g, w, h) => {
      const r = PM.seeded(100 + v * 13);
      g.fillStyle = '#f1e6cc'; g.fillRect(0, 0, w, h);
      grain(g, w, h, 500, 0.05);
      g.fillStyle = ['#3d7a74', '#7a3d3d', '#3d5a7a'][v % 3]; g.fillRect(0, h - 1.0 * PX, w, 1.0 * PX);
      g.fillStyle = '#fff6e0'; g.fillRect(0, h - 1.0 * PX - 4, w, 4);
      const lockers = (x0, n) => {
        const col = LOCKER_COLS[Math.floor(r() * LOCKER_COLS.length)], lw = 0.5 * PX, lh = 1.95 * PX, y0 = h - lh;
        for (let i = 0; i < n; i++) {
          const x = x0 + i * lw;
          g.fillStyle = col; g.fillRect(x, y0, lw - 1, lh);
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + lw - 3, y0, 2, lh);
          g.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 0; k < 4; k++) g.fillRect(x + 6, y0 + 8 + k * 5, lw - 13, 2);
          g.fillStyle = '#d9d9d9'; g.fillRect(x + lw - 9, y0 + lh * 0.45, 4, 12);
          g.fillStyle = '#fff'; g.fillRect(x + 6, y0 + 32, 12, 8); g.fillStyle = '#333'; g.font = 'bold 7px sans-serif'; g.textAlign = 'center'; g.fillText(String(100 + Math.floor(r() * 99)), x + 12, y0 + 38);
          if (r() < 0.08) poopDoodle(g, x + lw / 2, y0 + lh * 0.75, 18, 'rgba(255,255,255,0.7)');
        }
        return x0 + n * lw;
      };
      const door = (x0) => {
        const d = DOORS[Math.floor(r() * DOORS.length)], dw = 1.25 * PX, dh = 2.35 * PX, y0 = h - dh;
        g.fillStyle = '#5a3418'; g.fillRect(x0 - 6, y0 - 6, dw + 12, dh + 6);
        g.fillStyle = '#9c6534'; g.fillRect(x0, y0, dw, dh);
        g.strokeStyle = '#7a4c25'; g.lineWidth = 3; g.strokeRect(x0 + 6, y0 + dh * 0.45, dw - 12, dh * 0.48);
        g.fillStyle = '#9fd0e8'; g.fillRect(x0 + 12, y0 + 10, dw - 24, dh * 0.3);
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x0 + 16, y0 + 12, 5, dh * 0.28);
        g.fillStyle = '#e8c547'; g.beginPath(); g.arc(x0 + dw - 10, y0 + dh * 0.55, 3.5, 0, PI * 2); g.fill();
        g.fillStyle = '#1b3a5c'; PM.roundRect(g, x0 - 14, y0 - 36, dw + 28, 26, 5); g.fill();
        text(g, d[0], x0 + dw / 2, y0 - 23, 15, '#fff', DISPLAY, dw + 22);
        return x0 + dw;
      };
      const notice = (x0) => {
        const bw = 3 * PX, bh = 1.25 * PX, y0 = h - 2.35 * PX;
        g.fillStyle = '#6e4420'; g.fillRect(x0 - 5, y0 - 5, bw + 10, bh + 10);
        g.fillStyle = '#c9925a'; g.fillRect(x0, y0, bw, bh); grain(g, w, h, 0, 0);
        for (let i = 0; i < 3; i++) {
          const p = POSTERS[Math.floor(r() * POSTERS.length)], px = x0 + 8 + i * (bw - 16) / 3, pw = (bw - 16) / 3 - 8, py = y0 + 6 + r() * 6;
          g.save(); g.translate(px + pw / 2, py + bh / 2 - 8); g.rotate((r() - 0.5) * 0.12);
          g.fillStyle = '#fffaf0'; g.fillRect(-pw / 2, -bh / 2 + 6, pw, bh - 16);
          g.fillStyle = p[2]; g.fillRect(-pw / 2, -bh / 2 + 6, pw, 15);
          text(g, p[0], 0, -bh / 2 + 14, 12, '#fff', DISPLAY, pw - 4);
          text(g, p[1], 0, p[3] ? bh / 2 - 18 : 4, 12, '#222', DISPLAY, pw - 4);
          if (p[3]) poopDoodle(g, 0, 6, 22, '#6b3b15');
          g.fillStyle = '#e63946'; g.beginPath(); g.arc(0, -bh / 2 + 4, 3, 0, PI * 2); g.fill();
          g.restore();
        }
        return x0 + bw;
      };
      const cooler = (x0) => { // painted fire-hose box / water tap sign
        const y0 = h - 2.0 * PX;
        g.fillStyle = '#c0392b'; g.fillRect(x0, y0, 0.6 * PX, 0.8 * PX); g.fillStyle = '#fff'; g.fillRect(x0 + 6, y0 + 6, 0.6 * PX - 12, 0.8 * PX - 12);
        g.strokeStyle = '#c0392b'; g.lineWidth = 3; g.beginPath(); g.arc(x0 + 0.3 * PX, y0 + 0.4 * PX, 10, 0, PI * 2); g.stroke();
        return x0 + 0.6 * PX;
      };
      let x = 0.4 * PX;
      const plan = [['lockers', 8], ['door'], ['notice'], ['lockers', 6], ['door'], ['cooler'], ['lockers', 7], ['door'], ['notice']];
      if (v % 2) plan.reverse();
      for (const [k, n] of plan) {
        if (x > w - 1.5 * PX) break;
        if (k === 'lockers') x = lockers(x, Math.min(n, Math.floor((w - x - 0.3 * PX) / (0.5 * PX))));
        else if (k === 'door') x = door(x + 0.5 * PX);
        else if (k === 'notice') x = notice(x + 0.5 * PX);
        else x = cooler(x + 0.4 * PX);
        x += 0.5 * PX;
      }
    }), { wrap: false });
  }
  const BANNERS = [['GOVT. POOP HIGH SCHOOL', '#1d4e9e', '#ffd447'], ['علم روشنی ہے', '#2e7d32', '#ffffff'], ['ANNUAL SPORTS DAY', '#c81d25', '#ffe066'], ['صفائی نصف ایمان ہے', '#6b3b15', '#fff4d6']];
  function upperWallTex(v) {
    const PX = 1024 / UNIT, H = CEIL - LOW_H;
    return PM.tex(PM.canvas(1024, Math.round(H * PX), (g, w, h) => {
      g.fillStyle = '#f4ead4'; g.fillRect(0, 0, w, h); grain(g, w, h, 400, 0.04);
      // first-floor level (behind the gallery railing): classroom doors and windows
      const yF = h - 4.0 * PX;
      g.fillStyle = '#e3d3b0'; g.fillRect(0, yF, w, 4.0 * PX);
      for (let i = 0; i < 4; i++) {
        const x = 60 + i * 250;
        g.fillStyle = '#9c6534'; g.fillRect(x, h - 2.4 * PX, 1.2 * PX, 2.4 * PX);
        g.fillStyle = '#9fd0e8'; g.fillRect(x + 6, h - 2.3 * PX, 1.2 * PX - 12, 0.7 * PX);
        g.fillStyle = '#5a3418'; g.fillRect(x + 90, h - 2.0 * PX, 2.4 * PX, 1.2 * PX); g.fillStyle = '#a9d6ea'; g.fillRect(x + 95, h - 1.95 * PX, 2.4 * PX - 10, 1.2 * PX - 10);
        g.strokeStyle = '#5a3418'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + 95 + k * (2.4 * PX - 10) / 4, h - 1.95 * PX); g.lineTo(x + 95 + k * (2.4 * PX - 10) / 4, h - 0.85 * PX); g.stroke(); }
      }
      // clerestory windows full of sky, banner in the middle
      const wy = 0.8 * PX, wh = yF - wy - 0.8 * PX;
      for (const x of [0.8 * PX, 17 * PX]) {
        const ww = 7.2 * PX;
        g.fillStyle = '#d6c6a4'; g.fillRect(x - 6, wy - 6, ww + 12, wh + 12);
        const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#6fbcf2'); gr.addColorStop(1, '#d4ecfa');
        g.fillStyle = gr; g.fillRect(x, wy, ww, wh);
        g.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + 40 + k * 80, wy + 30 + (k % 2) * 25, 30, 10, 0, 0, PI * 2); g.fill(); }
        g.fillStyle = '#f4ead4'; for (let k = 1; k < 4; k++) g.fillRect(x + (k * ww) / 4 - 3, wy, 6, wh); g.fillRect(x, wy + wh / 2 - 3, ww, 6);
      }
      const b = BANNERS[v % BANNERS.length], bx = 8.6 * PX, bw = 7.8 * PX, by = wy + 10, bh = 1.7 * PX;
      g.fillStyle = b[1]; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bw, by); g.lineTo(bx + bw, by + bh); g.lineTo(bx + bw / 2, by + bh + 16); g.lineTo(bx, by + bh); g.closePath(); g.fill();
      g.strokeStyle = '#ffd447'; g.lineWidth = 4; g.stroke();
      text(g, b[0], bx + bw / 2, by + bh / 2 + 2, /[؀-ۿ]/.test(b[0]) ? 30 : 30, b[2], /[؀-ۿ]/.test(b[0]) ? URDU : DISPLAY, bw - 20);
      // a big wall clock
      const cx = bx + bw / 2, cy = by + bh + 1.9 * PX;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 26, 0, PI * 2); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 5; g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 18); g.moveTo(cx, cy); g.lineTo(cx + 13, cy + 4); g.stroke();
    }), { wrap: false });
  }

  class SchoolWorld {
    constructor(scene) {
      this.scene = scene;
      this.group = new T.Group(); scene.add(this.group);
      this.bg = new T.Color(0xefdcb8);
      this.fogObj = new T.Fog(0xefdcb8, 55, 235);
      this.light = { sky: 0xfff3dd, ground: 0xa88a66, hemi: 1.5, sun: 0xfff2dc, sunI: 2.2 };
      this._floor(); this._walls(); this._ceiling(); this._props();
    }
    _floor() {
      const tile = PM.tex(PM.canvas(256, 256, (g, w, h) => {
        const cols = ['#e9dcc3', '#dccdb1'];
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
          g.fillStyle = cols[(i + j) % 2]; g.fillRect(i * 128, j * 128, 128, 128);
          for (let k = 0; k < 260; k++) { g.fillStyle = PM.pick(['#b9a582', '#8f7f66', '#c9b28d', '#a0b0a8', '#c08c74', '#fff7e6']); g.fillRect(i * 128 + Math.random() * 126, j * 128 + Math.random() * 126, 2 + Math.random() * 3, 2 + Math.random() * 2); }
        }
        g.fillStyle = '#a8977a'; g.fillRect(0, 0, w, 3); g.fillRect(0, 128, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(128, 0, 3, h);
      }));
      const FW = WALL_X * 2;
      tile.repeat.set(FW / 2.6, 400 / 2.6);
      this.floor = new T.Mesh(new T.PlaneGeometry(FW, 400), mat(tile));
      this.floor.rotation.x = -PI / 2; this.floor.receiveShadow = true;
      // shift the tile grid so tile seams sit on the lane boundaries
      tile.offset.set((0.5 - (((WALL_X + C.LANE / 2) / 2.6) % 0.5)) % 0.5, 0);
      this.group.add(this.floor);
      // painted lane lines (dashed tape) and a border strip by the walls
      const dash = PM.tex(PM.canvas(16, 64, (g) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, 16, 40); }));
      dash.repeat.set(1, 400 / 3);
      const dashMat = new T.MeshToonMaterial({ map: dash, gradientMap: PM.grad, transparent: true, alphaTest: 0.5 });
      const lines = new PM.Bag();
      this.lines = new T.Group();
      for (const x of [-C.LANE / 2, C.LANE / 2]) {
        const m = new T.Mesh(new T.PlaneGeometry(0.1, 400), dashMat); m.rotation.x = -PI / 2; m.position.set(x, 0.012, 0); m.receiveShadow = true; this.lines.add(m);
      }
      for (const s of [-1, 1]) lines.add(G.box(0.12, 0.02, 400), 0x1d4e9e, { pos: [s * (C.LANE * 1.5 + 0.45), 0.01, 0] });
      for (const s of [-1, 1]) lines.add(G.box(0.18, 0.2, 400), 0x5a3a20, { pos: [s * (WALL_X - 0.09), 0.1, 0] });
      const lm = new T.Mesh(PM.merge(lines.parts.map((p) => p.g)), PM.vcToon); lm.receiveShadow = true; this.lines.add(lm);
      this.group.add(this.lines);
    }
    _walls() {
      this.lowMats = [0, 1, 2, 3, 4, 5].map((i) => mat(lowerWallTex(i)));
      this.upMats = [0, 1, 2, 3].map((i) => mat(upperWallTex(i)));
      const frame = new PM.Bag();
      // pilaster at the unit boundary, gallery slab + railing, top cornice
      frame.add(G.box(0.55, CEIL, 0.8), 0xe6d6b5, { pos: [0.1, CEIL / 2, 0] });
      frame.add(G.box(0.65, 0.35, 0.9), 0xcab994, { pos: [0.1, 0.17, 0] });
      frame.add(G.box(1.6, 0.4, UNIT), 0xd9c7a2, { pos: [0.8, LOW_H + 0.2, -UNIT / 2] });
      frame.add(G.box(1.62, 0.08, UNIT), 0x9c6534, { pos: [0.8, LOW_H + 0.44, -UNIT / 2], outline: false });
      frame.add(G.box(0.1, 0.1, UNIT), 0x2f63a8, { pos: [1.55, LOW_H + 1.45, -UNIT / 2] });
      frame.add(G.box(0.06, 0.06, UNIT), 0x2f63a8, { pos: [1.55, LOW_H + 0.95, -UNIT / 2] });
      for (let k = 0; k < UNIT; k += 1.25) frame.add(G.box(0.06, 1.0, 0.06), 0x2f63a8, { pos: [1.55, LOW_H + 0.95, -k] });
      frame.add(G.box(0.5, 0.5, UNIT), 0xd9c7a2, { pos: [0.25, CEIL - 0.25, -UNIT / 2] });
      const frameGeo = PM.merge(frame.parts.map((p) => p.g));
      this.units = [];
      for (const side of [-1, 1]) for (let i = 0; i < UNITS; i++) {
        const u = new T.Group();
        const f = new T.Mesh(frameGeo, PM.vcToon); f.scale.x = -side; f.position.x = side * WALL_X; f.receiveShadow = true;
        const low = new T.Mesh(new T.PlaneGeometry(UNIT, LOW_H), this.lowMats[0]); low.rotation.y = -side * PI / 2; low.position.set(side * (WALL_X - 0.01), LOW_H / 2, -UNIT / 2); low.receiveShadow = true;
        const up = new T.Mesh(new T.PlaneGeometry(UNIT, CEIL - LOW_H), this.upMats[0]); up.rotation.y = -side * PI / 2; up.position.set(side * (WALL_X - 0.01), (CEIL + LOW_H) / 2, -UNIT / 2);
        u.add(f, low, up);
        u.userData = { side, low, up };
        this.group.add(u); this.units.push(u);
      }
    }
    _ceiling() {
      const tex = PM.tex(PM.canvas(256, 256, (g, w, h) => {
        g.fillStyle = '#ece3d2'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#d3c6ad'; g.fillRect(0, 0, w, 18); g.fillRect(0, 128, w, 18);
        for (const y of [44, 172]) { // skylights
          const gr = g.createLinearGradient(0, y, 0, y + 60); gr.addColorStop(0, '#bfe6ff'); gr.addColorStop(1, '#eaf7ff');
          g.fillStyle = '#b8aa8f'; g.fillRect(w / 2 - 70, y - 4, 140, 68); g.fillStyle = gr; g.fillRect(w / 2 - 66, y, 132, 60);
          g.fillStyle = '#b8aa8f'; g.fillRect(w / 2 - 2, y, 4, 60);
        }
        g.fillStyle = '#ffffff'; for (const x of [34, w - 46]) for (const y of [60, 188]) { g.fillRect(x, y, 12, 40); }
      }));
      tex.repeat.set(1, 400 / 12.5);
      this.ceiling = new T.Mesh(new T.PlaneGeometry(WALL_X * 2, 400), new T.MeshBasicMaterial({ map: tex, fog: true }));
      this.ceiling.rotation.x = PI / 2; this.ceiling.position.y = CEIL;
      this.group.add(this.ceiling);
      // bunting across the corridor, high up
      const flags = new PM.Bag(), FC = [0xe63946, 0xffb703, 0x2a9d8f, 0x3a86ff, 0x8338ec, 0xff006e];
      for (let k = 0; k <= 22; k++) {
        const u = k / 22, x = -WALL_X + 0.6 + u * (WALL_X * 2 - 1.2), y = CEIL - 1.3 - Math.sin(PI * u) * 0.55;
        if (k < 22) flags.add(new T.ConeGeometry(0.22, 0.5, 3), FC[k % FC.length], { pos: [x + 0.37, y - 0.25, 0], rot: [PI, 0, 0], scale: [1, 1, 0.15], outline: false });
      }
      this.buntGeo = PM.merge(flags.parts.map((p) => p.g));
      this.bunting = [];
      for (let i = 0; i < 6; i++) { const m = new T.Mesh(this.buntGeo, PM.vcToon); this.group.add(m); this.bunting.push(m); }
      // ceiling fans over the side aisles (well clear of the camera's path)
      const fan = new PM.Bag();
      fan.add(G.cyl(0.04, 0.04, 2.2, 6), 0x6b6b6b, { pos: [0, -1.1, 0] });
      fan.add(G.cyl(0.22, 0.18, 0.22, 14), 0x8a5a2b, { pos: [0, -2.3, 0] });
      const fanBody = PM.merge(fan.parts.map((p) => p.g));
      const blade = new PM.Bag();
      for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; blade.add(G.box(1.25, 0.03, 0.22), 0x9c6534, { pos: [Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7], rot: [0.12, -a, 0] }); }
      const bladeGeo = PM.merge(blade.parts.map((p) => p.g));
      this.fans = [];
      for (let i = 0; i < 12; i++) {
        const g = new T.Group(), b = new T.Mesh(bladeGeo, PM.vcToon); b.position.y = -2.4;
        g.add(new T.Mesh(fanBody, PM.vcToon), b); g.userData.blades = b; g.userData.side = i % 2 ? 1 : -1;
        this.group.add(g); this.fans.push(g);
      }
    }
    _props() {
      const make = (fn) => { const b = new PM.Bag(); fn(b); return PM.merge(b.parts.map((p) => p.g)); };
      this.propGeos = [
        make((b) => { // water cooler
          b.add(G.box(0.6, 1.0, 0.5), 0x2f63a8, { pos: [0, 0.5, 0] }); b.add(G.cyl(0.26, 0.26, 0.55, 14), 0xdfe9ef, { pos: [0, 1.28, 0] });
          b.add(G.box(0.06, 0.06, 0.12), 0xb0b0b0, { pos: [0.12, 0.8, 0.28] }); b.add(G.box(0.06, 0.06, 0.12), 0xb0b0b0, { pos: [-0.12, 0.8, 0.28] });
        }),
        make((b) => { // dustbin
          b.add(G.cyl(0.26, 0.21, 0.75, 14), 0x2e8b57, { pos: [0, 0.375, 0] }); b.add(G.cyl(0.28, 0.28, 0.06, 14), 0x23704a, { pos: [0, 0.78, 0] });
          b.add(G.box(0.3, 0.12, 0.02), 0xffffff, { pos: [0, 0.45, 0.24], outline: false });
        }),
        make((b) => { // potted plant
          b.add(G.cyl(0.3, 0.22, 0.5, 12), 0xc0623b, { pos: [0, 0.25, 0] });
          for (let i = 0; i < 6; i++) { const a = i * 1.1; b.add(G.sphere(0.25, 8, 6), i % 2 ? 0x3f9a3a : 0x2f7d32, { pos: [Math.cos(a) * 0.18, 0.75 + (i % 3) * 0.18, Math.sin(a) * 0.18] }); }
        }),
        make((b) => { // stacked chairs
          for (let i = 0; i < 3; i++) {
            const y = i * 0.14;
            b.add(G.box(0.48, 0.05, 0.46), 0xcf9257, { pos: [0, 0.46 + y, 0] }); b.add(G.box(0.48, 0.36, 0.04), 0xcf9257, { pos: [0, 0.72 + y, -0.22] });
            for (const x of [-0.21, 0.21]) for (const z of [-0.2, 0.2]) b.add(G.cyl(0.018, 0.018, 0.46, 6), 0x7d858c, { pos: [x, 0.23 + y, z] });
          }
        }),
        make((b) => { // trophy cabinet
          b.add(G.box(1.4, 1.9, 0.45), 0x7a4f28, { pos: [0, 0.95, 0] });
          b.add(G.box(1.26, 1.7, 0.02), 0xbfe3f2, { pos: [0, 1.0, 0.23], outline: false });
          for (const y of [0.55, 1.05, 1.55]) {
            b.add(G.box(1.26, 0.03, 0.4), 0x5a3418, { pos: [0, y - 0.2, 0], outline: false });
            for (const x of [-0.4, 0, 0.4]) { b.add(G.cyl(0.04, 0.1, 0.18, 8), 0xe8b923, { pos: [x, y - 0.06, 0.05] }); b.add(G.sphere(0.08, 8, 6), 0xffd447, { pos: [x, y + 0.07, 0.05] }); }
          }
        }),
        make((b) => { // mop bucket + "WET FLOOR" sign
          b.add(G.cyl(0.24, 0.2, 0.36, 12), 0xffcc00, { pos: [0, 0.18, 0] }); b.add(G.cyl(0.025, 0.025, 1.5, 6), 0x9c6534, { pos: [0.08, 0.75, 0], rot: [0, 0, 0.25] });
          b.add(G.box(0.45, 0.8, 0.03), 0xffd447, { pos: [0.6, 0.4, 0.12], rot: [0.25, 0, 0] }); b.add(G.box(0.45, 0.8, 0.03), 0xffd447, { pos: [0.6, 0.4, -0.12], rot: [-0.25, 0, 0] });
          b.add(G.box(0.2, 0.2, 0.01), 0x222222, { pos: [0.6, 0.5, 0.165], rot: [0.25, 0, 0], outline: false });
        }),
        make((b) => { // long bench against the wall
          b.add(G.box(1.8, 0.07, 0.4), 0xcf9257, { pos: [0, 0.46, 0] });
          for (const x of [-0.8, 0.8]) b.add(G.box(0.06, 0.46, 0.36), 0x7d858c, { pos: [x, 0.23, 0] });
          b.add(G.box(0.35, 0.28, 0.2), 0xe63946, { pos: [-0.4, 0.62, 0] }); // forgotten school bag
        }),
      ];
      this.props = [];
      for (let i = 0; i < 26; i++) {
        const m = new T.Mesh(this.propGeos[0], PM.vcToon); m.castShadow = true;
        m.userData.side = i % 2 ? 1 : -1;
        this.group.add(m); this.props.push(m);
      }
    }
    _placeProp(m, z) {
      const side = m.userData.side, k = PM.randi(0, this.propGeos.length - 1);
      m.geometry = this.propGeos[k];
      const along = k === 4 || k === 6; // cabinet and bench stand flat against the wall
      m.position.set(side * (along ? WALL_X - 0.45 : PM.rand(6.3, 7.6)), 0, z);
      m.rotation.y = along ? -side * PI / 2 : -side * PI / 2 + PM.rand(-0.5, 0.5);
    }
    reset(z) {
      const span = UNIT * UNITS;
      this.units.forEach((u, i) => {
        u.position.z = Math.floor(z / UNIT) * UNIT + 3 * UNIT - (i % UNITS) * UNIT;
        u.userData.low.material = PM.pick(this.lowMats); u.userData.up.material = PM.pick(this.upMats);
      });
      this.props.forEach((p, i) => this._placeProp(p, z + 40 - Math.floor(i / 2) * 22 - PM.rand(0, 14)));
      this.fans.forEach((f, i) => { f.position.set(f.userData.side * 5.9, CEIL, z + 30 - i * 25); });
      this.bunting.forEach((b, i) => { b.position.z = z + 20 - i * 50; });
      this.span = span;
      this.update(0, z, true);
    }
    update(dt, z, recycle) {
      const snap = Math.round(z / 5.2) * 5.2;
      this.floor.position.z = snap - 150;
      this.lines.position.z = Math.round(z / 3) * 3 - 150;
      this.ceiling.position.z = Math.round(z / 12.5) * 12.5 - 150;
      for (const f of this.fans) f.userData.blades.rotation.y += dt * 7;
      if (!recycle) return;
      const behind = z + 45;
      for (const u of this.units) if (u.position.z - UNIT > behind) {
        u.position.z -= this.span;
        u.userData.low.material = PM.pick(this.lowMats); u.userData.up.material = PM.pick(this.upMats);
      }
      for (const p of this.props) if (p.position.z > behind) this._placeProp(p, p.position.z - 22 * 13 - PM.rand(0, 8));
      for (const f of this.fans) if (f.position.z > behind) f.position.z -= 25 * this.fans.length;
      for (const b of this.bunting) if (b.position.z > behind) b.position.z -= 50 * this.bunting.length;
    }
  }
  PM.SchoolWorld = SchoolWorld;
})();
