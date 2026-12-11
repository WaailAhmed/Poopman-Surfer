/* Munawwar's Haveli — procedural textures & shared materials (old plaster, terrazzo, karri beams, rusty almirahs...) */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, PI = Math.PI;
  const H = (PM.haveli = PM.haveli || {});
  const rnd = PM.seeded(1234);
  const R = () => rnd();

  function canvas(w, h, draw) { return PM.canvas(w, h, draw); }
  function speckle(g, w, h, n, col, rmin, rmax, alpha) {
    for (let i = 0; i < n; i++) { g.fillStyle = col(R(), alpha * (0.3 + R() * 0.7)); g.beginPath(); g.arc(R() * w, R() * h, rmin + R() * (rmax - rmin), 0, PI * 2); g.fill(); }
  }
  /** soft wrapped blob (draws 4 copies so textures tile) */
  function wrapBlob(g, w, h, x, y, r, c0, c1) {
    for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) {
      const cx = x + ox, cy = y + oy; if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }
  function crack(g, x, y, len, col, wdt) {
    g.strokeStyle = col; g.lineWidth = wdt; g.beginPath(); g.moveTo(x, y);
    let a = R() * PI * 2;
    for (let i = 0; i < len; i++) { a += (R() - 0.5) * 1.2; x += Math.cos(a) * 6; y += Math.sin(a) * 6; g.lineTo(x, y); if (R() < 0.08) crack(g, x, y, len / 3, col, wdt * 0.6); }
    g.stroke();
  }
  function grain(g, w, h, amt) {
    const id = g.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0);
  }
  /** a texture with repeat set for world-space UVs (1 uv unit = 1 m) */
  function tex(cv, metres, o = {}) {
    const t = PM.tex(cv, o);
    t.repeat.set(1 / metres, 1 / (o.metresV || metres));
    return t;
  }

  // ---------------------------------------------------------------- walls
  function plaster(base, edge, seed) {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) wrapBlob(g, w, h, R() * w, R() * h, 30 + R() * 120, `rgba(60,45,30,${0.05 + R() * 0.08})`, 'rgba(60,45,30,0)');
      // water streaks from the top
      for (let i = 0; i < 18; i++) { const x = R() * w, gr = g.createLinearGradient(0, 0, 0, h * (0.3 + R() * 0.7)); gr.addColorStop(0, `rgba(70,55,35,${0.15 + R() * 0.2})`); gr.addColorStop(1, 'rgba(70,55,35,0)'); g.fillStyle = gr; g.fillRect(x, 0, 4 + R() * 18, h); }
      // peeled patches: ragged edges showing the old paint, sometimes the brick underneath
      const ragged = (x, y, r, k) => { g.beginPath(); for (let a = 0; a <= PI * 2 + 0.01; a += 0.18) { const rr = r * (0.55 + R() * 0.6) * (1 + 0.35 * Math.sin(a * 3 + k)); g.lineTo(x + Math.cos(a) * rr * 1.5, y + Math.sin(a) * rr * 0.8); } g.closePath(); };
      for (let i = 0; i < 2; i++) {
        const x = 40 + R() * (w - 80), y = 60 + R() * (h - 200), r = 14 + R() * 26, k = R() * 6;
        g.fillStyle = edge; ragged(x, y, r * 1.15, k); g.fill();
        g.strokeStyle = 'rgba(40,30,20,0.35)'; g.lineWidth = 1.5; g.stroke();
        if (R() < 0.7) {
          g.save(); ragged(x, y, r * 0.7, k + 1); g.clip();
          g.fillStyle = '#7a4a34'; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
          g.strokeStyle = 'rgba(190,180,160,0.55)'; g.lineWidth = 2.5;
          for (let yy = y - r * 2, row = 0; yy < y + r * 2; yy += 11, row++) { g.beginPath(); g.moveTo(x - r * 2, yy); g.lineTo(x + r * 2, yy); g.stroke(); for (let xx = x - r * 2 + (row % 2) * 13; xx < x + r * 2; xx += 26) { g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 11); g.stroke(); } }
          g.restore();
        }
      }
      for (let i = 0; i < 6; i++) crack(g, R() * w, R() * h, 12 + R() * 25, 'rgba(40,30,20,0.55)', 1.4);
      // skirting grime at the bottom
      const gb = g.createLinearGradient(0, h * 0.8, 0, h); gb.addColorStop(0, 'rgba(40,30,20,0)'); gb.addColorStop(1, 'rgba(40,30,20,0.45)'); g.fillStyle = gb; g.fillRect(0, h * 0.8, w, h * 0.2);
      grain(g, w, h, 14);
    });
  }
  function wallpaper() {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#5a2a2e'; g.fillRect(0, 0, w, h);
      // damask motif
      g.fillStyle = 'rgba(190,140,90,0.28)';
      for (let y = 0; y < h; y += 128) for (let x = 0; x < w; x += 128) {
        const ox = (y / 128) % 2 ? 64 : 0;
        g.save(); g.translate(x + ox, y + 64);
        for (let k = 0; k < 4; k++) { g.rotate(PI / 2); g.beginPath(); g.ellipse(0, -22, 9, 24, 0, 0, PI * 2); g.fill(); }
        g.beginPath(); g.arc(0, 0, 8, 0, PI * 2); g.fill(); g.restore();
      }
      for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 2, h); }
      for (let i = 0; i < 30; i++) wrapBlob(g, w, h, R() * w, R() * h, 30 + R() * 100, `rgba(30,20,10,${0.1 + R() * 0.15})`, 'rgba(30,20,10,0)');
      // a seam where the paper has lifted
      { const x = R() * w; g.fillStyle = 'rgba(20,10,8,0.35)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(180,150,120,0.18)'; g.fillRect(x + 3, 0, 2, h); }
      grain(g, w, h, 16);
    });
  }
  function tiles(base, line, size = 64) {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = line; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) {
        const v = R() * 18 - 9; g.fillStyle = PM.hex(PM.shade(base, v / 255));
        g.fillRect(x + 2, y + 2, size - 4, size - 4);
        if (R() < 0.12) { g.strokeStyle = 'rgba(30,30,30,0.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + R() * size, y); g.lineTo(x + R() * size, y + size); g.stroke(); }
        if (R() < 0.05) { g.fillStyle = 'rgba(40,35,30,0.8)'; g.fillRect(x + 2, y + 2, size - 4, size - 4); } // missing tile
      }
      for (let i = 0; i < 25; i++) wrapBlob(g, w, h, R() * w, R() * h, 20 + R() * 90, `rgba(90,70,30,${0.08 + R() * 0.15})`, 'rgba(90,70,30,0)');
      grain(g, w, h, 10);
    });
  }
  function brick(dark) {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = dark ? '#3a3330' : '#8f8373'; g.fillRect(0, 0, w, h);
      const bw = 64, bh = 26;
      for (let r = 0, y = 0; y < h; r++, y += bh) for (let x = -(r % 2) * bw / 2; x < w; x += bw) {
        const c = dark ? [70 + R() * 25, 62 + R() * 20, 58 + R() * 18] : [140 + R() * 40, 62 + R() * 22, 42 + R() * 18];
        g.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        if (R() < 0.3) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 2 + R() * 30, y + 2, 10 + R() * 20, bh - 4); }
      }
      for (let i = 0; i < 30; i++) wrapBlob(g, w, h, R() * w, R() * h, 30 + R() * 100, dark ? `rgba(20,30,20,${0.12 + R() * 0.2})` : `rgba(40,30,20,${0.1 + R() * 0.15})`, 'rgba(0,0,0,0)');
      grain(g, w, h, 16);
    });
  }
  // ---------------------------------------------------------------- floors / ceilings
  function planks(base, seed) {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      const pw = 64;
      for (let x = 0; x < w; x += pw) {
        const v = R() * 30 - 15; g.fillStyle = PM.hex(PM.shade(base, v / 255)); g.fillRect(x, 0, pw, h);
        for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(20,10,5,${0.08 + R() * 0.15})`; g.lineWidth = 1 + R() * 2; const xx = x + R() * pw; g.beginPath(); g.moveTo(xx, 0); g.bezierCurveTo(xx + (R() - 0.5) * 10, h * 0.3, xx + (R() - 0.5) * 10, h * 0.6, xx, h); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x, 0, 3, h);
        const cut = R() * h; g.fillRect(x, cut, pw, 3);
        g.fillStyle = 'rgba(0,0,0,0.5)'; for (const yy of [cut - 14, cut + 14]) { g.beginPath(); g.arc(x + 10, yy, 2.5, 0, PI * 2); g.arc(x + pw - 10, yy, 2.5, 0, PI * 2); g.fill(); }
      }
      for (let i = 0; i < 30; i++) wrapBlob(g, w, h, R() * w, R() * h, 20 + R() * 90, `rgba(20,12,6,${0.1 + R() * 0.2})`, 'rgba(20,12,6,0)');
      for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(220,200,170,${0.05 + R() * 0.08})`; g.lineWidth = 1; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 50, y + (R() - 0.5) * 20); g.stroke(); }
      grain(g, w, h, 12);
    });
  }
  function terrazzo(base) {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 2600, (r, a) => (r < 0.4 ? `rgba(30,30,30,${a})` : r < 0.7 ? `rgba(240,235,225,${a})` : r < 0.85 ? `rgba(150,60,40,${a})` : `rgba(90,110,90,${a})`), 1, 4, 0.8);
      // the brass strip grid of a desi chips floor
      g.strokeStyle = 'rgba(150,120,60,0.55)'; g.lineWidth = 2; for (let k = 0; k <= w; k += 256) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
      for (let i = 0; i < 40; i++) wrapBlob(g, w, h, R() * w, R() * h, 20 + R() * 100, `rgba(40,30,20,${0.08 + R() * 0.18})`, 'rgba(40,30,20,0)');
      for (let i = 0; i < 5; i++) crack(g, R() * w, R() * h, 15 + R() * 20, 'rgba(30,25,20,0.6)', 1.5);
      grain(g, w, h, 10);
    });
  }
  function cementTiles() {
    return canvas(512, 512, (g, w, h) => {
      const s = 128;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        g.fillStyle = '#b9ad94'; g.fillRect(x, y, s, s);
        g.fillStyle = '#6f3f34'; g.beginPath(); g.moveTo(x + s / 2, y + 8); g.lineTo(x + s - 8, y + s / 2); g.lineTo(x + s / 2, y + s - 8); g.lineTo(x + 8, y + s / 2); g.fill();
        g.fillStyle = '#3e5a55'; g.beginPath(); g.arc(x + s / 2, y + s / 2, 22, 0, PI * 2); g.fill();
        g.fillStyle = '#b9ad94'; g.beginPath(); g.arc(x + s / 2, y + s / 2, 10, 0, PI * 2); g.fill();
        for (const [cx, cy] of [[x, y], [x + s, y], [x, y + s], [x + s, y + s]]) { g.fillStyle = '#3e5a55'; g.beginPath(); g.arc(cx, cy, 18, 0, PI * 2); g.fill(); }
        g.strokeStyle = 'rgba(40,30,20,0.5)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, s - 2, s - 2);
      }
      for (let i = 0; i < 50; i++) wrapBlob(g, w, h, R() * w, R() * h, 20 + R() * 100, `rgba(40,35,20,${0.1 + R() * 0.2})`, 'rgba(40,35,20,0)');
      for (let i = 0; i < 6; i++) crack(g, R() * w, R() * h, 15 + R() * 25, 'rgba(30,25,20,0.65)', 1.6);
      grain(g, w, h, 14);
    });
  }
  function concrete() {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#5c5850'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) wrapBlob(g, w, h, R() * w, R() * h, 20 + R() * 110, R() < 0.5 ? `rgba(20,25,20,${0.1 + R() * 0.2})` : `rgba(120,110,95,${0.06 + R() * 0.1})`, 'rgba(0,0,0,0)');
      for (let i = 0; i < 9; i++) crack(g, R() * w, R() * h, 20 + R() * 30, 'rgba(20,18,15,0.7)', 1.8);
      grain(g, w, h, 22);
    });
  }
  function karri() { // wooden beam ceiling: beams + planks between
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { g.fillStyle = PM.hex(PM.shade(0x4a3626, (R() * 20 - 10) / 255)); g.fillRect(x, 0, 15, h); }
      for (const y of [0, 256]) { const gb = g.createLinearGradient(0, y, 0, y + 64); gb.addColorStop(0, '#24170e'); gb.addColorStop(0.5, '#5a3f28'); gb.addColorStop(1, '#24170e'); g.fillStyle = gb; g.fillRect(0, y, w, 64); }
      for (let i = 0; i < 40; i++) wrapBlob(g, w, h, R() * w, R() * h, 20 + R() * 80, `rgba(10,5,0,${0.15 + R() * 0.25})`, 'rgba(10,5,0,0)');
      // cobweb wisps
      for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(200,200,200,0.12)'; g.lineWidth = 1; const x = R() * w, y = R() * h; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 60, y + (R() - 0.5) * 60); g.stroke(); } }
      grain(g, w, h, 12);
    });
  }
  function plainCeiling() {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#9a9384'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 25; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 120; wrapBlob(g, w, h, x, y, r, `rgba(110,80,40,${0.2 + R() * 0.2})`, 'rgba(110,80,40,0)'); }
      for (let i = 0; i < 8; i++) crack(g, R() * w, R() * h, 15 + R() * 25, 'rgba(40,30,20,0.5)', 1.3);
      grain(g, w, h, 12);
    });
  }
  // ---------------------------------------------------------------- props
  function woodGrain(base) {
    return canvas(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(20,10,5,${0.06 + R() * 0.16})`; g.lineWidth = 1 + R() * 2.5; const y = R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (R() - 0.5) * 16, w * 0.6, y + (R() - 0.5) * 16, w, y); g.stroke(); }
      for (let i = 0; i < 3; i++) { const x = R() * w, y = R() * h; g.strokeStyle = 'rgba(30,15,5,0.35)'; for (let k = 1; k < 5; k++) { g.beginPath(); g.ellipse(x, y, k * 5, k * 2.5, 0, 0, PI * 2); g.stroke(); } }
      for (let i = 0; i < 20; i++) wrapBlob(g, w, h, R() * w, R() * h, 10 + R() * 50, `rgba(15,8,3,${0.1 + R() * 0.2})`, 'rgba(15,8,3,0)');
      grain(g, w, h, 12);
    });
  }
  function rustyMetal(base) {
    return canvas(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) wrapBlob(g, w, h, R() * w, R() * h, 6 + R() * 40, `rgba(${110 + R() * 40},${50 + R() * 20},20,${0.2 + R() * 0.4})`, 'rgba(110,50,20,0)');
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(230,230,220,${0.05 + R() * 0.1})`; g.lineWidth = 1; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 40, y + (R() - 0.5) * 10); g.stroke(); }
      grain(g, w, h, 14);
    });
  }
  function fabric(a, b, stripes) {
    return canvas(256, 256, (g, w, h) => {
      g.fillStyle = a; g.fillRect(0, 0, w, h);
      if (stripes) { for (let x = 0; x < w; x += 24) { g.fillStyle = b; g.fillRect(x, 0, 8, h); } }
      else { g.fillStyle = b; for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.256) * 9, y + Math.sin(k * 1.256) * 9, 6, 4, k * 1.256, 0, PI * 2); g.fill(); } } }
      for (let i = 0; i < 20; i++) wrapBlob(g, w, h, R() * w, R() * h, 15 + R() * 60, `rgba(80,60,20,${0.1 + R() * 0.18})`, 'rgba(80,60,20,0)');
      grain(g, w, h, 18);
    });
  }
  function rug() {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#5e1a1a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a25a'; g.lineWidth = 10; g.strokeRect(20, 20, w - 40, h - 40);
      g.strokeStyle = '#1d2d4a'; g.lineWidth = 18; g.strokeRect(44, 44, w - 88, h - 88);
      g.fillStyle = '#1d2d4a'; g.beginPath(); g.moveTo(w / 2, 90); g.lineTo(w - 120, h / 2); g.lineTo(w / 2, h - 90); g.lineTo(120, h / 2); g.fill();
      g.fillStyle = '#c9a25a'; g.beginPath(); g.moveTo(w / 2, 150); g.lineTo(w - 180, h / 2); g.lineTo(w / 2, h - 150); g.lineTo(180, h / 2); g.fill();
      g.fillStyle = '#5e1a1a'; g.beginPath(); g.arc(w / 2, h / 2, 50, 0, PI * 2); g.fill();
      for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '200,160,90' : '20,30,60'},${0.3})`; g.fillRect(70 + R() * (w - 140), 70 + R() * (h - 140), 4, 4); }
      for (let i = 0; i < 30; i++) wrapBlob(g, w, h, R() * w, R() * h, 20 + R() * 100, `rgba(30,20,10,${0.15 + R() * 0.25})`, 'rgba(30,20,10,0)');
      grain(g, w, h, 20);
    });
  }
  // ---------------------------------------------------------------- decals (alpha)
  function bloodSplat() {
    return canvas(256, 256, (g, w, h) => {
      const c = () => `rgba(${70 + R() * 50},${4 + R() * 8},${6 + R() * 8},${0.75 + R() * 0.25})`;
      g.fillStyle = c(); g.beginPath(); for (let a = 0; a < PI * 2; a += 0.25) { const r = 50 + R() * 30; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill();
      for (let i = 0; i < 40; i++) { const a = R() * PI * 2, d = 60 + R() * 60; g.fillStyle = c(); g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 1 + R() * 7, 0, PI * 2); g.fill(); }
      for (let i = 0; i < 8; i++) { const a = R() * PI * 2; g.strokeStyle = c(); g.lineWidth = 3 + R() * 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * (70 + R() * 50), h / 2 + Math.sin(a) * (70 + R() * 50)); g.stroke(); }
    });
  }
  function handprint() {
    return canvas(128, 128, (g, w, h) => {
      g.fillStyle = 'rgba(110,8,10,0.85)';
      g.beginPath(); g.ellipse(64, 80, 24, 28, 0, 0, PI * 2); g.fill();
      for (const [x, y, a] of [[38, 40, -0.5], [52, 28, -0.15], [68, 26, 0.05], [83, 34, 0.3], [96, 66, 1.0]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 7, 18, 0, 0, PI * 2); g.fill(); g.restore(); }
      for (let i = 0; i < 6; i++) { g.fillRect(50 + R() * 30, 100, 4, 10 + R() * 25); }
    });
  }
  function cobweb() {
    return canvas(256, 256, (g, w, h) => {
      g.strokeStyle = 'rgba(230,230,230,0.55)'; g.lineWidth = 1.2;
      for (let k = 0; k < 9; k++) { const a = (k / 8) * PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); g.stroke(); }
      for (let r = 20; r < 250; r += 22 + R() * 10) { g.beginPath(); for (let k = 0; k <= 8; k++) { const a = (k / 8) * PI / 2, rr = r + (R() - 0.5) * 8; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; k ? g.quadraticCurveTo(Math.cos(a - 0.1) * rr * 0.92, Math.sin(a - 0.1) * rr * 0.92, x, y) : g.moveTo(x, y); } g.stroke(); }
    });
  }
  function berSkin() { // a real jujube: glossy yellow-green, blushing to russet brown with speckles
    return canvas(256, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#c9c24a'); gr.addColorStop(0.45, '#b5b33c'); gr.addColorStop(0.7, '#9a6a2a'); gr.addColorStop(1, '#c9c24a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) wrapBlob(g, w, h, R() * w, R() * h, 10 + R() * 40, `rgba(${130 + R() * 30},${55 + R() * 20},${20},${0.35 + R() * 0.4})`, 'rgba(130,55,20,0)');
      speckle(g, w, h, 500, (r, a) => `rgba(${r < 0.5 ? '90,60,20' : '230,225,150'},${a})`, 0.5, 1.6, 0.6);
      const gt = g.createLinearGradient(0, 0, 0, h); gt.addColorStop(0, 'rgba(90,70,20,0.5)'); gt.addColorStop(0.12, 'rgba(90,70,20,0)'); gt.addColorStop(0.9, 'rgba(90,70,20,0)'); gt.addColorStop(1, 'rgba(60,40,15,0.6)');
      g.fillStyle = gt; g.fillRect(0, 0, w, h);
    });
  }
  function poopSkin() { // greenish-brown, wet and dirty, with corn bits
    return canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#4f3f17'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) wrapBlob(g, w, h, R() * w, R() * h, 10 + R() * 50, R() < 0.5 ? `rgba(70,95,25,${0.35 + R() * 0.3})` : `rgba(40,25,8,${0.3 + R() * 0.3})`, 'rgba(0,0,0,0)');
      speckle(g, w, h, 120, (r, a) => (r < 0.6 ? `rgba(220,190,60,${a})` : `rgba(30,20,5,${a})`), 1, 3.2, 0.9);
      for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(20,14,4,${0.25 + R() * 0.3})`; g.lineWidth = 1 + R() * 2; const y = R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y); g.stroke(); }
      grain(g, w, h, 18);
    });
  }

  // ---------------------------------------------------------------- materials
  const L = (map, o = {}) => new T.MeshLambertMaterial(Object.assign({ map }, o));
  H.buildMaterials = () => {
    const M = {};
    M.plasterGreen = L(tex(plaster('#7d9488', '#b8c4b0'), 3.0, { metresV: 3.2 }));
    M.plasterCream = L(tex(plaster('#a8977a', '#cfc3a6'), 3.0, { metresV: 3.2 }));
    M.plasterBlue = L(tex(plaster('#6f8796', '#aebdc4'), 3.0, { metresV: 3.2 }));
    M.wallpaper = L(tex(wallpaper(), 1.6, { metresV: 1.6 }));
    M.tilesWall = L(tex(tiles(0xc9d2cc, '#6a6a60', 64), 1.2));
    M.brick = L(tex(brick(false), 1.8));
    M.stone = L(tex(brick(true), 1.6));
    M.planks = L(tex(planks('#5a3d26'), 2.2));
    M.terrazzo = L(tex(terrazzo('#8c8576'), 2.0));
    M.cement = L(tex(cementTiles(), 1.6));
    M.concrete = L(tex(concrete(), 3));
    M.kitchenFloor = L(tex(tiles(0x8a7c64, '#3c362c', 128), 1.6));
    M.karri = L(tex(karri(), 2));
    M.ceiling = L(tex(plainCeiling(), 3));
    M.wood = L(PM.tex(woodGrain('#6b4a2e')));
    M.woodDark = L(PM.tex(woodGrain('#3f2a1a')));
    M.woodLight = L(PM.tex(woodGrain('#8f6a44')));
    M.metalGreen = L(PM.tex(rustyMetal('#56665a')));
    M.metalGrey = L(PM.tex(rustyMetal('#77746c')));
    M.mattress = L(PM.tex(fabric('#a99a7c', '#6d5d8a', true)));
    M.sheet = L(PM.tex(fabric('#9db2a2', '#c9a24a', false)));
    M.sofa = L(PM.tex(fabric('#6b2b2b', '#4a1a1a', false)));
    M.rug = L(PM.tex(rug(), { wrap: false }));
    M.vc = new T.MeshLambertMaterial({ vertexColors: true });
    const decal = (cv) => new T.MeshLambertMaterial({ map: PM.tex(cv, { wrap: false }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    M.blood = decal(bloodSplat()); M.hand = decal(handprint());
    M.cobweb = new T.MeshBasicMaterial({ map: PM.tex(cobweb(), { wrap: false }), transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0.55 });
    M.ber = new T.MeshPhongMaterial({ map: PM.tex(berSkin()), shininess: 90, specular: 0x666644 });
    M.poop = new T.MeshPhongMaterial({ map: PM.tex(poopSkin()), shininess: 70, specular: 0x332a10 });
    M.bulb = new T.MeshBasicMaterial({ color: 0xffd9a0 });
    M.glass = new T.MeshBasicMaterial({ color: 0x1c2a3e });
    M.black = new T.MeshBasicMaterial({ color: 0x050403 });
    return M;
  };
})();
