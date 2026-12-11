import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  Play, Square, Route, Waves, Sparkles, ChevronLeft, ChevronRight,
  Gauge, Footprints, Guitar, RectangleHorizontal, RectangleVertical, Crosshair,
} from "lucide-react";

/* =========================================================================
   MUSIC THEORY CORE
   ========================================================================= */
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
// Preferred spelling of each parent major key (fewest accidentals)
const PARENT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const INTERVAL = { 0: "1", 1: "b2", 2: "2", 3: "b3", 4: "3", 5: "4", 6: "b5", 7: "5", 8: "b6", 9: "6", 10: "b7", 11: "7" };

const fmt = (s) => s.replace(/##/g, "𝄪").replace(/#/g, "♯").replace(/b/g, "♭");
const mod12 = (n) => ((n % 12) + 12) % 12;

/** Spell the 7 notes of a major scale with correct letters (one letter per degree). */
function spellScale(parentPc) {
  const name = PARENT_NAMES[parentPc];
  const li = LETTERS.indexOf(name[0]);
  return MAJOR_STEPS.map((st, i) => {
    const pc = mod12(parentPc + st);
    const L = (li + i) % 7;
    let diff = mod12(pc - LETTER_PC[L]);
    if (diff > 6) diff -= 12;
    const acc = { 0: "", 1: "#", 2: "##", "-1": "b", "-2": "bb" }[diff];
    return { pc, name: LETTERS[L] + acc };
  });
}

const MODES = {
  major: {
    key: "major", roman: "I", degree: 0, color: "#F59E0B", title: "Major",
    suffix: "Major", steps: [0, 2, 4, 5, 7, 9, 11], vibe: "Bright · settled · home",
    signature: "3", sigText: "Major 3rd = the sunshine",
  },
  minor: {
    key: "minor", roman: "vi", degree: 5, color: "#A855F7", title: "Relative Minor",
    suffix: "Minor", steps: [0, 2, 3, 5, 7, 8, 10], vibe: "Emotional · dark · reflective",
    signature: "b6", sigText: "♭6 = the sadness",
  },
  dorian: {
    key: "dorian", roman: "ii", degree: 1, color: "#06B6D4", title: "Companion Dorian",
    suffix: "Dorian", steps: [0, 2, 3, 5, 7, 9, 10], vibe: "Groovy · soulful · cool",
    signature: "6", sigText: "Natural 6 = the soul",
  },
};
const MODE_KEYS = ["major", "minor", "dorian"];

/** Given a chosen root in a mode, find the parent major key. */
const parentFromRoot = (mk, rootPc) => mod12(rootPc - MAJOR_STEPS[MODES[mk].degree]);

/** Scale step (0 = root, can exceed 6 or go negative) → semitones above the mode root */
const stepToSemi = (steps, n) => 12 * Math.floor(n / 7) + steps[((n % 7) + 7) % 7];

/* =========================================================================
   GUITAR GEOMETRY
   ========================================================================= */
const STRINGS = [
  { name: "E", midi: 40, thick: 3.2, wound: true },
  { name: "A", midi: 45, thick: 2.7, wound: true },
  { name: "D", midi: 50, thick: 2.2, wound: true },
  { name: "G", midi: 55, thick: 1.7, wound: true },
  { name: "B", midi: 59, thick: 1.3, wound: false },
  { name: "e", midi: 64, thick: 1.0, wound: false },
];
const FRETS = Array.from({ length: 16 }, (_, i) => i); // 0 (open) … 15
const SINGLE_DOTS = [3, 5, 7, 9, 15];
const BOX_OFFSETS = [0, 3, 5, 7, 10]; // relative to relative-minor root on low E

/** Best place to play a pitch near a given fret. */
function locate(midi, center) {
  let best = null;
  STRINGS.forEach((st, s) => {
    const f = midi - st.midi;
    if (f >= 0 && f <= 15) {
      const d = Math.abs(f - center);
      if (!best || d < best.d) best = { s, f, d };
    }
  });
  return best ? { s: best.s, f: best.f } : { s: 0, f: 0 };
}

/* =========================================================================
   AUDIO ENGINE (Web Audio · Karplus-Strong plucked string + warm pad drone)
   ========================================================================= */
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
  /** iOS Safari: must start a sound inside a user gesture once. */
  unlock() {
    const ctx = this.ensure();
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
    return ctx.state === "running";
  }
  stringBuffer(midi) {
    if (this.cache.has(midi)) return this.cache.get(midi);
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const N = Math.max(2, Math.floor(sr / f - 0.5));
    const len = Math.floor(sr * 2.6);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < N; i++) {
      prev = 0.62 * (Math.random() * 2 - 1) + 0.38 * prev; // softened pick noise
      d[i] = prev * 0.75;
    }
    const decay = 0.9972;
    for (let i = N; i < len; i++) {
      const a = d[i - N];
      const b = i - N - 1 >= 0 ? d[i - N - 1] : 0;
      d[i] = decay * 0.5 * (a + b);
    }
    const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
    // loop length N + 0.5 samples → correct pitch exactly via playbackRate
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
    const body = ctx.createBiquadFilter(); // a touch of wooden body resonance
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
    g.gain.linearRampToValueAtTime(level, t0 + 0.35);
    g.gain.setValueAtTime(level, t0 + Math.max(0.4, dur - 0.6));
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
  stopAll() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.voices.forEach(({ g, srcs }) => {
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + 0.05);
        srcs.forEach((s) => s.stop(now + 0.06));
      } catch (e) { /* already stopped */ }
    });
    this.voices.clear();
  }
}
const audio = new GuitarAudio();

/* =========================================================================
   LICKS & EXAMPLES (written in scale steps → correct in all 12 keys)
   ========================================================================= */
const LICKS = {
  major: { name: "Sunny resolve", steps: [2, 4, 5, 7, 5, 4, 2, 0], beats: [0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 1.5] },
  minor: { name: "Bittersweet sigh", steps: [4, 5, 4, 2, 1, 2, 0], beats: [0.5, 0.5, 1, 0.5, 0.5, 0.5, 2] },
  dorian: { name: "Soulful 6th groove", steps: [0, 2, 3, 5, 4, 5, 2, 0], beats: [0.5, 0.5, 0.5, 1, 0.5, 1, 0.5, 1.5] },
};
// Same melodic shape for all three moods: 1 – 3 – 5 – 6 – 5 – 3 – 2 – 1
const FEEL_STEPS = [0, 2, 4, 5, 4, 2, 1, 0];
const FEEL_DURS = [0.45, 0.45, 0.45, 0.6, 0.45, 0.45, 0.45, 0.9];

/* =========================================================================
   APP
   ========================================================================= */
export default function App() {
  const [parentPc, setParentPc] = useState(0);
  const [pickBy, setPickBy] = useState("major");
  const [activeMode, setActiveMode] = useState("major");
  const [labelMode, setLabelMode] = useState("notes");
  const [orientation, setOrientation] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 640 ? "v" : "h"
  );
  const [box, setBox] = useState(0);
  const [allRoots, setAllRoots] = useState(false);
  const [playing, setPlaying] = useState(null);
  const [trail, setTrail] = useState(() => new Set());
  const [targets, setTargets] = useState(null);
  const [feelMode, setFeelMode] = useState(null);
  const [nowPlaying, setNowPlaying] = useState(null);
  const [slow, setSlow] = useState(false);
  const [stepMode, setStepMode] = useState(false);
  const [lickIdx, setLickIdx] = useState(-1);
  const [ripples, setRipples] = useState([]);
  const [audioReady, setAudioReady] = useState(false);
  const timers = useRef([]);
  const rippleId = useRef(0);

  /* ---------- iOS audio unlock on first touch ---------- */
  useEffect(() => {
    const unlock = () => {
      if (audio.unlock()) setAudioReady(true);
      setTimeout(() => {
        if (audio.ctx && audio.ctx.state === "running") {
          setAudioReady(true);
          ["touchend", "pointerdown", "click", "keydown"].forEach((e) =>
            document.removeEventListener(e, unlock, true)
          );
        }
      }, 50);
    };
    ["touchend", "pointerdown", "click", "keydown"].forEach((e) =>
      document.addEventListener(e, unlock, true)
    );
    return () =>
      ["touchend", "pointerdown", "click", "keydown"].forEach((e) =>
        document.removeEventListener(e, unlock, true)
      );
  }, []);

  /* ---------- theory derived from the parent key ---------- */
  const scale = useMemo(() => spellScale(parentPc), [parentPc]);
  const scalePcs = useMemo(() => new Set(scale.map((n) => n.pc)), [scale]);
  const nameOf = useMemo(() => Object.fromEntries(scale.map((n) => [n.pc, n.name])), [scale]);
  const rootOf = useCallback((mk) => scale[MODES[mk].degree].pc, [scale]);
  const keyName = (mk) => `${fmt(scale[MODES[mk].degree].name)} ${MODES[mk].suffix}`;

  const shownMode = feelMode || activeMode;
  const rootPc = rootOf(shownMode);
  const M = MODES[shownMode];

  /* ---------- Box positions ---------- */
  const boxRange = useCallback(
    (k) => {
      const rMinor = mod12(scale[5].pc - 4); // relative-minor root fret on low E
      const start = rMinor + BOX_OFFSETS[k - 1];
      let lo = start - 1, hi = start + 3;
      if (hi > 15) { lo -= 12; hi -= 12; }
      if (lo < 0) lo = 0;
      return [lo, hi];
    },
    [scale]
  );
  const range = box ? boxRange(box) : null;

  /* ---------- playback helpers ---------- */
  const at = (sec, fn) => timers.current.push(setTimeout(fn, sec * 1000));
  const stopAll = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    audio.stopAll();
    setPlaying(null);
    setTargets(null);
    setFeelMode(null);
    setNowPlaying(null);
    setLickIdx(-1);
    setTrail(new Set());
  }, []);
  const light = (pos) => {
    setPlaying(pos);
    setTrail((prev) => new Set(prev).add(`${pos.s}-${pos.f}`));
  };

  useEffect(() => { stopAll(); }, [parentPc, activeMode, stopAll]);
  useEffect(() => () => stopAll(), [stopAll]);

  const speed = slow ? 0.7 : 1;

  /* ---------- scale path (one position, up & down) ---------- */
  const scalePath = useMemo(() => {
    const rp = rootOf(activeMode);
    let lo, hi;
    if (box) [lo, hi] = boxRange(box);
    else {
      const ra = mod12(rp - 4);
      lo = Math.max(0, ra - 1);
      hi = ra + 3;
    }
    const notes = [];
    STRINGS.forEach((st, s) => {
      for (let f = lo; f <= hi; f++) {
        const midi = st.midi + f;
        if (scalePcs.has(midi % 12)) notes.push({ s, f, midi });
      }
    });
    notes.sort((a, b) => a.midi - b.midi || a.s - b.s);
    const uniq = notes.filter((n, i) => i === 0 || n.midi !== notes[i - 1].midi);
    const first = uniq.findIndex((n) => n.midi % 12 === rp);
    let last = -1;
    uniq.forEach((n, i) => { if (n.midi % 12 === rp) last = i; });
    const up = first >= 0 && last > first ? uniq.slice(first, last + 1) : uniq;
    return [...up, ...up.slice(0, -1).reverse()];
  }, [activeMode, box, boxRange, rootOf, scalePcs]);

  /* ---------- lick positions for the selected mood ---------- */
  const lick = useMemo(() => {
    const L = LICKS[activeMode];
    const Mo = MODES[activeMode];
    const rp = rootOf(activeMode);
    const lroot = 50 + mod12(rp - 2); // D3 … C#4
    const center = locate(lroot, 6).f + 1;
    return {
      ...L,
      notes: L.steps.map((st) => {
        const semi = stepToSemi(Mo.steps, st);
        const midi = lroot + semi;
        return { midi, semi, ...locate(midi, center) };
      }),
      lroot,
    };
  }, [activeMode, rootOf]);

  const triadOf = (mk, bassMidi) => {
    const m = MODES[mk];
    return [bassMidi, bassMidi + 7, bassMidi + 12, bassMidi + 12 + m.steps[2]];
  };

  /* ---------- 1. Play scale & highlight path ---------- */
  const playScale = () => {
    stopAll();
    const ctx = audio.ensure();
    const base = ctx.currentTime + 0.12;
    const step = 0.3 / speed;
    setNowPlaying("scale");
    scalePath.forEach((n, i) => {
      const t = i * step;
      audio.pluck(n.midi, base + t, i === 0 || i === scalePath.length - 1 ? 0.9 : 0.75);
      at(t + 0.12, () => light(n));
    });
    at(scalePath.length * step + 0.7, () => { setPlaying(null); setNowPlaying(null); });
  };

  /* ---------- 2. Feel comparison ---------- */
  const playFeel = () => {
    stopAll();
    const ctx = audio.ensure();
    const base = ctx.currentTime + 0.12;
    const SEG = 4.6;
    setNowPlaying("feel");
    MODE_KEYS.forEach((mk, k) => {
      const m = MODES[mk];
      const rp = rootOf(mk);
      const t0 = k * SEG;
      const triad = new Set([rp, mod12(rp + m.steps[2]), mod12(rp + 7)]);
      audio.drone(triadOf(mk, 40 + mod12(rp - 4)), base + t0, SEG - 0.1);
      at(t0 + 0.1, () => {
        setFeelMode(mk);
        setTargets(triad);
        setTrail(new Set());
      });
      const mroot = 52 + mod12(rp - 4);
      const center = locate(mroot, 7).f + 1;
      let t = t0 + 0.3;
      FEEL_STEPS.forEach((st, i) => {
        const midi = mroot + stepToSemi(m.steps, st);
        const pos = locate(midi, center);
        audio.pluck(midi, base + t, 0.8);
        at(t + 0.12, () => light(pos));
        t += FEEL_DURS[i];
      });
    });
    at(3 * SEG + 0.3, () => {
      setFeelMode(null);
      setTargets(null);
      setPlaying(null);
      setNowPlaying(null);
    });
  };

  /* ---------- 3. Improv lick ---------- */
  const lickDrone = (when, dur) => {
    const rp = rootOf(activeMode);
    audio.drone(triadOf(activeMode, 40 + mod12(rp - 4)), when, dur, 0.07);
  };
  const playLick = () => {
    stopAll();
    const ctx = audio.ensure();
    const base = ctx.currentTime + 0.15;
    const beat = 0.36 / speed;
    const total = lick.beats.reduce((a, b) => a + b, 0) * beat;
    setNowPlaying("lick");
    lickDrone(base, total + 1.2);
    let t = 0.35;
    lick.notes.forEach((n, i) => {
      audio.pluck(n.midi, base + t, 0.85);
      at(t + 0.15, () => { light(n); setLickIdx(i); });
      t += lick.beats[i] * beat;
    });
    at(t + 1.4, () => { setPlaying(null); setNowPlaying(null); setLickIdx(-1); });
  };
  const stepLick = (dir) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const len = lick.notes.length;
    const i = lickIdx < 0 ? (dir > 0 ? 0 : len - 1) : (lickIdx + dir + len) % len;
    const n = lick.notes[i];
    const ctx = audio.ensure();
    if (i === 0) setTrail(new Set());
    lickDrone(ctx.currentTime, 1.8);
    audio.pluck(n.midi, ctx.currentTime + 0.02, 0.85);
    light(n);
    setLickIdx(i);
    setNowPlaying("step");
  };

  /* ---------- fretboard tap ---------- */
  const tap = (s, f) => {
    const midi = STRINGS[s].midi + f;
    audio.pluck(midi, undefined, 0.85);
    const id = ++rippleId.current;
    setRipples((r) => [...r, { id, s, f }]);
    setTimeout(() => setRipples((r) => r.filter((x) => x.id !== id)), 650);
  };

  /* ---------- key picker ---------- */
  const pickRoot = (rootPcPicked) => {
    setParentPc(parentFromRoot(pickBy, rootPcPicked));
    setActiveMode(pickBy);
  };
  const pickerRoots = useMemo(
    () =>
      FRETS.slice(0, 12).map((pc) => {
        const par = parentFromRoot(pickBy, pc);
        const nm = spellScale(par)[MODES[pickBy].degree].name;
        return { pc, label: fmt(nm), selected: par === parentPc && rootOf(pickBy) === pc };
      }),
    [pickBy, parentPc, rootOf]
  );

  /* ---------- node rendering ---------- */
  const rootRing = { [rootOf("major")]: MODES.major.color, [rootOf("minor")]: MODES.minor.color, [rootOf("dorian")]: MODES.dorian.color };

  const renderNode = (s, f) => {
    const midi = STRINGS[s].midi + f;
    const pc = midi % 12;
    const isPlay = playing && playing.s === s && playing.f === f;
    const rip = ripples.filter((r) => r.s === s && r.f === f);
    const ripEls = rip.map((r) => (
      <span key={r.id} className="stm-ripple" style={{ borderColor: scalePcs.has(pc) ? M.color : "#e2e8f0" }} />
    ));
    if (!scalePcs.has(pc)) {
      return (
        <>
          {ripEls}
          {rip.length > 0 && <span className="stm-ghost">{fmt(PARENT_NAMES[pc])}</span>}
        </>
      );
    }
    const iv = INTERVAL[mod12(pc - rootPc)];
    const isRoot = pc === rootPc;
    const isChord = iv === "3" || iv === "b3" || iv === "5";
    const inBox = !range || (f >= range[0] && f <= range[1]);
    const onTrail = trail.has(`${s}-${f}`);
    const isTarget = targets && targets.has(pc);

    let label = "";
    if (labelMode === "notes") label = fmt(nameOf[pc]);
    else if (labelMode === "intervals") label = fmt(iv);
    else if (labelMode === "fingers" && range && inBox) label = f === 0 ? "O" : String(Math.max(1, Math.min(4, f - range[0])));

    const shadows = [];
    let bg, fg, border;
    if (isRoot) {
      bg = M.color; fg = "#0b0b0f"; border = M.color;
      shadows.push(`0 0 14px ${M.color}aa`);
    } else if (isChord) {
      bg = `${M.color}38`; fg = "#fff"; border = M.color;
    } else {
      bg = "rgba(15,18,26,0.88)"; fg = "#e2e8f0"; border = "rgba(203,213,225,0.55)";
    }
    if (allRoots && rootRing[pc]) shadows.unshift(`0 0 0 2px #0b0d12, 0 0 0 4.5px ${rootRing[pc]}`);
    if (onTrail && !isPlay) shadows.unshift(`0 0 0 2px ${M.color}`);
    if (isPlay) {
      bg = "#fff"; fg = "#0b0b0f";
      shadows.length = 0;
      shadows.push(`0 0 0 3px ${M.color}`, `0 0 22px 4px ${M.color}`);
    }
    return (
      <>
        {ripEls}
        <span
          className={`stm-node ${isTarget && !isPlay ? "stm-target" : ""}`}
          style={{
            background: bg, color: fg, borderColor: border,
            boxShadow: shadows.join(", ") || "none",
            opacity: inBox || isPlay ? 1 : 0.16,
            transform: isPlay ? "scale(1.28)" : "scale(1)",
            "--glow": M.color,
            zIndex: isPlay ? 5 : 2,
          }}
        >
          {label}
        </span>
      </>
    );
  };

  /* ---------- UI bits ---------- */
  const Seg = ({ options, value, onChange, small }) => (
    <div className="flex rounded-xl bg-white/5 p-1 ring-1 ring-white/10">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 font-semibold transition ${small ? "text-xs" : "text-sm"} ${
            value === o.v ? "bg-white text-slate-900 shadow" : "text-slate-300 hover:text-white"
          }`}
        >
          {o.icon}
          {o.l}
        </button>
      ))}
    </div>
  );

  const shownRotation = useMemo(() => {
    const i = MODES[shownMode].degree;
    return [...scale.slice(i), ...scale.slice(0, i)];
  }, [scale, shownMode]);

  const busy = !!nowPlaying && nowPlaying !== "step";

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0b0d12] text-slate-100" style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
      <style>{CSS}</style>
      <div className="mx-auto max-w-6xl px-3 pb-16 pt-5 sm:px-6">
        {/* Header */}
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-amber-500 via-purple-500 to-cyan-500">
              <Guitar size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">Scale Triangle Mentor</h1>
              <p className="text-xs text-slate-400 sm:text-sm">One set of notes · three moods · just change where you land</p>
            </div>
          </div>
          {!audioReady && (
            <span className="hidden rounded-full bg-white/5 px-3 py-1 text-xs text-slate-400 ring-1 ring-white/10 sm:inline">Tap anywhere to enable sound</span>
          )}
        </header>

        {/* Key picker */}
        <section className="mb-4 rounded-2xl bg-[#12151c] p-3 ring-1 ring-white/10 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-300">Pick a key as</span>
            <div className="min-w-[240px] flex-1 sm:max-w-sm">
              <Seg
                small
                value={pickBy}
                onChange={setPickBy}
                options={MODE_KEYS.map((k) => ({ v: k, l: MODES[k].suffix }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {pickerRoots.map((r) => (
              <button
                key={r.pc}
                onClick={() => pickRoot(r.pc)}
                className="min-h-[42px] rounded-lg text-sm font-bold ring-1 transition active:scale-95"
                style={
                  r.selected
                    ? { background: MODES[pickBy].color, color: "#0b0b0f", boxShadow: `0 0 14px ${MODES[pickBy].color}88` }
                    : { background: "rgba(255,255,255,0.04)", color: "#cbd5e1", borderColor: "transparent" }
                }
              >
                {r.label}
              </button>
            ))}
          </div>
        </section>

        {/* Companion cards */}
        <section className="mb-3 grid grid-cols-3 gap-2 sm:gap-3">
          {MODE_KEYS.map((mk) => {
            const m = MODES[mk];
            const rp = rootOf(mk);
            const active = shownMode === mk;
            const triad = [rp, mod12(rp + m.steps[2]), mod12(rp + 7)].map((p) => fmt(nameOf[p]));
            return (
              <button
                key={mk}
                onClick={() => setActiveMode(mk)}
                className="relative overflow-hidden rounded-2xl p-2.5 text-left transition active:scale-[0.98] sm:p-4"
                style={{
                  background: active ? `linear-gradient(160deg, ${m.color}30, #12151c 70%)` : "#12151c",
                  boxShadow: active ? `0 0 0 2px ${m.color}, 0 8px 30px -8px ${m.color}88` : "0 0 0 1px rgba(255,255,255,0.08)",
                }}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="rounded-md px-1.5 py-0.5 text-[11px] font-black sm:text-xs" style={{ background: m.color, color: "#0b0b0f" }}>
                    {m.roman}
                  </span>
                  {active && <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: m.color }} />}
                </div>
                <div className="text-[11px] font-semibold text-slate-400 sm:text-xs">{m.title}</div>
                <div className="text-base font-extrabold leading-tight sm:text-2xl" style={{ color: active ? m.color : "#f1f5f9" }}>
                  {keyName(mk)}
                </div>
                <div className="mt-1 hidden text-xs text-slate-400 sm:block">{m.vibe}</div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.steps.map((st) => {
                    const iv = INTERVAL[st];
                    const sig = iv === m.signature;
                    return (
                      <span
                        key={st}
                        className="rounded px-1 text-[10px] font-bold sm:text-xs"
                        style={sig ? { background: m.color, color: "#0b0b0f" } : { color: "#94a3b8" }}
                      >
                        {fmt(iv)}
                      </span>
                    );
                  })}
                </div>
                <div className="mt-1.5 text-[10px] text-slate-400 sm:text-xs">
                  Home chord <span className="font-bold text-slate-200">{triad.join(" · ")}</span>
                </div>
                <div className="mt-0.5 hidden text-[11px] sm:block" style={{ color: m.color }}>{m.sigText}</div>
              </button>
            );
          })}
        </section>

        {/* Shared notes strip */}
        <section className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-[#12151c] px-3 py-2 ring-1 ring-white/10">
          <span className="mr-1 text-xs font-semibold text-slate-400">Same 7 notes, starting from home:</span>
          {shownRotation.map((n, i) => (
            <span
              key={n.pc}
              className="rounded-md px-2 py-0.5 text-sm font-bold"
              style={i === 0 ? { background: M.color, color: "#0b0b0f" } : { background: "rgba(255,255,255,0.06)" }}
            >
              {fmt(n.name)}
              <span className="ml-1 text-[10px] font-semibold opacity-70">{fmt(INTERVAL[MODES[shownMode].steps[i]])}</span>
            </span>
          ))}
        </section>

        {/* Fretboard controls */}
        <section className="mb-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Seg
            small
            value={labelMode}
            onChange={setLabelMode}
            options={[{ v: "notes", l: "Notes" }, { v: "intervals", l: "Intervals" }, { v: "fingers", l: "Fingers" }]}
          />
          <Seg
            small
            value={orientation}
            onChange={setOrientation}
            options={[
              { v: "h", l: "Horizontal", icon: <RectangleHorizontal size={14} /> },
              { v: "v", l: "Vertical", icon: <RectangleVertical size={14} /> },
            ]}
          />
          <div className="flex items-center gap-2">
            <span className="pl-1 text-xs font-semibold text-slate-400">Box</span>
            <div className="flex-1">
              <Seg
                small
                value={box}
                onChange={setBox}
                options={[{ v: 0, l: "All" }, ...[1, 2, 3, 4, 5].map((b) => ({ v: b, l: String(b) }))]}
              />
            </div>
          </div>
          <button
            onClick={() => setAllRoots((v) => !v)}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold ring-1 transition"
            style={allRoots ? { background: "rgba(255,255,255,0.12)", color: "#fff", borderColor: "#fff" } : { background: "rgba(255,255,255,0.04)", color: "#cbd5e1" }}
          >
            <Crosshair size={15} />
            Show all 3 roots together
            <span className="flex gap-1">
              {MODE_KEYS.map((k) => (
                <span key={k} className="h-2.5 w-2.5 rounded-full" style={{ background: MODES[k].color }} />
              ))}
            </span>
          </button>
        </section>
        {labelMode === "fingers" && !box && (
          <p className="mb-2 text-xs text-slate-400">Pick a Box (1–5) to see which finger plays each note.</p>
        )}

        {/* Feel banner */}
        <div className="mb-2 min-h-[28px] text-sm">
          {feelMode ? (
            <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold" style={{ background: `${MODES[feelMode].color}22`, color: MODES[feelMode].color }}>
              <Waves size={15} /> Now: {keyName(feelMode)} — land on {fmt(MODES[feelMode].steps[2] === 4 ? "1 · 3 · 5" : "1 · b3 · 5")} (pulsing)
            </span>
          ) : (
            <span className="text-xs text-slate-500">Tap any fret to hear it. Glowing node = home ({fmt(nameOf[rootPc])}); outlined = home chord notes.</span>
          )}
        </div>

        {/* Fretboard */}
        <Fretboard orientation={orientation} renderNode={renderNode} onTap={tap} range={range} color={M.color} />

        {/* Listen & follow along */}
        <section className="mt-4 rounded-2xl bg-[#12151c] p-3 ring-1 ring-white/10 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold">Listen &amp; follow along</h2>
            <div className="flex gap-2">
              <Toggle on={slow} onClick={() => setSlow((v) => !v)} icon={<Gauge size={15} />} label="Slow-mo 0.7×" />
              <Toggle
                on={stepMode}
                onClick={() => { stopAll(); setStepMode((v) => !v); }}
                icon={<Footprints size={15} />}
                label="Step-through"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <ActionBtn color={M.color} active={nowPlaying === "scale"} onClick={nowPlaying === "scale" ? stopAll : playScale} icon={<Route size={18} />}
              title="Play scale & highlight path" sub={`${keyName(activeMode)} up & down${box ? ` in Box ${box}` : ""}`} />
            <ActionBtn color="#e2e8f0" active={nowPlaying === "feel"} onClick={nowPlaying === "feel" ? stopAll : playFeel} icon={<Waves size={18} />}
              title="Play feel comparison" sub={`Same notes over ${MODE_KEYS.map((k) => fmt(scale[MODES[k].degree].name) + (k === "major" ? "" : "m")).join(" → ")}`} />
            <ActionBtn color={M.color} active={nowPlaying === "lick"} onClick={nowPlaying === "lick" ? stopAll : stepMode ? () => stepLick(1) : playLick} icon={<Sparkles size={18} />}
              title="Play improv lick" sub={`${lick.name} · ${MODES[activeMode].suffix}`} />
          </div>

          {/* Lick strip */}
          <div className="mt-3 rounded-xl bg-black/30 p-3 ring-1 ring-white/5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-400">
                Lick for <span style={{ color: MODES[activeMode].color }}>{keyName(activeMode)}</span> — copy it note by note
              </span>
              {busy && (
                <button onClick={stopAll} className="flex min-h-[36px] items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-bold">
                  <Square size={12} fill="currentColor" /> Stop
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {stepMode && (
                <button onClick={() => stepLick(-1)} className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 active:scale-95" aria-label="Previous note">
                  <ChevronLeft size={20} />
                </button>
              )}
              {lick.notes.map((n, i) => {
                const iv = INTERVAL[mod12(n.semi)];
                const on = i === lickIdx;
                const sig = iv === MODES[activeMode].signature;
                return (
                  <div
                    key={i}
                    className="flex min-w-[42px] flex-col items-center rounded-lg px-2 py-1 transition"
                    style={{
                      background: on ? MODES[activeMode].color : "rgba(255,255,255,0.05)",
                      color: on ? "#0b0b0f" : "#e2e8f0",
                      boxShadow: sig && !on ? `inset 0 0 0 1.5px ${MODES[activeMode].color}` : "none",
                      transform: on ? "translateY(-2px)" : "none",
                    }}
                  >
                    <span className="text-sm font-extrabold">{fmt(nameOf[n.midi % 12])}</span>
                    <span className="text-[10px] font-semibold opacity-75">{fmt(iv)}</span>
                    <span className="text-[9px] opacity-60">{STRINGS[n.s].name}{n.f}</span>
                  </div>
                );
              })}
              {stepMode && (
                <button onClick={() => stepLick(1)} className="grid h-11 w-11 place-items-center rounded-xl active:scale-95" style={{ background: MODES[activeMode].color, color: "#0b0b0f" }} aria-label="Next note">
                  <ChevronRight size={20} />
                </button>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Under each note: string + fret (e.g. A5 = A string, 5th fret). Outlined notes are this mood's signature sound.
            </p>
          </div>
        </section>

        <p className="mt-4 text-center text-[11px] text-slate-500">
          iPhone: if you hear nothing, turn off the silent switch and tap once more.
        </p>
      </div>
    </div>
  );
}

/* =========================================================================
   FRETBOARD
   ========================================================================= */
function Fretboard({ orientation, renderNode, onTap, range, color }) {
  const H = orientation === "h";
  const stringOrder = H ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5];
  const wood = {
    backgroundColor: "#2b1810",
    backgroundImage:
      "repeating-linear-gradient(" + (H ? "0deg" : "90deg") + ", rgba(0,0,0,0.12) 0 2px, transparent 2px 7px), linear-gradient(" + (H ? "180deg" : "90deg") + ", #3a2215, #24130b 55%, #321d12)",
  };

  return (
    <div className={`rounded-2xl bg-[#0f1117] p-2 ring-1 ring-white/10 sm:p-3 ${H ? "overflow-x-auto" : ""}`} style={{ WebkitOverflowScrolling: "touch" }}>
      {/* String names */}
      <div className={H ? "flex" : "flex flex-col"}>
        <div className={H ? "flex min-w-[700px] w-full" : "flex w-full flex-col"}>
          {H && (
            <div className="flex w-5 shrink-0 flex-col pr-1">
              {stringOrder.map((s) => (
                <div key={s} className="flex h-10 items-center justify-end text-[10px] font-bold text-slate-500">{STRINGS[s].name}</div>
              ))}
            </div>
          )}
          {!H && (
            <div className="flex pl-6">
              {stringOrder.map((s) => (
                <div key={s} className="flex-1 pb-1 text-center text-[10px] font-bold text-slate-500">{STRINGS[s].name}</div>
              ))}
            </div>
          )}
          {FRETS.map((f) => {
            const inRange = range && f >= range[0] && f <= range[1];
            const grow = f === 0 ? 0 : Math.pow(0.965, f);
            const outer = H
              ? { flex: f === 0 ? "0 0 42px" : `${grow} 1 0`, minWidth: f === 0 ? 42 : 40 }
              : { height: f === 0 ? 40 : Math.round(50 * Math.pow(0.975, f)) };
            const fretLine = f === 0 ? "6px solid #e9e1cb" : "2px solid #a9adb5";
            const woodStyle = {
              ...(f === 0 ? { background: "#15171d" } : wood),
              ...(H ? { borderRight: fretLine } : { borderBottom: fretLine }),
              boxShadow: inRange ? `inset 0 0 0 999px ${color}1f` : "none",
            };
            return (
              <div key={f} className={`flex ${H ? "flex-col" : "flex-row"}`} style={outer}>
                {!H && (
                  <div className="flex w-6 shrink-0 items-center justify-center text-[10px] font-bold" style={{ color: inRange ? color : "#64748b" }}>{f}</div>
                )}
                <div className={`relative flex flex-1 ${H ? "flex-col" : "flex-row"}`} style={woodStyle}>
                  {/* inlays */}
                  {SINGLE_DOTS.includes(f) && <Inlay H={H} pos={50} />}
                  {f === 12 && (<><Inlay H={H} pos={33.3} /><Inlay H={H} pos={66.7} /></>)}
                  {stringOrder.map((s) => (
                    <div
                      key={s}
                      onClick={() => onTap(s, f)}
                      className="relative flex cursor-pointer select-none items-center justify-center"
                      style={{ flex: H ? "0 0 40px" : "1 1 0%", touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}
                    >
                      <span
                        className="pointer-events-none absolute"
                        style={
                          H
                            ? { left: 0, right: 0, top: "50%", height: STRINGS[s].thick, marginTop: -STRINGS[s].thick / 2, background: STRINGS[s].wound ? "linear-gradient(#e7c98f,#9c7a45)" : "linear-gradient(#f4f6f8,#9aa1aa)", opacity: f === 0 ? 0.55 : 0.95 }
                            : { top: 0, bottom: 0, left: "50%", width: STRINGS[s].thick, marginLeft: -STRINGS[s].thick / 2, background: STRINGS[s].wound ? "linear-gradient(90deg,#e7c98f,#9c7a45)" : "linear-gradient(90deg,#f4f6f8,#9aa1aa)", opacity: f === 0 ? 0.55 : 0.95 }
                        }
                      />
                      {renderNode(s, f)}
                    </div>
                  ))}
                </div>
                {H && (
                  <div className="pt-1 text-center text-[10px] font-bold" style={{ color: inRange ? color : "#64748b" }}>{f}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Inlay({ H, pos }) {
  return (
    <span
      className="pointer-events-none absolute h-3.5 w-3.5 rounded-full"
      style={{
        ...(H ? { top: `${pos}%`, left: "50%" } : { left: `${pos}%`, top: "50%" }),
        transform: "translate(-50%,-50%)",
        background: "radial-gradient(circle at 35% 30%, #ffffff, #e8e4f0 40%, #b9c6d6 75%, #9fb0c4)",
        boxShadow: "0 0 6px rgba(255,255,255,0.25)",
        opacity: 0.85,
      }}
    />
  );
}

function Toggle({ on, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold ring-1 transition ${on ? "bg-white text-slate-900 ring-white" : "bg-white/5 text-slate-300 ring-white/10"}`}
    >
      {icon}
      {label}
    </button>
  );
}

function ActionBtn({ color, active, onClick, icon, title, sub }) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-[64px] items-center gap-3 rounded-xl p-3 text-left ring-1 transition active:scale-[0.98]"
      style={{
        background: active ? `${color}26` : "rgba(255,255,255,0.04)",
        boxShadow: active ? `0 0 0 1.5px ${color}` : "none",
        borderColor: "transparent",
      }}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: color, color: "#0b0b0f" }}>
        {active ? <Square size={14} fill="currentColor" /> : icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-extrabold">{title}</span>
        <span className="block truncate text-xs text-slate-400">{sub}</span>
      </span>
      {!active && <Play size={14} className="ml-auto shrink-0 text-slate-500" />}
    </button>
  );
}

const CSS = `
.stm-node{position:relative;display:grid;place-items:center;width:28px;height:28px;border-radius:9999px;border:2px solid;font-size:11px;font-weight:800;line-height:1;pointer-events:none;transition:transform .14s ease, background .14s ease, opacity .2s ease, box-shadow .14s ease;}
.stm-target{animation:stm-pulse 1s ease-in-out infinite;}
@keyframes stm-pulse{0%,100%{box-shadow:0 0 0 2px var(--glow),0 0 6px var(--glow)}50%{box-shadow:0 0 0 5px var(--glow),0 0 22px var(--glow)}}
.stm-ripple{position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:9999px;border:2px solid;pointer-events:none;animation:stm-ripple .6s ease-out forwards;z-index:6}
@keyframes stm-ripple{from{transform:scale(.8);opacity:1}to{transform:scale(2.4);opacity:0}}
.stm-ghost{position:relative;z-index:3;font-size:10px;font-weight:700;color:#e2e8f0;background:rgba(0,0,0,.6);border-radius:6px;padding:1px 4px;pointer-events:none}
@media (prefers-reduced-motion:reduce){.stm-target,.stm-ripple{animation:none}}
`;
