/* Poopman Surfer — shared helpers: math, toon materials, canvas textures, geometry baking/merging. */
(function () {
  'use strict';
  const PM = (window.PM = window.PM || {});
  const T = THREE;

  // ---------- math ----------
  PM.rand = (a, b) => a + Math.random() * (b - a);
  PM.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  PM.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  PM.chance = (p) => Math.random() < p;
  PM.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  PM.lerp = (a, b, t) => a + (b - a) * t;
  PM.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  PM.smooth = (t) => { t = PM.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  PM.weighted = (table) => {
    let total = 0;
    for (const k in table) total += Math.max(0, table[k]);
    let r = Math.random() * total;
    for (const k in table) { r -= Math.max(0, table[k]); if (r <= 0) return k; }
    return Object.keys(table)[0];
  };
  // deterministic RNG so the character models look the same every load
  PM.seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ---------- toon materials ----------
  function gradient(levels) {
    const tex = new T.DataTexture(new Uint8Array(levels), levels.length, 1, T.RedFormat);
    tex.magFilter = tex.minFilter = T.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }
  PM.grad = gradient([120, 185, 240, 255]);

  const toonCache = new Map();
  PM.toon = (color, opts) => {
    const key = color + JSON.stringify(opts || {});
    if (!toonCache.has(key)) toonCache.set(key, new T.MeshToonMaterial(Object.assign({ color, gradientMap: PM.grad }, opts || {})));
    return toonCache.get(key);
  };
  PM.vcToon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: PM.grad });

  const outlineCache = new Map();
  PM.outlineMat = (thickness = 0.016, color = 0x1d120b) => {
    const key = thickness + ':' + color;
    if (outlineCache.has(key)) return outlineCache.get(key);
    const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * ' + thickness.toFixed(4) + ';');
    };
    m.customProgramCacheKey = () => 'pm-outline-' + thickness;
    outlineCache.set(key, m);
    return m;
  };

  // ---------- canvas textures ----------
  PM.canvas = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  };
  PM.tex = (canvas, opts = {}) => {
    const t = new T.CanvasTexture(canvas);
    t.colorSpace = T.SRGBColorSpace;
    if (opts.wrap !== false) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = opts.aniso || 4;
    if (opts.nearest) { t.magFilter = T.NearestFilter; }
    return t;
  };
  PM.radialTex = (stops, size = 128) => PM.tex(PM.canvas(size, size, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }), { wrap: false });
  PM.roundRect = (g, x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  };
  PM.hex = (c) => '#' + new T.Color(c).getHexString();
  PM.shade = (c, f) => { const col = new T.Color(c); col.offsetHSL(0, 0, f); return col.getHex(); };

  // ---------- geometry baking & merging ----------
  const _e = new T.Euler(), _m = new T.Matrix4();
  PM.bake = (geo, o = {}) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (o.scale) { const s = o.scale; typeof s === 'number' ? g.scale(s, s, s) : g.scale(s[0], s[1], s[2]); }
    if (o.rot) { _e.set(o.rot[0] || 0, o.rot[1] || 0, o.rot[2] || 0, o.order || 'XYZ'); g.applyMatrix4(_m.makeRotationFromEuler(_e)); }
    if (o.pos) g.translate(o.pos[0], o.pos[1], o.pos[2]);
    if (o.color !== undefined) {
      const c = new T.Color(o.color), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(a, 3));
    }
    return g;
  };

  PM.merge = (geos, keepUV) => {
    let total = 0;
    const list = geos.map((g) => { const n = g.index ? g.toNonIndexed() : g; total += n.attributes.position.count; return n; });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
    const hasColor = list.some((g) => g.attributes.color);
    const hasUV = keepUV && list.every((g) => g.attributes.uv);
    const col = hasColor ? new Float32Array(total * 3) : null;
    const uv = hasUV ? new Float32Array(total * 2) : null;
    let o = 0;
    for (const g of list) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      if (!g.attributes.normal) g.computeVertexNormals();
      nor.set(g.attributes.normal.array, o * 3);
      if (col) { if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + n) * 3); }
      if (uv) uv.set(g.attributes.uv.array, o * 2);
      o += n;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    if (col) out.setAttribute('color', new T.BufferAttribute(col, 3));
    if (uv) out.setAttribute('uv', new T.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    out.computeBoundingBox();
    return out;
  };

  /** Collects vertex-coloured parts for one joint and builds a single toon mesh (+ optional outline hull). */
  class Bag {
    constructor() { this.parts = []; }
    add(geo, color, o = {}) {
      this.parts.push({ g: PM.bake(geo, Object.assign({}, o, { color: geo.attributes.color && color === null ? undefined : color })), outline: o.outline !== false });
      return this;
    }
    build(outline = 0.016, shadow = true, mat) {
      if (!this.parts.length) return null;
      const mesh = new T.Mesh(PM.merge(this.parts.map((p) => p.g)), mat || PM.vcToon);
      mesh.castShadow = shadow;
      const ol = this.parts.filter((p) => p.outline).map((p) => p.g);
      if (outline && ol.length) {
        const o = new T.Mesh(PM.merge(ol), PM.outlineMat(outline));
        o.castShadow = false;
        mesh.add(o);
      }
      return mesh;
    }
  }
  PM.Bag = Bag;

  // ---------- common geometries ----------
  PM.G = {
    sphere: (r, w = 16, h = 12) => new T.SphereGeometry(r, w, h),
    capsule: (r, len, cap = 6, rad = 12) => new T.CapsuleGeometry(r, len, cap, rad),
    cyl: (rt, rb, h, seg = 14, open = false) => new T.CylinderGeometry(rt, rb, h, seg, 1, open),
    box: (w, h, d) => new T.BoxGeometry(w, h, d),
    torus: (r, t, rs = 8, ts = 20, arc = Math.PI * 2) => new T.TorusGeometry(r, t, rs, ts, arc),
    lathe: (pts, seg = 18, ps = 0, pl = Math.PI * 2) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg, ps, pl),
  };
})();

/* ---------- v2 sculpting helpers (characters) ---------- */
(function () {
  'use strict';
  const PM = window.PM, T = THREE;

  /** Tube along a smooth curve with a varying (optionally elliptical) radius. rad(t) -> r or [rNormal, rBinormal]. */
  PM.taperTube = (pts, rad, o = {}) => {
    const curve = new T.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]))), !!o.closed, 'catmullrom', o.tension === undefined ? 0.5 : o.tension);
    const S = o.seg || 16, R = o.radial || 8;
    const fr = curve.computeFrenetFrames(S, !!o.closed);
    const pos = [], nor = [], idx = [], uvs = [];
    const P = new T.Vector3(), N = new T.Vector3(), Q = new T.Vector3();
    for (let i = 0; i <= S; i++) {
      const t = i / S;
      curve.getPointAt(Math.min(t, 1), P);
      const r = typeof rad === 'function' ? rad(t) : rad;
      const ra = Array.isArray(r) ? r[0] : r, rb = Array.isArray(r) ? r[1] : r * (o.flat === undefined ? 1 : o.flat);
      const n = fr.normals[i], b = fr.binormals[i];
      for (let j = 0; j <= R; j++) {
        const a = (j / R) * Math.PI * 2 + (o.twist || 0), s = Math.sin(a), c = -Math.cos(a);
        Q.copy(P).addScaledVector(n, c * ra).addScaledVector(b, s * rb);
        N.set(0, 0, 0).addScaledVector(n, c * rb).addScaledVector(b, s * ra).normalize();
        pos.push(Q.x, Q.y, Q.z); nor.push(N.x, N.y, N.z); uvs.push(j / R, t);
      }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j, b = (i + 1) * (R + 1) + j, c = b + 1, d = a + 1;
      idx.push(a, b, d, b, c, d);
    }
    if (o.caps) {
      for (const end of [0, 1]) {
        const ring = end ? S * (R + 1) : 0, tan = curve.getTangentAt(end);
        if (!end) tan.negate();
        const ci = pos.length / 3;
        curve.getPointAt(end, P);
        pos.push(P.x, P.y, P.z); nor.push(tan.x, tan.y, tan.z); uvs.push(0.5, end);
        for (let j = 0; j < R; j++) end ? idx.push(ring + j, ring + j + 1, ci) : idx.push(ring + j + 1, ring + j, ci);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    return g;
  };

  /** Average the duplicated seam / pole normals of a SphereGeometry so toon shading has no seam line. */
  PM.weldSphere = (g, w, h) => {
    const n = g.attributes.normal, v = new T.Vector3();
    for (let y = 0; y <= h; y++) {
      const a = y * (w + 1), b = a + w;
      v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
    for (const row of [0, h]) {
      v.set(0, 0, 0);
      for (let x = 0; x <= w; x++) { const i = row * (w + 1) + x; v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
      v.normalize();
      for (let x = 0; x <= w; x++) n.setXYZ(row * (w + 1) + x, v.x, v.y, v.z);
    }
    n.needsUpdate = true;
    return g;
  };

  /** Unit sphere whose vertices are moved by fn(dir) -> sets dir to the sculpted position. Optional mask keeps a patch. */
  PM.sculptSphere = (w, h, fn, mask) => {
    const g = new T.SphereGeometry(1, w, h), p = g.attributes.position, v = new T.Vector3();
    const dirs = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      dirs.push(v.clone());
      fn(v);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    PM.weldSphere(g, w, h);
    if (mask) {
      const src = g.index.array, keep = [];
      for (let i = 0; i < src.length; i += 3) {
        const a = dirs[src[i]], b = dirs[src[i + 1]], c = dirs[src[i + 2]];
        v.copy(a).add(b).add(c).normalize();
        if (mask(v)) keep.push(src[i], src[i + 1], src[i + 2]);
      }
      g.setIndex(keep);
    }
    g.userData.dirs = dirs;
    return g;
  };

  /** Per-vertex colours from fn(x,y,z,i) -> hex or THREE.Color. */
  PM.paint = (geo, fn) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const r = fn(p.getX(i), p.getY(i), p.getZ(i), i);
      if (r.isColor) c.copy(r); else c.set(r);
      a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  };

  /** Soft rim light: gives characters that polished, game-character silhouette. */
  PM.addRim = (m, strength = 0.32, color = 0xfff3dc) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.rimColor = { value: new T.Color(color) };
      s.uniforms.rimStrength = { value: strength };
      s.fragmentShader = 'uniform vec3 rimColor; uniform float rimStrength;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
        '{ vec3 vd = normalize(vViewPosition); float rim = 1.0 - clamp(dot(normal, vd), 0.0, 1.0); outgoingLight += rimColor * smoothstep(0.55, 0.95, rim) * rimStrength; }\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'pm-rim-' + strength;
    return m;
  };
  // characters get a softer 4-step ramp than the world, so faces don't split into harsh dark patches
  const gc = new T.DataTexture(new Uint8Array([158, 205, 242, 255]), 4, 1, T.RedFormat);
  gc.magFilter = gc.minFilter = T.NearestFilter; gc.generateMipmaps = false; gc.needsUpdate = true;
  PM.gradChar = gc;
  PM.charMat = PM.addRim(new T.MeshToonMaterial({ vertexColors: true, gradientMap: gc }));
  PM.charTex = (map, opts = {}) => PM.addRim(new T.MeshToonMaterial(Object.assign({ map, gradientMap: gc }, opts)));
})();

/* ---------- v3 helpers: detailed head grid, face painting, hair ribbons ---------- */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, PI = Math.PI;
  // grid parameter -> angle warps: lots of vertices (and texels) on the face, few at the back
  const WU = (x) => 0.3 * x + 0.7 * x * x * x;   // x in [-1,1] -> theta / PI   (0 = front)
  const WV = (x) => 0.42 * x + 0.58 * x * x * x; // x in [-1,1] -> (polar - PI/2) / (PI/2)
  const inv = (f, y) => { let x = y; for (let i = 0; i < 12; i++) { const d = (f(x + 1e-4) - f(x - 1e-4)) / 2e-4; x -= (f(x) - y) / d; x = Math.max(-1, Math.min(1, x)); } return x; };
  /** direction -> texture uv of PM.sculptHead geometry */
  PM.headUV = (d) => {
    const th = Math.atan2(d.x, d.z), polar = Math.acos(Math.max(-1, Math.min(1, d.y)));
    return [(inv(WU, th / PI) + 1) / 2, 1 - (inv(WV, polar / (PI / 2) - 1) + 1) / 2];
  };
  /** a sphere-topology head whose vertices are moved by shape(dir); dense at the front, uv = grid (seam at the back) */
  PM.sculptHead = (cols, rows, shape) => {
    const pos = [], uv = [], idx = [], dirs = [], v = new T.Vector3();
    for (let r = 0; r <= rows; r++) {
      const polar = (WV((r / rows) * 2 - 1) + 1) * PI / 2;
      for (let c = 0; c <= cols; c++) {
        const th = PI * WU((c / cols) * 2 - 1);
        const d = new T.Vector3(Math.sin(polar) * Math.sin(th), Math.cos(polar), Math.sin(polar) * Math.cos(th));
        dirs.push(d); v.copy(d); shape(v);
        pos.push(v.x, v.y, v.z); uv.push(c / cols, 1 - r / rows);
      }
    }
    const W = cols + 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = r * W + c + 1, b = r * W + c, cc = (r + 1) * W + c, d = (r + 1) * W + c + 1;
      if (r !== 0) idx.push(a, b, d);
      if (r !== rows - 1) idx.push(b, cc, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // weld the back seam and the poles
    const n = g.attributes.normal, t = new T.Vector3();
    for (let r = 0; r <= rows; r++) { const a = r * W, b = r * W + cols; t.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, t.x, t.y, t.z); n.setXYZ(b, t.x, t.y, t.z); }
    for (const r of [0, rows]) { t.set(0, 0, 0); for (let c = 0; c <= cols; c++) { const i = r * W + c; t.x += n.getX(i); t.y += n.getY(i); t.z += n.getZ(i); } t.normalize(); for (let c = 0; c <= cols; c++) n.setXYZ(r * W + c, t.x, t.y, t.z); }
    g.userData.dirs = dirs;
    return g;
  };
  /** canvas painter in "face plane" coordinates (x right = his left, y up, both in head radii) for a sculptHead texture */
  PM.facePainter = (g, W, H) => {
    const P = (fx, fy) => { const z = Math.sqrt(Math.max(1e-4, 1 - fx * fx - fy * fy)); const [u, v] = PM.headUV(new T.Vector3(fx, fy, z).normalize()); return [u * W, (1 - v) * H]; };
    const path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = P(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); };
    const scale = (() => { const a = P(0, 0), b = P(0.01, 0); return (b[0] - a[0]) / 0.01; })(); // px per head radius at the face centre
    return { P, path, scale,
      blob(fx, fy, r, inner, outer) { const [x, y] = P(fx, fy), gr = g.createRadialGradient(x, y, 0, x, y, r * scale); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * scale, 0, PI * 2); g.fill(); },
      stroke(pts, w, col) { path(pts); g.strokeStyle = col; g.lineWidth = w * scale; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); },
      fill(pts, col) { path(pts); g.closePath(); g.fillStyle = col; g.fill(); },
    };
  };
  /** flat hair ribbon lying on a surface: pts + surface normals, width/thickness along t; vertex colour by col(t) */
  PM.ribbon = (pts, nrms, wFn, hFn, col, o = {}) => {
    const S = o.seg || 14, R = o.radial || 8;
    const curve = new T.CatmullRomCurve3(pts), ncurve = new T.CatmullRomCurve3(nrms);
    const pos = [], nor = [], colr = [], idx = [], c = new T.Color();
    const P = new T.Vector3(), Tg = new T.Vector3(), N = new T.Vector3(), B = new T.Vector3(), Q = new T.Vector3(), M = new T.Vector3();
    for (let i = 0; i <= S; i++) {
      const t = i / S;
      curve.getPointAt(t, P); curve.getTangentAt(t, Tg); ncurve.getPoint(t, N); N.normalize();
      B.crossVectors(Tg, N).normalize(); N.crossVectors(B, Tg).normalize();
      const w = wFn(t), h = hFn(t);
      c.set(col(t));
      for (let j = 0; j <= R; j++) {
        const a = (j / R) * PI * 2, cs = Math.cos(a), sn = Math.sin(a);
        Q.copy(P).addScaledVector(B, cs * w).addScaledVector(N, sn * h + h * 0.6);
        M.set(0, 0, 0).addScaledVector(B, cs * h).addScaledVector(N, sn * w).normalize();
        pos.push(Q.x, Q.y, Q.z); nor.push(M.x, M.y, M.z); colr.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
    g.setIndex(idx);
    return g;
  };
})();
