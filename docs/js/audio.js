// Every sound is made here with the Web Audio API. Nothing plays until the first tap.
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
const hz = n => { const m = /^([A-G](?:#|b)?)(\d)$/.exec(n); return 440 * Math.pow(2, (NOTE[m[1]] - 9) / 12 + (+m[2] - 4)); };

// A slow music-box waltz: 16 bars of three beats.
const BEAT = 60 / 92;
const MELODY = `A4 1.5,F4 .5,A4 1|D5 2,C5 1|Bb4 1.5,G4 .5,Bb4 1|D5 3|C5 1,Bb4 1,G4 1|E4 2,G4 1|A4 2,C5 1|C#5 2,E4 1
|F4 1,A4 1,D5 1|F5 2,D5 1|Bb4 1,D5 1,G4 1|E5 2,C5 1|A4 1.5,C5 .5,F5 1|D5 1,Bb4 1,F4 1|E4 1,G4 1,C#5 1|D5 3`
  .split('|').map(b => b.trim().split(',').map(s => { const [n, l] = s.split(' '); return [hz(n), +l]; }));
const CHORDS = `D3 F3 A3|D3 F3 A3|G2 Bb3 D4|G2 Bb3 D4|C3 G3 Bb3|C3 E3 Bb3|F2 A3 C4|A2 G3 C#4|D3 F3 A3|Bb2 F3 D4|G2 Bb3 D4|C3 G3 Bb3|F2 A3 C4|Bb2 F3 D4|A2 G3 C#4|D3 F3 A3`
  .split('|').map(c => c.split(' ').map(hz));

class Sound {
  constructor() { this.ctx = null; this.music = true; this.sound = true; this.wanted = false; this.crunch = 0; }

  // Call from a tap.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const out = this.ctx.createDynamicsCompressor();
      out.connect(this.ctx.destination);
      this.fx = this.ctx.createGain(); this.fx.gain.value = 0.5; this.fx.connect(out);
      this.tune = this.ctx.createGain(); this.tune.gain.value = 0; this.tune.connect(out);
      this.setMusic(this.music);
      this.bar = 0;
      this.nextBar = this.ctx.currentTime + 0.3;
      setInterval(() => this.schedule(), 250);
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  sleep() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }

  setMusic(on) {
    this.music = on;
    if (this.ctx) this.tune.gain.setTargetAtTime(on ? (this.low ? 0.09 : 0.2) : 0, this.ctx.currentTime, 0.25);
  }
  duck(low) { this.low = low; this.setMusic(this.music); }
  setSound(on) { this.sound = on; }

  schedule() {
    const c = this.ctx;
    if (c.state !== 'running') return;
    if (this.nextBar < c.currentTime) this.nextBar = c.currentTime + 0.1;
    while (this.nextBar < c.currentTime + 1) {
      if (this.music) this.playBar(this.bar, this.nextBar);
      this.bar = (this.bar + 1) % (MELODY.length * 2);
      this.nextBar += BEAT * 3;
    }
  }
  playBar(bar, t) {
    const i = bar % MELODY.length, second = bar >= MELODY.length, [root, a, b] = CHORDS[i];
    this.tone(this.tune, 'triangle', root, t, BEAT * 2.4, 0.42, 0.02);
    for (const beat of [1, 2]) for (const f of [a, b]) this.tone(this.tune, 'sine', f, t + BEAT * beat, BEAT * 0.9, 0.16, 0.03);
    let at = t;
    for (const [f, len] of MELODY[i]) {
      const up = second && i % 4 === 3 ? 2 : 1;
      this.tone(this.tune, 'sine', f * up, at, BEAT * len + 0.7, 0.4, 0.006);
      this.tone(this.tune, 'sine', f * up * 4, at, 0.22, 0.06, 0.004);
      at += BEAT * len;
    }
    if (second && i % 2) this.tone(this.tune, 'sine', b * 4, t + BEAT * 2.5, 0.8, 0.09, 0.006);
  }

  tone(out, type, f, t, len, vol, attack = 0.008, slideTo) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + len + 0.05);
  }
  hiss(len, from, to, vol) {
    const c = this.ctx, t = c.currentTime;
    if (!this.noise) {
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(f); f.connect(g); g.connect(this.fx);
    s.start(t, Math.random() * 0.5, len + 0.05);
  }

  play(name) {
    const c = this.ctx;
    if (!c || !this.sound || c.state !== 'running') return;
    const t = c.currentTime;
    const run = (notes, gap, type = 'sine', len = 0.4, vol = 0.3) => notes.forEach((n, i) => this.tone(this.fx, type, hz(n), t + i * gap, len, vol));
    switch (name) {
      case 'kibble': // two soft alternating crunches
        this.crunch ^= 1;
        this.hiss(0.055, this.crunch ? 1500 : 1150, 700, 0.3);
        this.tone(this.fx, 'sine', this.crunch ? 250 : 205, t, 0.06, 0.1);
        break;
      case 'fish': run(['F4', 'A4', 'C5', 'F5'], 0.07, 'triangle', 0.35, 0.26); break;
      case 'bump': this.tone(this.fx, 'sine', 180, t, 0.22, 0.4, 0.005, 420); run(['A5', 'E5'], 0.08, 'sine', 0.3, 0.16); break;
      case 'antique': run(['D5', 'A5', 'F5', 'D6'], 0.09, 'sine', 0.7, 0.24); break;
      case 'antiqueShown': run(['A5', 'D6'], 0.12, 'sine', 0.5, 0.1); break;
      case 'caught': this.tone(this.fx, 'triangle', 440, t, 0.7, 0.3, 0.02, 165); this.tone(this.fx, 'sine', 330, t + 0.25, 0.7, 0.2, 0.02, 124); break;
      case 'clear': run(['D5', 'F5', 'A5', 'D6', 'C6', 'F6'], 0.12, 'triangle', 0.5, 0.22); break;
      case 'extraLife': run(['F5', 'A5', 'C6', 'F6'], 0.1, 'sine', 0.6, 0.26); break;
      case 'over': run(['A4', 'F4', 'E4', 'D4'], 0.24, 'triangle', 0.7, 0.24); break;
      case 'scent': case 'cloud': this.hiss(name === 'scent' ? 0.35 : 0.22, 900, 300, name === 'scent' ? 0.25 : 0.08); break;
      case 'spotted': this.tone(this.fx, 'sine', 520, t, 0.14, 0.12, 0.01, 700); break;
      case 'playDead': this.tone(this.fx, 'sine', 420, t, 0.4, 0.12, 0.01, 190); break;
      case 'tap': this.tone(this.fx, 'sine', 620, t, 0.09, 0.2, 0.004, 480); break;
      case 'chomp': this.hiss(0.09, 1300, 500, 0.4); this.tone(this.fx, 'sine', 230, t + 0.02, 0.12, 0.25); run(['D5', 'A5'], 0.1, 'sine', 0.35, 0.12); break;
    }
  }
}
export const sound = new Sound();
