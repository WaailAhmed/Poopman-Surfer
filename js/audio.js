/* Poopman Surfer — audio: the "poop poop poop" song loop (with a synced beat), the ber voice line and
   procedurally synthesised sound effects (farts, splashes, whistles, horns...). */
(function () {
  'use strict';
  const PM = (window.PM = window.PM || {});

  // Measured from the recording (tools/analyze-song.html): 122.45 BPM, eighth = 0.245 s,
  // bar 1 starts at 0.847 s. We loop 5 bars starting one beat early so the "poop poop" pickup is kept.
  const EIGHTH = 0.245;
  const LOOP = 40 * EIGHTH;          // 5 bars = 9.8 s
  const SONG_OFFSET = 0.357;         // where each loop starts inside the file
  const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CS2 = NOTE(37), CS3 = NOTE(49), GS1 = NOTE(32);
  const PLOP_SCALE = [61, 64, 66, 68, 71, 73, 76, 78, 80, 83, 85, 88]; // C# minor pentatonic, matches the song

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function b64ToArrayBuffer(dataUri) {
    const bin = atob(dataUri.split(',')[1]);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8.buffer;
  }

  class AudioEngine {
    constructor() {
      this.ctx = null;
      const saved = JSON.parse(localStorage.getItem('pm-audio') || '{}');
      this.opts = Object.assign({ music: true, beat: true, sfx: true }, saved);
      this.musicPlaying = false;
      this.sources = [];
    }
    save() { localStorage.setItem('pm-audio', JSON.stringify(this.opts)); }

    unlock() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createDynamicsCompressor();
      this.master.threshold.value = -10; this.master.ratio.value = 4;
      this.master.connect(ctx.destination);
      this.musicGain = ctx.createGain(); this.musicGain.gain.value = this.opts.music ? 0.85 : 0; this.musicGain.connect(this.master);
      this.duck = ctx.createGain(); this.duck.connect(this.musicGain);
      this.vocalGain = ctx.createGain(); this.vocalGain.gain.value = 1.0; this.vocalGain.connect(this.duck);
      this.beatGain = ctx.createGain(); this.beatGain.gain.value = this.opts.beat ? 0.3 : 0; this.beatGain.connect(this.duck);
      this.sfx = ctx.createGain(); this.sfx.gain.value = this.opts.sfx ? 0.9 : 0; this.sfx.connect(this.master);
      // shared noise buffer
      const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3); }
      this.drive = curve;
      const A = window.PM_AUDIO || {};
      // works with both the promise and the old callback form of decodeAudioData (older Safari)
      const decode = (uri) => new Promise((res, rej) => { const p = ctx.decodeAudioData(b64ToArrayBuffer(uri), res, rej); if (p && p.then) p.then(res, rej); });
      const songReady = (b) => { this.songBuf = b; if (this.wantMusic) this.startMusic(); };
      // the song ships as tiny Ogg/Opus; browsers that can't decode it (older iPhones) fetch a WAV copy instead
      const wavSong = () => (window.PM_AUDIO_FALLBACK ? Promise.resolve() : loadScript('js/audio-song-fallback.js'))
        .then(() => decode(window.PM_AUDIO_FALLBACK.song)).then(songReady).catch((e) => console.warn('song fallback failed', e));
      if (A.song && !/[?&]wavsong(&|$)/.test(location.search)) decode(A.song).then(songReady).catch(wavSong); else wavSong();
      if (A.ber) decode(A.ber).then((b) => (this.berBuf = b)).catch((e) => console.warn('ber decode failed', e));
      if (A.chase) decode(A.chase).then((b) => (this.chaseBuf = b)).catch((e) => console.warn('chase decode failed', e));
      // iPhones only allow speech that was first started from a tap: prime it silently now
      if (window.speechSynthesis && !this.speechPrimed) {
        this.speechPrimed = true;
        try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* no speech */ }
      }
    }

    setOpt(key, on) {
      this.opts[key] = on; this.save();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (key === 'music') this.musicGain.gain.setTargetAtTime(on ? 0.85 : 0, now, 0.05);
      if (key === 'beat') this.beatGain.gain.setTargetAtTime(on ? 0.3 : 0, now, 0.05);
      if (key === 'sfx') this.sfx.gain.setTargetAtTime(on ? 0.9 : 0, now, 0.05);
    }

    // ---------------- music ----------------
    startMusic() {
      this.wantMusic = true;
      if (!this.ctx || this.musicPlaying || !this.songBuf) return;
      this.musicPlaying = true;
      this.t0 = this.ctx.currentTime + 0.1;
      this.nextVocal = this.t0;
      this.step = 0;
      this.timer = setInterval(() => this._schedule(), 30);
      this._schedule();
    }
    stopMusic() {
      this.wantMusic = false;
      if (!this.musicPlaying) return;
      this.musicPlaying = false;
      clearInterval(this.timer);
      const now = this.ctx.currentTime;
      for (const s of this.sources) { try { s.stop(now + 0.05); } catch (e) { /* already stopped */ } }
      this.sources = [];
    }
    restartMusic() { if (this.musicPlaying) { this.stopMusic(); this.startMusic(); } }
    _schedule() {
      const now = this.ctx.currentTime, ahead = now + 0.3;
      if (this.nextVocal < now - LOOP) this.nextVocal += Math.floor((now - this.nextVocal) / LOOP) * LOOP;
      while (this.nextVocal < ahead) { this._vocal(this.nextVocal, now); this.nextVocal += LOOP; }
      if (this.t0 + this.step * EIGHTH < now - 0.1) this.step = Math.ceil((now - this.t0) / EIGHTH);
      while (this.t0 + this.step * EIGHTH < ahead) { this._beat(this.step, this.t0 + this.step * EIGHTH); this.step++; }
      this.sources = this.sources.filter((s) => s._end > now);
    }
    _vocal(t, now) {
      const ctx = this.ctx, buf = this.songBuf;
      let offset = SONG_OFFSET, start = t;
      if (t < now) { offset += now - t; start = now; }
      const dur = Math.min(buf.duration - offset, LOOP + 0.45 - (offset - SONG_OFFSET));
      if (dur <= 0.05) return;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const g = ctx.createGain(); src.connect(g); g.connect(this.vocalGain);
      g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(1, start + 0.015);
      g.gain.setValueAtTime(1, start + dur - 0.3); g.gain.linearRampToValueAtTime(0, start + dur);
      src.start(start, offset, dur);
      src._end = start + dur;
      this.sources.push(src);
    }
    _beat(n, t) {
      const pos = (((n - 2) % 8) + 8) % 8;
      const bar = Math.floor((n - 2) / 8);
      if (pos === 0 || pos === 4) this._kick(t, 1);
      if (pos === 3) this._kick(t, 0.45);
      if (pos === 2 || pos === 6) this._snare(t);
      this._hat(t, pos % 2 ? 0.16 : 0.09);
      if (pos === 0 || pos === 4) this._tuba(t, CS2, 0.2, 1);
      if (pos === 2 || pos === 6) this._tuba(t, CS3, 0.09, 0.45);
      if (pos === 7 && bar % 2 === 1) this._tuba(t, GS1, 0.12, 0.7);
    }
    _env(g, t, peak, attack, decay) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    }
    _kick(t, v) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      this._env(g, t, 0.9 * v, 0.004, 0.24);
      o.connect(g); g.connect(this.beatGain); o.start(t); o.stop(t + 0.3);
    }
    _noise(t, dur, type, freq, q, peak, decay, dest) {
      const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noiseBuf;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7;
      const g = c.createGain(); this._env(g, t, peak, 0.003, decay);
      n.connect(f); f.connect(g); g.connect(dest || this.sfx);
      n.start(t, Math.random() * 0.5); n.stop(t + dur);
      return { n, f, g };
    }
    _snare(t) {
      this._noise(t, 0.2, 'highpass', 1400, 0.7, 0.45, 0.14, this.beatGain);
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 190;
      this._env(g, t, 0.3, 0.002, 0.08); o.connect(g); g.connect(this.beatGain); o.start(t); o.stop(t + 0.12);
    }
    _hat(t, v) { this._noise(t, 0.06, 'highpass', 7500, 0.7, v, 0.035, this.beatGain); }
    _tuba(t, f, len, v) {
      const c = this.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      o1.type = 'sawtooth'; o2.type = 'square';
      o1.frequency.setValueAtTime(f * 0.96, t); o1.frequency.linearRampToValueAtTime(f, t + 0.03);
      o2.frequency.setValueAtTime(f * 0.5, t);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(260, t + len); lp.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * v, t + 0.012);
      g.gain.setValueAtTime(0.5 * v, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.08);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.beatGain);
      o1.start(t); o2.start(t); o1.stop(t + len + 0.1); o2.stop(t + len + 0.1);
    }
    duckMusic(seconds) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime, g = this.duck.gain;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0.25, now + 0.08);
      g.setValueAtTime(0.25, now + seconds); g.linearRampToValueAtTime(1, now + seconds + 0.4);
    }
    setMusicLevel(v, time = 0.4) { if (this.ctx) this.vocalGain.gain.setTargetAtTime(v, this.ctx.currentTime, time); }

    // ---------------- sound effects ----------------
    get ok() { return this.ctx && this.ctx.state === 'running'; }

    plop(streak) {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime, f = NOTE(PLOP_SCALE[Math.min(streak, PLOP_SCALE.length - 1)]);
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      this._env(g, t, 0.22, 0.004, 0.16);
      o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.2);
      const o2 = c.createOscillator(), g2 = c.createGain();
      o2.frequency.setValueAtTime(380, t); o2.frequency.exponentialRampToValueAtTime(140, t + 0.07);
      this._env(g2, t, 0.18, 0.002, 0.07); o2.connect(g2); g2.connect(this.sfx); o2.start(t); o2.stop(t + 0.1);
    }
    jump() {
      if (!this.ok) return;
      const t = this.ctx.currentTime, n = this._noise(t, 0.25, 'bandpass', 500, 1.5, 0.22, 0.2);
      n.f.frequency.setValueAtTime(400, t); n.f.frequency.exponentialRampToValueAtTime(2200, t + 0.18);
    }
    land() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.08);
      this._env(g, t, 0.25, 0.003, 0.09); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.12);
    }
    /** A single comedic fart. size 0.5..1.5 */
    toot(size = 1) {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime, dur = 0.22 + 0.25 * size + Math.random() * 0.1;
      const o = c.createOscillator(); o.type = 'sawtooth';
      const f0 = 95 + Math.random() * 40;
      o.frequency.setValueAtTime(f0 * 1.15, t);
      o.frequency.linearRampToValueAtTime(f0, t + 0.05);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + dur);
      const flut = c.createOscillator(); flut.type = 'square'; flut.frequency.setValueAtTime(26 + Math.random() * 10, t);
      flut.frequency.linearRampToValueAtTime(14, t + dur);
      const fg = c.createGain(); fg.gain.value = 0.45; flut.connect(fg);
      const am = c.createGain(); am.gain.value = 0.55; fg.connect(am.gain);
      const ws = c.createWaveShaper(); ws.curve = this.drive;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.Q.value = 5;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42 * Math.min(1.2, size), t + 0.02);
      g.gain.setValueAtTime(0.42 * Math.min(1.2, size), t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(am); am.connect(ws); ws.connect(lp); lp.connect(g); g.connect(this.sfx);
      o.start(t); flut.start(t); o.stop(t + dur + 0.05); flut.stop(t + dur + 0.05);
      this._noise(t, dur, 'bandpass', 300, 1.5, 0.12 * size, dur * 0.9);
    }
    /** Continuous fart "engine" used for Fart Flight. */
    fartEngine(on) {
      if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime;
      if (on && !this.fe) {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 72;
        const l1 = c.createOscillator(); l1.frequency.value = 3.1; const lg1 = c.createGain(); lg1.gain.value = 16; l1.connect(lg1); lg1.connect(o.frequency);
        const l2 = c.createOscillator(); l2.frequency.value = 0.63; const lg2 = c.createGain(); lg2.gain.value = 11; l2.connect(lg2); lg2.connect(o.frequency);
        const fl = c.createOscillator(); fl.type = 'square'; fl.frequency.value = 21;
        const l3 = c.createOscillator(); l3.frequency.value = 0.9; const lg3 = c.createGain(); lg3.gain.value = 7; l3.connect(lg3); lg3.connect(fl.frequency);
        const fg = c.createGain(); fg.gain.value = 0.42; fl.connect(fg);
        const am = c.createGain(); am.gain.value = 0.58; fg.connect(am.gain);
        const ws = c.createWaveShaper(); ws.curve = this.drive;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 560; lp.Q.value = 4;
        const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 240; bp.Q.value = 1.1;
        const ng = c.createGain(); ng.gain.value = 0.5;
        const out = c.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(0.3, t + 0.25);
        o.connect(am); n.connect(bp); bp.connect(ng); ng.connect(am); am.connect(ws); ws.connect(lp); lp.connect(out); out.connect(this.sfx);
        const nodes = [o, l1, l2, fl, l3, n];
        nodes.forEach((x) => x.start(t));
        this.fe = { nodes, out };
      } else if (!on && this.fe) {
        const fe = this.fe; this.fe = null;
        fe.out.gain.cancelScheduledValues(t); fe.out.gain.setValueAtTime(fe.out.gain.value, t);
        fe.out.gain.linearRampToValueAtTime(0.0001, t + 0.35);
        fe.nodes.forEach((x) => x.stop(t + 0.4));
      }
    }
    splash() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      const n = this._noise(t, 0.45, 'bandpass', 1500, 1.2, 0.42, 0.38);
      n.f.frequency.setValueAtTime(1800, t); n.f.frequency.exponentialRampToValueAtTime(260, t + 0.35);
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.22);
      this._env(g, t, 0.35, 0.004, 0.22); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.3);
      // wet blips
      for (let i = 0; i < 3; i++) {
        const tt = t + 0.05 + i * 0.06, b = c.createOscillator(), bg = c.createGain();
        b.frequency.setValueAtTime(500 + Math.random() * 500, tt); b.frequency.exponentialRampToValueAtTime(200, tt + 0.05);
        this._env(bg, tt, 0.08, 0.002, 0.05); b.connect(bg); bg.connect(this.sfx); b.start(tt); b.stop(tt + 0.08);
      }
    }
    whistle(long) {
      if (!this.ok) return;
      const c = this.ctx, t0 = c.currentTime;
      const blasts = long ? [[0, 0.2], [0.27, 0.55]] : [[0, 0.22]];
      for (const [off, len] of blasts) {
        const t = t0 + off, o = c.createOscillator(), trill = c.createOscillator(), tg = c.createGain(), g = c.createGain();
        o.frequency.value = 2850; trill.type = 'square'; trill.frequency.value = 34; tg.gain.value = 160;
        trill.connect(tg); tg.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.02);
        g.gain.setValueAtTime(0.13, t + len - 0.04); g.gain.linearRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(this.sfx); o.start(t); trill.start(t); o.stop(t + len + 0.02); trill.stop(t + len + 0.02);
        this._noise(t, len, 'bandpass', 3000, 2, 0.05, len);
      }
    }
    horn() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime, lp = c.createBiquadFilter(), g = c.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 1400;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.06);
      g.gain.setValueAtTime(0.16, t + 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      for (const f of [233, 294, 349]) {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = Math.random() * 10 - 5;
        o.connect(lp); o.start(t); o.stop(t + 1.15);
      }
      lp.connect(g); g.connect(this.sfx);
    }
    crash() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      this._noise(t, 0.6, 'lowpass', 1300, 0.8, 0.7, 0.45);
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.4);
      this._env(g, t, 0.9, 0.003, 0.45); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.5);
      for (const f of [430, 617]) {
        const m = c.createOscillator(), mg = c.createGain(); m.type = 'square'; m.frequency.value = f;
        this._env(mg, t, 0.06, 0.002, 0.3); m.connect(mg); mg.connect(this.sfx); m.start(t); m.stop(t + 0.35);
      }
    }
    bonk() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.16);
      this._env(g, t, 0.4, 0.002, 0.18); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.22);
    }
    gulp() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      for (let i = 0; i < 2; i++) {
        const tt = t + i * 0.11, o = c.createOscillator(), g = c.createGain();
        o.frequency.setValueAtTime(340, tt); o.frequency.exponentialRampToValueAtTime(120, tt + 0.09);
        this._env(g, tt, 0.3, 0.003, 0.1); o.connect(g); g.connect(this.sfx); o.start(tt); o.stop(tt + 0.12);
      }
    }
    powerUp() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      [0, 4, 7, 12].forEach((s, i) => {
        const tt = t + i * 0.06, o = c.createOscillator(), g = c.createGain(); o.type = 'square';
        o.frequency.value = NOTE(61 + s);
        this._env(g, tt, 0.07, 0.004, 0.12); o.connect(g); g.connect(this.sfx); o.start(tt); o.stop(tt + 0.16);
      });
    }
    powerDown() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      [12, 7, 3].forEach((s, i) => {
        const tt = t + i * 0.08, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle';
        o.frequency.value = NOTE(61 + s);
        this._env(g, tt, 0.12, 0.004, 0.12); o.connect(g); g.connect(this.sfx); o.start(tt); o.stop(tt + 0.16);
      });
    }
    click() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.05);
      this._env(g, t, 0.12, 0.002, 0.06); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.08);
    }
    /** toilet-paper roll: a papery "fwip" and a sparkly chime */
    tp() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      const n = this._noise(t, 0.18, 'bandpass', 3200, 1.5, 0.22, 0.14);
      n.f.frequency.setValueAtTime(5200, t); n.f.frequency.exponentialRampToValueAtTime(1600, t + 0.15);
      [[1568, 0.05], [2093, 0.11], [2637, 0.17]].forEach(([f, d]) => {
        const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
        this._env(g, t + d, 0.11, 0.004, 0.3); o.connect(g); g.connect(this.sfx); o.start(t + d); o.stop(t + d + 0.35);
      });
    }
    /** school bell (replaces the train horn in the corridor) */
    bell() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      for (let i = 0; i < 14; i++) {
        const tt = t + i * 0.055;
        for (const f of [1720, 2310, 3170]) {
          const o = c.createOscillator(), og = c.createGain();
          o.type = 'sine'; o.frequency.value = f * (1 + (i % 2) * 0.004);
          this._env(og, tt, 0.05, 0.002, 0.09); o.connect(og); og.connect(this.sfx); o.start(tt); o.stop(tt + 0.12);
        }
      }
    }
    /** cash register for the wardrobe */
    buy() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      this._noise(t, 0.08, 'highpass', 3000, 0.8, 0.2, 0.06);
      [[1046.5, 0.06], [1318.5, 0.12], [1568, 0.18], [2093, 0.24]].forEach(([f, d]) => {
        const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f;
        this._env(g, t + d, 0.16, 0.003, 0.25); o.connect(g); g.connect(this.sfx); o.start(t + d); o.stop(t + d + 0.3);
      });
    }
    /** wet squelch when a slide lands */
    squish() {
      if (!this.ok) return;
      const c = this.ctx, t = c.currentTime;
      const n = this._noise(t, 0.3, 'lowpass', 900, 3, 0.3, 0.25);
      n.f.frequency.setValueAtTime(1200, t); n.f.frequency.exponentialRampToValueAtTime(180, t + 0.25);
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(320, t + 0.08); o.frequency.exponentialRampToValueAtTime(90, t + 0.2);
      this._env(g, t, 0.3, 0.005, 0.18); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.25);
    }
    // ---------------- voice lines ----------------
    // Spoken with the player's own device voice (natural Google/Siri/Edge voices, preferring
    // Indian/Pakistani English so "Munawwar" and "ber" sound right). The recorded clip is the backup.
    _pickVoice() {
      if (!window.speechSynthesis) return null;
      const android = /android/i.test(navigator.userAgent);
      let best = null, bestScore = -1e9;
      for (const v of speechSynthesis.getVoices()) {
        const lang = (v.lang || '').replace('_', '-').toLowerCase(), name = v.name || '';
        if (!lang.startsWith('en')) continue;
        let s = 0;
        if (/natural|neural|online/i.test(name)) s += 6;
        if (/google/i.test(name)) s += 5;
        if (/enhanced|premium|siri/i.test(name)) s += 5;
        if (/samantha|daniel|rishi|veena|alex|karen|moira|tessa|fiona/i.test(name)) s += 3;
        if (android) s += 4; // Android voices come from Google's speech engine
        if (/en-(in|pk)/.test(lang)) s += 3; else if (/en-(gb|us|au)/.test(lang)) s += 1;
        if (/david|zira|mark|espeak|desktop/i.test(name)) s -= 8;
        if (/female|zira|samantha|victoria|karen|veena|moira|tessa|fiona/i.test(name)) s -= 0.5;
        else if (/male/i.test(name)) s += 0.6; // a male announcer voice suits the lines best
        if (v.localService) s += 0.5;
        if (s > bestScore) { bestScore = s; best = v; }
      }
      return bestScore >= 3 ? best : null;
    }
    _playClip(buf) {
      if (!this.ctx || !buf) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = buf; g.gain.value = 1.25; s.connect(g); g.connect(this.sfx); s.start();
      this.duckMusic(buf.duration);
    }
    _say(text, textDesi, buf) {
      if (!this.opts.sfx) return;
      const v = this._pickVoice();
      if (!v) return this._playClip(buf);
      const u = new SpeechSynthesisUtterance(/en-(in|pk)/i.test(v.lang) ? textDesi : text);
      u.voice = v; u.lang = v.lang; u.rate = 1.04; u.pitch = 1.05; u.volume = 1;
      let started = false;
      u.onstart = () => (started = true);
      u.onerror = () => { if (!started) { started = true; this._playClip(buf); } };
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      this.duckMusic(2.4);
      clearTimeout(this.speechT);
      this.speechT = setTimeout(() => { if (!started) { started = true; speechSynthesis.cancel(); this._playClip(buf); } }, 1300);
    }
    /** "The Poop Man has eaten the ber!" */
    berVoice() { this._say('The Poop Man has eaten the bear!', 'The Poop Man has eaten the bair!', this.berBuf); }
    /** "Munawwar on the chase!" - opens every run */
    chaseVoice() { this._say('Moonawwar on the chase!', 'Munawwar on the chase!', this.chaseBuf); }
  }

  PM.audio = new AudioEngine();
  if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }
})();
