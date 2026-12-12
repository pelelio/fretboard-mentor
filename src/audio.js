/* =========================================================================
   AUDIO ENGINE — Web Audio only, no sample files.
   Karplus-Strong plucked string · warm pad · backing-band chord · metronome click.
   iOS Safari: call unlock() inside the first touch/click (App does this globally).
   ========================================================================= */
const mod12 = (n) => ((n % 12) + 12) % 12;

class GuitarAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.cache = new Map();
    this.voices = new Set();
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Must run inside a user gesture once on iOS: plays a silent buffer and resumes the context. */
  unlock() {
    const ctx = this.ensure();
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
    return ctx.state === "running";
  }

  get now() {
    return this.ensure().currentTime;
  }

  stringBuffer(midi) {
    if (this.cache.has(midi)) return this.cache.get(midi);
    const sr = this.ctx.sampleRate;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const N = Math.max(2, Math.floor(sr / f - 0.5));
    const len = Math.floor(sr * 2.6);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < N; i++) {
      prev = 0.62 * (Math.random() * 2 - 1) + 0.38 * prev;
      d[i] = prev * 0.75;
    }
    for (let i = N; i < len; i++) d[i] = 0.9972 * 0.5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
    const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
    // The loop is N + 0.5 samples long; playbackRate corrects it to the exact pitch.
    const entry = { buf, rate: (f * (N + 0.5)) / sr };
    this.cache.set(midi, entry);
    return entry;
  }

  track(g, srcs) {
    const v = { g, srcs };
    this.voices.add(v);
    srcs[srcs.length - 1].onended = () => this.voices.delete(v);
  }

  pluck(midi, when, level = 0.8) {
    const ctx = this.ensure();
    const t = Math.max(ctx.currentTime, when ?? ctx.currentTime);
    const { buf, rate } = this.stringBuffer(midi);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 4500;
    const body = ctx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 220;
    body.gain.value = 3;
    const g = ctx.createGain();
    g.gain.value = level;
    src.connect(lp).connect(body).connect(g).connect(this.master);
    src.start(t);
    this.track(g, [src]);
  }

  drone(midis, when, dur, level = 0.085) {
    const ctx = this.ensure();
    const t0 = Math.max(ctx.currentTime, when);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(level, t0 + Math.min(0.35, dur / 3));
    g.gain.setValueAtTime(level, t0 + Math.max(0.4, dur - 0.5));
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1000;
    lp.Q.value = 0.4;
    lp.connect(g).connect(this.master);
    const srcs = [];
    midis.forEach((m) => {
      const fq = 440 * Math.pow(2, (m - 69) / 12);
      [["triangle", 0.6, -4], ["sawtooth", 0.22, 6]].forEach(([type, amp, det]) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = fq;
        o.detune.value = det;
        const og = ctx.createGain();
        og.gain.value = amp;
        o.connect(og).connect(lp);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
        srcs.push(o);
      });
    });
    this.track(g, srcs);
  }

  /** Backing-band chord (parsed chord from theory.js): bass + strummed voicing + soft pad. */
  chord(c, when, dur, beatSec, level = 1) {
    const bass = 40 + mod12(c.bassPc - 4);
    const r = 52 + mod12(c.rootPc - 4);
    const uniq = [...new Set(c.tones.map((t) => t.semi % 12))].slice(0, 4);
    const voicing = [...uniq.map((s) => r + s), r + 12].sort((a, b) => a - b);
    const beats = Math.max(1, Math.round(dur / beatSec));
    for (let b = 0; b < beats; b++) {
      const t = when + b * beatSec;
      if (b % 2 === 0) this.pluck(b === 0 ? bass : 40 + mod12(c.rootPc + 7 - 4), t, 0.7 * level);
      voicing.forEach((m, i) => this.pluck(m, t + i * 0.018 + (b % 2 ? 0.01 : 0), (b === 0 ? 0.42 : 0.24) * level));
    }
    this.drone([r, r + (uniq[1] ?? 7), r + 7], when, dur, 0.035 * level);
  }

  /** Metronome tick. Accent = higher, louder click (beat 1). */
  click(when, accent = false, level = 0.5) {
    const ctx = this.ensure();
    const t = Math.max(ctx.currentTime, when);
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = accent ? 1760 : 1175;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level * (accent ? 0.5 : 0.32), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(hp).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.08);
    this.track(g, [o]);
  }

  stopAll() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.voices.forEach(({ g, srcs }) => {
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + 0.05);
        srcs.forEach((s) => s.stop(now + 0.06));
      } catch (e) {
        /* already stopped */
      }
    });
    this.voices.clear();
  }
}

export const audio = new GuitarAudio();
