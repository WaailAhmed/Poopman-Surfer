/* Poopman Surfer — v2 characters: sculpted toon models of Poop Man (the boy) and Munawwar (the guard),
   rig, secondary motion and procedural animation. Outfits/suits live in suits.js. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, G = PM.G;
  const PI = Math.PI;
  const SPIN_Y = 0.95; // pivot for flips (roughly the body's centre)
  const ROOT = document.currentScript ? new URL('..', document.currentScript.src).href : '';

  const JOINTS = ['pelvis', 'spine', 'neck', 'head', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR'];
  PM.JOINTS = JOINTS;

  /** cylinder geometry spanning point a -> b */
  PM.stickGeo = (r, a, b, seg = 6) => {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const g = new T.CylinderGeometry(r, r, len, seg, 1, false);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    return g;
  };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const mix = (a, b, t) => a + (b - a) * t;

  function makeRig(d) {
    const root = new T.Group();
    const body = new T.Group(); root.add(body);
    const spin = new T.Group(); spin.position.y = SPIN_Y; body.add(spin);
    const j = {};
    const add = (name, parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); j[name] = g; return g; };
    add('pelvis', spin, 0, d.hipY - SPIN_Y, 0);
    add('spine', j.pelvis, 0, d.spineY, 0);
    add('neck', j.spine, 0, d.torso, 0);
    add('head', j.neck, 0, d.neckH, 0);
    add('shL', j.spine, d.shX, d.shY, 0);
    add('shR', j.spine, -d.shX, d.shY, 0);
    add('elL', j.shL, 0, -d.upper, 0);
    add('elR', j.shR, 0, -d.upper, 0);
    add('hipL', j.pelvis, d.hipX, -0.04, 0);
    add('hipR', j.pelvis, -d.hipX, -0.04, 0);
    add('knL', j.hipL, 0, -d.thigh, 0);
    add('knR', j.hipR, 0, -d.thigh, 0);
    add('anL', j.knL, 0, -d.shin, 0);
    add('anR', j.knR, 0, -d.shin, 0);
    const bags = {};
    JOINTS.forEach((n) => (bags[n] = new PM.Bag()));
    return { root, body, spin, j, bags, dims: d, phase: 0, t: 0, lids: [], blink: { t: 2, k: 0 } };
  }
  PM.makeRig = makeRig;
  function finish(rig, outline) {
    for (const n of JOINTS) {
      const m = rig.bags[n].build(outline, true, PM.charMat);
      if (m) rig.j[n].add(m);
    }
    delete rig.bags;
    return rig;
  }
  PM.finishRig = finish;
  /** a separately coloured/textured mesh with its own outline */
  PM.partMesh = (geo, mat, outline = 0.012, shadow = true) => {
    const m = new T.Mesh(geo, mat); m.castShadow = shadow;
    if (outline) { const o = new T.Mesh(geo, PM.outlineMat(outline)); o.castShadow = false; m.add(o); }
    return m;
  };

  // ======================================================================= head sculpting
  /** returns shape(v): unit direction -> sculpted position (head-normalised units) */
  function headShape(P) {
    const bumps = [];
    for (const b of P.bumps) { bumps.push(b); if (b[0] !== 0) bumps.push([-b[0], b[1], b[2], b[3], b[4]]); }
    return (v) => {
      let r = 1;
      for (const b of bumps) { const dx = v.x - b[0], dy = v.y - b[1], dz = v.z - b[2]; r += b[4] * Math.exp(-(dx * dx + dy * dy + dz * dz) / (2 * b[3] * b[3])); }
      let x = v.x * r * P.sx, y = v.y * r * P.sy, z = v.z * r * P.sz;
      if (P.low && v.y < 0) y *= 1 - P.low * Math.min(1, -v.y);
      const k = PM.smooth((0.12 - v.y) / 1.12);
      x *= 1 - P.jaw * k;
      z *= 1 - 0.1 * k;
      if (v.z > 0) z += P.chin * k * v.z;
      else z *= 1 - 0.28 * k;
      if (v.z < 0 && v.y > -0.35) z *= 1 + P.occ;
      v.set(x, y, z);
    };
  }
  /** point on the sculpted head surface, pushed out along the direction by `out` (normalised units) */
  function surfacer(shape, R, center) {
    return (x, y, z, out = 0) => {
      const n = V(x, y, z).normalize(), v = n.clone();
      shape(v);
      return v.addScaledVector(n, out).multiplyScalar(R).add(center);
    };
  }
  function irisTex(iris, ring) {
    return PM.tex(PM.canvas(256, 128, (g) => {
      const sg = g.createLinearGradient(0, 0, 0, 128); sg.addColorStop(0, '#d9d2cc'); sg.addColorStop(0.5, '#fbf8f4'); sg.addColorStop(1, '#ddd6cf');
      g.fillStyle = sg; g.fillRect(0, 0, 256, 128);
      const cx = 64, cy = 64;
      const ig = g.createRadialGradient(cx, cy, 2, cx, cy, 21); ig.addColorStop(0, ring); ig.addColorStop(0.75, iris); ig.addColorStop(1, '#120a06');
      g.fillStyle = ig; g.beginPath(); g.ellipse(cx, cy, 21, 21, 0, 0, PI * 2); g.fill();
      g.fillStyle = '#050302'; g.beginPath(); g.arc(cx, cy, 9, 0, PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx - 7, cy - 8, 5, 4, 0, 0, PI * 2); g.fill();
      g.globalAlpha = 0.7; g.beginPath(); g.arc(cx + 6, cy + 7, 2.2, 0, PI * 2); g.fill();
    }), { wrap: false });
  }
  /** eyeballs + blinking upper lids + lower lids; pushes the lids into rig.lids */
  function addEyes(rig, H, S, R, o) {
    const mat = PM.charTex(irisTex(o.iris, o.ring));
    const er = o.er * R, parts = [];
    for (const s of [1, -1]) {
      const c = S(s * o.ex, o.ey, o.ez, -o.inset);
      const eye = new T.Mesh(new T.SphereGeometry(er, 24, 16), mat);
      eye.position.copy(c); eye.rotation.y = s * 0.1; eye.rotation.x = o.look || 0;
      H.add(eye);
      const lid = new T.Group(); lid.position.copy(c); lid.rotation.set(o.lid, s * 0.1, 0); H.add(lid);
      const cover = o.lidCover;
      const lg = new T.SphereGeometry(er * 1.12, 20, 10, 0, PI, 0, cover);
      const edgeY = Math.cos(cover) * er * 1.12;
      lid.add(new T.Mesh(PM.paint(lg, (x, y) => (y < edgeY + er * 0.16 ? o.lash : o.skin)), PM.charMat));
      lid.add(new T.Mesh(PM.paint(new T.SphereGeometry(er * 1.16, 20, 4, 0.25, PI - 0.5, cover * 0.42, 0.12), () => o.crease), PM.charMat));
      lid.userData.base = o.lid;
      rig.lids.push(lid);
      const low = new T.Mesh(PM.paint(new T.SphereGeometry(er * 1.09, 20, 6, 0.15, PI - 0.3, PI - o.lowCover, o.lowCover), (x, y) => (y > -Math.cos(o.lowCover) * er * 1.09 - er * 0.08 ? o.lowEdge : o.skin)), PM.charMat);
      low.position.copy(c); low.rotation.set(-0.15, s * 0.1, 0);
      H.add(low);
      parts.push(eye, lid, low);
    }
    return parts;
  }
  function brow(bag, S, pts, side, rad, color, out = 0.03) {
    const p = pts.map(([x, y, z]) => S(side * x, y, z, out));
    bag.add(PM.taperTube(p, (t) => [rad * (0.55 + 0.45 * Math.sin(PI * (0.25 + 0.6 * t))) * 0.55, rad * (1 - 0.65 * t)], { seg: 14, radial: 8, caps: true }), color, { outline: false });
  }
  /** paints a tube with a lengthwise gradient (for hair / beard streaks) */
  function tubeColors(geo, seg, radial, fn) {
    const n = geo.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color();
    for (let i = 0; i < n; i++) {
      const ring = Math.min(seg, Math.floor(i / (radial + 1))), j = i % (radial + 1);
      c.set(fn(ring / seg, j / radial));
      a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(a, 3));
    return geo;
  }
  PM.tubeColors = tubeColors;

  // ======================================================================= hands
  function hand(bag, side, skin, y0, curl = 0.9) {
    // palm faces the body (-side*x); fingers spread front/back along z
    bag.add(G.sphere(0.044, 14, 10), skin, { pos: [0, y0 - 0.045, 0.004], scale: [0.62, 1.18, 1.0] });
    for (let i = 0; i < 4; i++) {
      const z = 0.03 - i * 0.02, len = [0.05, 0.056, 0.053, 0.043][i];
      const base = V(side * -0.004, y0 - 0.085, z);
      const pts = [base, V(base.x - side * 0.006, base.y - len * 0.55, z), V(base.x - side * (0.012 + 0.03 * curl), base.y - len * (1 - 0.35 * curl), z)];
      bag.add(PM.taperTube(pts, (t) => 0.0105 * (1 - 0.25 * t), { seg: 6, radial: 6, caps: true }), skin, { outline: false });
    }
    const tb = V(side * -0.014, y0 - 0.05, 0.034);
    bag.add(PM.taperTube([tb, V(tb.x - side * 0.012, tb.y - 0.02, tb.z + 0.012), V(tb.x - side * 0.024, tb.y - 0.038, tb.z + 0.006)], (t) => 0.012 * (1 - 0.3 * t), { seg: 6, radial: 6, caps: true }), skin, { outline: false });
  }
  PM.hand = hand;

  // ======================================================================= POOP MAN (body; clothes come from suits.js)
  PM.buildPoopMan = function () {
    const SK = 0xd4a07b, SK_D = 0xb98663;
    const rig = makeRig({ hipY: 0.9, spineY: 0.06, torso: 0.5, neckH: 0.045, shX: 0.215, shY: 0.43, upper: 0.27, hipX: 0.09, thigh: 0.4, shin: 0.4 });
    const B = rig.bags;
    rig.kind = 'boy';

    // long slim neck
    B.neck.add(PM.taperTube([V(0, -0.04, -0.005), V(0, 0.04, 0), V(0, 0.12, 0.008)], (t) => 0.064 - 0.006 * t, { seg: 6, radial: 16, caps: true }), SK);

    // ---- v3 head: one dense sculpt (nose, lips, cheekbones and chin are part of the mesh) + a painted face texture
    const R = 0.2, C = V(0, 0.185, 0.012);
    const FB = [ // front features [x, y, sigmaX, sigmaY, push]; non-zero x is mirrored
      [0.33, 0.05, 0.13, 0.1, -0.075],   // eye sockets
      [0.33, 0.27, 0.2, 0.07, 0.03],     // brow ridge
      [0.55, -0.02, 0.15, 0.11, 0.02],   // cheekbones
      [0.5, -0.36, 0.13, 0.13, -0.008],  // soft cheeks
      [0, -0.2, 0.07, 0.06, 0.085],      // nose tip
      [0.08, -0.235, 0.045, 0.04, 0.055], // nostril wings
      [0, -0.44, 0.2, 0.1, 0.05],        // mouth mound
      [0, -0.4, 0.12, 0.035, 0.024],     // upper lip
      [0, -0.49, 0.12, 0.045, 0.045],    // lower lip (the pout)
      [0, -0.74, 0.16, 0.1, 0.035],      // chin
      [0.8, 0.35, 0.15, 0.18, -0.03],    // temples
    ];
    const mirror = (list) => { const out = []; for (const f of list) { out.push(f); if (f[0]) out.push([-f[0], f[1], f[2], f[3], f[4]]); } return out; };
    const feats = mirror(FB);
    // features: mirrored bump list (or null); lower: lower-face length; bridge: [top, bottom] of the nose bridge
    const shapeOf = (features, lower = -0.1, bridge = [0.26, -0.27]) => (v) => {
      let r = 1;
      const front = PM.smooth((v.z - 0.1) / 0.4);
      if (features && front > 0) {
        for (const [x, y, sx, sy, a] of features) { const dx = (v.x - x) / sx, dy = (v.y - y) / sy; r += a * front * Math.exp(-0.5 * (dx * dx + dy * dy)); }
        r += front * Math.exp(-0.5 * (v.x / 0.06) ** 2) * PM.smooth((bridge[0] - v.y) / 0.44) * PM.smooth((v.y - bridge[1]) / 0.05) * 0.13; // nose bridge
      }
      let x = v.x * r * 0.8, y = v.y * r * 1.12, z = v.z * r * 0.98;
      const k = PM.smooth((0.1 - v.y) / 1.1);
      x *= 1 - 0.29 * k - 0.08 * k * k; z *= 1 - 0.08 * k;
      if (v.z > 0) z += 0.07 * k * v.z; else z *= 1 - 0.25 * k;
      if (v.y < 0) y *= 1 + lower * Math.min(1, -v.y);
      if (v.z < 0 && v.y > -0.35) z *= 1.03;
      v.set(x, y, z);
    };
    const shape = shapeOf(feats);
    const S = (x, y, z, out = 0) => { const n = V(x, y, z).normalize(), v = n.clone(); shape(v); return v.addScaledVector(n, out).multiplyScalar(R).add(C); };
    rig.face = { S, R, C };
    // skin, jaw shade and hairline (shared by the cartoon face and the real face)
    const skinBase = (g, w, h, F) => {
      g.fillStyle = PM.hex(SK); g.fillRect(0, 0, w, h);
      const j0 = F.P(0, -0.62)[1], j1 = F.P(0, -0.98)[1], jg = g.createLinearGradient(0, j0, 0, j1);
      jg.addColorStop(0, 'rgba(150,92,62,0)'); jg.addColorStop(1, 'rgba(150,92,62,0.38)'); g.fillStyle = jg; g.fillRect(0, j0, w, j1 - j0 + 40);
      // hairline + sideburns, so the hair blends into the skin
      const h0 = F.P(0, 0.56)[1], h1 = F.P(0, 0.7)[1], hg = g.createLinearGradient(0, h0, 0, h1);
      hg.addColorStop(0, 'rgba(30,20,15,0)'); hg.addColorStop(1, 'rgba(30,20,15,0.9)'); g.fillStyle = hg; g.fillRect(0, h1 - 400, w, h0 - h1 + 400);
    };
    const faceTex = PM.tex(PM.canvas(1024, 1024, (g, w, h) => {
      const F = PM.facePainter(g, w, h);
      skinBase(g, w, h, F);
      // warmth
      for (const s of [1, -1]) F.blob(s * 0.47, -0.2, 0.22, 'rgba(212,118,98,0.18)', 'rgba(212,118,98,0)');
      F.blob(0, -0.19, 0.1, 'rgba(205,112,96,0.22)', 'rgba(205,112,96,0)');
      // eyebrows: medium, gently arched, painted hair by hair
      for (const s of [1, -1]) {
        const top = [[0.09, 0.255], [0.19, 0.292], [0.32, 0.315], [0.44, 0.305], [0.55, 0.262]], bot = [[0.55, 0.248], [0.44, 0.276], [0.32, 0.276], [0.19, 0.252], [0.09, 0.208]];
        F.fill([...top, ...bot].map(([x, y]) => [s * x, y]), 'rgba(26,17,12,0.92)');
        const rnd = PM.seeded(s > 0 ? 7 : 9);
        for (let i = 0; i < 40; i++) { const t = rnd(), x = 0.09 + t * 0.44, y = 0.222 + Math.sin(t * Math.PI) * 0.065 + (rnd() - 0.5) * 0.035 * (1 - t * 0.5); F.stroke([[s * x, y], [s * (x + 0.03), y + 0.01]], 0.006, 'rgba(14,9,6,0.7)'); }
      }
      // lids, creases and soft under-eye shadow
      for (const s of [1, -1]) {
        F.stroke([[s * 0.19, 0.16], [s * 0.33, 0.205], [s * 0.48, 0.17]], 0.012, 'rgba(120,68,48,0.5)');
        F.stroke([[s * 0.22, -0.085], [s * 0.33, -0.115], [s * 0.46, -0.085]], 0.03, 'rgba(150,88,66,0.2)');
      }
      // nose: side shading, nostrils, shadow under the tip
      for (const s of [1, -1]) {
        F.stroke([[s * 0.07, 0.17], [s * 0.075, -0.05], [s * 0.1, -0.2]], 0.035, 'rgba(160,96,70,0.16)');
        F.stroke([[s * 0.025, -0.292], [s * 0.05, -0.285], [s * 0.07, -0.29]], 0.018, 'rgba(70,32,26,0.75)');
        F.stroke([[s * 0.06, -0.19], [s * 0.115, -0.225], [s * 0.115, -0.265], [s * 0.085, -0.285]], 0.012, 'rgba(130,70,50,0.45)');
      }
      F.blob(0, -0.31, 0.07, 'rgba(130,70,52,0.3)', 'rgba(130,70,52,0)');
      // lips: the pout
      for (const s of [1, -1]) F.stroke([[s * 0.03, -0.31], [s * 0.035, -0.39]], 0.016, 'rgba(150,88,66,0.22)');
      F.blob(0, -0.37, 0.13, 'rgba(70,45,35,0.07)', 'rgba(70,45,35,0)');
      F.fill([[-0.21, -0.448], [-0.13, -0.414], [-0.05, -0.388], [0, -0.401], [0.05, -0.388], [0.13, -0.414], [0.21, -0.448], [0.1, -0.453], [0, -0.457], [-0.1, -0.453]], '#a95a52');
      F.fill([[-0.2, -0.452], [0, -0.459], [0.2, -0.452], [0.18, -0.47], [0.11, -0.515], [0, -0.532], [-0.11, -0.515], [-0.18, -0.47]], '#bd7168');
      F.blob(0.035, -0.49, 0.04, 'rgba(255,214,200,0.38)', 'rgba(255,214,200,0)');
      F.stroke([[-0.22, -0.455], [-0.12, -0.452], [0, -0.458], [0.12, -0.452], [0.22, -0.455]], 0.012, '#5e2a28');
    }), { wrap: false });
    const headGeo = PM.sculptHead(140, 110, shape); headGeo.scale(R, R, R); headGeo.translate(C.x, C.y, C.z);
    // outline shell without the nose/lips, so no stray lines across the face
    const olGeo = PM.sculptHead(56, 42, shapeOf(null)); olGeo.scale(R, R, R); olGeo.translate(C.x, C.y, C.z);
    const head = new T.Mesh(headGeo, PM.charTex(faceTex)); head.castShadow = true;
    head.add(new T.Mesh(olGeo, PM.outlineMat(0.013)));
    rig.j.head.add(head);

    // ---- optional REAL FACE: a Minecraft-style box head with his photo on the front
    // (assets/faces/real-face.png: his face only, straightened, colour-matched, soft-edged)
    // and blocky pixel hair, plus a slightly bigger "hair layer" box over it for a 3D fringe.
    const BW = 0.32, BH = 0.37, BD = 0.31, BC = V(0, 0.212, 0.0), PXB = 32; // box size, centre, hair block size (px)
    const HAIR = ['#21140d', '#2a1a11', '#311f14', '#3a2619', '#1a100a'];
    const SKD = PM.hex(SK_D);
    const blockRnd = (face, c, r) => { const x = Math.sin((c + 1) * 12.9898 + (r + 1) * 78.233 + face * 37.719) * 43758.5453; return x - Math.floor(x); };
    // how many hair blocks hang from the top of a face, per block column
    const FRINGE = [3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 3, 3]; // parted on his right, swept over to his left
    const hairRows = {
      front: (c) => FRINGE[Math.min(FRINGE.length - 1, c)],
      side: (c, n, backAtLeft) => { const t = backAtLeft ? 1 - c / (n - 1) : c / (n - 1); return Math.round(4 + t * 7); }, // longer towards the back
      back: () => 14,
    };
    const paintHair = (g, w, h, face, rowsOf, alphaOnly) => {
      const cols = Math.ceil(w / PXB);
      for (let c = 0; c < cols; c++) {
        const rows = rowsOf(c, cols);
        for (let r = 0; r < rows; r++) {
          g.fillStyle = HAIR[Math.floor(blockRnd(face, c, r) * HAIR.length)];
          g.fillRect(c * PXB, r * PXB, PXB, PXB);
        }
        if (!alphaOnly && rows > 0) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(c * PXB, rows * PXB, PXB, 6); } // a little shadow under the hair
      }
    };
    const boxCanvas = (w, h, draw) => PM.canvas(w, h, draw);
    const FW_ = 512, FH_ = Math.round(512 * BH / BW), SW_ = Math.round(512 * BD / BW), TH_ = SW_;
    const frontCanvas = boxCanvas(FW_, FH_, (g, w, h) => {
      g.fillStyle = PM.hex(SK); g.fillRect(0, 0, w, h);
      const jg = g.createLinearGradient(0, h * 0.75, 0, h); jg.addColorStop(0, 'rgba(150,92,62,0)'); jg.addColorStop(1, 'rgba(150,92,62,0.3)'); g.fillStyle = jg; g.fillRect(0, h * 0.75, w, h * 0.25);
    });
    const sideCanvas = (face, backAtLeft) => boxCanvas(SW_, FH_, (g, w, h) => {
      g.fillStyle = PM.hex(SK); g.fillRect(0, 0, w, h);
      const ec = backAtLeft ? w * 0.55 : w * 0.45; // ear, a little behind the middle
      g.fillStyle = SKD; g.fillRect(ec - PXB, h * 0.42, PXB * 2, PXB * 3); g.fillStyle = 'rgba(90,50,35,0.35)'; g.fillRect(ec - PXB / 2, h * 0.42 + PXB * 0.75, PXB, PXB * 1.5);
      paintHair(g, w, h, face, (c, n) => hairRows.side(c, n, backAtLeft));
    });
    const backCanvas = boxCanvas(FW_, FH_, (g, w, h) => { g.fillStyle = PM.hex(SK); g.fillRect(0, 0, w, h); paintHair(g, w, h, 4, hairRows.back); });
    const topCanvas = boxCanvas(FW_, TH_, (g, w, h) => paintHair(g, w, h, 5, () => 99));
    const bottomCanvas = boxCanvas(FW_, TH_, (g, w, h) => { g.fillStyle = SKD; g.fillRect(0, 0, w, h); });
    // hair layer: the same hair, transparent everywhere else
    const layer = (w, h, face, rowsOf) => boxCanvas(w, h, (g) => paintHair(g, w, h, face, rowsOf, true));
    const ramp = new T.DataTexture(new Uint8Array([165, 210, 242, 255]), 4, 1, T.RedFormat); ramp.magFilter = ramp.minFilter = T.LinearFilter; ramp.needsUpdate = true;
    const boxMat = (cv, o = {}) => PM.addRim(new T.MeshToonMaterial(Object.assign({ map: PM.tex(cv, { wrap: false }), gradientMap: ramp }, o)), 0.15);
    // BoxGeometry face order: +x (his left), -x, +y, -y, +z (front), -z
    const frontTex = PM.tex(frontCanvas, { wrap: false });
    const boxHead = new T.Group(); boxHead.position.copy(BC); boxHead.scale.setScalar(1.08); boxHead.visible = false; // a bit big, Minecraft style
    const box = new T.Mesh(new T.BoxGeometry(BW, BH, BD), [
      boxMat(sideCanvas(0, false)), boxMat(sideCanvas(1, true)), boxMat(topCanvas), boxMat(bottomCanvas),
      PM.addRim(new T.MeshToonMaterial({ map: frontTex, gradientMap: ramp }), 0.15), boxMat(backCanvas),
    ]);
    box.castShadow = true; boxHead.add(box);
    const k = 1.07, cutout = { alphaTest: 0.5, transparent: false };
    const hairBox = new T.Mesh(new T.BoxGeometry(BW * k, BH * k, BD * k), [
      boxMat(layer(SW_, FH_, 0, (c, n) => hairRows.side(c, n, false)), cutout), boxMat(layer(SW_, FH_, 1, (c, n) => hairRows.side(c, n, true)), cutout),
      boxMat(layer(FW_, TH_, 5, () => 99), cutout), boxMat(layer(FW_, TH_, 6, () => 0), cutout),
      boxMat(layer(FW_, FH_, 2, hairRows.front), cutout), boxMat(layer(FW_, FH_, 4, hairRows.back), cutout),
    ]);
    hairBox.position.y = BH * (k - 1) * 0.5; hairBox.castShadow = true; boxHead.add(hairBox);
    const ol = 0.026; // outline: a dark box seen from inside
    boxHead.add(new T.Mesh(new T.BoxGeometry(BW + ol, BH + ol, BD + ol), new T.MeshBasicMaterial({ color: 0x1d120b, side: T.BackSide })));
    rig.j.head.add(boxHead); rig.boxHead = boxHead;
    // the photo goes on the front: face fills most of the width, chin at the bottom edge, room above for the fringe
    const PH = { w: 512, h: 720, chinY: 679.4 }, PS = 0.86;
    const paintPhoto = (img) => {
      const g = frontCanvas.getContext('2d'), w = PH.w * PS, h = PH.h * PS;
      g.drawImage(img, (FW_ - w) / 2, FH_ - 6 - PH.chinY * PS, w, h);
      paintHair(g, FW_, FH_, 2, hairRows.front);
      frontTex.needsUpdate = true;
    };
    let photo = null;
    rig.realFace = false;
    rig.applyFace = () => { // the mummy wrap covers the head, so it keeps the cartoon one underneath
      const real = rig.realFace && rig.suit !== 'mummy';
      head.visible = !real; boxHead.visible = real;
      for (const e of rig.eyeParts || []) e.visible = !real;
      if (rig.ears) rig.ears.visible = !real;
      if (rig.hairPivot) rig.hairPivot.visible = !real && rig.suit !== 'mummy';
    };
    rig.setFace = (real) => {
      rig.realFace = !!real;
      if (real && !photo) { photo = new Image(); photo.onload = () => paintPhoto(photo); photo.src = ROOT + 'assets/faces/real-face.png'; }
      rig.applyFace();
    };
    // ears (own mesh, so the box head can hide them)
    const earBag = new PM.Bag();
    for (const s of [1, -1]) {
      const e = S(s, 0.04, -0.06, 0.0);
      earBag.add(G.sphere(1, 16, 12), SK, { pos: [e.x - s * 0.008, e.y, e.z], scale: [0.019, 0.056, 0.038], rot: [0.1, s * -0.35, s * -0.06] });
      earBag.add(G.sphere(1, 12, 8), SK_D, { pos: [e.x + s * 0.002, e.y + 0.006, e.z + 0.006], scale: [0.009, 0.036, 0.022], rot: [0.1, s * -0.35, s * -0.06], outline: false });
    }
    rig.ears = earBag.build(0.013, true, PM.charMat); rig.j.head.add(rig.ears);
    // eyes: dark brown, almond, a little sleepy
    rig.eyeParts = addEyes(rig, rig.j.head, S, R, { ex: 0.33, ey: 0.05, ez: 0.94, er: 0.14, inset: 0.065, iris: '#2e1d12', ring: '#6b4730', lid: 0.3, lidCover: 1.15, lowCover: 0.5,
      skin: SK, lash: 0x16100c, crease: SK_D, lowEdge: 0xb98063, look: -0.04 });

    // ---- hair: straight and thick, parted on his right, a heavy fringe swept across to his left
    const hair = new PM.Bag();
    const AB = [[0, 0.6], [0.5, 0.56], [0.9, 0.4], [1.4, 0.3], [1.75, 0.26], [2.2, -0.1], [2.6, -0.4], [Math.PI, -0.5]];
    const hairline = (d) => { const a = Math.abs(Math.atan2(d.x, d.z)); for (let i = 1; i < AB.length; i++) if (a <= AB[i][0]) return mix(AB[i - 1][1], AB[i][1], (a - AB[i - 1][0]) / (AB[i][0] - AB[i - 1][0])); return -0.56; };
    const lift = (n) => (0.032 + 0.095 * Math.pow(Math.max(0, n.y), 1.3)) * (n.z < 0 ? 1 + n.z * 0.25 : 1);
    const shell = PM.sculptSphere(56, 40, (v) => { const n = v.clone(); shape(v); v.addScaledVector(n, lift(n)); }, (d) => d.y > hairline(d));
    shell.scale(R, R, R); shell.translate(C.x, C.y, C.z);
    { const dirs = shell.userData.dirs, ca = new Float32Array(shell.attributes.position.count * 3), c = new T.Color();
      dirs.forEach((d, i) => { c.set(0x181009).lerp(new T.Color(0x2a1d15), 0.5 + 0.5 * Math.sin(Math.atan2(d.x, d.z) * 26 + d.y * 6)).lerp(new T.Color(0x0f0a07), PM.clamp((d.y - hairline(d)) * -6 + 1, 0, 0.6)); ca.set([c.r, c.g, c.b], i * 3); });
      shell.setAttribute('color', new T.BufferAttribute(ca, 3)); }
    hair.add(shell, null, { outline: false });
    const rnd = PM.seeded(2026);
    const strand = (keys, puff, width, thick) => {
      const pts = [], nrm = [], n = keys.length;
      keys.forEach(([x, y, z], i) => { const t = i / (n - 1), d = V(x, y, z).normalize(); pts.push(S(d.x, d.y, d.z, lift(d) + 0.012 + puff * Math.sin(Math.PI * Math.min(1, t * 1.15)))); nrm.push(d.clone()); });
      const sheen = 0.2 + rnd() * 0.25;
      hair.add(PM.ribbon(pts, nrm, (t) => width * (t < 0.1 ? 0.75 + t * 2.5 : 1) * (1 - Math.pow(t, 2.4) * 0.92), (t) => thick * (1 - t * 0.6),
        (t) => new T.Color(0x110b08).lerp(new T.Color(0x3a2a20), sheen * Math.sin(Math.PI * t)).getHex(), { seg: 18, radial: 8 }), null);
    };
    const W0 = 0.028, H0 = 0.009;
    // the fringe, sweeping from the part across the forehead to his left brow
    strand([[-0.36, 0.8, 0.5], [-0.15, 0.73, 0.68], [0.08, 0.6, 0.8], [0.28, 0.46, 0.88], [0.44, 0.36, 0.84]], 0.05, W0 * 1.45, H0);
    strand([[-0.3, 0.86, 0.38], [-0.04, 0.79, 0.6], [0.2, 0.63, 0.76], [0.42, 0.48, 0.8], [0.6, 0.4, 0.7]], 0.06, W0 * 1.45, H0);
    strand([[-0.42, 0.75, 0.55], [-0.26, 0.63, 0.75], [-0.06, 0.5, 0.86], [0.1, 0.39, 0.92], [0.2, 0.34, 0.94]], 0.035, W0 * 1.1, H0);
    strand([[-0.22, 0.9, 0.3], [0.06, 0.85, 0.48], [0.35, 0.7, 0.62], [0.58, 0.55, 0.62], [0.72, 0.45, 0.55]], 0.07, W0 * 1.3, H0);
    strand([[-0.44, 0.7, 0.6], [-0.42, 0.56, 0.78], [-0.34, 0.44, 0.86], [-0.27, 0.38, 0.9]], 0.02, W0 * 0.9, H0);
    strand([[-0.12, 0.8, 0.55], [0.12, 0.7, 0.7], [0.32, 0.57, 0.78], [0.5, 0.45, 0.76]], 0.06, W0, H0);
    strand([[-0.25, 0.8, 0.52], [0.0, 0.66, 0.74], [0.18, 0.5, 0.85], [0.32, 0.38, 0.88], [0.4, 0.3, 0.87]], 0.045, W0 * 1.2, H0);
    strand([[-0.05, 0.86, 0.45], [0.2, 0.74, 0.62], [0.42, 0.56, 0.72], [0.56, 0.42, 0.72], [0.62, 0.32, 0.7]], 0.06, W0 * 1.2, H0);
    strand([[-0.38, 0.78, 0.5], [-0.2, 0.68, 0.7], [0.0, 0.55, 0.83], [0.08, 0.43, 0.9], [0.06, 0.36, 0.93]], 0.03, W0, H0);
    // over the top, from the part to the left side
    for (const z of [0.12, -0.08, -0.3]) strand([[-0.35, 0.92, z], [-0.04, 0.97, z + 0.08], [0.32, 0.88, z + 0.1], [0.62, 0.68, z + 0.1], [0.82, 0.46, z + 0.06]], 0.075, W0 * 1.35, H0);
    // the short side, right of the part
    for (const z of [0.42, 0.1, -0.25]) strand([[-0.42, 0.85, z], [-0.63, 0.72, z - 0.05], [-0.8, 0.54, z - 0.08], [-0.9, 0.4, z - 0.12]], 0.022, W0 * 1.1, H0);
    // left side over the ear
    for (const z of [0.2, -0.1, -0.38]) strand([[0.55, 0.8, z], [0.78, 0.6, z - 0.03], [0.9, 0.44, z - 0.05], [0.94, 0.34, z - 0.06]], 0.02, W0 * 1.1, H0);
    // crown to nape
    for (const x of [-0.5, -0.22, 0.06, 0.32, 0.56]) strand([[x * 0.6, 0.92, -0.3], [x, 0.55, -0.8], [x, 0.1, -0.98], [x * 0.9, -0.25, -0.95]], 0.018, W0 * 1.3, H0);
    rig.hair = hair.build(0.006, true, PM.addRim(new T.MeshToonMaterial({ vertexColors: true, gradientMap: PM.gradChar }), 0.12));
    rig.hairPivot = new T.Group(); rig.hairPivot.position.copy(C); rig.hair.position.set(-C.x, -C.y, -C.z);
    rig.hairPivot.add(rig.hair); rig.j.head.add(rig.hairPivot);

    // arms (skin only; sleeves come from the outfit)
    for (const [sn, en, s] of [['shL', 'elL', 1], ['shR', 'elR', -1]]) {
      B[sn].add(PM.taperTube([V(0, -0.06, 0), V(0, -0.17, 0), V(0, -0.27, 0)], (t) => 0.05 - 0.004 * t, { seg: 4, radial: 12, caps: true }), SK);
      B[en].add(G.sphere(0.047, 12, 8), SK, { outline: false });
      B[en].add(PM.taperTube([V(0, 0, 0), V(0, -0.12, 0.004), V(0, -0.235, 0)], (t) => 0.046 - 0.01 * t, { seg: 6, radial: 12, caps: true }), SK);
      hand(B[en], s, SK, -0.235, 0.85);
    }
    finish(rig, 0.013);
    PM.buildSuits(rig);
    return rig;
  };

  // ======================================================================= MUNAWWAR, THE CHOWKIDAR
  PM.buildGuard = function () {
    const SK = 0xb67d5b, SK_D = 0x9d6649, HAIR = 0x1a1411, BEARD = 0x14100d, KURTA = 0xc7e2e9, KURTA_D = 0xa9c9d2,
      WHITE = 0xeef2f2, WHITE_D = 0xd6dee0, NAVY = 0x1f2c55, LATHI = 0xc89b5a, LATHI_D = 0x6a4421, LEATHER = 0x6b3f22;
    const rig = makeRig({ hipY: 0.96, spineY: 0.06, torso: 0.56, neckH: 0.07, shX: 0.29, shY: 0.48, upper: 0.3, hipX: 0.11, thigh: 0.44, shin: 0.44 });
    const B = rig.bags;
    rig.kind = 'guard';

    // ---- torso: light-blue kurta (textured), band collar, placket with white buttons
    const kurtaTex = PM.tex(PM.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#c7e2e9'; g.fillRect(0, 0, w, h);
      const r2 = PM.seeded(9);
      for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(80,120,135,${0.05 + r2() * 0.06})`; g.lineWidth = 3 + r2() * 6; const x = r2() * w; g.beginPath(); g.moveTo(x, h * 0.35); g.quadraticCurveTo(x + 20, h * 0.7, x - 10, h); g.stroke(); }
      g.fillStyle = '#b5d3dc'; g.fillRect(w / 2 - 13, 0, 26, h * 0.55);
      g.strokeStyle = '#97bac5'; g.lineWidth = 2; g.strokeRect(w / 2 - 13, 0, 26, h * 0.55);
      for (const y of [16, 44, 72, 100]) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, y, 6, 0, PI * 2); g.fill(); g.fillStyle = '#c9d6da'; g.beginPath(); g.arc(w / 2, y, 2, 0, PI * 2); g.fill(); }
    }));
    const kMat = PM.charTex(kurtaTex);
    const torso = new T.LatheGeometry([[0.205, -0.08], [0.212, 0.02], [0.232, 0.15], [0.25, 0.3], [0.258, 0.42], [0.24, 0.5], [0.16, 0.55], [0.085, 0.565]].map((p) => new T.Vector2(p[0], p[1])), 28, PI, PI * 2);
    torso.scale(1.25, 1, 0.86);
    { const p = torso.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (z > 0) p.setZ(i, z + 0.06 * Math.exp(-((y - 0.17) ** 2) / 0.02) * (z / 0.22)); } torso.computeVertexNormals(); }
    rig.j.spine.add(PM.partMesh(torso, kMat, 0.014));
    B.spine.add(PM.taperTube(Array.from({ length: 13 }, (_, i) => { const a = 0.45 + (i / 12) * (PI * 2 - 0.9); return V(Math.sin(a) * 0.098, 0.575 + 0.008 * Math.cos(a), Math.cos(a) * 0.09); }), [0.03, 0.012], { seg: 24, radial: 6, caps: true }), KURTA_D);
    for (const s of [1, -1]) {
      B.spine.add(PM.stickGeo(0.005, [s * 0.1, 0.56, 0.1], [s * 0.065, 0.49, 0.22]), 0x262626, { outline: false });
      B.spine.add(PM.stickGeo(0.005, [s * 0.065, 0.49, 0.22], [0, 0.43, 0.235]), 0x262626, { outline: false });
    }
    B.spine.add(G.capsule(0.017, 0.036), 0xc3c9cf, { pos: [0, 0.42, 0.24], rot: [0, 0, PI / 2] });
    B.pelvis.add(G.sphere(0.2), KURTA, { pos: [0, -0.01, 0], scale: [1.15, 0.8, 0.92] });
    B.neck.add(PM.taperTube([V(0, -0.02, 0), V(0, 0.1, 0.01)], 0.078, { seg: 2, radial: 14, caps: true }), SK);

    // ---- sculpted head: broad, round, receding hairline
    const R = 0.205, C = V(0, 0.18, 0.0);
    const shape = headShape({ sx: 0.95, sy: 1.06, sz: 0.98, jaw: 0.16, chin: 0.06, occ: 0.05, bumps: [
      [0.36, 0.11, 0.92, 0.13, -0.06], [0.32, 0.3, 0.9, 0.17, 0.045], [0.62, -0.1, 0.77, 0.22, 0.05], [0, 0.62, 0.78, 0.3, 0.03]] });
    const S = surfacer(shape, R, C);
    const headGeo = PM.sculptSphere(48, 36, shape);
    headGeo.scale(R, R, R); headGeo.translate(C.x, C.y, C.z);
    const skC = new T.Color(SK), stub = new T.Color(0x7d5a49);
    B.head.add(PM.paint(headGeo, (x, y) => { const ly = (y - C.y) / R; const c = skC.clone(); if (ly < -0.1) c.lerp(stub, PM.clamp((-0.1 - ly) * 0.9, 0, 0.45)); return c; }), null);
    for (const s of [1, -1]) {
      const e = S(s, 0.06, -0.05, -0.09);
      B.head.add(G.sphere(1, 14, 10), SK, { pos: [e.x, e.y, e.z], scale: [0.03, 0.072, 0.045], rot: [0, s * -0.45, 0] });
      B.head.add(G.sphere(1, 10, 8), SK_D, { pos: [e.x + s * 0.01, e.y, e.z + 0.004], scale: [0.014, 0.045, 0.027], rot: [0, s * -0.45, 0], outline: false });
    }
    // broad nose
    B.head.add(PM.taperTube([S(0, 0.18, 1, 0), S(0, -0.02, 1, 0.07), S(0, -0.19, 1, 0.15)], (t) => [R * (0.05 + 0.02 * t), R * (0.06 + 0.03 * t)], { seg: 10, radial: 10, caps: true }), SK, { outline: false });
    const tip = S(0, -0.25, 1, 0.17);
    B.head.add(G.sphere(0.1 * R, 14, 10), SK, { pos: [tip.x, tip.y, tip.z], scale: [1.15, 0.9, 1], outline: false });
    for (const s of [1, -1]) {
      const w = S(s * 0.12, -0.29, 1, 0.07);
      B.head.add(G.sphere(0.07 * R, 10, 8), SK, { pos: [w.x, w.y, w.z], scale: [1, 0.85, 1], outline: false });
      const h = S(s * 0.06, -0.33, 1, 0.1);
      B.head.add(G.sphere(0.028 * R, 8, 6), 0x5c3424, { pos: [h.x, h.y, h.z], scale: [1.3, 0.6, 1], outline: false });
    }
    // stern brows + hooded eyes
    for (const s of [1, -1]) brow(B.head, S, [[0.11, 0.285, 0.95], [0.35, 0.33, 0.87], [0.62, 0.27, 0.74]], s, R * 0.1, 0x0f0b09, 0.04);
    addEyes(rig, rig.j.head, S, R, { ex: 0.36, ey: 0.1, ez: 0.92, er: 0.12, inset: 0.05, iris: '#2b1a10', ring: '#5b3b26', lid: 0.05, lidCover: 1.25, lowCover: 0.6,
      skin: SK, lash: 0x1a110c, crease: SK_D, lowEdge: 0x95604a, look: 0.02 });
    // lower lip
    B.head.add(PM.taperTube([[-0.13, -0.5], [0, -0.525], [0.13, -0.5]].map(([x, y], i) => S(x, y, 1, 0.07 + (i === 1 ? 0.02 : 0))), (t) => R * (0.015 + 0.03 * Math.sin(PI * t)), { seg: 12, radial: 8, caps: true }), 0x9c5a50, { outline: false });

    // ---- full beard: jaw sweep + chin/cheek fill + moustache, one dark mass with streaks
    const beardTube = (pts, rad, seg) => {
      const g = PM.taperTube(pts.map(([x, y, z]) => V(x, y, z).multiplyScalar(R).add(C)), rad, { seg, radial: 12, caps: true });
      tubeColors(g, seg, 12, (t, j) => (Math.sin(t * 70 + j * 9) > 0.55 ? 0x241b16 : BEARD));
      B.head.add(g, null);
    };
    beardTube([[-0.97, 0.12, -0.06], [-0.94, -0.22, 0.12], [-0.76, -0.62, 0.42], [-0.42, -0.98, 0.66], [0, -1.18, 0.76], [0.42, -0.98, 0.66], [0.76, -0.62, 0.42], [0.94, -0.22, 0.12], [0.97, 0.12, -0.06]],
      (t) => { const c = Math.sin(PI * t); const w = 1 + 0.07 * Math.sin(t * 60); return [R * (0.07 + 0.36 * Math.pow(c, 3)) * w, R * (0.08 + 0.2 * Math.pow(c, 2))]; }, 48);
    beardTube([[-0.88, 0.02, 0.28], [-0.62, -0.4, 0.72], [-0.3, -0.64, 0.9], [0, -0.7, 0.96], [0.3, -0.64, 0.9], [0.62, -0.4, 0.72], [0.88, 0.02, 0.28]],
      (t) => R * (0.09 + 0.06 * Math.sin(PI * t)), 36);
    beardTube([[-0.36, -0.56, 0.86], [-0.24, -0.4, 0.97], [0, -0.37, 1.04], [0.24, -0.4, 0.97], [0.36, -0.56, 0.86]], (t) => [R * (0.05 + 0.025 * Math.sin(PI * t)), R * (0.075 + 0.02 * Math.sin(PI * t))], 20);
    // ---- hair: short, combed back, M-shaped receding hairline
    const Hfn = (a) => { const pts = [[0, 0.8], [25, 0.9], [50, 0.76], [70, 0.36], [90, 0.12], [130, -0.15], [180, -0.42]]; for (let i = 1; i < pts.length; i++) if (a <= pts[i][0]) { const [a0, h0] = pts[i - 1], [a1, h1] = pts[i]; return mix(h0, h1, (a - a0) / (a1 - a0)); } return -0.42; };
    const hairGeo = PM.sculptSphere(48, 32, (v) => { const n = v.clone(); shape(v); v.addScaledVector(n, 0.022 + 0.006 * Math.sin(Math.atan2(n.x, n.z) * 40)); },
      (d) => d.y > Hfn(Math.abs(Math.atan2(d.x, d.z)) * 180 / PI));
    hairGeo.scale(R, R, R); hairGeo.translate(C.x, C.y, C.z);
    { const dirs = hairGeo.userData.dirs, hc = new T.Color(HAIR), thin = new T.Color(0x4a3a30), streak = new T.Color(0x2c221c);
      const ca = new Float32Array(hairGeo.attributes.position.count * 3);
      dirs.forEach((d, i) => { const edge = d.y - Hfn(Math.abs(Math.atan2(d.x, d.z)) * 180 / PI); const c = hc.clone().lerp(thin, PM.clamp(1 - edge * 8, 0, 1) * 0.7); if (Math.sin(Math.atan2(d.x, d.z) * 60) > 0.6) c.lerp(streak, 0.4); ca.set([c.r, c.g, c.b], i * 3); });
      hairGeo.setAttribute('color', new T.BufferAttribute(ca, 3)); }
    B.head.add(hairGeo, null, { outline: false });

    // security cap (hidden in the photo pose, worn on duty)
    const cap = new PM.Bag();
    cap.add(G.cyl(0.238, 0.216, 0.13, 26), NAVY, { pos: [0, 0.37, -0.01], rot: [-0.08, 0, 0] });
    cap.add(G.cyl(0.218, 0.218, 0.045, 26), 0x111111, { pos: [0, 0.315, 0], outline: false });
    cap.add(new T.CylinderGeometry(0.17, 0.17, 0.018, 20, 1, false, -PI / 2, PI), 0x141b36, { pos: [0, 0.3, 0.14], scale: [1.1, 1, 0.78], rot: [0.2, 0, 0] });
    cap.add(G.sphere(0.034, 12, 8), 0xf2c230, { pos: [0, 0.38, 0.225], scale: [1, 1.1, 0.35] });
    rig.cap = cap.build(0.014, true, PM.charMat);
    rig.j.head.add(rig.cap);

    // arms: long kurta sleeves; right hand carries the lathi
    for (const [sn, en, s] of [['shL', 'elL', 1], ['shR', 'elR', -1]]) {
      B[sn].add(G.sphere(0.1, 14, 10), KURTA, { pos: [0, -0.01, 0] });
      B[sn].add(PM.taperTube([V(0, 0, 0), V(0, -0.16, 0), V(0, -0.3, 0)], (t) => 0.088 - 0.008 * t, { seg: 4, radial: 14, caps: true }), KURTA);
      B[en].add(G.sphere(0.08, 12, 8), KURTA, { outline: false });
      B[en].add(PM.taperTube([V(0, 0, 0), V(0, -0.12, 0.005), V(0, -0.215, 0)], (t) => 0.078 - 0.006 * t, { seg: 6, radial: 14, caps: true }), KURTA);
      B[en].add(G.torus(0.074, 0.014, 6, 16), KURTA_D, { pos: [0, -0.21, 0], rot: [PI / 2, 0, 0], outline: false });
      hand(B[en], s, SK, -0.225, 0.95);
    }
    const stick = new PM.Bag();
    stick.add(G.cyl(0.026, 0.023, 1.5, 9), LATHI, { rot: [PI / 2, 0, 0], pos: [0, 0, 0.3] });
    for (const z of [-0.4, -0.1, 0.25, 0.6, 0.95]) stick.add(G.torus(0.027, 0.007, 5, 12), LATHI_D, { pos: [0, 0, z], outline: false });
    rig.stick = stick.build(0.012, true, PM.charMat);
    rig.stick.position.set(0, -0.3, 0.01);
    rig.j.elR.add(rig.stick);

    // legs: wide white shalwar + Peshawari chappals
    for (const [h, k, a] of [['hipL', 'knL', 'anL'], ['hipR', 'knR', 'anR']]) {
      B[h].add(PM.taperTube([V(0, 0.03, 0), V(0, -0.2, 0.005), V(0, -0.44, 0)], (t) => 0.112 - 0.012 * t, { seg: 6, radial: 14, caps: true }), WHITE);
      B[k].add(PM.taperTube([V(0, 0, 0), V(0, -0.2, 0.01), V(0, -0.4, 0)], (t) => 0.1 - 0.03 * t, { seg: 6, radial: 14, caps: true }), WHITE);
      B[k].add(G.torus(0.068, 0.016, 6, 16), WHITE_D, { pos: [0, -0.395, 0], rot: [PI / 2, 0, 0], outline: false });
      B[a].add(G.sphere(1, 14, 10), SK, { pos: [0, -0.02, 0.05], scale: [0.058, 0.035, 0.11] });
      B[a].add(G.box(0.12, 0.028, 0.27), LEATHER, { pos: [0, -0.05, 0.05] });
      for (const z of [0.02, 0.1]) B[a].add(G.box(0.125, 0.022, 0.035), 0x8a5530, { pos: [0, -0.012 + z * 0.08, z], outline: false });
      B[a].add(G.box(0.03, 0.03, 0.04), 0x8a5530, { pos: [0, -0.01, 0.16], outline: false });
    }
    // kurta skirt: two hinged panels (with the classic side slits)
    const skirtPts = [[0.218, 0.0], [0.236, -0.14], [0.266, -0.32], [0.295, -0.5]];
    const skirtTex = PM.tex(PM.canvas(512, 128, (g, w, h) => {
      g.fillStyle = '#c7e2e9'; g.fillRect(0, 0, w, h);
      const r2 = PM.seeded(11);
      for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(80,120,135,${0.05 + r2() * 0.07})`; g.lineWidth = 3 + r2() * 6; const x = r2() * w; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 14, h * 0.5, x - 8, h); g.stroke(); }
      g.fillStyle = '#b3d1da'; g.fillRect(0, h - 10, w, 10);
    }));
    const skirtMat = PM.charTex(skirtTex, { side: T.DoubleSide });
    rig.skirtF = new T.Mesh(G.lathe(skirtPts, 14, -PI / 2, PI).scale(1.2, 1, 0.92), skirtMat);
    rig.skirtB = new T.Mesh(G.lathe(skirtPts, 14, PI / 2, PI).scale(1.2, 1, 0.92), skirtMat);
    rig.skirtF.castShadow = rig.skirtB.castShadow = true;
    rig.j.pelvis.add(rig.skirtF, rig.skirtB);
    return finish(rig, 0.015);
  };

  // ======================================================================= animation core
  const ZERO = [0, 0, 0];
  PM.newPose = () => ({ by: 0, bz: 0, j: {} });
  const S_ = (P, n, x = 0, y = 0, z = 0) => (P.j[n] = [x, y, z]);

  PM.applyPose = (rig, P, k, dt) => {
    const a = 1 - Math.exp(-k * dt);
    for (const n of JOINTS) {
      const t = P.j[n] || ZERO, r = rig.j[n].rotation;
      r.x += (t[0] - r.x) * a; r.y += (t[1] - r.y) * a; r.z += (t[2] - r.z) * a;
    }
    rig.body.position.y += (P.by - rig.body.position.y) * a;
    rig.body.position.z += ((P.bz || 0) - rig.body.position.z) * a;
    if (rig.skirtF) {
      const hl = rig.j.hipL.rotation.x, hr = rig.j.hipR.rotation.x;
      rig.skirtF.rotation.x = Math.min(0, hl, hr) * 0.85;
      rig.skirtB.rotation.x = Math.max(0, hl, hr) * 0.85;
    }
  };

  /** blinking + hair bounce; call every frame. bounce = vertical acceleration-ish signal */
  PM.liveliness = (rig, dt, bounce = 0) => {
    const b = rig.blink;
    b.t -= dt;
    if (b.t <= 0) { b.k = 1; b.t = 1.8 + Math.random() * 3.2; if (Math.random() < 0.2) b.t = 0.25; }
    b.k = Math.max(0, b.k - dt * 7);
    const close = b.k > 0 ? Math.sin((1 - b.k) * PI) : 0;
    for (const lid of rig.lids) lid.rotation.x = lid.userData.base + close * 1.05;
    if (rig.hairPivot && dt > 0) {
      const hp = rig.hairPivot, u = hp.userData;
      u.v = (u.v || 0) + (bounce * 0.6 - hp.rotation.x * 90) * dt - (u.v || 0) * 10 * dt;
      hp.rotation.x = PM.clamp(hp.rotation.x + u.v * dt, -0.13, 0.13);
    }
  };

  PM.poses = {
    run(P, ph, amp = 1, lat = 0) {
      const s = Math.sin(ph), c = Math.cos(ph);
      S_(P, 'pelvis', 0.02, -s * 0.16, lat * 0.22 + Math.sin(ph * 2) * 0.03);
      S_(P, 'spine', 0.24 * amp, s * 0.24, -lat * 0.12);
      S_(P, 'neck', -0.12, -s * 0.08, -lat * 0.05);
      S_(P, 'head', -0.1, -s * 0.06, 0);
      const knee = (p0) => 0.22 + 1.75 * Math.pow(Math.max(0, Math.cos(p0 - 0.35)), 1.3);
      S_(P, 'hipL', (-s * 1.0 - 0.12) * amp, 0, 0.03); S_(P, 'hipR', (s * 1.0 - 0.12) * amp, 0, -0.03);
      S_(P, 'knL', knee(ph) * amp); S_(P, 'knR', knee(ph + PI) * amp);
      S_(P, 'anL', -s > 0 ? 0.5 * -s : -0.25 * Math.max(0, c));
      S_(P, 'anR', s > 0 ? 0.5 * s : -0.25 * Math.max(0, -c));
      S_(P, 'shL', s * 1.05 * amp, -s * 0.22, 0.16 + Math.max(0, -lat) * 0.5); S_(P, 'shR', -s * 1.05 * amp, -s * 0.22, -0.16 - Math.max(0, lat) * 0.5);
      S_(P, 'elL', -1.45 - Math.max(0, -s) * 0.45); S_(P, 'elR', -1.45 - Math.max(0, s) * 0.45);
      P.by = -0.045 + 0.1 * Math.pow(Math.abs(s), 1.4) * amp;
    },
    jump(P, vy, style = 0) {
      const f = PM.clamp(1 - vy / 12, 0, 1.4);
      S_(P, 'neck', -0.1); S_(P, 'head', -0.12 + f * 0.1);
      if (style === 0) { // tuck
        S_(P, 'spine', 0.18); S_(P, 'hipL', -1.35 + f * 0.5); S_(P, 'knL', 1.9 - f * 0.6); S_(P, 'hipR', -0.25 + f * 0.15); S_(P, 'knR', 0.9);
        S_(P, 'shL', -2.6, 0, 0.3); S_(P, 'elL', -0.5); S_(P, 'shR', 0.9, 0, -0.35); S_(P, 'elR', -0.9);
      } else if (style === 1) { // hurdler split
        S_(P, 'spine', 0.32); S_(P, 'hipL', -1.4 + f * 0.4); S_(P, 'knL', 0.25); S_(P, 'hipR', 0.7 - f * 0.3); S_(P, 'knR', 1.6);
        S_(P, 'shL', 0.6, 0, 0.3); S_(P, 'elL', -0.6); S_(P, 'shR', -1.8, 0, -0.2); S_(P, 'elR', -0.3);
      } else { // star
        S_(P, 'spine', 0.05); S_(P, 'hipL', -0.3, 0, 0.45); S_(P, 'knL', 0.5); S_(P, 'hipR', -0.3, 0, -0.45); S_(P, 'knR', 0.5);
        S_(P, 'shL', -0.6, 0, 2.2); S_(P, 'elL', -0.3); S_(P, 'shR', -0.6, 0, -2.2); S_(P, 'elR', -0.3);
      }
      S_(P, 'anL', -0.3); S_(P, 'anR', 0.2);
      P.by = 0;
    },
    tootJump(P) { // cannonball tuck for the front flip
      S_(P, 'spine', 0.55); S_(P, 'neck', 0.2); S_(P, 'head', 0.2);
      S_(P, 'hipL', -1.9); S_(P, 'knL', 2.2); S_(P, 'hipR', -1.9); S_(P, 'knR', 2.2);
      S_(P, 'shL', -1.2, 0, 0.3); S_(P, 'elL', -1.6); S_(P, 'shR', -1.2, 0, -0.3); S_(P, 'elR', -1.6);
      P.by = 0;
    },
    /** butt-slide through his own splash: one leg out, one tucked, one hand pinching his nose */
    slide(P, t, k) {
      // dive in (tummy-first lean, then drop onto the bum), surf the splash, spring back up
      const enter = PM.smooth(k / 0.1), exit = k > 0.8 ? PM.smooth((k - 0.8) / 0.2) : 0, d = enter * (1 - exit);
      const lean = k < 0.1 ? Math.sin((k / 0.1) * PI) * 0.45 : 0;
      const w = Math.sin(t * 15) * 0.06 * d, sway = Math.sin(t * 6.5) * 0.13 * d;
      S_(P, 'pelvis', -1.2 * d + lean, sway * 0.5, w + sway * 0.35);
      S_(P, 'spine', 0.52 * d + exit * 0.35 + lean * 0.4, -0.12 * d, -w * 0.8 - sway * 0.3);
      S_(P, 'neck', 0.3 * d); S_(P, 'head', 0.08 * d - lean * 0.3, 0.22 * d + sway * 0.6, 0.16 * d);
      S_(P, 'hipL', -0.08 * d - exit * 0.5, 0.06, 0.14 * d); S_(P, 'knL', 0.12 + exit * 0.9); S_(P, 'anL', -0.5 * d);
      S_(P, 'hipR', 0.5 * d - exit * 0.2, 0, -0.16 * d); S_(P, 'knR', 1.95 * d + exit * 0.6); S_(P, 'anR', 0.2 * d);
      S_(P, 'shR', 0.85 * d - exit * 0.6, 0, -0.55 * d - 0.15 - exit * 0.5); S_(P, 'elR', -0.2 * d - exit * 0.6);
      S_(P, 'shL', -2.35 * d - exit * 0.4, -0.6 * d, 0.15 + exit * 0.6); S_(P, 'elL', -2.45 * d + w - exit * 0.4);
      P.by = -0.62 * d + exit * 0.06;
    },
    fly(P, t) {
      const f = Math.sin(t * 9);
      S_(P, 'pelvis', 1.2, 0, Math.sin(t * 2.3) * 0.08);
      S_(P, 'spine', 0.05); S_(P, 'neck', -0.75); S_(P, 'head', -0.35);
      S_(P, 'hipL', 0.12 + f * 0.14); S_(P, 'knL', 0.3 + f * 0.15);
      S_(P, 'hipR', 0.22 - f * 0.14); S_(P, 'knR', 0.45 - f * 0.15);
      S_(P, 'anL', 0.4); S_(P, 'anR', 0.4);
      S_(P, 'shR', -2.95, 0, -0.08); S_(P, 'elR', -0.08);
      S_(P, 'shL', 0.35, 0, 0.3); S_(P, 'elL', -0.35);
      P.by = 0;
    },
    stumble(P, t, ph) {
      PM.poses.run(P, ph, 0.7);
      const w = Math.sin(t * 26) * Math.max(0, 1 - t * 1.6);
      S_(P, 'spine', -0.15, 0.25, w * 0.35); S_(P, 'neck', 0, 0.35, 0); S_(P, 'head', 0, 0.4, -w * 0.3);
      S_(P, 'shL', -1.4 + Math.sin(t * 22) * 0.9, 0, 1.3); S_(P, 'shR', -1.1 + Math.cos(t * 22) * 0.9, 0, -1.3); S_(P, 'elL', -0.6); S_(P, 'elR', -0.6);
    },
    crash(P, t) {
      const k = Math.min(1, t * 4);
      S_(P, 'pelvis', -0.25 * k); S_(P, 'spine', -0.4 * k); S_(P, 'neck', -0.3); S_(P, 'head', -0.25);
      S_(P, 'shL', -1.3, 0, 1.5); S_(P, 'shR', -1.3, 0, -1.5); S_(P, 'elL', -0.5); S_(P, 'elR', -0.5);
      S_(P, 'hipL', -0.5); S_(P, 'knL', 0.4); S_(P, 'hipR', 0.2); S_(P, 'knR', 0.3);
      P.by = 0; P.bz = 0;
    },
    photoBoy(P, t) {
      const b = Math.sin(t * 1.6) * 0.015;
      S_(P, 'spine', -0.02 + b, 0, -0.05); S_(P, 'neck', -0.06, 0, 0.02); S_(P, 'head', -0.14, 0.05, -0.08);
      S_(P, 'shL', -0.22, 0, 0.1); S_(P, 'elL', -0.75); S_(P, 'shR', -0.28, 0, -0.05); S_(P, 'elR', -0.7);
      S_(P, 'hipL', 0, 0, 0.03); S_(P, 'hipR', 0, 0, -0.03); S_(P, 'knL', 0.03); S_(P, 'knR', 0.03);
      P.by = 0; P.bz = 0;
    },
    photoGuard(P, t) {
      const b = Math.sin(t * 1.4) * 0.012;
      S_(P, 'spine', b, 0.1, 0.05); S_(P, 'head', 0.04, 0.1, 0.04);
      S_(P, 'shR', -0.15, -0.35, -1.42); S_(P, 'elR', -0.05, -0.55, -0.15);
      S_(P, 'shL', -0.12, 0, 0.1); S_(P, 'elL', -0.55);
      S_(P, 'hipL', 0, 0, 0.04); S_(P, 'hipR', 0, 0, -0.04);
      P.by = 0; P.bz = 0;
    },
    dazed(P, t) {
      const w = Math.sin(t * 3.2);
      S_(P, 'pelvis', 0, 0, w * 0.04); S_(P, 'spine', 0.05, 0, w * 0.1); S_(P, 'neck', 0, 0, -w * 0.12); S_(P, 'head', -0.05, 0, Math.sin(t * 3.2 + 1) * 0.16);
      S_(P, 'shL', -0.1, 0, 0.18); S_(P, 'shR', -0.1, 0, -0.18); S_(P, 'elL', -0.3); S_(P, 'elR', -0.3);
      S_(P, 'knL', 0.12); S_(P, 'knR', 0.12);
      P.by = -0.01; P.bz = 0;
    },
    /** wardrobe show-off poses, one per suit */
    show(P, t, suit) {
      const b = Math.sin(t * 1.8) * 0.02;
      S_(P, 'spine', b); S_(P, 'head', -0.1, Math.sin(t * 0.7) * 0.15, 0);
      if (suit === 'super') {
        S_(P, 'spine', -0.08 + b); S_(P, 'head', -0.25, 0.3, 0);
        S_(P, 'shL', 0.1, 0.4, 0.75); S_(P, 'elL', -1.9); S_(P, 'shR', 0.1, -0.4, -0.75); S_(P, 'elR', -1.9);
        S_(P, 'hipL', 0, 0, 0.12); S_(P, 'hipR', 0, 0, -0.12);
      } else if (suit === 'mummy') {
        S_(P, 'head', 0.1, 0, 0.25 + b * 3); S_(P, 'shL', -1.5 + b * 2, 0, 0.1); S_(P, 'elL', -0.1); S_(P, 'shR', -1.45 - b * 2, 0, -0.1); S_(P, 'elR', -0.15);
        S_(P, 'knL', 0.15); S_(P, 'hipL', -0.1);
      } else if (suit === 'venger') { // hero stance: chest out, one fist on the hip, the other clenched
        S_(P, 'spine', -0.1 + b); S_(P, 'neck', -0.05); S_(P, 'head', -0.16, 0.12, 0);
        S_(P, 'shL', 0.15, 0.35, 0.72); S_(P, 'elL', -1.85); S_(P, 'shR', -0.08, 0, -0.22); S_(P, 'elR', -0.35);
        S_(P, 'hipL', 0, 0, 0.13); S_(P, 'hipR', 0, 0, -0.13); S_(P, 'anL', 0, 0, -0.1); S_(P, 'anR', 0, 0, 0.1);
      } else if (suit === 'dulha') {
        S_(P, 'head', 0.12, 0.15, 0.08); S_(P, 'shL', -0.55, 0, -0.32); S_(P, 'elL', -1.55); S_(P, 'shR', -0.55, 0, 0.32); S_(P, 'elR', -1.55);
      } else {
        S_(P, 'head', -0.18, 0.2, -0.08); S_(P, 'shL', -0.1, 0, 0.12); S_(P, 'elL', -0.4); S_(P, 'shR', -1.0, 0.5, -0.2); S_(P, 'elR', -1.9);
        S_(P, 'hipL', 0, 0, 0.06); S_(P, 'knR', 0.15);
      }
      P.by = 0; P.bz = 0;
    },
    guardRun(P, ph, amp = 0.9) {
      PM.poses.run(P, ph, amp);
      S_(P, 'shR', -2.55 + Math.sin(ph) * 0.35, 0, -0.25); S_(P, 'elR', -0.55);
      S_(P, 'spine', 0.15, Math.sin(ph) * 0.12, 0);
    },
    guardWhistle(P, ph) {
      PM.poses.guardRun(P, ph, 0.85);
      S_(P, 'shL', -2.05, 0.35, -0.35); S_(P, 'elL', -2.25);
      S_(P, 'head', 0.1, 0, 0);
    },
    guardStand(P) {
      S_(P, 'spine', 0.02); S_(P, 'shL', 0, 0, 0.12); S_(P, 'elL', -0.3);
      S_(P, 'shR', -0.7, 0, -0.15); S_(P, 'elR', -0.9);
      P.by = 0; P.bz = 0;
    },
  };
})();
