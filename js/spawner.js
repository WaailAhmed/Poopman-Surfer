/* Poopman Surfer — level generator. Builds the endless track from hand-designed patterns that always
   leave a way through, and manages obstacles, poop collectibles and ber (jujube) power-ups. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, C = PM.C;
  const LOOK = 245;
  const POOP_MAX = 700;
  const trainLen = (n) => n * C.CAR + (n - 1) * C.GAP;

  class Spawner {
    constructor(scene) {
      this.scene = scene;
      this.obstacles = [];
      this.pools = {};
      this.zero = new T.Matrix4().makeScale(0, 0, 0);
      const makeSet = (geo, mat, max, kind) => {
        const mesh = new T.InstancedMesh(geo, mat, max);
        mesh.frustumCulled = false; mesh.castShadow = false; mesh.count = 0;
        const set = { kind, mesh, slots: [], free: [], active: [] };
        for (let i = 0; i < max; i++) { mesh.setMatrixAt(i, this.zero); set.slots.push({ on: false }); }
        for (let i = max - 1; i >= 0; i--) set.free.push(i);
        scene.add(mesh);
        return set;
      };
      this.poopSet = makeSet(PM.poopGeo, PM.poopMat, POOP_MAX, 'poop');
      this.poops = this.poopSet.mesh;
      this.tpSet = makeSet(PM.tpGeo, PM.tpMat, 60, 'tp');
      this.tpChance = 0.5; this._li = 0; this._lt = -1;
      this.setTheme('city');
      this.bers = [];
      this.berPool = {};
      this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._e = new T.Euler(); this._v = new T.Vector3(); this._s = new T.Vector3(1.15, 1.15, 1.15); this._v2 = new T.Vector3(); this._tpS = new T.Vector3(1.45, 1.45, 1.45);
      this.time = 0;
    }

    // ---------------------------------------------------------------- pooling
    setTheme(id) {
      this.themeId = PM.THEMES[id] ? id : 'city';
      this.factories = PM.THEMES[this.themeId];
    }
    _get(kind) {
      const key = this.themeId + ':' + kind, pool = this.pools[key] || (this.pools[key] = []);
      let o = pool.find((p) => !p.visible);
      if (!o) { o = this.factories[kind](); this.scene.add(o); pool.push(o); }
      o.visible = true;
      return o;
    }
    /** create one of everything for the current theme so shaders/textures are ready before the run */
    warm() {
      for (const k of ['ramp', 'hurdle', 'over', 'lights']) this._get(k);
      for (let i = 0; i < this.factories.schemes; i++) this._get('car').userData.setScheme(i, true);
    }
    reset(z) {
      for (const k in this.pools) for (const o of this.pools[k]) o.visible = false;
      this.obstacles = [];
      for (const set of [this.poopSet, this.tpSet]) {
        for (const i of set.active) { set.slots[i].on = false; set.free.push(i); }
        set.active = []; set.mesh.count = 0;
      }
      this._lt = -1;
      for (const b of this.bers) b.mesh.visible = false;
      this.bers = [];
      this.recs = [];
      this.cursor = z - 62;
      this.lastBerZ = z + 120; // first ber comes fairly early
      this.lastKind = '';
      this.sky = null;
      // a welcome line of poop (no toilet paper in it)
      const tc = this.tpChance; this.tpChance = 0; this.poopLine(1, z - 18, 12, 0); this.tpChance = tc;
    }

    // ---------------------------------------------------------------- placing things
    addTrain(lane, zf, cars, moving, speed) {
      const x = PM.laneX(lane), scheme = PM.randi(0, this.factories.schemes - 1), meshes = [];
      for (let i = 0; i < cars; i++) {
        const car = this._get('car');
        car.userData.setScheme(scheme, i === 0);
        car.position.set(x, 0, zf - C.CAR / 2 - i * (C.CAR + C.GAP));
        meshes.push(car);
      }
      let lights = null;
      if (moving) {
        lights = this._get('lights');
        lights.position.set(x, 0, zf + 0.02);
        meshes.push(lights);
      }
      const o = { type: 'train', lane, x, zf, zb: zf - trainLen(cars), moving: !!moving, v: speed || 0, meshes, honked: false };
      this.obstacles.push(o);
      this.recs.push({ lane, near: o.zf, far: o.zb, train: true });
      return o;
    }
    addRamp(lane, zf) {
      const m = this._get('ramp');
      const x = PM.laneX(lane);
      m.position.set(x, 0, zf);
      const o = { type: 'ramp', lane, x, zf, zb: zf - C.RAMP, meshes: [m] };
      this.obstacles.push(o);
      this.recs.push({ lane, near: o.zf, far: o.zb, train: true });
      return o;
    }
    addBarrier(lane, z, kind) {
      const m = this._get(kind);
      const x = PM.laneX(lane);
      m.position.set(x, 0, z);
      const o = { type: kind, lane, x, zf: z + 0.25, zb: z - 0.25, meshes: [m] };
      this.obstacles.push(o);
      this.recs.push({ lane, near: o.zf, far: o.zb, train: false });
      return o;
    }
    _addItem(set, x, y, z) {
      if (!set.free.length) return;
      const i = set.free.pop();
      Object.assign(set.slots[i], { on: true, x, y, z, ph: Math.random() * 6.28, mag: false });
      set.active.push(i);
    }
    /** a new line of poop: sometimes one of them (never the first or last) is a toilet-paper roll */
    beginLine(n) { this._li = 0; this._lt = n >= 4 && Math.random() < this.tpChance ? PM.randi(1, n - 2) : -1; }
    addPoop(x, y, z) {
      if (this._li++ === this._lt) { this._lt = -1; this._addItem(this.tpSet, x, y, z); }
      else this._addItem(this.poopSet, x, y, z);
    }
    poopLine(lane, z, n, y = 0, spacing = 2.5) { this.beginLine(n); for (let i = 0; i < n; i++) this.addPoop(PM.laneX(lane), y + 1.0, z - i * spacing); }
    poopArc(lane, zc) { // over a hurdle, following a jump
      this.beginLine(7);
      for (let i = 0; i < 7; i++) { const u = i / 6; this.addPoop(PM.laneX(lane), 1.0 + 1.55 * Math.sin(Math.PI * u), zc + 5 - u * 10); }
    }
    poopUnder(lane, zc) { this.beginLine(5); for (let i = 0; i < 5; i++) this.addPoop(PM.laneX(lane), 0.6, zc + 4 - i * 2); }
    addBer(lane, z, y = 0, type) {
      type = type || PM.weighted({ fly: 3, magnet: 3, jump: 2.4, double: 2 });
      if (!this.berPool[type]) this.berPool[type] = [];
      let b = this.berPool[type].find((m) => !m.visible);
      if (!b) { b = PM.makeBer(type); this.scene.add(b); this.berPool[type].push(b); }
      b.visible = true;
      b.position.set(PM.laneX(lane), y + 1.0, z);
      this.bers.push({ type, mesh: b, x: PM.laneX(lane), y: y + 1.0, z, on: true });
    }
    berDue(z) { return !this.noBers && this.lastBerZ - z > 430 + Math.random() * 260; }
    maybeBer(lane, z, y = 0) { if (this.berDue(z)) { this.addBer(lane, z, y); this.lastBerZ = z; return true; } return false; }

    // ---------------------------------------------------------------- generator
    laneClear(lane, near, far, trainsOnly) {
      for (const r of this.recs) {
        if (r.lane !== lane || (trainsOnly && !r.train)) continue;
        if (r.far < near && r.near > far) return false;
      }
      return true;
    }
    fill(pz, speed, dist, flying) {
      this.recs = this.recs.filter((r) => r.far < pz + 30);
      this.noBers = flying;
      let guard = 0;
      while (this.cursor > pz - LOOK && guard++ < 20) this.section(pz, speed, dist);
    }
    section(pz, speed, dist) {
      const d = PM.clamp(dist / 2600, 0, 1);
      const w = {
        rest: 1.8 - d * 1.2, single: 3 - d * 1.9, double: 1.2 + d * 2, triple: 0.6 + d * 1.4,
        train1: 2.6 - d * 0.6, train2: 0.8 + d * 2.4, roof: 1.0 + d * 1.6, moving: dist > 300 ? 0.7 + d * 1.8 : 0, zigzag: dist > 150 ? 0.5 + d * 1.7 : 0,
      };
      if (w[this.lastKind] !== undefined) w[this.lastKind] *= 0.25;
      const kind = PM.weighted(w);
      this.lastKind = kind;
      const z0 = this.cursor;
      const len = this['t_' + kind](z0, d, speed, pz);
      this.cursor = z0 - len - (9 + speed * 0.32);
    }
    otherLanes(l) { return [0, 1, 2].filter((x) => x !== l); }
    barrierKind() { return Math.random() < 0.5 ? 'hurdle' : 'over'; }
    barrierPoops(lane, z, kind) { if (kind === 'hurdle') this.poopArc(lane, z); else this.poopUnder(lane, z); }

    t_rest(z0) {
      const L = PM.randi(0, 2);
      this.poopLine(L, z0 - 2, 9);
      const o = PM.pick(this.otherLanes(L));
      if (!this.maybeBer(o, z0 - 12) && Math.random() < 0.5) this.poopLine(o, z0 - 8, 5);
      return 24;
    }
    t_single(z0, d) {
      const L = PM.randi(0, 2), kind = this.barrierKind(), z = z0 - 8;
      this.addBarrier(L, z, kind);
      if (Math.random() < 0.65) this.barrierPoops(L, z, kind);
      else this.poopLine(PM.pick(this.otherLanes(L)), z0, 6);
      return 13;
    }
    t_double(z0, d, speed) {
      const F = PM.randi(0, 2), [a, b] = this.otherLanes(F);
      const stagger = Math.random() < 0.45, g = Math.max(13, speed * 0.55);
      const ka = this.barrierKind(), kb = this.barrierKind();
      this.addBarrier(a, z0 - 8, ka);
      this.addBarrier(b, z0 - 8 - (stagger ? g : 0), kb);
      this.poopLine(F, z0, stagger ? 9 : 6);
      if (Math.random() < 0.4) this.barrierPoops(a, z0 - 8, ka);
      return 12 + (stagger ? g : 0);
    }
    t_triple(z0) {
      const mode = PM.pick(['hurdle', 'over', 'mixed', 'mixed']);
      const z = z0 - 8, kinds = [0, 1, 2].map(() => (mode === 'mixed' ? this.barrierKind() : mode));
      kinds.forEach((k, l) => this.addBarrier(l, z, k));
      const pl = PM.randi(0, 2);
      this.barrierPoops(pl, z, kinds[pl]);
      return 12;
    }
    t_train1(z0, d) {
      const L = PM.randi(0, 2), n = PM.randi(1, 3), len = trainLen(n);
      this.addTrain(L, z0 - 4, n);
      const others = this.otherLanes(L), N = PM.pick(others), M = others.find((x) => x !== N);
      this.poopLine(N, z0 - 4, Math.floor(len / 2.5));
      if (!this.maybeBer(M, z0 - 4 - len * 0.5) && d > 0.25 && Math.random() < 0.6 && len > 14) {
        const k = this.barrierKind(), z = z0 - 4 - PM.rand(4, len - 6);
        this.addBarrier(M, z, k);
      }
      return len + 6;
    }
    t_train2(z0, d, speed) {
      const F = PM.randi(0, 2), [a, b] = this.otherLanes(F);
      const na = PM.randi(1, 3), nb = PM.randi(1, 3), sa = 4 + PM.rand(0, 6), sb = 4 + PM.rand(0, 10);
      this.addTrain(a, z0 - sa, na);
      this.addTrain(b, z0 - sb, nb);
      const end = Math.max(sa + trainLen(na), sb + trainLen(nb));
      const g = Math.max(14, speed * 0.62);
      let s = 9, k = 0;
      while (s < end - 6 && k < 3) {
        if (d > 0.15 && Math.random() < 0.35 + d * 0.4) { const kind = this.barrierKind(); this.addBarrier(F, z0 - s, kind); this.barrierPoops(F, z0 - s, kind); }
        else this.poopLine(F, z0 - s + 3, 3);
        s += g; k++;
      }
      return end + 2;
    }
    t_roof(z0, d) {
      const A = PM.randi(0, 2), [B, Cl] = this.otherLanes(A).sort(() => Math.random() - 0.5);
      const nA = PM.randi(3, 4), sA = 4 + C.RAMP, endA = sA + trainLen(nA);
      this.addRamp(A, z0 - 4);
      this.addTrain(A, z0 - sA, nA);
      // poop trail up the ramp and along the roof
      this.beginLine(9);
      for (let i = 0; i < 4; i++) { const s = 5 + i * 2.2, h = (C.ROOF * (s - 4)) / C.RAMP; this.addPoop(PM.laneX(A), h + 1.0, z0 - s); }
      for (let s = sA + 2; s < endA - 1; s += 2.5) this.addPoop(PM.laneX(A), C.ROOF + 1.0, z0 - s);
      this.maybeBer(A, z0 - sA - trainLen(nA) * 0.55, C.ROOF);
      const nB = PM.randi(2, 3), sB = sA + PM.rand(0, 6);
      this.addTrain(B, z0 - sB, nB);
      let end = Math.max(endA, sB + trainLen(nB));
      if (d > 0.35 && Math.random() < 0.75) {
        const nC = PM.randi(1, 3), sC = sA + 16 + PM.rand(0, 10);
        this.addTrain(Cl, z0 - sC, nC);
        end = Math.max(end, sC + trainLen(nC));
      } else {
        const kind = this.barrierKind(); this.addBarrier(Cl, z0 - sA - 6, kind);
      }
      return end + 2;
    }
    t_moving(z0, d, speed, pz) {
      const n = PM.randi(1, d > 0.5 ? 3 : 2), len = trainLen(n), v = 9 + d * 7;
      const D = pz - z0, meetZ = pz - (speed * D) / (speed + v);
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
      for (const L of lanes) {
        if (!this.laneClear(L, meetZ + 25, z0 - len - 2, false)) continue;
        const escape = this.otherLanes(L).filter((o) => this.laneClear(o, meetZ + 25, z0 - len, true));
        if (!escape.length) continue;
        this.addTrain(L, z0, n, true, v);
        this.recs.push({ lane: L, near: meetZ + 25, far: z0, train: true });
        const E = PM.pick(escape);
        this.poopLine(E, z0 + 4, 6);
        return len + 4;
      }
      return this.t_train1(z0, d);
    }
    t_zigzag(z0, d, speed) {
      const g = Math.max(13, speed * 0.6), rows = d > 0.5 ? 4 : 3;
      let F = PM.randi(0, 2);
      for (let r = 0; r < rows; r++) {
        const z = z0 - 6 - r * g;
        for (const l of this.otherLanes(F)) this.addBarrier(l, z, this.barrierKind());
        this.poopLine(F, z + 3, 3);
        const moves = [F - 1, F + 1].filter((x) => x >= 0 && x <= 2);
        F = PM.pick(moves);
      }
      return 6 + (rows - 1) * g + 4;
    }

    // ---------------------------------------------------------------- sky poops during Fart Flight
    startSky(pz) { this.sky = { cursor: pz - 26, lane: PM.randi(0, 2), n: 0 }; }
    stopSky() { this.sky = null; }
    fillSky(pz, speed, remaining) {
      if (!this.sky) return;
      const limit = pz - Math.min(130, speed * Math.max(0, remaining - 0.9));
      while (this.sky.cursor > limit) {
        if (this.sky.n % 9 === 0) this.beginLine(9);
        this.addPoop(PM.laneX(this.sky.lane), C.FLY_H + 0.75, this.sky.cursor);
        this.sky.cursor -= 2.3; this.sky.n++;
        if (this.sky.n % 9 === 0 && Math.random() < 0.7) { this.sky.lane = PM.clamp(this.sky.lane + PM.pick([-1, 1]), 0, 2); this.sky.cursor -= 4; }
      }
    }

    // ---------------------------------------------------------------- queries
    groundAt(x, z) {
      let h = 0;
      for (const o of this.obstacles) {
        if (o.type !== 'train' && o.type !== 'ramp') continue;
        if (z > o.zf + 0.05 || z < o.zb - 0.05 || Math.abs(x - o.x) > 1.05) continue;
        const top = o.type === 'train' ? C.ROOF : (C.ROOF * PM.clamp(o.zf - z, 0, C.RAMP)) / C.RAMP;
        if (top > h) h = top;
      }
      return h;
    }

    // ---------------------------------------------------------------- per-frame
    update(dt, game) {
      this.time += dt;
      const p = game.player, pz = p.z;
      // obstacles: move trains, honk, despawn
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        if (o.moving && game.state === 'run') {
          const dz = o.v * dt;
          o.zf += dz; o.zb += dz;
          for (const m of o.meshes) m.position.z += dz;
          if (!o.honked && o.zf > pz - 95) { o.honked = true; this.factories.honk(); }
        }
        if (o.zb > pz + 14) {
          for (const m of o.meshes) m.visible = false;
          this.obstacles.splice(i, 1);
        }
      }
      // poops
      this._updateSet(this.poopSet, dt, game);
      this._updateSet(this.tpSet, dt, game);
      const t = this.time;
      // bers
      for (let k = this.bers.length - 1; k >= 0; k--) {
        const b = this.bers[k];
        if (b.z > pz + 6) { b.mesh.visible = false; this.bers.splice(k, 1); continue; }
        const u = b.mesh.userData;
        u.fruit.rotation.y += dt * 2.2; u.fruit.position.y = Math.sin(t * 3 + b.z) * 0.12;
        u.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
        if (Math.abs(b.z - pz) < 1.1 && Math.abs(b.x - p.x) < 1.1 && b.y > p.y - 0.6 && b.y < p.y + p.height + 0.6 && game.canCollect) {
          b.mesh.visible = false; this.bers.splice(k, 1);
          game.onBer(b);
        }
      }
    }
    _updateSet(set, dt, game) {
      const p = game.player, pz = p.z, t = this.time, m = this._m, magnet = game.power.magnet > 0, tp = set.kind === 'tp';
      const tx = p.x, ty = p.y + 0.9, tz = pz;
      let n = 0;
      for (let k = set.active.length - 1; k >= 0; k--) {
        const i = set.active[k], s = set.slots[i];
        if (s.z > pz + 6) { this._kill(set, k, i); continue; }
        if (magnet && !s.mag && s.z < pz + 1 && s.z > pz - 24) s.mag = true;
        if (s.mag) {
          const dx = tx - s.x, dy = ty - s.y, dz = tz - s.z, dist = Math.hypot(dx, dy, dz) || 1;
          const sp = Math.min(dist / dt, 26 + game.speed);
          s.x += (dx / dist) * sp * dt; s.y += (dy / dist) * sp * dt; s.z += (dz / dist) * sp * dt;
        }
        if (Math.abs(s.z - pz) < 0.9 && Math.abs(s.x - p.x) < 0.95 && s.y > p.y - 0.4 && s.y < p.y + p.height + 0.5 && game.canCollect) {
          this._kill(set, k, i);
          if (tp) game.onTP(s); else game.onPoop(s);
          continue;
        }
        if (s.z < pz - 170) continue; // too far to see: skip drawing
        if (tp && s.z < pz - 2 && s.z > pz - 70 && Math.random() < dt * 4) game.stars.emit(this._v.set(s.x + PM.rand(-0.4, 0.4), s.y + PM.rand(-0.3, 0.4), s.z), this._v2.set(0, 0.8, 0), { life: 0.5, s0: 0.28, s1: 0.05, alpha: 1, color: 0xdff6ff, drag: 1 });
        if (tp) { this._e.set(0.25, t * 2.6 + s.ph, 0); this._v.set(s.x, s.y - 0.05 + Math.sin(t * 4 + s.ph) * 0.1, s.z); }
        else { this._e.set(0, Math.sin(t * 3 + s.ph) * 0.6, Math.sin(t * 2 + s.ph) * 0.08); this._v.set(s.x, s.y - 0.42 + Math.sin(t * 4 + s.ph) * 0.07, s.z); }
        this._q.setFromEuler(this._e);
        m.compose(this._v, this._q, tp ? this._tpS : this._s);
        set.mesh.setMatrixAt(n++, m);
      }
      set.mesh.count = n;
      set.mesh.instanceMatrix.needsUpdate = true;
    }
    _kill(set, k, i) {
      set.slots[i].on = false;
      set.active.splice(k, 1);
      set.free.push(i);
    }
  }
  PM.Spawner = Spawner;
})();
