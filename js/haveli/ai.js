/* Munawwar's Haveli — Munawwar's brain: patrol, hear, see, chase, search hiding spots, sniff poop, slip, swing the bat. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, PI = Math.PI;
  const H = (PM.haveli = PM.haveli || {});
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const DIFF = {
    easy: { walk: 1.25, run: 3.0, view: 9, hear: 0.7, catchR: 1.7 },
    normal: { walk: 1.5, run: 3.55, view: 12, hear: 1.0, catchR: 1.85 },
    hard: { walk: 1.8, run: 4.05, view: 15, hear: 1.3, catchR: 2.0 },
  };
  H.DIFF = DIFF;

  const _nb = [];
  /** can he walk straight from a to b on one level (no walls, rails, closed doors, furniture cells)? */
  function walkable(ax, az, bx, bz, y) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), n = Math.ceil(len / 0.2);
    const l = H.levelOf(y + 0.3);
    for (let i = 1; i <= n; i++) {
      const x = ax + (dx * i) / n, z = az + (dz * i) / n;
      if (!H.nodes.get(H.nid(l, Math.floor(x), Math.floor(z)))) return false;
      H.nearBlockers(x, z, y + 0.3, y + 1.2, _nb);
      for (const b of _nb) if (!b.low && x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) return false;
    }
    return true;
  }

  class Munawwar {
    constructor(rig, gm) {
      this.rig = rig; this.gm = gm;
      this.pos = V(); this.yaw = 0; this.speed = 0; this.ph = 0;
      this.state = 'patrol'; this.stT = 0; this.path = null; this.pi = 0; this.target = null;
      this.alert = 0; this.lastSeen = null; this.lostT = 0; this.seeT = 0; this.repath = 0;
      this.stepAcc = 0; this.humT = 4; this.lineT = 12; this.stuckT = 0; this.lastP = V();
      this.lockedOpened = []; this.sawHide = false; this.rage = false; this.diff = DIFF.normal;
      this.P = PM.newPose();
    }
    spawn(p) { this.pos.copy(p); this.state = 'patrol'; this.path = null; this.alert = 0; this.stT = 0; this.lastSeen = null; this.sawHide = false; this.rig.root.position.copy(p); }
    setState(s) { if (this.state !== s) { this.state = s; this.stT = 0; } }
    speak(kind, force) {
      const gm = this.gm, d = this.pos.distanceTo(gm.player.pos), now = this.clock || 0;
      if (!force && d > 16) return;
      // never cut himself off: a new line waits until the current one has finished (urgent ones may interrupt a
      // different kind of line, never the same kind), and each kind has a cool-down so noises don't spam "Kaun hai?!"
      if (now < (this.talkEnd || 0) && (!force || kind === this.talkKind)) return;
      const cd = this.kindCd || (this.kindCd = {});
      if (now < (cd[kind] || 0)) return;
      const all = H.LINES[kind], voiced = all.filter((l) => H.sound.hasClip(l.id)); // prefer lines with a recorded AI voice
      let pool = voiced.length ? voiced : all; if (pool.length > 1) pool = pool.filter((l) => l !== this.lastLine);
      const line = pick(pool);
      gm.subtitle(line[0]);
      const dur = H.sound.say(line, 1, { who: 'mun', pos: this.rig.j.head }) || Math.max(1.6, line[0].length * 0.065);
      this.talkEnd = now + dur + 0.4; this.talkKind = kind; this.lastLine = line;
      cd[kind] = now + dur + ({ hear: 10, idle: 2, lost: 8, sniff: 6, slip: 3, tv: 6 }[kind] ?? 1.5);
      this.lineT = dur + 14 + Math.random() * 18;
    }
    goTo(p) {
      const a = H.nodeAt(this.pos.x, this.pos.y, this.pos.z), b = H.nodeAt(p.x, p.y, p.z);
      this.path = H.path(a, b); this.pi = 1; this.target = p.clone();
      return !!this.path;
    }
    // ------------------------------------------------------------ senses
    canSee(pl) {
      if (pl.hidden || this.gm.frozen) return false;
      const dy = Math.abs(pl.pos.y - this.pos.y); if (dy > 1.4) return false;
      const dx = pl.pos.x - this.pos.x, dz = pl.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      const lit = this.gm.lightAt(pl.pos);
      let range = this.diff.view * (0.45 + 0.75 * lit);
      if (pl.crouching) range *= 0.62;
      if (pl.torchOn) range = Math.max(range, this.diff.view * 1.4);
      if (d > range) return false;
      const ang = Math.abs(angDiff(Math.atan2(-dx, -dz), this.yaw));
      if (d > 1.8 && ang > 1.15) return false;
      const y = Math.max(this.pos.y, pl.pos.y);
      return H.sight(this.pos.x, this.pos.z, pl.pos.x, pl.pos.z, y + (pl.crouching ? 0.7 : 1.1), y + 1.45);
    }
    hear(p, r) {
      if (this.gm.practice || this.state === 'chase' || this.state === 'swing' || this.state === 'slip' || this.state === 'pull') return;
      let d = this.pos.distanceTo(p); if (Math.abs(p.y - this.pos.y) > 1.5) d *= 1.8;
      if (d > r * this.diff.hear) return;
      if (this.state !== 'investigate' || Math.random() < 0.5) this.speak('hear');
      if (this.goTo(p)) { this.setState('investigate'); this.invPos = p.clone(); }
    }
    // ------------------------------------------------------------ brain
    update(dt) {
      const gm = this.gm, pl = gm.player, d = this.diff;
      this.stT += dt; this.repath -= dt; this.lineT -= dt; this.humT -= dt; this.clock = (this.clock || 0) + dt;
      const seen = this.canSee(pl);
      if (seen) { this.seeT += dt; this.lastSeen = pl.pos.clone(); this.lostT = 0; } else this.seeT = 0;
      const dist = this.pos.distanceTo(pl.pos);
      // build up suspicion before a chase (instant when very close)
      if (seen && this.state !== 'chase' && this.state !== 'swing' && this.state !== 'slip') {
        this.alert += dt * (0.9 + 4 / Math.max(1, dist));
        if (this.alert >= 1 || dist < 1.6) { this.startChase(); }
      } else this.alert = Math.max(0, this.alert - dt * 0.35);
      if (this.rage && this.state !== 'chase' && this.state !== 'swing' && this.state !== 'slip' && this.repath <= 0) { this.goTo(pl.pos); this.setState('investigate'); this.invPos = pl.pos.clone(); this.repath = 2.5; }
      let want = 0;
      switch (this.state) {
        case 'patrol': {
          want = d.walk;
          if (!this.path || this.pi >= this.path.length) {
            if (this.stT > 0.5) { this.setState('look'); this.lookDur = 2 + Math.random() * 3; }
          }
          if (this.humT <= 0) { this.humT = 6 + Math.random() * 6; H.sound.play('m-hum', this.rig.j.head); }
          if (this.lineT <= 0) this.speak('idle');
          this.sniffCheck();
          break;
        }
        case 'look': {
          if (this.stT > (this.lookDur || 3)) this.patrolNext();
          this.sniffCheck();
          break;
        }
        case 'investigate': {
          want = this.rage ? d.run * 0.9 : d.walk * 1.45;
          if (!this.path || this.pi >= this.path.length) { this.setState('look'); this.lookDur = 3 + Math.random() * 2; if (Math.random() < 0.4) this.checkHides(this.invPos || this.pos, 3.5, 0.25); }
          break;
        }
        case 'chase': {
          want = d.run * (this.rage ? 1.12 : 1);
          if (!seen) this.lostT += dt;
          if (this.repath <= 0) { this.repath = seen ? 0.35 : 0.8; this.goTo(seen ? pl.pos : this.lastSeen || pl.pos); }
          if (seen && walkable(this.pos.x, this.pos.z, pl.pos.x, pl.pos.z, this.pos.y) && Math.abs(pl.pos.y - this.pos.y) < 0.5) { this.path = null; this.direct = pl.pos; } else this.direct = null;
          if (dist < 1.35 && Math.abs(pl.pos.y - this.pos.y) < 0.8 && !pl.hidden) { this.setState('swing'); H.sound.play('swing', this.rig.root.position); }
          if (pl.hidden && this.sawHide && dist < 1.8) { this.pullOut(); break; }
          if (this.lostT > 4.5) {
            this.speak('lost'); gm.chaseEnd();
            if (pl.hidden && this.sawHide) this.goTo(pl.hidden.out), this.setState('investigate'), this.invPos = pl.hidden.out.clone();
            else { this.setState('search'); this.goTo(this.lastSeen || this.pos); }
          }
          break;
        }
        case 'search': {
          want = d.walk * 1.4;
          if (!this.path || this.pi >= this.path.length) { this.setState('look'); this.lookDur = 3.5; this.checkHides(this.lastSeen || this.pos, 4, 0.4); }
          break;
        }
        case 'check': { // walking to a hiding spot to look inside
          want = d.walk * 1.5;
          if (!this.path || this.pi >= this.path.length || this.pos.distanceTo(this.checkRec.out) < 0.9) {
            this.faceTo(this.checkRec.pos);
            if (this.checkRec.ia.open === false && this.checkRec.kind === 'almirah') this.checkRec.ia.use(gm);
            if (pl.hidden === this.checkRec) { this.pullOut(); break; }
            this.setState('look'); this.lookDur = 2;
          }
          break;
        }
        case 'pull': { if (this.stT > 0.6) { gm.caught(this); this.setState('idle'); } break; }
        case 'swing': {
          const k = this.stT / 0.78;
          if (k > 0.62 && !this.hitDone) {
            this.hitDone = true;
            if (this.pos.distanceTo(pl.pos) < d.catchR && !pl.hidden && Math.abs(pl.pos.y - this.pos.y) < 0.9) { gm.caught(this); }
          }
          this.faceTo(pl.pos, dt * 4);
          if (k >= 1) { this.hitDone = false; this.setState(gm.frozen ? 'idle' : 'chase'); }
          break;
        }
        case 'toPoop': {
          want = d.walk * 1.3;
          if (!this.path || this.pi >= this.path.length) { if (this.poop && this.pos.distanceTo(this.poop.position) < 1.2) { this.setState('sniff'); this.faceTo(this.poop.position); this.speak('sniff', true); } else this.patrolNext(); }
          break;
        }
        case 'sniff': {
          if (this.stT > 3.2) { this.patrolNext(); }
          break;
        }
        case 'slip': {
          if (this.stT > 3.4) { this.alert = 0.6; this.patrolNext(); if (this.canSee(pl)) this.startChase(); }
          break;
        }
        case 'idle': break;
      }
      // ---------------- movement along the path
      this.speed = PM.damp(this.speed, want, 6, dt);
      if (this.state === 'swing' || this.state === 'sniff' || this.state === 'slip' || this.state === 'pull' || this.state === 'idle' || this.state === 'look') this.speed = PM.damp(this.speed, 0, 12, dt);
      let goal = null;
      if (this.direct && this.state === 'chase') goal = this.direct;
      else if (this.path && this.pi < this.path.length) {
        // skip waypoints we can walk to directly
        while (this.pi + 1 < this.path.length) {
          const n = this.path[this.pi + 1];
          if (n.l === H.levelOf(this.pos.y + 0.3) && Math.abs(n.h - this.pos.y) < 0.3 && walkable(this.pos.x, this.pos.z, n.x + 0.5, n.z + 0.5, this.pos.y)) this.pi++; else break;
        }
        const n = this.path[this.pi]; goal = V(n.x + 0.5, n.h, n.z + 0.5);
        if (Math.hypot(goal.x - this.pos.x, goal.z - this.pos.z) < 0.32) { this.pi++; }
      }
      if (goal && this.speed > 0.05) {
        const dx = goal.x - this.pos.x, dz = goal.z - this.pos.z, L = Math.hypot(dx, dz);
        const ty = Math.atan2(-dx, -dz);
        this.yaw += angDiff(ty, this.yaw) * Math.min(1, dt * 7);
        if (L > 0.01) {
          this.openDoorsAhead(dx / L, dz / L);
          if (!this.doorWait) {
            // fallen beams / rubble: he has to clamber over slowly (Poop Man can just jump)
            H.nearBlockers(this.pos.x, this.pos.z, this.pos.y + 0.05, this.pos.y + 1, _nb);
            const climbing = _nb.some((b) => b.low && this.pos.x > b.x0 - 0.5 && this.pos.x < b.x1 + 0.5 && this.pos.z > b.z0 - 0.5 && this.pos.z < b.z1 + 0.5);
            if (climbing && !this.climbing && this.state === 'chase') H.sound.play('m-hum', this.rig.root.position);
            this.climbing = climbing;
            const step = Math.min(L, this.speed * dt * (climbing ? 0.3 : 1));
            this.pos.x += (dx / L) * step; this.pos.z += (dz / L) * step;
            this.stepAcc += step; this.ph += step * 2.25;
          }
        }
      }
      if (this.doorWait) this.doorWait = Math.max(0, this.doorWait - dt);
      const g = H.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.2, 0.6);
      if (g !== null) this.pos.y = PM.damp(this.pos.y, g, 18, dt);
      // stuck safety
      if (this.state !== 'look' && this.state !== 'swing' && this.state !== 'sniff' && this.state !== 'slip' && this.state !== 'idle' && this.state !== 'pull' && want > 0) {
        if (this.pos.distanceTo(this.lastP) < 0.02 && !this.doorWait) { this.stuckT += dt; if (this.stuckT > 2.5) { this.stuckT = 0; this.path = null; this.repath = 0; if (this.state !== 'chase') this.patrolNext(); } } else this.stuckT = 0;
      }
      this.lastP.copy(this.pos);
      this.closeLockedBehind();
      this.slipCheck();
      // footsteps
      const stride = this.speed > 2.5 ? 0.95 : 0.8;
      if (this.stepAcc > stride) { this.stepAcc = 0; H.sound.play('m-step', this.rig.root.position); if (this.rig.kind === 'raat' && Math.random() < 0.7) H.sound.play('m-scrape', this.rig.root.position); }
      this.animate(dt);
    }
    startChase() {
      if (this.state === 'chase') return;
      this.setState('chase'); this.alert = 1; this.repath = 0; this.lostT = 0;
      this.speak(this.rage ? 'rage' : 'spot', true); this.gm.chaseStart();
    }
    patrolNext() {
      const gm = this.gm, pl = gm.player, pois = H.world.poi;
      let p;
      if (Math.random() < 0.4) { // drift toward the player's area
        const near = pois.filter((q) => q.distanceTo(pl.pos) < 9); p = near.length ? pick(near) : pick(pois);
      } else p = pick(pois);
      this.goTo(p); this.setState('patrol');
    }
    faceTo(p, k = 1) { this.yaw += angDiff(Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)), this.yaw) * Math.min(1, k); }
    pullOut() { const pl = this.gm.player; this.setState('pull'); this.speak('pulled', true); if (pl.hidden && pl.hidden.kind === 'almirah' && !pl.hidden.ia.open) pl.hidden.ia.use(this.gm); }
    /** maybe walk over and look into a hiding place near p */
    checkHides(p, r, chance) {
      const pl = this.gm.player;
      const list = H.world.hides.filter((h) => h.level === H.levelOf(p.y + 0.3) && h.pos.distanceTo(p) < r);
      if (!list.length) return;
      // if you're in one of them and he saw you hide, he goes straight for it
      let rec = pl.hidden && list.includes(pl.hidden) && this.sawHide ? pl.hidden : Math.random() < chance ? pick(list) : null;
      if (!rec) return;
      if (this.goTo(rec.out)) { this.checkRec = rec; this.setState('check'); }
    }
    sniffCheck() {
      if (this.gm.practice) return;
      for (const pp of this.gm.poops) {
        if (pp.userData.sniffed || pp.userData.squashed) continue;
        const d = this.pos.distanceTo(pp.position);
        if (d < 14 && Math.abs(pp.position.y - this.pos.y) < 1.5) {
          pp.userData.sniffed = true;
          if (this.goTo(pp.position)) { this.setState('toPoop'); this.poop = pp; }
          return;
        }
      }
    }
    slipCheck() {
      const gm = this.gm;
      if (this.state === 'toPoop' && this.poop && this.pos.distanceTo(this.poop.position) < 0.75) {
        this.setState('sniff'); this.faceTo(this.poop.position); this.speak('sniff', true); return;
      }
      if (this.state === 'slip' || this.state === 'sniff' || this.state === 'swing') return;
      for (const pp of gm.poops) {
        if (pp.userData.squashed || (this.state === 'toPoop' && pp === this.poop)) continue;
        if (Math.hypot(pp.position.x - this.pos.x, pp.position.z - this.pos.z) < 0.4 && Math.abs(pp.position.y - this.pos.y) < 0.5 && this.speed > 0.6) {
          pp.userData.squashed = true; gm.squashPoop(pp);
          if (Math.random() < 0.8) { const wasChasing = this.state === 'chase'; this.setState('slip'); H.sound.play('slip', this.rig.root.position); this.speak('slip', true); if (wasChasing) gm.chaseEnd(); }
          return;
        }
      }
    }
    /** open closed doors that are in his way */
    openDoorsAhead(fx, fz) {
      for (const d of H.world.doors) {
        if (d.open || (d.t === 'boarded' && d.locked) || d.t === 'front') continue;
        const c = d.center;
        if (Math.abs(c.y - 1 - this.pos.y) > 1.2) continue;
        const dx = c.x - this.pos.x, dz = c.z - this.pos.z, dd = Math.hypot(dx, dz);
        if (dd < 1.05 && (dx * fx + dz * fz) / dd > 0.2) {
          H.setDoor(d, true, this.gm, { swing: 1.75 });
          this.doorWait = 0.45;
          if (d.locked) this.lockedOpened.push(d);
        }
      }
    }
    closeLockedBehind() {
      for (let i = this.lockedOpened.length - 1; i >= 0; i--) {
        const d = this.lockedOpened[i];
        if (this.pos.distanceTo(d.center) > 2.6 && this.gm.player.pos.distanceTo(d.center) > 1.2) { H.setDoor(d, false, this.gm); this.lockedOpened.splice(i, 1); }
      }
    }
    // ------------------------------------------------------------ body animation
    animate(dt) {
      const rig = this.rig, P = this.P, M = H.mposes;
      P.j = {}; P.by = 0; P.bz = 0; P.wrist = undefined;
      const t = performance.now() / 1000;
      switch (this.state) {
        case 'swing': M.swing(P, rig, Math.min(1, this.stT / 0.78)); break;
        case 'sniff': M.sniff(P, rig, this.stT); break;
        case 'slip': M.slip(P, rig, Math.min(1, this.stT / 1.2), t); break;
        case 'look': case 'idle': M.look(P, rig, t); break;
        case 'pull': M.swing(P, rig, Math.min(0.5, this.stT)); break;
        default:
          if (this.speed > 2.4) M.chase(P, rig, this.ph * PI);
          else if (this.speed > 0.15) M.walk(P, rig, this.ph * PI, 0.4 + this.speed * 0.2);
          else M.look(P, rig, t);
      }
      H.applyM(rig, P, 14, dt);
      PM.liveliness(rig, dt, 0);
      rig.root.position.copy(this.pos);
      rig.root.rotation.y = this.yaw + PI; // models face +z; yaw 0 = looking toward -z
      const glow = rig.kind === 'raat' ? 0.9 : this.state === 'chase' || this.state === 'swing' ? 0.55 : 0;
      if (rig.photoHead) { const e = rig.photoHead.userData; e.g = PM.damp(e.g || 0, glow, 4, dt); e.glow(e.g); }
    }
  }
  H.Munawwar = Munawwar;
})();
