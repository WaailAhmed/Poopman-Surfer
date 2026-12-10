/* Poopman Surfer — props: truck-art trains, ramps, barriers, poop collectibles, ber (jujube) power-ups,
   and particle systems (fart clouds, poop splash droplets, splat decals, sparkles). */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, G = PM.G;
  const PI = Math.PI;

  const C = (PM.C = {
    LANE: 2.6, ROOF: 3.5, CAR: 11, GAP: 0.6, TW: 2.3, RAMP: 8,
    HURDLE_H: 1.05, OVER_BOT: 1.4, OVER_TOP: 2.75, FLY_H: 8.5,
  });
  PM.laneX = (l) => (l - 1) * C.LANE;

  // ------------------------------------------------------------------ truck-art textures
  const ART = ['#e63946', '#ffb703', '#2a9d8f', '#f1faee', '#8338ec', '#06d6a0', '#ff006e', '#3a86ff', '#fb5607'];
  const SCHEMES = [
    { body: '#1f7a3d', band: '#f3e6c4', dark: '#145429', name: 'POOP EXPRESS', urdu: 'پوپ ایکسپریس' },
    { body: '#1d4e9e', band: '#ffd447', dark: '#133470', name: 'BER MAIL', urdu: 'بیر میل' },
    { body: '#8c1c2c', band: '#f2c14e', dark: '#5f111c', name: 'TOOT TOOT', urdu: 'ٹوٹ ٹوٹ' },
    { body: '#e07a1f', band: '#1a9c9c', dark: '#a85810', name: 'PHUSS EXPRESS', urdu: 'پھس ایکسپریس' },
    { body: '#f2c12e', band: '#c81d25', dark: '#b88b10', name: 'CHOWKIDAR LINE', urdu: 'چوکیدار لائن' },
    { body: '#138a8a', band: '#ff7eb6', dark: '#0b5c5c', name: 'DOO-DOO MAIL', urdu: 'پوپ میل' },
  ];

  function flower(g, x, y, r, petal, center) {
    g.fillStyle = petal;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, r * 0.25, a, 0, PI * 2); g.fill(); }
    g.fillStyle = center; g.beginPath(); g.arc(x, y, r * 0.28, 0, PI * 2); g.fill();
  }
  function patti(g, x0, y, w, h) { // "chamak patti" reflective tape strip
    for (let x = x0, i = 0; x < x0 + w; x += h * 1.6, i++) { g.fillStyle = ART[i % ART.length]; g.fillRect(x, y, h * 1.3, h); }
  }
  function artBand(g, x0, y, w, h, seed) {
    g.fillStyle = '#1b1b2f'; g.fillRect(x0, y, w, h);
    const step = h * 1.25;
    for (let x = x0 + step / 2, i = seed; x < x0 + w; x += step, i++) {
      if (i % 3 === 0) flower(g, x, y + h / 2, h * 0.42, ART[i % ART.length], ART[(i + 3) % ART.length]);
      else if (i % 3 === 1) {
        g.fillStyle = ART[(i + 2) % ART.length];
        g.beginPath(); g.moveTo(x, y + h * 0.12); g.lineTo(x + h * 0.36, y + h / 2); g.lineTo(x, y + h * 0.88); g.lineTo(x - h * 0.36, y + h / 2); g.closePath(); g.fill();
        g.fillStyle = ART[(i + 5) % ART.length]; g.beginPath(); g.arc(x, y + h / 2, h * 0.12, 0, PI * 2); g.fill();
      } else {
        g.strokeStyle = ART[(i + 4) % ART.length]; g.lineWidth = h * 0.09;
        g.beginPath(); g.arc(x, y + h / 2, h * 0.3, 0, PI * 2); g.stroke();
        g.fillStyle = ART[(i + 1) % ART.length]; g.beginPath(); g.arc(x, y + h / 2, h * 0.13, 0, PI * 2); g.fill();
      }
    }
  }

  function trainSideTex(s, idx) {
    return PM.tex(PM.canvas(1024, 288, (g, w, h) => {
      g.fillStyle = s.body; g.fillRect(0, 0, w, h);
      g.fillStyle = s.dark; g.fillRect(0, 0, w, 22);
      patti(g, 0, 24, w, 9);
      g.fillStyle = s.band; g.fillRect(0, 40, w, 112);
      // doors at both ends
      for (const dx of [18, w - 92]) {
        g.fillStyle = s.dark; PM.roundRect(g, dx, 44, 74, 200, 8); g.fill();
        g.fillStyle = '#26384f'; PM.roundRect(g, dx + 14, 58, 46, 58, 6); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(dx + 18, 62, 8, 50);
        g.fillStyle = '#d9d9d9'; g.fillRect(dx + 56, 150, 8, 26);
      }
      // windows + name plate in the middle
      const wins = [130, 222, 314, 640, 732, 824];
      for (const x of wins) {
        g.fillStyle = s.dark; PM.roundRect(g, x - 4, 52, 78, 88, 12); g.fill();
        const gr = g.createLinearGradient(x, 56, x + 70, 136); gr.addColorStop(0, '#5d8fb8'); gr.addColorStop(1, '#1f3550');
        g.fillStyle = gr; PM.roundRect(g, x, 56, 70, 80, 10); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.moveTo(x + 8, 132); g.lineTo(x + 30, 60); g.lineTo(x + 44, 60); g.lineTo(x + 22, 132); g.fill();
      }
      g.fillStyle = '#fffaf0'; PM.roundRect(g, 404, 54, 216, 86, 14); g.fill();
      g.lineWidth = 5; g.strokeStyle = s.dark; g.stroke();
      g.fillStyle = s.dark; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 30px "Luckiest Guy", "Arial Black", Impact, sans-serif'; g.fillText(s.name, 512, 82, 200);
      g.font = 'bold 30px "Noto Nastaliq Urdu", "Urdu Typesetting", "Segoe UI", serif'; g.fillText(s.urdu, 512, 118, 200);
      patti(g, 0, 156, w, 9);
      artBand(g, 0, 170, w, 70, idx * 2);
      patti(g, 0, 244, w, 9);
      g.fillStyle = s.dark; g.fillRect(0, 256, w, 32);
    }));
  }
  function trainFrontTex(s, idx) {
    return PM.tex(PM.canvas(256, 352, (g, w, h) => {
      g.fillStyle = s.body; g.fillRect(0, 0, w, h);
      g.fillStyle = s.dark; g.fillRect(0, 0, w, 16);
      patti(g, 0, 18, w, 8);
      // windscreen
      g.fillStyle = s.dark; PM.roundRect(g, 18, 34, 220, 104, 14); g.fill();
      for (const x of [26, 132]) {
        const gr = g.createLinearGradient(x, 40, x + 98, 130); gr.addColorStop(0, '#7fb2d9'); gr.addColorStop(1, '#203a57');
        g.fillStyle = gr; PM.roundRect(g, x, 42, 98, 88, 10); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(x + 10, 126); g.lineTo(x + 40, 46); g.lineTo(x + 58, 46); g.lineTo(x + 28, 126); g.fill();
      }
      // painted eyes (truck art)
      g.fillStyle = '#fff'; for (const x of [70, 186]) { g.beginPath(); g.ellipse(x, 160, 30, 15, 0, 0, PI * 2); g.fill(); }
      g.fillStyle = '#222'; for (const x of [76, 192]) { g.beginPath(); g.arc(x, 162, 9, 0, PI * 2); g.fill(); }
      g.strokeStyle = s.dark; g.lineWidth = 4; for (const x of [70, 186]) { g.beginPath(); g.ellipse(x, 160, 30, 15, 0, 0, PI * 2); g.stroke(); }
      // slogan banner
      g.fillStyle = s.band; PM.roundRect(g, 14, 186, 228, 40, 10); g.fill();
      g.fillStyle = s.dark; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 19px "Luckiest Guy", "Arial Black", Impact, sans-serif'; g.fillText('DEKH MAGAR PYAR SE', 128, 207, 216);
      artBand(g, 0, 232, w, 46, idx);
      // headlights
      for (const x of [52, 204]) {
        g.fillStyle = '#333'; g.beginPath(); g.arc(x, 298, 21, 0, PI * 2); g.fill();
        g.fillStyle = '#fff6c2'; g.beginPath(); g.arc(x, 298, 15, 0, PI * 2); g.fill();
      }
      // hazard bumper
      for (let x = -20, i = 0; x < w; x += 24, i++) { g.fillStyle = i % 2 ? '#111' : '#ffcc00'; g.beginPath(); g.moveTo(x, 352); g.lineTo(x + 24, 352); g.lineTo(x + 48, 326); g.lineTo(x + 24, 326); g.fill(); }
    }), { wrap: false });
  }
  function trainEndTex(s) {
    return PM.tex(PM.canvas(128, 176, (g, w, h) => {
      g.fillStyle = s.body; g.fillRect(0, 0, w, h);
      g.fillStyle = s.dark; PM.roundRect(g, 34, 26, 60, 140, 8); g.fill();
      g.fillStyle = '#26384f'; PM.roundRect(g, 44, 38, 40, 40, 6); g.fill();
      patti(g, 0, 8, w, 6);
    }), { wrap: false });
  }
  const roofTex = PM.tex(PM.canvas(128, 512, (g, w, h) => {
    g.fillStyle = '#8f9499'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7d8287'; for (let y = 0; y < h; y += 46) g.fillRect(0, y, w, 4);
    g.fillStyle = '#5f6367'; for (const y of [90, 250, 410]) { PM.roundRect(g, 34, y, 60, 40, 6); g.fill(); }
    g.fillStyle = '#a7acb1'; for (const y of [96, 256, 416]) g.fillRect(40, y, 48, 4);
    g.fillStyle = '#6b6f73'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  }), { wrap: false });

  let trainMats = null;
  function buildTrainMats() {
    const bottom = PM.toon(0x2a2a2a), roof = new T.MeshToonMaterial({ map: roofTex, gradientMap: PM.grad });
    trainMats = SCHEMES.map((s, i) => {
      const side = new T.MeshToonMaterial({ map: trainSideTex(s, i), gradientMap: PM.grad });
      const front = new T.MeshToonMaterial({ map: trainFrontTex(s, i), gradientMap: PM.grad });
      const end = new T.MeshToonMaterial({ map: trainEndTex(s), gradientMap: PM.grad });
      return { lead: [side, side, roof, bottom, front, end], car: [side, side, roof, bottom, end, end] };
    });
  }
  PM.schemeCount = SCHEMES.length;

  // one shared body + undercarriage geometry for every carriage
  const carGeo = new T.BoxGeometry(C.TW, C.ROOF - 0.4, C.CAR);
  carGeo.translate(0, 0.4 + (C.ROOF - 0.4) / 2, 0);
  carGeo.clearGroups();
  carGeo.addGroup(0, 12, 0); carGeo.addGroup(12, 6, 2); carGeo.addGroup(24, 6, 4); carGeo.addGroup(30, 6, 5);
  const underGeo = (() => {
    const b = new PM.Bag();
    b.add(G.box(1.9, 0.26, C.CAR - 0.6), 0x2b2b2b, { pos: [0, 0.38, 0] });
    for (const z of [-3.6, 3.6]) {
      b.add(G.box(2.05, 0.28, 2.3), 0x3a3a3a, { pos: [0, 0.3, z] });
      for (const dz of [-0.65, 0.65]) for (const x of [-0.82, 0.82])
        b.add(G.cyl(0.3, 0.3, 0.14, 14), 0x5b5b5b, { pos: [x, 0.3, z + dz], rot: [0, 0, PI / 2] });
    }
    b.add(G.box(0.5, 0.18, 0.6), 0x222222, { pos: [0, 0.45, C.CAR / 2 + 0.2] });
    return PM.merge(b.parts.map((p) => p.g));
  })();

  PM.carGeo = carGeo;
  /** A carriage (body + undercarriage). Call setScheme() before showing it. */
  PM.makeCar = () => {
    if (!trainMats) buildTrainMats();
    const grp = new T.Group();
    const bodyMesh = new T.Mesh(carGeo, trainMats[0].car);
    bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
    const under = new T.Mesh(underGeo, PM.vcToon);
    grp.add(bodyMesh, under);
    grp.userData.setScheme = (i, lead) => { bodyMesh.material = lead ? trainMats[i].lead : trainMats[i].car; };
    return grp;
  };

  // headlight glow for moving trains
  PM.glowTex = PM.radialTex([[0, 'rgba(255,250,210,1)'], [0.25, 'rgba(255,240,170,0.8)'], [1, 'rgba(255,220,120,0)']]);
  PM.makeHeadlights = () => {
    const g = new T.Group();
    for (const x of [-0.76, 0.76]) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: PM.glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
      s.scale.set(1.6, 1.6, 1); s.position.set(x, 0.75, 0.05); g.add(s);
    }
    const beam = new T.Mesh(new T.PlaneGeometry(2.6, 22), new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.12, depthWrite: false, blending: T.AdditiveBlending }));
    beam.rotation.x = -PI / 2; beam.position.set(0, 0.03, 11); g.add(beam);
    return g;
  };

  // ------------------------------------------------------------------ ramp
  const rampSlopeTex = PM.tex(PM.canvas(128, 256, (g, w, h) => {
    g.fillStyle = '#7b5a3a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = y % 32 ? '#8c6844' : '#6e4f31'; g.fillRect(0, y, w, 14); g.fillStyle = '#4e3620'; g.fillRect(0, y + 14, w, 2); }
    for (let y = 0; y < h; y += 16) for (const x of [6, w - 10]) { g.fillStyle = '#3b2a1a'; g.fillRect(x, y + 5, 4, 4); }
    g.fillStyle = '#ffcc00'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
    g.fillStyle = '#ffe680';
    for (let y = 30; y < h; y += 70) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + 22, y + 26); g.lineTo(w / 2 - 22, y + 26); g.fill(); }
  }), { wrap: false });
  const rampSideTex = PM.tex(PM.canvas(256, 128, (g, w, h) => {
    g.fillStyle = '#3f4a57'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffcc00'; g.lineWidth = 6;
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, 0); g.stroke(); }
    g.strokeStyle = '#26303a'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
  }), { wrap: false });
  const rampGeo = (() => {
    const w = C.TW / 2, L = C.RAMP, H = C.ROOF;
    const P = [], N = [], U = [], groups = [];
    const quad = (a, b, c, d, n, uv) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) N.push(...n); U.push(...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]); };
    const tri = (a, b, c, n, uv) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) N.push(...n); U.push(...uv[0], ...uv[1], ...uv[2]); };
    const sl = new T.Vector3(0, L, H).normalize();
    quad([-w, 0, 0], [w, 0, 0], [w, H, -L], [-w, H, -L], [0, sl.y, sl.z], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    groups.push([0, 6, 0]);
    tri([w, 0, 0], [w, 0, -L], [w, H, -L], [1, 0, 0], [[1, 0], [0, 0], [0, 1]]);
    tri([-w, 0, -L], [-w, 0, 0], [-w, H, -L], [-1, 0, 0], [[1, 0], [0, 0], [1, 1]]);
    quad([w, 0, -L], [-w, 0, -L], [-w, H, -L], [w, H, -L], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    groups.push([6, 12, 1]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    for (const [s, c, m] of groups) geo.addGroup(s, c, m);
    return geo;
  })();
  const rampMats = [new T.MeshToonMaterial({ map: rampSlopeTex, gradientMap: PM.grad }), new T.MeshToonMaterial({ map: rampSideTex, gradientMap: PM.grad })];
  PM.makeRamp = () => { const m = new T.Mesh(rampGeo, rampMats); m.castShadow = m.receiveShadow = true; return m; };
  PM.rampGeo = rampGeo;

  // ------------------------------------------------------------------ barriers
  const hurdleGeo = (() => {
    const b = new PM.Bag();
    for (const x of [-1.0, 1.0]) {
      b.add(G.box(0.12, C.HURDLE_H, 0.12), 0x8a8f96, { pos: [x, C.HURDLE_H / 2, 0] });
      b.add(G.box(0.5, 0.08, 0.55), 0x5d6168, { pos: [x, 0.04, 0] });
    }
    for (const y of [0.5, 0.88]) for (let i = 0; i < 8; i++) {
      b.add(G.box(C.TW / 8, 0.3, 0.1), i % 2 ? 0xf5f5f5 : 0xe02424, { pos: [-C.TW / 2 + C.TW / 16 + (i * C.TW) / 8, y, 0.05] });
    }
    b.add(G.sphere(0.09, 10, 8), 0xffa31a, { pos: [-1.0, C.HURDLE_H + 0.06, 0] });
    b.add(G.sphere(0.09, 10, 8), 0xffa31a, { pos: [1.0, C.HURDLE_H + 0.06, 0] });
    return PM.merge(b.parts.map((p) => p.g));
  })();
  PM.makeHurdle = () => { const m = new T.Mesh(hurdleGeo, PM.vcToon); m.castShadow = true; return m; };

  const overSignTex = PM.tex(PM.canvas(512, 280, (g, w, h) => {
    for (let x = -60, i = 0; x < w + 60; x += 40, i++) { g.fillStyle = i % 2 ? '#111' : '#ffcc00'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, 0); g.lineTo(x + 40 - 60, h); g.lineTo(x - 60, h); g.fill(); }
    g.fillStyle = '#fff4d6'; PM.roundRect(g, 26, 24, w - 52, h - 48, 22); g.fill();
    artBand(g, 40, 36, w - 80, 34, 3);
    g.fillStyle = '#c81d25'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 86px "Luckiest Guy", "Arial Black", Impact, sans-serif'; g.fillText('JHUK JA!', w / 2, 132);
    g.fillStyle = '#1b1b2f'; g.font = 'bold 38px "Noto Nastaliq Urdu", "Urdu Typesetting", "Segoe UI", serif'; g.fillText('▼ جھک جا ▼', w / 2, 206);
  }), { wrap: false });
  const overFrameGeo = (() => {
    const b = new PM.Bag(), hgt = C.OVER_TOP + 0.15;
    for (const x of [-1.24, 1.24]) {
      for (let y = 0, i = 0; y < hgt; y += 0.3, i++) b.add(G.box(0.16, 0.3, 0.16), i % 2 ? 0x111111 : 0xffcc00, { pos: [x, y + 0.15, 0] });
      b.add(G.box(0.45, 0.1, 0.45), 0x5d6168, { pos: [x, 0.05, 0] });
    }
    b.add(G.box(2.62, C.OVER_TOP - C.OVER_BOT, 0.18), 0x2a2a2a, { pos: [0, (C.OVER_TOP + C.OVER_BOT) / 2, -0.02] });
    return PM.merge(b.parts.map((p) => p.g));
  })();
  const overSignMat = new T.MeshToonMaterial({ map: overSignTex, gradientMap: PM.grad });
  PM.makeOverhead = () => {
    const g = new T.Group();
    const f = new T.Mesh(overFrameGeo, PM.vcToon); f.castShadow = true;
    const sign = new T.Mesh(new T.PlaneGeometry(2.5, C.OVER_TOP - C.OVER_BOT), overSignMat);
    sign.position.set(0, (C.OVER_TOP + C.OVER_BOT) / 2, 0.075);
    g.add(f, sign);
    return g;
  };

  // ------------------------------------------------------------------ poop collectible (💩 with a face)
  PM.poopGeo = (() => {
    const b = new PM.Bag(), B1 = 0x6b3b15, B2 = 0x7d4a1e, B3 = 0x8f5a27;
    b.add(G.sphere(0.2, 9, 6), B1, { pos: [0, 0.17, 0], scale: [1.1, 0.75, 1.1] });
    b.add(G.torus(0.25, 0.13, 6, 14), B1, { pos: [0, 0.13, 0], rot: [PI / 2, 0, 0], scale: [1, 1, 0.85] });
    b.add(G.sphere(0.15, 9, 6), B2, { pos: [0, 0.36, 0] });
    b.add(G.torus(0.17, 0.11, 6, 12), B2, { pos: [0, 0.34, 0], rot: [PI / 2, 0, 0.6], scale: [1, 1, 0.9] });
    b.add(G.torus(0.09, 0.085, 5, 10), B3, { pos: [0, 0.51, 0], rot: [PI / 2, 0, 1.2] });
    b.add(G.sphere(0.08, 7, 5), B3, { pos: [0, 0.56, 0] });
    b.add(new T.ConeGeometry(0.06, 0.16, 7), B3, { pos: [0.03, 0.66, 0], rot: [0, 0, -0.5] });
    for (const s of [1, -1]) {
      b.add(G.sphere(0.068, 9, 7), 0xffffff, { pos: [s * 0.085, 0.37, 0.19], scale: [1, 1.1, 0.6] });
      b.add(G.sphere(0.034, 7, 5), 0x111111, { pos: [s * 0.08, 0.36, 0.228], scale: [1, 1.1, 0.6] });
      b.add(G.sphere(0.011, 4, 3), 0xffffff, { pos: [s * 0.08 + 0.012, 0.375, 0.243] });
    }
    b.add(G.torus(0.075, 0.018, 4, 9, PI), 0x2a1208, { pos: [0, 0.22, 0.27], rot: [0.2, 0, PI] });
    return PM.merge(b.parts.map((p) => p.g));
  })();
  PM.poopMat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: PM.grad, emissive: 0x2a1405 });

  // ------------------------------------------------------------------ toilet-paper roll (rare currency)
  PM.tpGeo = (() => {
    const b = new PM.Bag(), W = 0xf7f6f2, W2 = 0xe4e1d8, CORE = 0x9c7a52;
    b.add(new T.CylinderGeometry(0.3, 0.3, 0.42, 26, 1, true), W, { rot: [0, 0, PI / 2] });
    for (const s of [1, -1]) {
      b.add(new T.RingGeometry(0.1, 0.3, 26).rotateY(s * PI / 2), W2, { pos: [s * 0.21, 0, 0] });
      b.add(new T.CylinderGeometry(0.1, 0.1, 0.43, 16, 1, true), CORE, { rot: [0, 0, PI / 2], outline: false });
    }
    for (const x of [-0.12, 0, 0.12]) b.add(G.torus(0.302, 0.006, 4, 26), 0xd9d5ca, { pos: [x, 0, 0], rot: [0, PI / 2, 0], outline: false });
    // a sheet unrolling down the front, with perforation dots and a little poop print
    b.add(G.box(0.38, 0.34, 0.012), W, { pos: [0, -0.18, 0.3], rot: [0.12, 0, 0] });
    for (const y of [-0.08, -0.26]) b.add(G.box(0.36, 0.008, 0.004), 0xcfcbc0, { pos: [0, y, 0.312], rot: [0.12, 0, 0], outline: false });
    b.add(G.sphere(0.035, 8, 6), 0x7a4518, { pos: [0, -0.18, 0.31], scale: [1, 0.8, 0.3], outline: false });
    return PM.merge(b.parts.map((p) => p.g));
  })();
  PM.tpMat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: PM.grad, emissive: 0x4a5560 });

  // ------------------------------------------------------------------ ber (jujube) power-up
  PM.POWERS = {
    fly: { name: 'Fart Flight', icon: '💨', color: '#7ccf3a', tint: 0x9bd54a, dur: 9 },
    magnet: { name: 'Stink Magnet', icon: '🧲', color: '#b06bff', tint: 0xc05a3a, dur: 12 },
    jump: { name: 'Toot Jump', icon: '👟', color: '#3aa6ff', tint: 0xe8c547, dur: 12 },
    double: { name: 'Double Doo-Doo', icon: '✖2', color: '#ffc400', tint: 0xf2a922, dur: 15 },
  };
  function berGeo(tint) {
    const b = new PM.Bag();
    const sph = new T.SphereGeometry(0.3, 18, 14);
    const base = new T.Color(tint), red = new T.Color(0x9c3a1c), col = [];
    const pos = sph.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 0.3, x = pos.getX(i) / 0.3, z = pos.getZ(i) / 0.3;
      const blush = PM.clamp(0.5 - y * 0.6 + Math.sin(x * 5 + z * 3) * 0.18, 0, 1) * 0.75;
      const c = base.clone().lerp(red, blush);
      col.push(c.r, c.g, c.b);
    }
    sph.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const fruit = PM.bake(sph, { scale: [1, 1.18, 1] });
    b.parts.push({ g: fruit, outline: true });
    b.add(G.cyl(0.025, 0.03, 0.14, 6), 0x5b3a1e, { pos: [0, 0.39, 0], rot: [0, 0, 0.25] });
    b.add(G.sphere(0.12, 10, 6), 0x3f9a2e, { pos: [0.12, 0.43, 0], scale: [1, 0.25, 0.5], rot: [0, 0.3, 0.5] });
    b.add(G.sphere(0.05, 8, 6), 0xffffff, { pos: [-0.12, 0.17, 0.2], outline: false });
    return b.build(0.02);
  }
  function iconTex(p) {
    return PM.tex(PM.canvas(128, 128, (g, w) => {
      g.fillStyle = p.color; g.beginPath(); g.arc(64, 64, 58, 0, PI * 2); g.fill();
      g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (p.icon === '✖2') { g.fillStyle = '#fff'; g.font = '900 62px "Luckiest Guy", "Arial Black", sans-serif'; g.fillText('x2', 64, 68); }
      else { g.font = '64px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.fillText(p.icon, 64, 70); }
    }), { wrap: false });
  }
  PM.makeBer = (type) => {
    const p = PM.POWERS[type];
    const g = new T.Group();
    const fruit = berGeo(p.tint); fruit.position.y = 0; g.add(fruit);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: PM.radialTex([[0, p.color + 'cc'], [0.4, p.color + '55'], [1, p.color + '00']]), depthWrite: false, transparent: true, blending: T.AdditiveBlending }));
    glow.scale.set(1.7, 1.7, 1); g.add(glow);
    const icon = new T.Sprite(new T.SpriteMaterial({ map: iconTex(p), depthWrite: false, transparent: true }));
    icon.scale.set(0.6, 0.6, 1); icon.position.y = 0.85; g.add(icon);
    const ring = new T.Mesh(new T.TorusGeometry(0.55, 0.05, 6, 32), new T.MeshBasicMaterial({ color: new T.Color(p.color), transparent: true, opacity: 0.8 }));
    ring.rotation.x = PI / 2; ring.position.y = -0.75; g.add(ring);
    g.userData = { fruit, ring, type };
    g.scale.setScalar(1.35);
    return g;
  };

  // ------------------------------------------------------------------ particles
  PM.puffTex = PM.tex(PM.canvas(128, 128, (g, w) => {
    const blob = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.6, `rgba(255,255,255,${a * 0.6})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
    blob(64, 64, 50, 0.9); blob(44, 54, 30, 0.8); blob(84, 58, 32, 0.8); blob(62, 86, 30, 0.7); blob(70, 40, 26, 0.7);
  }), { wrap: false });
  PM.starTex = PM.tex(PM.canvas(64, 64, (g, w) => {
    g.translate(32, 32); g.fillStyle = '#fff';
    g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 30, a = (i / 10) * PI * 2 - PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  }), { wrap: false });

  /** Pool of camera-facing sprites (smoke puffs, sparkles, stink lines). */
  class SpritePool {
    constructor(scene, map, max, blending = T.NormalBlending) {
      this.items = [];
      for (let i = 0; i < max; i++) {
        const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, blending, fog: true }));
        s.visible = false; scene.add(s);
        this.items.push({ s, life: 0, max: 1, v: new T.Vector3(), s0: 1, s1: 1, a0: 1, drag: 1, spin: 0, grav: 0 });
      }
      this.i = 0;
    }
    emit(pos, vel, o) {
      const p = this.items[this.i]; this.i = (this.i + 1) % this.items.length;
      p.s.visible = true; p.s.position.copy(pos); p.v.copy(vel);
      p.life = p.max = o.life || 1; p.s0 = o.s0 || 0.4; p.s1 = o.s1 || 1.5; p.a0 = o.alpha === undefined ? 0.8 : o.alpha;
      p.drag = o.drag || 2; p.grav = o.grav || 0; p.spin = o.spin || 0;
      p.s.material.color.set(o.color || 0xffffff); p.s.material.rotation = Math.random() * PI * 2;
      p.s.scale.setScalar(p.s0); p.s.material.opacity = p.a0;
    }
    update(dt) {
      for (const p of this.items) {
        if (!p.s.visible) continue;
        p.life -= dt;
        if (p.life <= 0) { p.s.visible = false; continue; }
        const k = 1 - p.life / p.max;
        p.v.multiplyScalar(Math.exp(-p.drag * dt)); p.v.y += p.grav * dt;
        p.s.position.addScaledVector(p.v, dt);
        p.s.scale.setScalar(PM.lerp(p.s0, p.s1, 1 - Math.pow(1 - k, 2)));
        p.s.material.opacity = p.a0 * (1 - k * k);
        p.s.material.rotation += p.spin * dt;
      }
    }
    clear() { for (const p of this.items) p.s.visible = false; }
  }
  PM.SpritePool = SpritePool;

  /** Brown droplets for the poop-splash slide (instanced spheres with gravity). */
  class Droplets {
    constructor(scene, max = 160) {
      this.mesh = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), PM.toon(0x6a3a14, { emissive: 0x1a0a02 }), max);
      this.mesh.frustumCulled = false; this.mesh.castShadow = false;
      scene.add(this.mesh);
      this.p = []; for (let i = 0; i < max; i++) this.p.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, life: 0 });
      this.i = 0; this.m = new T.Matrix4(); this.zero = new T.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this.zero);
    }
    emit(x, y, z, vx, vy, vz, r) {
      const p = this.p[this.i]; this.i = (this.i + 1) % this.p.length;
      Object.assign(p, { on: true, x, y, z, vx, vy, vz, r, life: 1.2, floor: y - 0.05 });
    }
    update(dt) {
      const m = this.m;
      let n = 0;
      for (let i = 0; i < this.p.length; i++) {
        const p = this.p[i];
        if (!p.on) continue;
        p.life -= dt; p.vy -= 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.life <= 0 || (p.y < p.floor && p.vy < 0)) { p.on = false; continue; }
        const s = p.r * Math.min(1, p.life * 3);
        m.makeScale(s, s * (1 + Math.min(1.5, Math.abs(p.vy) * 0.05)), s); m.setPosition(p.x, p.y, p.z);
        this.mesh.setMatrixAt(n++, m);
      }
      this.mesh.count = n;
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    clear() { for (const p of this.p) p.on = false; this.mesh.count = 0; }
  }
  PM.Droplets = Droplets;

  /** Flat poop splats left behind on the track while sliding. */
  const splatTex = PM.tex(PM.canvas(256, 256, (g, w) => {
    const rnd = PM.seeded(99);
    const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
    for (let i = 0; i < 22; i++) { const a = rnd() * PI * 2, d = rnd() * 52; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 26 + rnd() * 26, '#5a3010'); }
    for (let i = 0; i < 16; i++) { const a = rnd() * PI * 2, d = 70 + rnd() * 45; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5 + rnd() * 11, '#5a3010'); }
    for (let i = 0; i < 8; i++) { const a = rnd() * PI * 2, d = 55 + rnd() * 20; g.strokeStyle = '#5a3010'; g.lineWidth = 10 + rnd() * 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(128 + Math.cos(a) * 40, 128 + Math.sin(a) * 40); g.lineTo(128 + Math.cos(a) * (d + 30), 128 + Math.sin(a) * (d + 30)); g.stroke(); }
    for (let i = 0; i < 14; i++) { const a = rnd() * PI * 2, d = rnd() * 45; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 8 + rnd() * 14, '#7a4518'); }
    for (let i = 0; i < 9; i++) { const a = rnd() * PI * 2, d = rnd() * 50; blob(118 + Math.cos(a) * d, 118 + Math.sin(a) * d, 3 + rnd() * 5, 'rgba(255,230,190,0.55)'); }
  }), { wrap: false });
  class Splats {
    constructor(scene, max = 90) {
      const geo = new T.PlaneGeometry(1, 1); geo.rotateX(-PI / 2);
      this.mesh = new T.InstancedMesh(geo, new T.MeshToonMaterial({ map: splatTex, gradientMap: PM.grad, transparent: true, alphaTest: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), max);
      this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
      scene.add(this.mesh);
      this.list = []; this.i = 0; this.max = max; this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler();
      this.zero = new T.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, this.zero); this.list.push({ on: false, z: 0, s: 0, age: 0, x: 0, y: 0, rot: 0 }); }
    }
    add(x, y, z, size) {
      const i = this.i; this.i = (this.i + 1) % this.max;
      Object.assign(this.list[i], { on: true, x, y, z, s: size, age: 0, rot: Math.random() * PI * 2 });
      this._set(i, 0.2);
    }
    _set(i, grow) {
      const p = this.list[i];
      this.q.setFromEuler(this.e.set(0, p.rot, 0));
      this.m.compose(new T.Vector3(p.x, p.y, p.z), this.q, new T.Vector3(p.s * grow, 1, p.s * grow * 1.25));
      this.mesh.setMatrixAt(i, this.m);
    }
    update(dt, playerZ) {
      for (let i = 0; i < this.max; i++) {
        const p = this.list[i];
        if (!p.on) continue;
        if (p.z > playerZ + 25) { p.on = false; this.mesh.setMatrixAt(i, this.zero); continue; }
        if (p.age < 0.25) { p.age += dt; this._set(i, 0.2 + 0.8 * PM.smooth(p.age / 0.25)); }
      }
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    clear() { for (let i = 0; i < this.max; i++) { this.list[i].on = false; this.mesh.setMatrixAt(i, this.zero); } this.mesh.instanceMatrix.needsUpdate = true; }
  }
  PM.Splats = Splats;

  /** Little flies that orbit a smelly Poop Man (Stink Magnet). */
  PM.makeFlies = () => {
    const g = new T.Group();
    const wingMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, side: T.DoubleSide, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const f = new T.Group();
      const b = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), PM.toon(0x111111)); b.scale.set(1, 0.8, 1.3); f.add(b);
      for (const s of [1, -1]) { const w = new T.Mesh(new T.PlaneGeometry(0.11, 0.06), wingMat); w.position.set(s * 0.06, 0.04, 0); w.userData.s = s; f.add(w); }
      f.userData.k = i; g.add(f);
    }
    g.visible = false;
    return g;
  };
})();
