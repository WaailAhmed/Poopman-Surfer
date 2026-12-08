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
      this.parts.push({ g: PM.bake(geo, Object.assign({}, o, { color })), outline: o.outline !== false });
      return this;
    }
    build(outline = 0.016, shadow = true) {
      if (!this.parts.length) return null;
      const mesh = new T.Mesh(PM.merge(this.parts.map((p) => p.g)), PM.vcToon);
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
