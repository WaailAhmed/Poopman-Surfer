/* Munawwar's Haveli — Munawwar: a carved head wrapped with his real photo, two bodies to choose from
   ("Uncle": his real kurta look, "Raat": a tall hunched night version), the bloody bat and his poses. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, G = PM.G, PI = Math.PI;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = PM.clamp, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ROOT = document.currentScript ? new URL('../..', document.currentScript.src).href : '';
  const H = (PM.haveli = PM.haveli || {});

  // ======================================================================= the photo
  // assets/haveli/munawwar-photo.webp is a 2x crop (x 470..770, y 20..490) of the source photo.
  // Head units: 1 unit = 106 source px (half his head width at the eyes); origin between the eyes; +x = his left.
  const PH = { x0: 470, y0: 20, k: 2, cx: 615, cy: 228, u: 106, w: 600, h: 940 };
  // head silhouette in the photo: [y, left x, right x] (ears excluded; they are separate meshes)
  const SIL = [[30, 615, 615], [36, 590, 640], [45, 560, 668], [60, 535, 690], [80, 520, 702], [100, 512, 708], [130, 507, 713], [160, 505, 716],
    [200, 508, 716], [230, 511, 718], [260, 514, 721], [290, 515, 729], [320, 515, 738], [350, 517, 742], [380, 520, 742], [410, 525, 737],
    [430, 540, 728], [445, 560, 712], [455, 585, 682], [465, 615, 640], [470, 625, 630]];
  const toY = (py) => (PH.cy - py) / PH.u;
  const YTOP = toY(SIL[0][0]), YBOT = toY(SIL[SIL.length - 1][0]);
  /** silhouette edges (photo px) at photo row py */
  function silRow(py) {
    if (py <= SIL[0][0]) return [SIL[0][1], SIL[0][2]];
    for (let i = 1; i < SIL.length; i++) if (py <= SIL[i][0]) {
      const a = SIL[i - 1], b = SIL[i], t = (py - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    const l = SIL[SIL.length - 1]; return [l[1], l[2]];
  }
  // depth profile [y, z front, z back] in head units
  const DEP = [[1.89, -0.02, -0.12], [1.7, 0.5, -0.62], [1.45, 0.86, -0.95], [1.1, 1.08, -1.12], [0.7, 1.18, -1.2], [0.3, 1.16, -1.16], [0.0, 1.06, -1.1],
    [-0.5, 1.12, -0.98], [-0.9, 1.26, -0.74], [-1.3, 1.3, -0.4], [-1.7, 1.16, -0.04], [-2.0, 0.96, 0.26], [-2.28, 0.72, 0.5]];
  function depAt(y) {
    if (y >= DEP[0][0]) return [DEP[0][1], DEP[0][2]];
    for (let i = 1; i < DEP.length; i++) if (y >= DEP[i][0]) {
      const a = DEP[i - 1], b = DEP[i], t = (y - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    const l = DEP[DEP.length - 1]; return [l[1], l[2]];
  }
  // hairline in the photo (receding at the temples): [x, y] -> local units
  const HL = [[505, 150], [520, 122], [535, 100], [560, 80], [590, 68], [615, 64], [640, 68], [670, 80], [695, 100], [708, 122], [716, 150]];
  function hairY(x) {
    const X = PH.cx + x * PH.u;
    if (X <= HL[0][0]) return toY(HL[0][1]);
    for (let i = 1; i < HL.length; i++) if (X <= HL[i][0]) { const a = HL[i - 1], b = HL[i], t = (X - a[0]) / (b[0] - a[0]); return toY(a[1] + (b[1] - a[1]) * t); }
    return toY(HL[HL.length - 1][1]);
  }
  const g2 = (dx, dy, sx, sy) => Math.exp(-0.5 * ((dx / sx) ** 2 + (dy / sy) ** 2));
  // carved features on the front: nose, brow ridge, eye sockets, cheekbones, mouth mound under the moustache
  function relief(x, y) {
    const ax = Math.abs(x - 0.03);
    return 0.26 * g2(x - 0.06, y + 0.36, 0.12, 0.26) + 0.12 * g2(x - 0.065, y + 0.55, 0.11, 0.09)
      + 0.06 * g2(ax - 0.38, y - 0.24, 0.24, 0.1) - 0.085 * g2(ax - 0.38, y + 0.01, 0.15, 0.1)
      + 0.05 * g2(ax - 0.6, y + 0.38, 0.17, 0.16) + 0.09 * g2(x - 0.08, y + 0.92, 0.42, 0.22);
  }
  const sp = (t, p) => Math.sign(t) * Math.pow(Math.abs(t), 2 / p);
  /** head surface point for azimuth th (0 = front, + toward his left) and polar angle (0 = top) */
  function headPoint(th, polar, out) {
    const y = YTOP + (YBOT - YTOP) * (1 - Math.cos(polar)) / 2;
    const py = PH.cy - y * PH.u, [lx, rx] = silRow(py);
    const s = Math.sin(th), c = Math.cos(th), p = c > 0 ? 2.6 : 2.1;
    const w = (s >= 0 ? rx - PH.cx : PH.cx - lx) / PH.u;
    const [zf, zb] = depAt(y);
    let z = (zf + zb) / 2 + (zf - zb) / 2 * sp(c, p);
    const x = w * sp(s, p);
    if (c > 0) z += relief(x, y) * sstep(0.3, 0.85, c);
    return out.set(x, y, z);
  }
  H.headPoint = headPoint;
  const shapeDir = (v) => { const th = Math.atan2(v.x, v.z), polar = Math.acos(clamp(v.y, -1, 1)); headPoint(th, polar, v); };

  // grid warps used by PM.sculptHead (copied from core.js so we can walk the texture texel by texel)
  const WU = (x) => 0.3 * x + 0.7 * x * x * x, WV = (x) => 0.42 * x + 0.58 * x * x * x;

  /** paint the head texture: his photo on the front, colours continued from the photo's edges on the sides and back */
  function bakeHead(img, size = 1024) {
    const pc = document.createElement('canvas'); pc.width = PH.w; pc.height = PH.h;
    const pg = pc.getContext('2d'); pg.drawImage(img, 0, 0, PH.w, PH.h);
    const src = pg.getImageData(0, 0, PH.w, PH.h).data;
    const samp = (X, Y, o) => { // bilinear, in source-photo px
      let x = (X - PH.x0) * PH.k - 0.5, y = (Y - PH.y0) * PH.k - 0.5;
      x = clamp(x, 0, PH.w - 2); y = clamp(y, 0, PH.h - 2);
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
      for (let ch = 0; ch < 3; ch++) {
        const i00 = (y0 * PH.w + x0) * 4 + ch, i10 = i00 + 4, i01 = i00 + PH.w * 4, i11 = i01 + 4;
        o[ch] = (src[i00] * (1 - fx) + src[i10] * fx) * (1 - fy) + (src[i01] * (1 - fx) + src[i11] * fx) * fy;
      }
      return o;
    };
    // edge colours for every photo row (just inside the silhouette), smoothed vertically
    const R0 = SIL[0][0], R1 = SIL[SIL.length - 1][0], rows = R1 - R0 + 1;
    const edgeL = new Float32Array(rows * 3), edgeR = new Float32Array(rows * 3), tmp = [0, 0, 0];
    for (let r = 0; r < rows; r++) {
      const py = R0 + r, [lx, rx] = silRow(py), inset = Math.min(18, (rx - lx) * 0.2);
      for (const [arr, x0, dir] of [[edgeL, lx, 1], [edgeR, rx, -1]]) {
        let a = 0, b = 0, c = 0, n = 0;
        for (let k = 4; k <= 4 + inset; k += 2) { samp(x0 + dir * k, py, tmp); a += tmp[0]; b += tmp[1]; c += tmp[2]; n++; }
        arr[r * 3] = a / n; arr[r * 3 + 1] = b / n; arr[r * 3 + 2] = c / n;
      }
    }
    const blur = (arr, rad) => { const o = new Float32Array(arr.length); for (let r = 0; r < rows; r++) for (let ch = 0; ch < 3; ch++) { let s = 0, n = 0; for (let k = -rad; k <= rad; k++) { const rr = clamp(r + k, 0, rows - 1); s += arr[rr * 3 + ch]; n++; } o[r * 3 + ch] = s / n; } return o; };
    const eL = blur(edgeL, 7), eR = blur(edgeR, 7);
    const avg = (x0, x1, y0, y1) => { const s = [0, 0, 0]; let n = 0; for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) { samp(x, y, tmp); s[0] += tmp[0]; s[1] += tmp[1]; s[2] += tmp[2]; n++; } return s.map((v) => v / n); };
    const hair = avg(585, 645, 40, 58).map((v) => v * 0.85), beard = avg(560, 690, 380, 430), neck = avg(540, 560, 250, 262).map((v) => v * 0.72);
    // tiny value noise for hair / skin grain
    const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v; };

    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d'), out = g.createImageData(size, size), od = out.data;
    const P = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), N = new T.Vector3(), ph = [0, 0, 0];
    const e = 0.004;
    for (let j = 0; j < size; j++) {
      const polar = (WV(((j + 0.5) / size) * 2 - 1) + 1) * PI / 2;
      for (let i = 0; i < size; i++) {
        const th = PI * WU(((i + 0.5) / size) * 2 - 1);
        headPoint(th, polar, P);
        headPoint(th + e, polar, A).sub(P);
        headPoint(th, Math.min(PI, polar + e), B).sub(P);
        N.crossVectors(B, A).normalize();
        if (N.x * P.x + N.z * (P.z - 0.1) + N.y * (P.y + 0.2) < 0) N.negate();
        const X = PH.cx + P.x * PH.u, Y = PH.cy - P.y * PH.u;
        // side paint: photo edge colour of this row, turning into hair (upper back) / neck (lower back)
        const r = clamp(Math.round(Y - R0), 0, rows - 1), side = th >= 0 ? eR : eL;
        let cr = side[r * 3], cg = side[r * 3 + 1], cb = side[r * 3 + 2];
        const back = sstep(1.3, 2.05, Math.abs(th));
        if (back > 0) {
          const low = sstep(-0.75, -1.25, P.y), fr = sstep(0.2, -0.4, P.z); // below the nape: beard in front, neck behind
          const br = hair[0] + (neck[0] - hair[0]) * low * fr + (beard[0] - hair[0]) * low * (1 - fr);
          const bg = hair[1] + (neck[1] - hair[1]) * low * fr + (beard[1] - hair[1]) * low * (1 - fr);
          const bb = hair[2] + (neck[2] - hair[2]) * low * fr + (beard[2] - hair[2]) * low * (1 - fr);
          cr += (br - cr) * back; cg += (bg - cg) * back; cb += (bb - cb) * back;
        }
        // above his receding hairline the crown is hair, whatever the edge colour says
        const crown = sstep(-0.04, 0.12, P.y - hairY(P.x));
        if (crown > 0) { cr += (hair[0] - cr) * crown; cg += (hair[1] - cg) * crown; cb += (hair[2] - cb) * crown; }
        // hair / beard grain: streaks along the strands plus soft blotches
        const dark = clamp(1 - (cr + cg + cb) / 300, 0, 1);
        const n1 = vnoise(th * 60, P.y * 9) - 0.5, n2 = vnoise(th * 220, P.y * 30) - 0.5;
        const grain = (n1 * 26 + n2 * 22 * dark) * (0.5 + dark);
        cr += grain; cg += grain * 0.92; cb += grain * 0.85;
        // photo on the front, faded out by surface angle and by distance to the silhouette edge
        let w = sstep(0.24, 0.55, N.z) * (1 - crown * sstep(0.35, 0.7, N.y));
        if (w > 0) {
          const [lx, rx] = silRow(Y);
          w *= sstep(2, 14, Math.min(X - lx, rx - X)) * sstep(SIL[0][0] + 2, SIL[0][0] + 14, Y) * sstep(SIL[SIL.length - 1][0] - 2, SIL[SIL.length - 1][0] - 14, Y);
          if (w > 0) { samp(X, Y, ph); cr += (ph[0] - cr) * w; cg += (ph[1] - cg) * w; cb += (ph[2] - cb) * w; }
        }
        const o = (j * size + i) * 4;
        od[o] = clamp(cr, 0, 255); od[o + 1] = clamp(cg, 0, 255); od[o + 2] = clamp(cb, 0, 255); od[o + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
    return cv;
  }

  let photoPromise = null;
  H.loadPhoto = () => photoPromise || (photoPromise = new Promise((res, rej) => {
    const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = ROOT + 'assets/haveli/munawwar-photo.webp';
  }));
  let headTex = null, photoTex = null;
  /** shared textures (baked once) */
  H.headTextures = async () => {
    if (headTex) return { headTex, photoTex };
    const img = await H.loadPhoto();
    headTex = PM.tex(bakeHead(img, 1024), { wrap: false, aniso: 8 });
    photoTex = new T.Texture(img); photoTex.colorSpace = T.SRGBColorSpace; photoTex.needsUpdate = true;
    return { headTex, photoTex };
  };

  // ======================================================================= the carved head
  const UNIT = 0.096; // metres per head unit
  H.UNIT = UNIT;
  /** head group (origin between the eyes, facing +z). opts.tint multiplies the skin, opts.glow adds eye glints */
  H.buildHead = (tex, opts = {}) => {
    const grp = new T.Group();
    const geo = PM.sculptHead(96, 80, shapeDir);
    const mat = new T.MeshLambertMaterial({ map: tex.headTex, color: opts.tint || 0xffffff });
    const head = new T.Mesh(geo, mat); head.castShadow = true;
    grp.add(head);
    // ears: projected from the same photo
    const earMat = new T.MeshLambertMaterial({ map: tex.photoTex, color: opts.tint || 0xffffff });
    for (const [s, cx, cy] of [[-1, 503, 226], [1, 730, 213]]) {
      const eg = new T.SphereGeometry(1, 20, 14);
      const p = eg.attributes.position;
      for (let i = 0; i < p.count; i++) { // flattened shell, slightly cupped toward the front
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        x *= 0.12; y *= 0.42; z *= 0.24;
        x += 0.07 * (1 - y * y / 0.18) * (z > 0 ? 1 : 0.3);
        p.setXYZ(i, s * x, y, z);
      }
      eg.computeVertexNormals();
      const ex = (cx - PH.cx) / PH.u, ey = toY(cy);
      const uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        const X = PH.cx + (p.getX(i) + ex) * PH.u * 0.92 + s * 3, Y = PH.cy - (p.getY(i) + ey) * PH.u;
        uv[i * 2] = ((X - PH.x0) * PH.k) / PH.w; uv[i * 2 + 1] = 1 - ((Y - PH.y0) * PH.k) / PH.h;
      }
      eg.setAttribute('uv', new T.BufferAttribute(uv, 2));
      const ear = new T.Mesh(eg, earMat);
      ear.position.set(ex - s * 0.02, ey, -0.08); ear.rotation.y = s * 0.12;
      grp.add(ear);
    }
    // eye glints: red in the dark (Raat), or just a wet shine
    const glowTex = PM.radialTex([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,90,60,0.9)'], [1, 'rgba(255,0,0,0)']], 64);
    grp.userData.eyes = [];
    for (const [x, y] of [[-0.377, 0.0], [0.377, 0.075]]) {
      const sm = new T.SpriteMaterial({ map: glowTex, color: 0xff3a22, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
      const s = new T.Sprite(sm); s.scale.setScalar(0.26); s.position.set(x, y, 1.12);
      grp.add(s); grp.userData.eyes.push(s);
    }
    grp.scale.setScalar(opts.unit || UNIT);
    grp.userData.mat = mat;
    grp.userData.glow = (k) => { for (const s of grp.userData.eyes) s.material.opacity = k; };
    if (opts.glow) grp.userData.glow(opts.glow);
    return grp;
  };

  // ======================================================================= the bat
  function batTex(nails) {
    return PM.tex(PM.canvas(256, 512, (g, w, h) => {
      // canvas y: 0 = knob end (v=1 at the top of the texture is the barrel end; LatheGeometry v runs up the profile)
      g.fillStyle = '#a8773f'; g.fillRect(0, 0, w, h);
      const r = PM.seeded(nails ? 31 : 17);
      for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${70 + r() * 40},${40 + r() * 25},15,${0.15 + r() * 0.25})`; g.lineWidth = 1 + r() * 3; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 30, h * 0.3, x + (r() - 0.5) * 30, h * 0.7, x + (r() - 0.5) * 20, h); g.stroke(); }
      // grip tape (handle = bottom of the texture)
      g.fillStyle = '#26201c'; g.fillRect(0, h * 0.66, w, h * 0.34);
      for (let y = h * 0.66; y < h; y += 14) { g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 22); g.stroke(); }
      // dirt
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,25,10,${0.05 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * w, r() * h * 0.66, 4 + r() * 18, 3 + r() * 10, 0, 0, PI * 2); g.fill(); }
      // blood: soaked barrel, splatter, drips running down toward the handle
      const blood = (a) => `rgba(${90 + r() * 50},${4 + r() * 10},${6 + r() * 10},${a})`;
      for (let i = 0; i < 26; i++) { g.fillStyle = blood(0.55 + r() * 0.4); g.beginPath(); g.ellipse(r() * w, r() * h * 0.28, 10 + r() * 36, 8 + r() * 26, r() * PI, 0, PI * 2); g.fill(); }
      for (let i = 0; i < 60; i++) { g.fillStyle = blood(0.5 + r() * 0.5); g.beginPath(); g.arc(r() * w, h * 0.05 + r() * h * 0.45, 1 + r() * 4, 0, PI * 2); g.fill(); }
      for (let i = 0; i < 12; i++) { const x = r() * w, y0 = h * (0.12 + r() * 0.18), len = 30 + r() * 130; g.strokeStyle = blood(0.85); g.lineWidth = 3 + r() * 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r() - 0.5) * 6, y0 + len); g.stroke(); g.fillStyle = blood(0.95); g.beginPath(); g.arc(x, y0 + len, 3 + r() * 3, 0, PI * 2); g.fill(); }
    }), { wrap: false });
  }
  /** baseball bat along +y (grip at y≈0.05, barrel end at y=0.86) */
  H.buildBat = (nails = false) => {
    const prof = [[0, -0.035], [0.025, -0.033], [0.027, -0.02], [0.016, -0.008], [0.0145, 0.06], [0.015, 0.2], [0.018, 0.32], [0.025, 0.44], [0.032, 0.56], [0.037, 0.68], [0.039, 0.79], [0.037, 0.84], [0.026, 0.858], [0, 0.862]];
    const geo = new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), 18);
    // LatheGeometry's v runs by point index; flip so the barrel is at the top of the texture
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i));
    const mat = new T.MeshPhongMaterial({ map: batTex(nails), shininess: 38, specular: 0x3a1010 });
    const bat = new T.Group();
    const m = new T.Mesh(geo, mat); m.castShadow = true; bat.add(m);
    if (nails) {
      const nm = new T.MeshPhongMaterial({ color: 0x8d8a86, shininess: 60 });
      const rnd = PM.seeded(5);
      for (let i = 0; i < 9; i++) {
        const y = 0.55 + rnd() * 0.27, a = rnd() * PI * 2, r0 = 0.033;
        const n = new T.Mesh(new T.CylinderGeometry(0.0028, 0.002, 0.07, 5), nm);
        n.position.set(Math.cos(a) * (r0 + 0.02), y, Math.sin(a) * (r0 + 0.02));
        n.lookAt(Math.cos(a) * 2, y + (rnd() - 0.5) * 0.8, Math.sin(a) * 2); n.rotateX(PI / 2);
        bat.add(n);
      }
    }
    return bat;
  };

  // ======================================================================= bodies
  /** dirt + blood on an existing canvas texture */
  function grime(tex, seed, amount = 1) {
    const cv = tex.image, g = cv.getContext('2d'), w = cv.width, h = cv.height, r = PM.seeded(seed);
    for (let i = 0; i < 60 * amount; i++) { g.fillStyle = `rgba(${70 + r() * 30},${55 + r() * 20},${30 + r() * 15},${0.04 + r() * 0.07})`; g.beginPath(); g.ellipse(r() * w, h * 0.3 + r() * h * 0.7, 3 + r() * 12, 2 + r() * 8, r() * PI, 0, PI * 2); g.fill(); }
    for (let i = 0; i < 9 * amount; i++) {
      const x = r() * w, y = r() * h, s = 2 + r() * 9;
      g.fillStyle = `rgba(${95 + r() * 40},8,10,${0.6 + r() * 0.35})`;
      g.beginPath(); g.arc(x, y, s, 0, PI * 2); g.fill();
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + (r() - 0.5) * s * 6, y + (r() - 0.5) * s * 6, 0.6 + r() * s * 0.35, 0, PI * 2); g.fill(); }
      if (r() < 0.5) { g.strokeStyle = g.fillStyle; g.lineWidth = s * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y + 10 + r() * 30); g.stroke(); }
    }
    tex.needsUpdate = true;
  }

  /** attach the photo head + bat to a finished rig */
  function dress(rig, tex, o) {
    const head = H.buildHead(tex, o.head || {});
    head.position.copy(o.headPos);
    rig.j.head.add(head);
    rig.photoHead = head;
    // bat in a wrist pivot so poses can angle it
    const wrist = new T.Group(); wrist.position.copy(o.wrist); rig.j.elR.add(wrist);
    const bat = H.buildBat(!!o.nails); bat.rotation.x = PI / 2; bat.position.set(0, 0, -0.06); // handle in the fist, barrel forward
    wrist.add(bat);
    rig.wrist = wrist; rig.bat = bat;
    rig.batTip = new T.Object3D(); rig.batTip.position.set(0, 0.8, 0); bat.add(rig.batTip);
    return rig;
  }

  /** A: "Munawwar Uncle" — his real look: light-blue kurta, white shalwar, Peshawari chappals (stained for the night) */
  H.buildUncle = (tex) => {
    const rig = PM.buildGuard();
    rig.kind = 'uncle';
    // drop the cartoon head, cap and lathi
    rig.j.head.clear(); rig.lids = []; rig.cap = null;
    rig.j.elR.remove(rig.stick); rig.stick = null;
    rig.root.traverse((m) => { if (m.isMesh && m.material && m.material.map && m.material.map.image && m.material.map.image.getContext && m.material.map.image.width === 512) grime(m.material.map, m.material.map.image.height + 3, 1); });
    return dress(rig, tex, { headPos: V(0, 0.17, 0.03), wrist: V(0, -0.255, 0.0), head: { unit: 0.118 } });
  };

  /** B: "Raat wala Munawwar" — tall, thin and hunched; dirty vest, torn lungi, bare feet, long fingers, nail bat */
  H.buildRaat = (tex) => {
    const SK = 0x8a7262, SK_D = 0x6b5546, NAIL = 0x4a3c2c, LUNGI = 0x3a2230, LUNGI_D = 0x24141d;
    const rig = PM.makeRig({ hipY: 1.04, spineY: 0.06, torso: 0.6, neckH: 0.1, shX: 0.235, shY: 0.52, upper: 0.38, hipX: 0.1, thigh: 0.49, shin: 0.49 });
    const B = rig.bags;
    rig.kind = 'raat';
    // vest (banyan): off-white, sweat-yellowed, ribbed, torn, bloody
    const vestTex = PM.tex(PM.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#d6ccad'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(120,100,70,${x % 8 ? 0.06 : 0.12})`; g.fillRect(x, 0, 2, h); }
      const r = PM.seeded(41);
      for (let i = 0; i < 14; i++) { const x = r() * w, y = h * (0.2 + r() * 0.8), rad = 20 + r() * 50, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(170,135,60,0.35)'); gr.addColorStop(1, 'rgba(170,135,60,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 5; i++) { g.fillStyle = '#5c463a'; g.beginPath(); g.ellipse(r() * w, h * (0.35 + r() * 0.6), 6 + r() * 12, 4 + r() * 9, r() * PI, 0, PI * 2); g.fill(); }
    }));
    grime(vestTex, 77, 1.6);
    const torso = new T.LatheGeometry([[0.148, -0.06], [0.152, 0.06], [0.16, 0.2], [0.172, 0.33], [0.178, 0.42], [0.158, 0.5], [0.1, 0.555], [0.06, 0.57]].map((p) => new T.Vector2(p[0], p[1])), 26, PI, PI * 2);
    torso.scale(1.22, 1, 0.78);
    rig.j.spine.add(PM.partMesh(torso, PM.charTex(vestTex), 0.012));
    // bony shoulders, collarbones, stringy neck
    for (const s of [1, -1]) {
      B.spine.add(G.sphere(0.07, 12, 10), SK, { pos: [s * 0.2, 0.5, -0.01], scale: [1, 0.75, 0.85] });
      B.spine.add(PM.taperTube([V(s * 0.02, 0.56, 0.08), V(s * 0.1, 0.545, 0.075), V(s * 0.19, 0.53, 0.03)], 0.016, { seg: 6, radial: 6, caps: true }), SK, { outline: false });
    }
    B.neck.add(PM.taperTube([V(0, -0.04, -0.01), V(0, 0.06, 0.01), V(0, 0.14, 0.03)], (t) => 0.05 - 0.005 * t, { seg: 4, radial: 12, caps: true }), SK);
    for (const s of [1, -1]) B.neck.add(PM.taperTube([V(s * 0.03, -0.02, 0.035), V(s * 0.02, 0.12, 0.04)], 0.011, { seg: 3, radial: 6 }), SK_D, { outline: false });
    // long thin arms, knobbly elbows, long hands with long dirty nails
    for (const [sn, en, s] of [['shL', 'elL', 1], ['shR', 'elR', -1]]) {
      B[sn].add(PM.taperTube([V(0, 0, 0), V(0, -0.19, 0.005), V(0, -0.38, 0)], (t) => 0.05 - 0.012 * t, { seg: 6, radial: 12, caps: true }), SK);
      B[en].add(G.sphere(0.042, 10, 8), SK_D, { outline: false });
      B[en].add(PM.taperTube([V(0, 0, 0), V(0, -0.18, 0.01), V(0, -0.33, 0)], (t) => 0.039 - 0.01 * t, { seg: 6, radial: 12, caps: true }), SK);
      B[en].add(G.sphere(0.04, 12, 10), SK, { pos: [0, -0.375, 0.004], scale: [0.6, 1.25, 1.05] });
      for (let i = 0; i < 4; i++) {
        const z = 0.028 - i * 0.019, len = [0.085, 0.095, 0.09, 0.075][i], base = V(s * -0.004, -0.41, z);
        const tipP = V(base.x - s * 0.03, base.y - len, z);
        B[en].add(PM.taperTube([base, V(base.x - s * 0.006, base.y - len * 0.55, z), tipP], (t) => 0.0095 * (1 - 0.3 * t), { seg: 6, radial: 6, caps: true }), SK, { outline: false });
        B[en].add(G.cyl(0.004, 0.007, 0.024, 5), NAIL, { pos: [tipP.x - s * 0.004, tipP.y - 0.008, z], rot: [0, 0, s * 0.4], outline: false });
      }
      const tb = V(s * -0.014, -0.39, 0.036);
      B[en].add(PM.taperTube([tb, V(tb.x - s * 0.014, tb.y - 0.028, tb.z + 0.016), V(tb.x - s * 0.03, tb.y - 0.055, tb.z + 0.008)], 0.011, { seg: 6, radial: 6, caps: true }), SK, { outline: false });
    }
    // lungi: dark checked cloth wrapped at the waist, torn hem
    const lungiTex = PM.tex(PM.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#3a2230'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(120,40,50,0.45)'; g.fillRect(x, 0, 6, h); g.fillStyle = 'rgba(20,10,15,0.5)'; g.fillRect(x + 14, 0, 3, h); }
      for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(120,40,50,0.4)'; g.fillRect(0, y, w, 6); g.fillStyle = 'rgba(20,10,15,0.45)'; g.fillRect(0, y + 14, w, 3); }
      g.fillStyle = '#24141d'; g.fillRect(0, 0, w, 22);
    }));
    grime(lungiTex, 13, 1);
    B.pelvis.add(G.sphere(0.17), LUNGI, { pos: [0, 0.0, 0], scale: [1.1, 0.75, 0.88] });
    B.pelvis.add(G.torus(0.165, 0.025, 6, 20), LUNGI_D, { pos: [0, 0.07, 0], rot: [PI / 2, 0, 0], scale: [1.1, 0.88, 1] });
    const skirtPts = [[0.175, 0.04], [0.19, -0.15], [0.21, -0.36], [0.225, -0.58], [0.232, -0.7]];
    const skirtMat = PM.charTex(lungiTex, { side: T.DoubleSide, alphaTest: 0.5, transparent: false });
    // torn hem: cut the last ring into jagged tatters via an alpha map
    skirtMat.alphaMap = PM.tex(PM.canvas(256, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; const r = PM.seeded(3); g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= w; x += 6) g.lineTo(x, r() * h * 0.55); g.lineTo(w, 0); g.fill(); }), { wrap: false });
    const mkSkirt = (a0) => { const geo = G.lathe(skirtPts, 16, a0, PI); geo.scale(1.15, 1, 0.92); return new T.Mesh(geo, skirtMat); };
    rig.skirtF = mkSkirt(-PI / 2); rig.skirtB = mkSkirt(PI / 2);
    rig.skirtF.castShadow = rig.skirtB.castShadow = true;
    rig.j.pelvis.add(rig.skirtF, rig.skirtB);
    // thin legs, bony knees, bare feet with long toes
    for (const [h, k, a] of [['hipL', 'knL', 'anL'], ['hipR', 'knR', 'anR']]) {
      B[h].add(PM.taperTube([V(0, 0.02, 0), V(0, -0.24, 0.005), V(0, -0.49, 0)], (t) => 0.06 - 0.012 * t, { seg: 6, radial: 12, caps: true }), SK);
      B[k].add(G.sphere(0.048, 10, 8), SK_D, { pos: [0, 0, 0.012], outline: false });
      B[k].add(PM.taperTube([V(0, 0, 0), V(0, -0.24, 0.012), V(0, -0.47, 0)], (t) => 0.046 - 0.014 * t, { seg: 6, radial: 12, caps: true }), SK);
      B[a].add(G.sphere(1, 14, 10), SK, { pos: [0, -0.035, 0.06], scale: [0.045, 0.03, 0.12] });
      B[a].add(G.sphere(0.032, 10, 8), SK_D, { pos: [0, -0.03, -0.035] });
      for (let i = 0; i < 5; i++) {
        const x = 0.03 - i * 0.015, len = [0.05, 0.045, 0.04, 0.035, 0.03][i];
        B[a].add(PM.taperTube([V(x, -0.045, 0.15), V(x, -0.05, 0.15 + len * 0.6), V(x, -0.058, 0.15 + len)], 0.008 - i * 0.0007, { seg: 4, radial: 6, caps: true }), SK, { outline: false });
      }
    }
    PM.finishRig(rig, 0.012);
    return dress(rig, tex, { headPos: V(0, 0.15, 0.03), wrist: V(0, -0.41, 0.0), nails: true, head: { tint: 0xc9c4b2, glow: 0.85, unit: 0.104 } });
  };

  H.buildMunawwar = (kind, tex) => (kind === 'raat' ? H.buildRaat(tex) : H.buildUncle(tex));

  // ======================================================================= poses (joint rotations, see PM.applyPose)
  const S_ = (P, n, x = 0, y = 0, z = 0) => (P.j[n] = [x, y, z]);
  /** wrist angle for the bat (radians around the forearm's x axis) */
  H.mposes = {
    /** slow menacing walk: bat hanging and dragging behind (Raat) or resting on the shoulder (Uncle) */
    walk(P, rig, ph, amp = 0.55) {
      PM.poses.run(P, ph, amp * 0.6);
      const s = Math.sin(ph), hunch = rig.kind === 'raat' ? 0.45 : 0.08;
      S_(P, 'spine', hunch + 0.04, s * 0.1, 0); S_(P, 'neck', -hunch * 0.4 - 0.05); S_(P, 'head', -hunch * 0.5, Math.sin(ph * 0.25) * 0.25, 0);
      S_(P, 'shL', s * 0.45, 0, 0.1); S_(P, 'elL', -0.35 - Math.max(0, s) * 0.3);
      if (rig.kind === 'raat') { S_(P, 'shR', -s * 0.15 + 0.15, 0, -0.12); S_(P, 'elR', -0.15); P.wrist = 0.75; }
      else { S_(P, 'shR', -0.35, 0.2, -0.2); S_(P, 'elR', -1.7); P.wrist = -1.15; }
      P.by = -0.02 + 0.03 * Math.abs(s);
    },
    /** chase: running with the bat raised */
    chase(P, rig, ph) {
      PM.poses.run(P, ph, 0.85);
      const s = Math.sin(ph);
      S_(P, 'spine', rig.kind === 'raat' ? 0.4 : 0.2, s * 0.14, 0); S_(P, 'neck', -0.2); S_(P, 'head', -0.15);
      S_(P, 'shR', -2.35 + s * 0.2, 0, -0.35); S_(P, 'elR', -0.9); P.wrist = 1.25;
      S_(P, 'shL', -0.9 - s * 0.6, 0, 0.35); S_(P, 'elL', -0.9);
    },
    /** k: 0..1 swing (0-0.55 wind up overhead, 0.55-0.7 smash, then follow through) */
    swing(P, rig, k) {
      const up = PM.smooth(k / 0.55), hit = PM.smooth((k - 0.55) / 0.15);
      S_(P, 'pelvis', 0, -0.2 * up + 0.35 * hit, 0);
      S_(P, 'spine', 0.05 - 0.25 * up + 0.75 * hit, -0.35 * up + 0.55 * hit, 0); S_(P, 'neck', 0.1 * up - 0.3 * hit); S_(P, 'head', 0.15 * up - 0.2 * hit);
      S_(P, 'shR', -0.4 - 2.5 * up + 2.4 * hit, 0, -0.35 * up); S_(P, 'elR', -0.4 - 1.0 * up + 1.1 * hit);
      S_(P, 'shL', -0.8 - 1.2 * up + 1.0 * hit, 0, 0.4); S_(P, 'elL', -1.2 + 0.6 * hit);
      S_(P, 'hipL', -0.35, 0, 0.1); S_(P, 'knL', 0.45); S_(P, 'hipR', 0.25, 0, -0.08); S_(P, 'knR', 0.3);
      P.wrist = 1.2 - 0.5 * up + 0.2 * hit; P.by = -0.05 * hit;
    },
    /** bending down, sniffing poop */
    sniff(P, rig, t) {
      const b = Math.sin(t * 9) * 0.05;
      S_(P, 'spine', 0.95, 0, 0); S_(P, 'neck', 0.35 + b); S_(P, 'head', 0.25 + b, Math.sin(t * 2) * 0.2, 0);
      S_(P, 'hipL', -0.55); S_(P, 'knL', 0.8); S_(P, 'anL', -0.3); S_(P, 'hipR', -0.4); S_(P, 'knR', 0.6); S_(P, 'anR', -0.2);
      S_(P, 'shL', -0.7, 0, 0.2); S_(P, 'elL', -1.9); S_(P, 'shR', 0.2, 0, -0.2); S_(P, 'elR', -0.2); P.wrist = 1.2;
      P.by = -0.22;
    },
    /** slipped on poop: k 0..1 falls back onto his bum, legs flying */
    slip(P, rig, k, t) {
      const f = PM.smooth(k / 0.25), wob = Math.sin(t * 14) * 0.15 * (1 - f);
      S_(P, 'pelvis', -1.1 * f, 0, wob); S_(P, 'spine', 0.6 * f, 0, -wob); S_(P, 'neck', 0.25 * f); S_(P, 'head', 0.1 + Math.sin(t * 3) * 0.15 * f, Math.sin(t * 2.6) * 0.3 * f, 0);
      S_(P, 'hipL', -1.2 * f, 0, 0.2); S_(P, 'knL', 0.5 * f); S_(P, 'hipR', -0.7 * f, 0, -0.2); S_(P, 'knR', 1.2 * f);
      S_(P, 'shL', -1.6 * f + Math.sin(t * 18) * 0.5 * (1 - f), 0, 1.0); S_(P, 'shR', -1.2 * f, 0, -1.0); S_(P, 'elL', -0.5); S_(P, 'elR', -0.4); P.wrist = 0.6;
      P.by = -0.75 * f;
    },
    /** standing, scanning the room */
    look(P, rig, t) {
      const hunch = rig.kind === 'raat' ? 0.4 : 0.05;
      S_(P, 'spine', hunch, Math.sin(t * 0.9) * 0.35, 0); S_(P, 'neck', -0.1, Math.sin(t * 0.9) * 0.3); S_(P, 'head', -hunch * 0.4, Math.sin(t * 0.9 + 0.4) * 0.45, Math.sin(t * 0.5) * 0.1);
      S_(P, 'shL', 0, 0, 0.15); S_(P, 'elL', -0.3);
      if (rig.kind === 'raat') { S_(P, 'shR', 0.1, 0, -0.12); S_(P, 'elR', -0.1); P.wrist = 0.8; }
      else { S_(P, 'shR', -0.6, 0, -0.15); S_(P, 'elR', -1.0); P.wrist = -0.5; }
      P.by = 0;
    },
    /** menacing idle for the model viewer / approach */
    stand(P, rig, t) {
      const b = Math.sin(t * 1.3) * 0.02, hunch = rig.kind === 'raat' ? 0.42 : 0.04;
      S_(P, 'spine', hunch + b, 0.1, 0); S_(P, 'neck', -hunch * 0.35); S_(P, 'head', -hunch * 0.55 + 0.05, -0.1, 0.05);
      S_(P, 'shL', -0.1, 0, 0.14); S_(P, 'elL', -0.35);
      S_(P, 'shR', -0.55, 0.15, -0.18); S_(P, 'elR', -1.0); P.wrist = -0.35;
      S_(P, 'hipL', 0, 0, 0.06); S_(P, 'hipR', 0, 0, -0.06);
      P.by = 0; P.bz = 0;
    },
    /** cutscene: pulling something behind him with the left hand */
    /** carrying Poop Man by the collar in his left hand (bend 0..1 = stooping to grab him off the floor) */
    collar(P, rig, ph, amp = 0.5, bend = 0) {
      PM.poses.run(P, ph, amp * 0.6);
      const s = Math.sin(ph);
      S_(P, 'spine', 0.04 + bend * 0.85, -0.12 * (1 - bend), 0); S_(P, 'neck', -0.05 + bend * 0.25); S_(P, 'head', bend * 0.25, 0.3 * (1 - bend), 0);
      if (bend > 0.01) { S_(P, 'hipL', -0.55 * bend); S_(P, 'knL', 0.8 * bend); S_(P, 'anL', -0.3 * bend); S_(P, 'hipR', -0.4 * bend); S_(P, 'knR', 0.6 * bend); S_(P, 'anR', -0.2 * bend); P.by = -0.22 * bend; }
      else P.by = -0.02 + 0.03 * Math.abs(s);
      S_(P, 'shL', -1.75 + bend * 1.05, 0.1, 0.18); S_(P, 'elL', -0.25 - bend * 0.1);
      S_(P, 'shR', -0.1 + s * 0.12, 0, -0.12); S_(P, 'elR', -0.25); P.wrist = 0.75; // the bat hangs from the other hand
    },
    drag(P, rig, ph) {
      PM.poses.run(P, ph, 0.4);
      S_(P, 'spine', 0.25, 0.35, 0); S_(P, 'head', -0.1, 0.5, 0);
      S_(P, 'shL', 0.9, 0, 0.35); S_(P, 'elL', -0.2);
      S_(P, 'shR', -0.35, 0.2, -0.2); S_(P, 'elR', -1.7); P.wrist = -1.15;
    },
  };
  /** apply a pose including the bat wrist and the glow */
  H.applyM = (rig, P, k, dt) => {
    PM.applyPose(rig, P, k, dt);
    if (rig.wrist && P.wrist !== undefined) rig.wrist.rotation.x += (P.wrist - rig.wrist.rotation.x) * (1 - Math.exp(-k * dt));
  };
})();
