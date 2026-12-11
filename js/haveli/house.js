/* Munawwar's Haveli — the house: floor plans, walls/floors/ceilings/stairs geometry, collision and the nav graph.
   Grid: 1 cell = 1 m. x: 0..23 (west -> east), z: 0..19 (back -> front door). Levels: 0 basement, 1 ground, 2 upstairs. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, PI = Math.PI;
  const H = (PM.haveli = PM.haveli || {});
  const W = 24, D = 20, FH = 3.2, CH = 3.0, WT = 0.2, DOOR_H = 2.15;
  const BASE = [-FH, 0, FH];
  H.W = W; H.D = D; H.FH = FH; H.CH = CH; H.BASE = BASE;

  const rep = (s, n) => Array(n).fill(s);
  const MAPS = [
    [ // 0: basement (tehkhana)
      '                        ', ...rep('        HHHHHHHHHHHHZZZZ', 5), ...rep('        JJJJJJJJHH      ', 6), ...rep('                        ', 8)],
    [ // 1: ground floor
      ...rep('KKKKKKKKDDDDDDDDSSSSBBBB', 6), ...rep('WWWWWWWWCCCCCCCCXXTTTTTT', 7), 'WWWWWWWWCCCCCCCCTTTTTTTT', ...rep('RRRRRRRRRREEEEEEGGGGGGGG', 6)],
    [ // 2: upstairs (= is the open courtyard, railed gallery L around it)
      ...rep('PPPPPPPUUUUUUUUUUNNNNNNN', 5), 'AAAAAAALLLLLLLLLLTTTTTTT', ...rep('AAAAAAAL========LTTTTTTT', 8), 'AAAAAAALLLLLLLLLLTTTTTTT', ...rep('MMMMMMMFFFFFFFFFFOOOOOOO', 5)],
  ];
  // room styles per level: floor / wall / ceiling material names, sky = open
  const ROOMS = [
    { H: { n: 'Tehkhana', f: 'concrete', w: 'stone', c: 'concrete' }, J: { n: 'Purana godam', f: 'concrete', w: 'stone', c: 'concrete' }, Z: { n: 'Generator room', f: 'concrete', w: 'stone', c: 'concrete' } },
    { K: { n: 'Bawarchi khana', f: 'kitchenFloor', w: 'tilesWall', c: 'ceiling' }, D: { n: 'Dining room', f: 'terrazzo', w: 'plasterCream', c: 'karri' },
      S: { n: 'Store', f: 'planks', w: 'brick', c: 'karri' }, B: { n: 'Ghusal khana', f: 'kitchenFloor', w: 'tilesWall', c: 'ceiling' },
      W: { n: 'Ammi ka kamra', f: 'terrazzo', w: 'wallpaper', c: 'karri' }, C: { n: 'Aangan', f: 'cement', w: 'brick', sky: true },
      X: { n: 'Tehkhane ki seerhi', f: 'concrete', w: 'stone', c: 'ceiling' }, T: { n: 'Seerhiyan', f: 'terrazzo', w: 'plasterGreen', c: 'karri' },
      R: { n: 'Baithak', f: 'terrazzo', w: 'wallpaper', c: 'karri' }, E: { n: 'Darwaza', f: 'cement', w: 'plasterGreen', c: 'karri' }, G: { n: 'Mehman khana', f: 'terrazzo', w: 'plasterBlue', c: 'karri' } },
    { P: { n: 'Poopman ka kamra', f: 'planks', w: 'plasterBlue', c: 'ceiling' }, U: { n: 'Munawwar ka kamra', f: 'planks', w: 'wallpaper', c: 'karri' },
      N: { n: 'Bachon ka kamra', f: 'planks', w: 'plasterCream', c: 'ceiling' }, A: { n: 'Kutub khana', f: 'planks', w: 'wallpaper', c: 'karri' },
      L: { n: 'Baramda', f: 'cement', w: 'plasterCream', c: 'karri' }, T: { n: 'Upar ki seerhiyan', f: 'planks', w: 'plasterGreen', c: 'karri' },
      M: { n: 'Kabaar khana', f: 'planks', w: 'brick', c: 'karri' }, F: { n: 'Jharoka', f: 'terrazzo', w: 'plasterGreen', c: 'karri' }, O: { n: 'Upar ka ghusal khana', f: 'kitchenFloor', w: 'tilesWall', c: 'ceiling' } },
  ];
  // stairs: ramp cells on the lower level; heights run from lowEdge (base) to highEdge (base + FH) along z
  const STAIRS = [
    { lvl: 1, x0: 22, x1: 23, z0: 7, z1: 12, low: 13, high: 7 },   // ground -> upstairs (in the stair hall)
    { lvl: 0, x0: 16, x1: 17, z0: 6, z1: 11, low: 6, high: 12 },   // basement -> ground (behind the locked tehkhana door)
  ];
  // doors on cell edges: h = edge along x at line z (between z-1 and z); v = edge along z at line x (between x-1 and x)
  // t: door | arch | locked (key) | boarded | front
  const DOORS = [
    // basement
    { l: 0, e: 'h', x: 10, z: 6, t: 'door' }, { l: 0, e: 'v', x: 20, z: 3, t: 'door' },
    // ground
    { l: 1, e: 'v', x: 8, z: 3, t: 'door' }, { l: 1, e: 'h', x: 4, z: 6, t: 'door' }, { l: 1, e: 'h', x: 11, z: 6, t: 'arch' }, { l: 1, e: 'h', x: 12, z: 6, t: 'arch' },
    { l: 1, e: 'v', x: 16, z: 3, t: 'boarded' }, { l: 1, e: 'h', x: 21, z: 6, t: 'door', bath: true }, { l: 1, e: 'v', x: 8, z: 9, t: 'door' },
    { l: 1, e: 'h', x: 4, z: 14, t: 'door' }, { l: 1, e: 'h', x: 12, z: 14, t: 'arch' }, { l: 1, e: 'h', x: 13, z: 14, t: 'arch' },
    { l: 1, e: 'v', x: 16, z: 13, t: 'arch' }, { l: 1, e: 'h', x: 16, z: 13, t: 'locked', key: 'tkey' }, { l: 1, e: 'h', x: 20, z: 14, t: 'door' },
    { l: 1, e: 'v', x: 10, z: 17, t: 'door' }, { l: 1, e: 'v', x: 16, z: 17, t: 'door' },
    { l: 1, e: 'h', x: 12, z: 20, t: 'front', half: 0 }, { l: 1, e: 'h', x: 13, z: 20, t: 'front', half: 1 },
    // upstairs
    { l: 2, e: 'h', x: 3, z: 5, t: 'door' }, { l: 2, e: 'v', x: 7, z: 2, t: 'door' }, { l: 2, e: 'h', x: 11, z: 5, t: 'door' }, { l: 2, e: 'v', x: 17, z: 2, t: 'door' },
    { l: 2, e: 'h', x: 20, z: 5, t: 'door' }, { l: 2, e: 'v', x: 7, z: 9, t: 'door' }, { l: 2, e: 'h', x: 3, z: 15, t: 'door' }, { l: 2, e: 'v', x: 17, z: 9, t: 'arch' },
    { l: 2, e: 'h', x: 20, z: 15, t: 'door' }, { l: 2, e: 'h', x: 12, z: 15, t: 'arch' }, { l: 2, e: 'v', x: 7, z: 17, t: 'door' }, { l: 2, e: 'v', x: 17, z: 17, t: 'door' },
  ];
  // fallen ceiling beams + rubble (cell, direction the beam lies): Poop Man jumps them, Munawwar clambers over slowly
  const RUBBLE = [
    { l: 2, x: 14, z: 14, along: 'z' }, // south gallery
    { l: 2, x: 7, z: 12, along: 'x' },  // west gallery
  ];
  H.DOORS = DOORS; H.STAIRS = STAIRS; H.MAPS = MAPS; H.ROOMS = ROOMS; H.RUBBLE = RUBBLE;

  // ------------------------------------------------------------------ queries
  const ch = (l, x, z) => (l < 0 || l > 2 || x < 0 || x >= W || z < 0 || z >= D ? ' ' : MAPS[l][z][x]);
  const isRoom = (c) => c !== ' ' && c !== '=';
  const holes = new Set(); // "l,x,z" of cells without a floor (above a ramp)
  for (const s of STAIRS) for (let z = s.z0; z <= s.z1; z++) for (let x = s.x0; x <= s.x1; x++) holes.add(`${s.lvl + 1},${x},${z}`);
  const stairAt = (l, x, z) => { for (const s of STAIRS) if (s.lvl === l && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) return s; return null; };
  const rampY = (s, zf) => BASE[s.lvl] + FH * PM.clamp((zf - s.low) / (s.high - s.low), 0, 1);
  const hasFloor = (l, x, z) => isRoom(ch(l, x, z)) && !holes.has(`${l},${x},${z}`);
  H.ch = ch; H.isRoom = isRoom; H.hasFloor = hasFloor; H.stairAt = stairAt;
  H.roomOf = (l, x, z) => { const c = ch(l, Math.floor(x), Math.floor(z)); return isRoom(c) ? ROOMS[l][c] : null; };
  H.levelOf = (y) => (y < -0.6 ? 0 : y < FH - 0.6 ? 1 : 2);
  /** surface height of cell (x,z) on level l at world point (px,pz), or null */
  function surfH(l, px, pz) {
    const x = Math.floor(px), z = Math.floor(pz);
    if (!isRoom(ch(l, x, z))) return null;
    const s = stairAt(l, x, z);
    if (s) return rampY(s, pz);
    if (holes.has(`${l},${x},${z}`)) return null;
    return BASE[l];
  }
  H.surfH = surfH;
  /** highest walkable surface at (x,z) not more than `step` above feetY */
  H.groundAt = (px, pz, feetY, step = 0.5) => {
    let best = null;
    for (let l = 0; l < 3; l++) { const h = surfH(l, px, pz); if (h !== null && h <= feetY + step && (best === null || h > best)) best = h; }
    return best;
  };

  // ------------------------------------------------------------------ edges (walls / doors / rails)
  // edge key: l|h|x|z  or l|v|x|z
  const edgeInfo = new Map();
  const doorAt = new Map();
  for (const d of DOORS) doorAt.set(`${d.l}|${d.e}|${d.x}|${d.z}`, d);
  /** what separates two cells on a level edge: null (nothing), 'wall', 'rail', or the door spec */
  function edgeType(l, e, x, z) {
    const k = `${l}|${e}|${x}|${z}`;
    if (edgeInfo.has(k)) return edgeInfo.get(k);
    const a = e === 'h' ? ch(l, x, z - 1) : ch(l, x - 1, z), b = ch(l, x, z);
    const ax = e === 'h' ? x : x - 1, az = e === 'h' ? z - 1 : z;
    let t = null;
    if (doorAt.has(k)) t = doorAt.get(k);
    else if (a === b) {
      // same room: a rail where floor meets a stair hole (except the stair's entry edge)
      if (isRoom(a)) {
        const ha = holes.has(`${l},${ax},${az}`), hb = holes.has(`${l},${x},${z}`);
        if (ha !== hb) {
          const s = STAIRS.find((s) => s.lvl + 1 === l && x >= s.x0 && x <= s.x1);
          const entry = s && e === 'h' && z === s.high; // where the ramp meets the upper floor
          t = entry ? null : 'rail';
        }
      }
    } else if (a === '=' || b === '=') t = isRoom(a) || isRoom(b) ? 'rail' : null;
    else if (isRoom(a) || isRoom(b)) t = 'wall';
    edgeInfo.set(k, t);
    return t;
  }
  H.edgeType = edgeType;
  // the up-stair's open side (west) gets a banister on the ground floor too
  const extraRails = [];
  for (let z = 7; z <= 12; z++) extraRails.push({ l: 1, e: 'v', x: 22, z });
  for (const r of extraRails) edgeInfo.set(`${r.l}|${r.e}|${r.x}|${r.z}`, 'rail');

  // ------------------------------------------------------------------ collision blockers (AABBs, spatial hash per level/cell)
  const blockers = [];
  const cellB = [0, 1, 2].map(() => Array.from({ length: D }, () => Array.from({ length: W }, () => [])));
  /** box: x0,x1,z0,z1,y0,y1 (world). o: { sight: false = doesn't block vision, door: ref, nav: false } */
  H.addBlocker = (b) => {
    b.on = b.on !== false;
    blockers.push(b);
    const l0 = Math.max(0, H.levelOf(b.y0 + 0.65)), l1 = Math.min(2, H.levelOf(b.y1 - 0.05) + 0);
    for (let l = l0; l <= l1; l++) for (let z = Math.max(0, Math.floor(b.z0 - 0.5)); z <= Math.min(D - 1, Math.floor(b.z1 + 0.5)); z++)
      for (let x = Math.max(0, Math.floor(b.x0 - 0.5)); x <= Math.min(W - 1, Math.floor(b.x1 + 0.5)); x++) cellB[l][z][x].push(b);
    return b;
  };
  /** blockers near (x,z) on the levels the vertical range [y0,y1] touches */
  H.nearBlockers = (x, z, y0, y1, out) => {
    out.length = 0;
    const cx = Math.floor(x), cz = Math.floor(z);
    if (cx < 0 || cz < 0 || cx >= W || cz >= D) return out;
    const l0 = H.levelOf(y0), l1 = H.levelOf(y1);
    for (let l = l0; l <= l1; l++) for (const b of cellB[l][cz][cx]) if (b.on && b.y1 > y0 && b.y0 < y1 && out.indexOf(b) < 0) out.push(b);
    return out;
  };
  /** push a circle out of blockers; returns true if it touched something */
  const _near = [];
  H.collide = (p, r, y0, y1) => {
    let hit = false;
    for (let it = 0; it < 3; it++) {
      H.nearBlockers(p.x, p.z, y0, y1, _near);
      let moved = false;
      for (const b of _near) {
        const qx = PM.clamp(p.x, b.x0, b.x1), qz = PM.clamp(p.z, b.z0, b.z1);
        let dx = p.x - qx, dz = p.z - qz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = moved = true;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { // centre inside the box: push out the shortest way
          const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bb = b.z1 - p.z, m = Math.min(l, rr, t, bb);
          if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
        }
      }
      if (!moved) break;
    }
    return hit;
  };

  // ------------------------------------------------------------------ geometry building helpers
  class Batch { // merges quads/geometries per material name
    constructor() { this.g = new Map(); }
    add(mat, geo) { if (!this.g.has(mat)) this.g.set(mat, []); this.g.get(mat).push(geo); }
    quad(mat, p0, p1, p2, p3, uv) { // p: [x,y,z] counter-clockwise seen from the front; uv: 4 pairs
      const g = new T.BufferGeometry();
      const pos = [...p0, ...p1, ...p2, ...p0, ...p2, ...p3];
      const u = [...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]];
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
      g.computeVertexNormals();
      this.add(mat, g);
    }
    build(M, group, o = {}) {
      for (const [name, list] of this.g) {
        const mat = typeof name === 'string' ? M[name] : name;
        const vc = mat === M.vc;
        const mesh = new T.Mesh(PM.merge(list, !vc), mat);
        mesh.receiveShadow = true; mesh.castShadow = o.cast !== false;
        mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        group.add(mesh);
      }
    }
  }
  H.Batch = Batch;

  /** wall slab faces between (ax,az)-(bx,bz) along the edge line, from y0 to y1, with materials per side */
  function wallFaces(B, e, lineC, s0, s1, y0, y1, matNeg, matPos) {
    // e = 'h': line at z = lineC, spans x s0..s1 ; 'v': line at x = lineC, spans z s0..s1
    const o = WT / 2;
    if (e === 'h') {
      if (matNeg) B.quad(matNeg, [s1, y0, lineC - o], [s0, y0, lineC - o], [s0, y1, lineC - o], [s1, y1, lineC - o], [[-s1, y0], [-s0, y0], [-s0, y1], [-s1, y1]]);
      if (matPos) B.quad(matPos, [s0, y0, lineC + o], [s1, y0, lineC + o], [s1, y1, lineC + o], [s0, y1, lineC + o], [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
    } else {
      if (matNeg) B.quad(matNeg, [lineC - o, y0, s0], [lineC - o, y0, s1], [lineC - o, y1, s1], [lineC - o, y1, s0], [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
      if (matPos) B.quad(matPos, [lineC + o, y0, s1], [lineC + o, y0, s0], [lineC + o, y1, s0], [lineC + o, y1, s1], [[-s1, y0], [-s0, y0], [-s0, y1], [-s1, y1]]);
    }
  }
  /** the inside faces of a door opening (jambs + soffit) */
  function jambs(B, e, lineC, a, b, y0, y1, mat) {
    const o = WT / 2;
    if (e === 'h') {
      B.quad(mat, [a, y0, lineC + o], [a, y0, lineC - o], [a, y1, lineC - o], [a, y1, lineC + o], [[0, y0], [WT, y0], [WT, y1], [0, y1]]);
      B.quad(mat, [b, y0, lineC - o], [b, y0, lineC + o], [b, y1, lineC + o], [b, y1, lineC - o], [[0, y0], [WT, y0], [WT, y1], [0, y1]]);
      B.quad(mat, [a, y1, lineC - o], [b, y1, lineC - o], [b, y1, lineC + o], [a, y1, lineC + o], [[a, 0], [b, 0], [b, WT], [a, WT]]);
    } else {
      B.quad(mat, [lineC - o, y0, a], [lineC + o, y0, a], [lineC + o, y1, a], [lineC - o, y1, a], [[0, y0], [WT, y0], [WT, y1], [0, y1]]);
      B.quad(mat, [lineC + o, y0, b], [lineC - o, y0, b], [lineC - o, y1, b], [lineC + o, y1, b], [[0, y0], [WT, y0], [WT, y1], [0, y1]]);
      B.quad(mat, [lineC + o, y1, a], [lineC + o, y1, b], [lineC - o, y1, b], [lineC - o, y1, a], [[a, 0], [b, 0], [b, WT], [a, WT]]);
    }
  }
  const wallMat = (l, c) => (isRoom(c) ? ROOMS[l][c].w : null);

  /** build all static structure into `group`; returns { doors: [specs with geometry info] } */
  H.buildStructure = (M, group) => {
    const B = new Batch();
    for (let l = 0; l < 3; l++) {
      const y0 = BASE[l], yTop = y0 + FH;
      // ---- floors, ceilings, slab edges
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        const c = ch(l, x, z);
        if (!isRoom(c)) continue;
        const room = ROOMS[l][c];
        if (hasFloor(l, x, z)) B.quad(room.f, [x, y0, z + 1], [x + 1, y0, z + 1], [x + 1, y0, z], [x, y0, z], [[x, -z - 1], [x + 1, -z - 1], [x + 1, -z], [x, -z]]);
        const above = ch(l + 1, x, z), openAbove = l === 2 ? false : holes.has(`${l + 1},${x},${z}`) || above === '=';
        if (!room.sky && !openAbove) B.quad(room.c, [x, y0 + CH, z], [x + 1, y0 + CH, z], [x + 1, y0 + CH, z + 1], [x, y0 + CH, z + 1], [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]]);
        // slab edges toward open neighbours (stair wells, courtyard)
        if (l >= 1 && hasFloor(l, x, z)) {
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, nz = z + dz, nc = ch(l, nx, nz);
            const open = nc === '=' || (isRoom(nc) && holes.has(`${l},${nx},${nz}`) && !stairAt(l, nx, nz));
            if (!open) continue;
            const yA = y0 - (FH - CH), yB = y0;
            if (dx === 1) B.quad('woodDark', [x + 1, yA, z + 1], [x + 1, yA, z], [x + 1, yB, z], [x + 1, yB, z + 1], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]]);
            if (dx === -1) B.quad('woodDark', [x, yA, z], [x, yA, z + 1], [x, yB, z + 1], [x, yB, z], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]]);
            if (dz === 1) B.quad('woodDark', [x, yA, z + 1], [x + 1, yA, z + 1], [x + 1, yB, z + 1], [x, yB, z + 1], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]]);
            if (dz === -1) B.quad('woodDark', [x + 1, yA, z], [x, yA, z], [x, yB, z], [x + 1, yB, z], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]]);
          }
        }
      }
      // roof parapet + cornice around the open courtyard (top of level 2)
      if (l === 2) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        if (ch(2, x, z) !== '=') continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (ch(2, x + dx, z + dz) === '=') continue;
          const yA = y0 + CH, yB = y0 + FH + 0.7;
          if (dx === 1) B.quad('brick', [x + 1, yA, z], [x + 1, yA, z + 1], [x + 1, yB, z + 1], [x + 1, yB, z], [[z, yA], [z + 1, yA], [z + 1, yB], [z, yB]]);
          if (dx === -1) B.quad('brick', [x, yA, z + 1], [x, yA, z], [x, yB, z], [x, yB, z + 1], [[z, yA], [z + 1, yA], [z + 1, yB], [z, yB]]);
          if (dz === 1) B.quad('brick', [x + 1, yA, z + 1], [x, yA, z + 1], [x, yB, z + 1], [x + 1, yB, z + 1], [[x, yA], [x + 1, yA], [x + 1, yB], [x, yB]]);
          if (dz === -1) B.quad('brick', [x, yA, z], [x + 1, yA, z], [x + 1, yB, z], [x, yB, z], [[x, yA], [x + 1, yA], [x + 1, yB], [x, yB]]);
        }
      }
      // ---- walls: runs along each edge line
      for (const e of ['h', 'v']) {
        const lines = e === 'h' ? D + 1 : W + 1, span = e === 'h' ? W : D;
        for (let line = 0; line < lines; line++) {
          let run = null;
          const flush = (end) => { if (run) { wallFaces(B, e, line, run.s, end, y0, yTop, run.mn, run.mp); run = null; } };
          for (let s = 0; s < span; s++) {
            const x = e === 'h' ? s : line, z = e === 'h' ? line : s;
            const t = edgeType(l, e, x, z);
            const cn = e === 'h' ? ch(l, x, z - 1) : ch(l, x - 1, z), cp = ch(l, x, z);
            const mn = wallMat(l, cn), mp = wallMat(l, cp);
            if (t === 'wall') {
              if (run && (run.mn !== mn || run.mp !== mp)) flush(s);
              if (!run) run = { s, mn, mp };
              continue;
            }
            flush(s);
            if (t && typeof t === 'object') { // door / arch / front: wall pieces around a 0.9 m opening
              const half = t.t === 'front' ? t.half : -1;
              const a = s + (half === 1 ? 0 : 0.05), b = s + 1 - (half === 0 ? 0 : 0.05), top = t.t === 'front' ? 2.6 : DOOR_H;
              if (a > s) wallFaces(B, e, line, s, a, y0, yTop, mn, mp);
              if (b < s + 1) wallFaces(B, e, line, b, s + 1, y0, yTop, mn, mp);
              wallFaces(B, e, line, a, b, y0 + top, yTop, mn, mp);
              jambs(B, e, line, a, b, y0, y0 + top, 'woodDark');
              t.geo = { e, line, a, b, y0, top, l };
            }
          }
          flush(span);
        }
      }
    }
    // ---- stairs: steps + stringers
    for (const s of STAIRS) {
      const n = 12, dir = Math.sign(s.high - s.low), len = Math.abs(s.high - s.low);
      for (let i = 0; i < n; i++) {
        const za = s.low + dir * (len * i / n), zb = s.low + dir * (len * (i + 1) / n);
        const yTop = BASE[s.lvl] + FH * (i + 1) / n, yBot = BASE[s.lvl] + FH * i / n - 0.25;
        const g = new T.BoxGeometry(s.x1 - s.x0 + 1, yTop - yBot, Math.abs(zb - za));
        g.translate((s.x0 + s.x1 + 1) / 2, (yTop + yBot) / 2, (za + zb) / 2);
        B.add('woodDark', g.toNonIndexed());
        const nose = new T.BoxGeometry(s.x1 - s.x0 + 1, 0.04, 0.06); nose.translate((s.x0 + s.x1 + 1) / 2, yTop - 0.02, zb - dir * 0.03);
        B.add('wood', nose.toNonIndexed());
      }
      // close the open (banister) side of the flight down to the floor, so you can't see into the void under it
      const base = BASE[s.lvl], t0 = 0.25 / FH, zl = s.low + dir * len * t0, zh = s.high, yh = base + FH - 0.25;
      for (const X of [s.x0, s.x1 + 1]) {
        const t = edgeType(s.lvl, 'v', X, Math.min(s.z0, s.z1));
        if (t === 'wall') continue;
        const A = [X, base, zl], Bp = [X, base, zh], C = [X, yh, zh], uv = (p) => [p[2] * 0.5, p[1] * 0.5];
        B.quad('woodDark', A, Bp, C, C, [uv(A), uv(Bp), uv(C), uv(C)]); B.quad('woodDark', A, C, Bp, Bp, [uv(A), uv(C), uv(Bp), uv(Bp)]);
      }
    }
    // ---- railings (wooden banisters) on rail edges
    const railGeo = (e, line, s0, s1, y0) => {
      const parts = [];
      const L = s1 - s0, mid = (s0 + s1) / 2;
      const bar = (w, h, d, x, y, z) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g.toNonIndexed()); };
      if (e === 'h') { bar(L, 0.08, 0.1, mid, y0 + 1.0, line); bar(L, 0.06, 0.08, mid, y0 + 0.12, line); for (let k = 0; k <= 4; k++) bar(0.05, 0.9, 0.05, s0 + (L * k) / 4, y0 + 0.55, line); }
      else { bar(0.1, 0.08, L, line, y0 + 1.0, mid); bar(0.08, 0.06, L, line, y0 + 0.12, mid); for (let k = 0; k <= 4; k++) bar(0.05, 0.9, 0.05, line, y0 + 0.55, s0 + (L * k) / 4); }
      return parts;
    };
    for (let l = 0; l < 3; l++) for (const e of ['h', 'v']) {
      const lines = e === 'h' ? D + 1 : W + 1, span = e === 'h' ? W : D;
      for (let line = 0; line < lines; line++) for (let s = 0; s < span; s++) {
        const x = e === 'h' ? s : line, z = e === 'h' ? line : s;
        if (edgeType(l, e, x, z) !== 'rail') continue;
        // ramp-side banisters follow the slope
        const st = e === 'v' ? stairAt(l, x, z) || stairAt(l, x - 1, z) : null;
        if (st && st.lvl === l) {
          const ya = rampY(st, z), yb = rampY(st, z + 1), parts = [];
          const g = new T.BoxGeometry(0.1, 0.08, Math.hypot(1, yb - ya)); g.rotateX(-Math.atan2(yb - ya, 1)); g.translate(line, (ya + yb) / 2 + 1.0, z + 0.5); parts.push(g.toNonIndexed());
          for (const k of [0.25, 0.75]) { const yy = ya + (yb - ya) * k; const p = new T.BoxGeometry(0.05, 0.95, 0.05); p.translate(line, yy + 0.5, z + k); parts.push(p.toNonIndexed()); }
          parts.forEach((p) => B.add('wood', p));
          H.addBlocker({ x0: line - 0.06, x1: line + 0.06, z0: z, z1: z + 1, y0: Math.min(ya, yb) - 0.5, y1: Math.max(ya, yb) + 1.1, sight: false, kind: 'rail' });
          continue;
        }
        railGeo(e, line, s, s + 1, BASE[l]).forEach((p) => B.add('wood', p));
      }
    }
    B.build(M, group);
    // ---- collision for walls / rails / door frames
    for (let l = 0; l < 3; l++) for (const e of ['h', 'v']) {
      const lines = e === 'h' ? D + 1 : W + 1, span = e === 'h' ? W : D;
      for (let line = 0; line < lines; line++) for (let s = 0; s < span; s++) {
        const x = e === 'h' ? s : line, z = e === 'h' ? line : s;
        const t = edgeType(l, e, x, z);
        if (!t) continue;
        const y0 = BASE[l], y1 = BASE[l] + FH, o = WT / 2;
        const box = (a, b, ya, yb, extra) => H.addBlocker(Object.assign(e === 'h' ? { x0: a, x1: b, z0: line - o, z1: line + o, y0: ya, y1: yb } : { x0: line - o, x1: line + o, z0: a, z1: b, y0: ya, y1: yb }, extra || {}));
        if (t === 'wall') box(s, s + 1, y0, y1, { kind: 'wall' });
        else if (t === 'rail') { if (!(e === 'v' && stairAt(l, x, z)) && !(e === 'v' && stairAt(l, x - 1, z))) box(s, s + 1, y0, y0 + 1.1, { sight: false, kind: 'rail' }); }
        else { // door frame sides
          const a = t.geo.a, b = t.geo.b;
          if (a > s) box(s, a, y0, y1, { kind: 'wall' });
          if (b < s + 1) box(b, s + 1, y0, y1, { kind: 'wall' });
          box(a, b, y0 + t.geo.top, y1, { kind: 'wall' });
        }
      }
    }
  };

  // ------------------------------------------------------------------ nav graph (A*)
  const NB = new Set(); // nav-blocked cells "l,x,z" (big furniture)
  H.navBlock = (l, x, z) => NB.add(`${l},${x},${z}`);
  let nodes = null;
  const nid = (l, x, z) => (l * D + z) * W + x;
  H.nid = nid;
  /** blocked at height h on edge? (walls/rails block; doors are passable for Munawwar) */
  function edgeBlocks(e, x, z, h) {
    for (let l = 0; l < 3; l++) {
      if (h < BASE[l] - 0.2 || h > BASE[l] + FH - 0.4) continue;
      const t = edgeType(l, e, x, z);
      if (t === 'wall' || t === 'rail') return true;
      if (t && typeof t === 'object' && (t.t === 'boarded' && !t.broken)) return true;
      if (t && typeof t === 'object' && t.t === 'front') return true;
    }
    return false;
  }
  function doorOnEdge(e, x, z, h) {
    for (let l = 0; l < 3; l++) { if (h < BASE[l] - 0.2 || h > BASE[l] + FH - 0.4) continue; const t = edgeType(l, e, x, z); if (t && typeof t === 'object' && t.t !== 'arch') return t; }
    return null;
  }
  H.buildNav = () => {
    nodes = new Map();
    for (let l = 0; l < 3; l++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      if (!isRoom(ch(l, x, z)) || NB.has(`${l},${x},${z}`)) continue;
      const h = surfH(l, x + 0.5, z + 0.5);
      if (h === null) continue;
      nodes.set(nid(l, x, z), { id: nid(l, x, z), l, x, z, h, n: [] });
    }
    for (const a of nodes.values()) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x2 = a.x + dx, z2 = a.z + dz;
        for (let l2 = Math.max(0, a.l - 1); l2 <= Math.min(2, a.l + 1); l2++) {
          const b = nodes.get(nid(l2, x2, z2));
          if (!b) continue;
          // heights at the shared edge midpoint
          const ex = dx ? (dx > 0 ? a.x + 1 : a.x) : a.x + 0.5, ez = dz ? (dz > 0 ? a.z + 1 : a.z) : a.z + 0.5;
          const ha = surfH(a.l, ex - dx * 0.01, ez - dz * 0.01), hb = surfH(b.l, ex + dx * 0.01, ez + dz * 0.01);
          if (ha === null || hb === null || Math.abs(ha - hb) > 0.35) continue;
          const e = dx ? 'v' : 'h', exI = dx ? (dx > 0 ? a.x + 1 : a.x) : a.x, ezI = dz ? (dz > 0 ? a.z + 1 : a.z) : a.z;
          if (edgeBlocks(e, exI, ezI, (ha + hb) / 2 + 0.3)) continue;
          a.n.push({ to: b.id, door: doorOnEdge(e, exI, ezI, (ha + hb) / 2 + 0.3), c: 1 });
        }
      }
    }
    H.nodes = nodes;
    return nodes;
  };
  H.nodeAt = (x, y, z) => {
    const l = H.levelOf(y + 0.3), cx = Math.floor(x), cz = Math.floor(z);
    let n = nodes.get(nid(l, cx, cz));
    if (n) return n;
    for (let ll = 0; ll < 3 && !n; ll++) { const m = nodes.get(nid(ll, cx, cz)); if (m && Math.abs(m.h - y) < 1.2) n = m; }
    if (n) return n;
    // nearest node on that level
    let best = null, bd = 1e9;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const m = nodes.get(nid(l, cx + dx, cz + dz)); if (m) { const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = m; } } }
    return best;
  };
  /** A* from node a to node b -> array of nodes (or null). Locked doors / boarded doors handled by edge flags. */
  H.path = (a, b, opts = {}) => {
    if (!a || !b) return null;
    const open = [a.id], g = new Map([[a.id, 0]]), from = new Map(), f = new Map();
    const hfn = (n) => Math.abs(n.x - b.x) + Math.abs(n.z - b.z) + Math.abs(n.h - b.h) * 1.5;
    f.set(a.id, hfn(a));
    const closed = new Set();
    let iter = 0;
    while (open.length && iter++ < 4000) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (f.get(open[i]) < f.get(open[bi])) bi = i;
      const cur = open[bi]; open.splice(bi, 1);
      if (cur === b.id) { const out = [nodes.get(cur)]; let c = cur; while (from.has(c)) { c = from.get(c); out.push(nodes.get(c)); } return out.reverse(); }
      closed.add(cur);
      const cn = nodes.get(cur);
      for (const ed of cn.n) {
        if (closed.has(ed.to)) continue;
        if (ed.door && opts.noDoors) continue;
        const ng = g.get(cur) + ed.c + (ed.door && !ed.door.open ? 1.5 : 0);
        if (!g.has(ed.to) || ng < g.get(ed.to)) {
          g.set(ed.to, ng); from.set(ed.to, cur); f.set(ed.to, ng + hfn(nodes.get(ed.to)));
          if (open.indexOf(ed.to) < 0) open.push(ed.to);
        }
      }
    }
    return null;
  };
  /** line of sight on one level through the edge grid (walls, closed doors and solid furniture block; rails don't) */
  H.sight = (ax, az, bx, bz, y0, y1) => {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), steps = Math.ceil(len / 0.25);
    const ys = [y0, y1];
    for (let i = 1; i < steps; i++) {
      const x = ax + (dx * i) / steps, z = az + (dz * i) / steps;
      H.nearBlockers(x, z, ys[0], ys[1], _near);
      for (const b of _near) if (b.sight !== false && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return false;
    }
    return true;
  };
})();
