/* Poopman Surfer — the endless environment: 3-lane railway, a sunny Karachi-style neighbourhood
   (pastel buildings, rooftop water tanks, shop boards, tangled electric wires, painted walls, palms, kites). */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, G = PM.G, C = PM.C;
  const PI = Math.PI;

  const BUILDING_COLORS = ['#f2d7a7', '#e8a87c', '#a8d5ba', '#f5b7b1', '#9cc9e8', '#f7e08c', '#d9c2f0', '#efe9df', '#f4c48f', '#bfe3d0'];
  const SHOPS = [
    ['BER WALA', 'بیر والا', '#c81d25'], ['POOP MART', 'پوپ مارٹ', '#6b3b15'], ['CHAI KHANA', 'چائے خانہ', '#1d6b3a'],
    ['TOOT TAILORS', 'ٹوٹ ٹیلرز', '#1d4e9e'], ['DOODH PATTI', 'دودھ پتی', '#8c1c2c'], ['BUN KABAB', 'بن کباب', '#e07a1f'],
    ['PHUSS MOBILE', 'پھس موبائل', '#5e2a84'], ['SAMOSA HOUSE', 'سموسہ ہاؤس', '#b35c00'],
  ];
  const ADS = [
    ['POOP MAN ZINDABAD!', '#c81d25', '#ffe066'], ['FRESH BER  Rs.50/kg', '#2e7d32', '#fff3c4'], ['RUK JA, POOP MAN!', '#1d4e9e', '#ffd447'],
    ['TOOT TOOT TOURS', '#8c1c2c', '#f2c14e'], ['DEKH MAGAR PYAR SE', '#138a8a', '#ffffff'], ['CHOWKIDAR WANTED', '#333333', '#ffcc00'],
  ];
  const URDU_FONT = '"Noto Nastaliq Urdu", "Urdu Typesetting", "Segoe UI", serif';
  const DISPLAY_FONT = '"Luckiest Guy", "Arial Black", Impact, sans-serif';

  function facadeTex(color, rnd) {
    return PM.tex(PM.canvas(256, 192, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      const dark = PM.hex(PM.shade(color, -0.22)), darker = PM.hex(PM.shade(color, -0.35));
      for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
      g.fillStyle = dark; g.fillRect(0, h - 14, w, 14);
      for (let b = 0; b < 2; b++) {
        const x = b * 128 + 26;
        const balcony = (b + (rnd > 0.5 ? 1 : 0)) % 2 === 0;
        g.fillStyle = darker; g.fillRect(x - 6, 30, 88, 112);
        g.fillStyle = '#2a3c52'; g.fillRect(x, 36, 76, 100);
        g.fillStyle = '#4a6a8c'; g.fillRect(x + 4, 40, 32, 92); g.fillRect(x + 40, 40, 32, 92);
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 8, 44, 6, 84);
        if (balcony) {
          g.fillStyle = dark; g.fillRect(x - 12, 132, 100, 12);
          g.strokeStyle = darker; g.lineWidth = 3;
          for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(x - 8 + k * 11.5, 100); g.lineTo(x - 8 + k * 11.5, 132); g.stroke(); }
          g.fillRect(x - 12, 98, 100, 5);
          if (Math.random() < 0.6) { // laundry!
            const cl = ['#e63946', '#3a86ff', '#ffb703', '#ffffff', '#06d6a0'];
            g.strokeStyle = '#555'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 10, 90); g.lineTo(x + 86, 90); g.stroke();
            for (let k = 0; k < 4; k++) { g.fillStyle = cl[(k + b) % cl.length]; g.fillRect(x - 2 + k * 22, 90, 14, 18 + (k % 2) * 8); }
          }
        } else {
          g.fillStyle = dark; g.fillRect(x - 10, 26, 96, 8);
          g.fillStyle = '#d9d9d9'; g.fillRect(x + 54, 146, 26, 16); g.fillStyle = '#9a9a9a'; g.fillRect(x + 57, 150, 20, 8); // AC unit
        }
      }
    }));
  }
  function shopTex(shop) {
    return PM.tex(PM.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#3b3b3b'; g.fillRect(0, 0, w, h);
      g.fillStyle = shop[2]; PM.roundRect(g, 8, 6, w - 16, 92, 10); g.fill();
      g.strokeStyle = '#ffe066'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 46px ' + DISPLAY_FONT; g.fillText(shop[0], w * 0.36, 54, 300);
      g.font = 'bold 40px ' + URDU_FONT; g.fillText(shop[1], w * 0.82, 50, 150);
      for (let x = 14; x < w - 14; x += 8) { g.fillStyle = (x / 8) % 2 ? '#8d939a' : '#a9afb6'; g.fillRect(x, 106, 8, 150); }
      g.fillStyle = '#6d7379'; g.fillRect(12, 104, w - 24, 6);
      g.fillStyle = '#ffd447'; g.fillRect(w / 2 - 50, 200, 100, 30);
      g.fillStyle = '#333'; g.font = 'bold 20px sans-serif'; g.fillText('OPEN', w / 2, 216);
    }), { wrap: false });
  }
  function wallTex(i) {
    return PM.tex(PM.canvas(1024, 72, (g, w, h) => {
      g.fillStyle = '#e9dcc4'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 600; k++) { g.fillStyle = `rgba(90,70,40,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 4, 2); }
      g.fillStyle = '#c9b89a'; g.fillRect(0, h - 10, w, 10);
      const ad1 = ADS[i % ADS.length], ad2 = ADS[(i + 3) % ADS.length];
      [[40, ad1], [560, ad2]].forEach(([x, ad]) => {
        g.fillStyle = ad[1]; PM.roundRect(g, x, 8, 420, 52, 8); g.fill();
        g.fillStyle = ad[2]; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '900 32px ' + DISPLAY_FONT; g.fillText(ad[0], x + 210, 36, 400);
      });
    }), { wrap: false });
  }
  function billboardTex(i) {
    return PM.tex(PM.canvas(512, 256, (g, w, h) => {
      const opts = [
        ['#ffd447', '#6b3b15', 'POOPMAN SURFER', 'Run. Collect. Don’t get caught!'],
        ['#2e7d32', '#fff3c4', 'BER SEASON', 'بیر کا موسم آ گیا'],
        ['#1d4e9e', '#ffffff', 'TOOT TOOT', 'Pakistan’s fastest farts'],
        ['#c81d25', '#ffe066', 'CHOWKIDAR', 'Hamesha alert! 24/7'],
      ][i % 4];
      g.fillStyle = opts[0]; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#222'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
      for (let x = 20, k = 0; x < w; x += 40, k++) { g.fillStyle = ['#e63946', '#3a86ff', '#06d6a0', '#ff006e'][k % 4]; g.fillRect(x, 14, 22, 10); g.fillRect(x, h - 24, 22, 10); }
      g.fillStyle = opts[1]; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 92px ' + DISPLAY_FONT; g.fillText(opts[2], w / 2, 112, 470);
      const isUrdu = /[؀-ۿ]/.test(opts[3]);
      g.font = isUrdu ? 'bold 40px ' + URDU_FONT : 'bold 32px "Baloo 2", sans-serif'; g.fillText(opts[3], w / 2, 196, 470);
      if (i % 4 === 0) { g.font = '70px "Segoe UI Emoji", sans-serif'; g.fillText('💩', 60, 110); g.fillText('💩', w - 60, 110); }
    }), { wrap: false });
  }
  function kiteTex(c1, c2) {
    return PM.tex(PM.canvas(64, 128, (g) => {
      g.fillStyle = c1; g.beginPath(); g.moveTo(32, 2); g.lineTo(62, 40); g.lineTo(32, 80); g.lineTo(2, 40); g.closePath(); g.fill();
      g.fillStyle = c2; g.beginPath(); g.moveTo(32, 2); g.lineTo(62, 40); g.lineTo(32, 40); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(2, 40); g.lineTo(32, 80); g.lineTo(32, 40); g.fill();
      g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 80); g.quadraticCurveTo(40, 100, 30, 126); g.stroke();
      g.fillStyle = c2; g.beginPath(); g.moveTo(26, 80); g.lineTo(38, 80); g.lineTo(32, 92); g.fill();
    }), { wrap: false });
  }

  class World {
    constructor(scene) {
      this.scene = scene;
      this.group = new T.Group(); scene.add(this.group);
      this._sky();
      this._track();
      this._sides();
      this._buildings();
      this._extras();
    }

    _sky() {
      const sky = PM.tex(PM.canvas(4, 512, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#2b8ae0'); gr.addColorStop(0.35, '#6fbcf2'); gr.addColorStop(0.55, '#bfe2f7'); gr.addColorStop(0.66, '#f8e2b8'); gr.addColorStop(1, '#f8e2b8');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }), { wrap: false });
      this.scene.background = this.bg = sky;
      this.scene.fog = this.fogObj = new T.Fog(0xf8e2b8, 75, 285);
      this.light = { sky: 0xd6ecff, ground: 0x9a7b55, hemi: 1.35, sun: 0xfff0d6, sunI: 2.5 };
      // distant skyline backdrop
      const skyline = PM.tex(PM.canvas(2048, 256, (g, w, h) => {
        const rnd = PM.seeded(31);
        const layer = (col, minH, maxH, wMin, wMax, tanks) => {
          g.fillStyle = col;
          for (let x = 0; x < w;) {
            const bw = wMin + rnd() * (wMax - wMin), bh = minH + rnd() * (maxH - minH);
            g.fillRect(x, h - bh, bw, bh);
            if (tanks && rnd() < 0.6) { g.fillRect(x + bw * 0.3, h - bh - 10, 14, 10); }
            if (rnd() < 0.08) { g.fillRect(x + bw / 2 - 3, h - bh - 60, 6, 60); g.fillRect(x + bw / 2 - 12, h - bh - 50, 24, 4); }
            x += bw + (rnd() < 0.3 ? rnd() * 20 : 0);
          }
        };
        layer('#ead2b6', 70, 170, 40, 110, false);
        layer('#dcbfa3', 40, 120, 30, 90, true);
        layer('#cfae92', 20, 70, 24, 70, true);
      }));
      skyline.wrapS = T.RepeatWrapping; skyline.repeat.set(2, 1);
      this.skyline = new T.Mesh(new T.PlaneGeometry(1300, 80), new T.MeshBasicMaterial({ map: skyline, transparent: true, fog: false, depthWrite: false }));
      this.skyline.renderOrder = -1;
      this.group.add(this.skyline);
      const sun = new T.Sprite(new T.SpriteMaterial({ map: PM.radialTex([[0, 'rgba(255,255,240,1)'], [0.18, 'rgba(255,247,210,1)'], [0.3, 'rgba(255,230,160,0.5)'], [1, 'rgba(255,220,150,0)']]), fog: false, depthWrite: false, transparent: true }));
      sun.scale.set(110, 110, 1); this.sun = sun; this.group.add(sun);
    }

    _track() {
      const bed = PM.tex(PM.canvas(512, 128, (g, w, h) => {
        g.fillStyle = '#6e6052'; g.fillRect(0, 0, w, h);
        const laneW = w / 3.3;
        for (let l = 0; l < 3; l++) {
          const x0 = (0.15 + l * 1.0) * laneW;
          g.fillStyle = '#8b8279'; g.fillRect(x0, 0, laneW * 0.97, h);
        }
        for (let i = 0; i < 2600; i++) {
          const c = 90 + Math.random() * 90;
          g.fillStyle = `rgb(${c},${c * 0.95},${c * 0.88})`;
          g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
        }
      }));
      bed.repeat.set(1, 50);
      const width = 3.3 * C.LANE;
      this.bed = new T.Mesh(new T.PlaneGeometry(width, 400), new T.MeshToonMaterial({ map: bed, gradientMap: PM.grad }));
      this.bed.rotation.x = -PI / 2; this.bed.position.y = 0.01; this.bed.receiveShadow = true;
      this.group.add(this.bed);

      const ground = PM.tex(PM.canvas(256, 256, (g, w, h) => {
        g.fillStyle = '#c9ad84'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '120,95,60' : '240,220,180'},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
      }));
      ground.repeat.set(40, 70);
      this.ground = new T.Mesh(new T.PlaneGeometry(400, 700), new T.MeshToonMaterial({ map: ground, gradientMap: PM.grad }));
      this.ground.rotation.x = -PI / 2; this.ground.receiveShadow = true;
      this.group.add(this.ground);

      // sleepers (instanced, snapped every metre so they look static)
      const N = 300;
      this.sleepers = new T.InstancedMesh(new T.BoxGeometry(2.25, 0.12, 0.3), PM.toon(0x6b4a2f), N * 3);
      const m = new T.Matrix4();
      for (let l = 0; l < 3; l++) for (let i = 0; i < N; i++) { m.makeTranslation(PM.laneX(l), 0.06, -i); this.sleepers.setMatrixAt(l * N + i, m); }
      this.sleepers.receiveShadow = true; this.sleepers.frustumCulled = false;
      this.group.add(this.sleepers);
      const rails = new PM.Bag();
      for (let l = 0; l < 3; l++) for (const s of [-0.72, 0.72]) {
        rails.add(G.box(0.1, 0.12, N), 0x6f6a66, { pos: [PM.laneX(l) + s, 0.17, -N / 2] });
        rails.add(G.box(0.12, 0.03, N), 0xd4d4d4, { pos: [PM.laneX(l) + s, 0.245, -N / 2] });
      }
      this.rails = new T.Mesh(PM.merge(rails.parts.map((p) => p.g)), PM.vcToon);
      this.rails.receiveShadow = true; this.rails.frustumCulled = false;
      this.group.add(this.rails);
      // concrete shoulders with a yellow safety line
      const sh = new PM.Bag();
      for (const s of [-1, 1]) {
        sh.add(G.box(3.4, 0.25, 400), 0xb6b0a6, { pos: [s * 6.3, 0.125, -200] });
        sh.add(G.box(0.2, 0.02, 400), 0xf2c230, { pos: [s * 4.85, 0.26, -200] });
      }
      this.shoulders = new T.Mesh(PM.merge(sh.parts.map((p) => p.g)), PM.vcToon);
      this.shoulders.receiveShadow = true; this.shoulders.frustumCulled = false;
      this.group.add(this.shoulders);
    }

    _sides() {
      // painted walls + electric poles with tangled wires, recycled in 25 m units
      this.UNIT = 25; this.UNITS = 15;
      const wallMats = [0, 1, 2, 3, 4, 5].map((i) => new T.MeshToonMaterial({ map: wallTex(i), gradientMap: PM.grad }));
      const wallBody = PM.merge([PM.bake(G.box(0.35, 1.7, this.UNIT), { pos: [0, 0.85, 0], color: 0xd8c8ac }), PM.bake(G.box(0.5, 0.12, this.UNIT), { pos: [0, 1.74, 0], color: 0xb9a888 })]);
      const pole = new PM.Bag();
      pole.add(G.cyl(0.09, 0.13, 8.4, 8), 0x8a8580, { pos: [0, 4.2, 0] });
      pole.add(G.box(1.8, 0.12, 0.12), 0x5a5550, { pos: [0, 7.6, 0] });
      for (const x of [-0.8, -0.3, 0.3, 0.8]) pole.add(G.cyl(0.04, 0.05, 0.16, 6), 0xf0f0f0, { pos: [x, 7.74, 0] });
      pole.add(G.box(0.5, 0.7, 0.4), 0x6b6b6b, { pos: [0, 6.4, 0.25] });
      const poleGeo = PM.merge(pole.parts.map((p) => p.g));
      const wirePts = [];
      const wires = [[-0.8, 1.2], [-0.3, 0.8], [0.3, 1.0], [0.8, 1.5], [0.5, 2.1], [-0.6, 2.4]];
      for (const [x, sag] of wires) {
        for (let k = 0; k < 16; k++) {
          const t0 = k / 16, t1 = (k + 1) / 16;
          const y0 = 7.74 - sag * 4 * t0 * (1 - t0), y1 = 7.74 - sag * 4 * t1 * (1 - t1);
          wirePts.push(x + Math.sin(t0 * 3) * 0.1, y0, -t0 * this.UNIT, x + Math.sin(t1 * 3) * 0.1, y1, -t1 * this.UNIT);
        }
      }
      const wireGeo = new T.BufferGeometry(); wireGeo.setAttribute('position', new T.Float32BufferAttribute(wirePts, 3));
      const wireMat = new T.LineBasicMaterial({ color: 0x2b2b2b });
      this.units = [];
      for (const side of [-1, 1]) for (let i = 0; i < this.UNITS; i++) {
        const u = new T.Group();
        const wall = new T.Mesh(wallBody, PM.vcToon); wall.position.x = side * 8.2; wall.receiveShadow = true;
        const face = new T.Mesh(new T.PlaneGeometry(this.UNIT, 1.6), wallMats[(i + (side > 0 ? 3 : 0)) % 6]);
        face.rotation.y = -side * PI / 2; face.position.set(side * 8.02, 0.85, 0);
        const p = new T.Mesh(poleGeo, PM.vcToon); p.position.set(side * 5.7, 0, this.UNIT / 2); p.castShadow = true;
        const w = new T.LineSegments(wireGeo, wireMat); w.position.set(side * 5.7, 0, this.UNIT / 2);
        u.add(wall, face, p, w);
        u.userData = { side, face, mats: wallMats };
        this.group.add(u);
        this.units.push(u);
      }
    }

    _buildings() {
      this.facades = BUILDING_COLORS.map((c, i) => new T.MeshToonMaterial({ map: facadeTex(c, i / BUILDING_COLORS.length), gradientMap: PM.grad }));
      this.shopMats = SHOPS.map((s) => new T.MeshToonMaterial({ map: shopTex(s), gradientMap: PM.grad }));
      this.billMats = [0, 1, 2, 3].map((i) => new T.MeshToonMaterial({ map: billboardTex(i), gradientMap: PM.grad }));
      this.tankGeo = (() => {
        const b = new PM.Bag();
        b.add(G.cyl(0.55, 0.55, 1.1, 14), 0x1d1d1d, { pos: [0, 0.75, 0] });
        for (const y of [0.45, 0.75, 1.05]) b.add(G.torus(0.56, 0.035, 5, 16), 0x2c2c2c, { pos: [0, y, 0], rot: [PI / 2, 0, 0], outline: false });
        b.add(G.cyl(0.18, 0.2, 0.12, 10), 0x2c2c2c, { pos: [0, 1.36, 0] });
        b.add(G.box(1.3, 0.2, 1.3), 0x8a8a8a, { pos: [0, 0.1, 0] });
        return PM.merge(b.parts.map((p) => p.g));
      })();
      this.billGeo = (() => {
        const b = new PM.Bag();
        for (const x of [-2.2, 2.2]) b.add(G.box(0.18, 3.5, 0.18), 0x555555, { pos: [x, 1.75, 0] });
        b.add(G.box(6.4, 3.3, 0.18), 0x333333, { pos: [0, 4.6, -0.1] });
        return PM.merge(b.parts.map((p) => p.g));
      })();
      this.buildings = [];
      this.frontier = { '-1': 60, '1': 60 };
      for (const side of [-1, 1]) for (let i = 0; i < 26; i++) {
        const b = { side, group: new T.Group(), mesh: null, shop: null, tanks: [], bill: null };
        b.mesh = new T.Mesh(new T.BufferGeometry(), this.facades[0]);
        b.shop = new T.Mesh(new T.PlaneGeometry(1, 1), this.shopMats[0]);
        for (let k = 0; k < 3; k++) { const t = new T.Mesh(this.tankGeo, PM.vcToon); b.tanks.push(t); b.group.add(t); }
        b.bill = new T.Group();
        b.bill.add(new T.Mesh(this.billGeo, PM.vcToon));
        const face = new T.Mesh(new T.PlaneGeometry(6.2, 3.1), this.billMats[0]); face.position.set(0, 4.6, 0.02); b.bill.add(face); b.billFace = face;
        b.group.add(b.mesh, b.shop, b.bill);
        this.group.add(b.group);
        this.buildings.push(b);
      }
    }

    _placeBuilding(b, zFront) {
      const side = b.side;
      const width = PM.rand(8, 15), depth = PM.rand(9, 14), floors = PM.randi(2, 6), fh = 3.0, h = floors * fh + 0.6;
      const gap = Math.random() < 0.18 ? PM.rand(2, 6) : 0.4;
      const zc = zFront - gap - width / 2;
      const geo = new T.BoxGeometry(depth, h, width);
      const uv = geo.attributes.uv;
      const fw = [width, width, 0, 0, depth, depth];
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        if (f === 2 || f === 3) { uv.setXY(i, 0.02, 0.02); continue; }
        uv.setXY(i, uv.getX(i) * fw[f] / 5, uv.getY(i) * h / fh);
      }
      geo.clearGroups();
      geo.translate(0, h / 2, 0);
      b.mesh.geometry.dispose();
      b.mesh.geometry = geo;
      b.mesh.material = PM.pick(this.facades);
      const xIn = side * (10.2 + PM.rand(0, 1.8));
      b.group.position.set(xIn + side * depth / 2, 0, zc);
      // shop front on the track-facing side
      const sw = Math.min(width - 1.2, 8);
      b.shop.scale.set(sw, 3.4, 1);
      b.shop.material = PM.pick(this.shopMats);
      b.shop.rotation.y = -side * PI / 2;
      b.shop.position.set(-side * (depth / 2 + 0.03), 1.75, 0);
      // rooftop water tanks
      b.tanks.forEach((t, k) => {
        t.visible = Math.random() < 0.8 || k === 0;
        t.position.set(PM.rand(-depth / 2 + 1, depth / 2 - 1), h, PM.rand(-width / 2 + 1, width / 2 - 1));
      });
      b.bill.visible = Math.random() < 0.22 && floors <= 4;
      if (b.bill.visible) {
        b.bill.position.set(-side * (depth / 2 - 1.5), h, 0);
        b.bill.rotation.y = -side * PI / 2 * 0.75;
        b.billFace.material = PM.pick(this.billMats);
      }
      return zc - width / 2;
    }

    _extras() {
      // palm trees
      const palm = new PM.Bag();
      for (let i = 0; i < 6; i++) palm.add(G.cyl(0.17 - i * 0.012, 0.19 - i * 0.012, 1.1, 8), i % 2 ? 0x8a6a45 : 0x7a5c3a, { pos: [Math.sin(i * 0.35) * 0.3, 0.55 + i * 1.05, 0], rot: [0, 0, -0.06] });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2;
        palm.add(G.sphere(1, 8, 6), i % 2 ? 0x3f9a3a : 0x2f7d32, { pos: [Math.cos(a) * 1.3 + 0.35, 6.4 - 0.25, Math.sin(a) * 1.3], scale: [1.5, 0.12, 0.42], rot: [0, -a, -0.35] });
      }
      palm.add(G.sphere(0.35, 8, 6), 0x5a3c1e, { pos: [0.35, 6.25, 0] });
      const palmGeo = PM.merge(palm.parts.map((p) => p.g));
      this.palms = [];
      for (let i = 0; i < 12; i++) {
        const p = new T.Mesh(palmGeo, PM.vcToon); p.castShadow = false;
        p.userData.side = i % 2 ? 1 : -1;
        this.group.add(p); this.palms.push(p);
      }
      // kites (patang) in the sky
      const kc = [['#e63946', '#ffd447'], ['#3a86ff', '#ffffff'], ['#06d6a0', '#8338ec'], ['#ff006e', '#ffb703'], ['#ffb703', '#2a9d8f'], ['#8338ec', '#ff006e']];
      this.kites = kc.map(([a, b], i) => {
        const s = new T.Sprite(new T.SpriteMaterial({ map: kiteTex(a, b), fog: false, transparent: true }));
        s.scale.set(3.2, 6.4, 1);
        s.userData = { x: (i % 2 ? 1 : -1) * PM.rand(25, 70), y: PM.rand(28, 48), dz: PM.rand(-260, -120), ph: Math.random() * 6 };
        this.group.add(s);
        return s;
      });
    }

    /** Lay everything out around z (used at start and on restart). */
    reset(z) {
      this.frontier = { '-1': z + 70, '1': z + 70 };
      const bySide = { '-1': [], '1': [] };
      this.buildings.forEach((b) => bySide[b.side].push(b));
      for (const side of ['-1', '1']) for (const b of bySide[side]) this.frontier[side] = this._placeBuilding(b, this.frontier[side]);
      this.units.forEach((u, i) => {
        const k = Math.floor(i / 2) === i / 2 ? i / 2 : (i - 1) / 2;
        u.position.z = Math.floor(z / this.UNIT) * this.UNIT + 3 * this.UNIT - (i % this.UNITS) * this.UNIT;
      });
      this.palms.forEach((p, i) => { p.position.set(p.userData.side * PM.rand(8.8, 9.4), 0, z + 60 - i * 30 - PM.rand(0, 15)); p.rotation.y = Math.random() * 6; });
      this.update(0, z, true);
    }

    update(dt, z, recycle) {
      // continuous pieces follow the player (snapped so their pattern stays put)
      const snap8 = Math.round(z / 8) * 8, snap1 = Math.round(z);
      this.bed.position.z = snap8 - 120;
      this.ground.position.z = Math.round(z / 10) * 10 - 200;
      this.sleepers.position.z = snap1 + 60;
      this.rails.position.z = snap1 + 60;
      this.shoulders.position.z = snap1 + 80;
      this.skyline.position.set(0, 26, z - 300);
      this.sun.position.set(-170, 120, z - 330);
      this.kites.forEach((k) => { const u = k.userData; u.ph += dt; k.position.set(u.x + Math.sin(u.ph * 0.7) * 2, u.y + Math.sin(u.ph * 1.3) * 1.2, z + u.dz); k.material.rotation = Math.sin(u.ph * 1.1) * 0.25; });
      if (!recycle) return;
      const behind = z + 45;
      const span = this.UNIT * this.UNITS;
      for (const u of this.units) {
        if (u.position.z - this.UNIT / 2 > behind) {
          u.position.z -= span;
          u.userData.face.material = PM.pick(u.userData.mats);
        }
      }
      for (const b of this.buildings) {
        const zBack = b.group.position.z;
        if (zBack - 9 > behind) this.frontier[b.side] = this._placeBuilding(b, this.frontier[b.side]);
      }
      for (const p of this.palms) if (p.position.z > behind) { p.position.z -= 360; p.position.x = p.userData.side * PM.rand(8.8, 9.4); }
    }
  }
  PM.World = World;
})();
