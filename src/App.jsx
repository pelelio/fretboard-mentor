import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  Play, Square, Route, Waves, Sparkles, ChevronLeft, ChevronRight, Gauge, Footprints,
  Guitar, RectangleHorizontal, RectangleVertical, Crosshair, Search, X, Music, Target,
  ClipboardPaste, ExternalLink, Drum,
} from "lucide-react";
import { SONGS, searchSongs } from "./songs.js";

/* =========================================================================
   MUSIC THEORY CORE
   ========================================================================= */
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const PARENT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const INTERVAL = { 0: "1", 1: "b2", 2: "2", 3: "b3", 4: "3", 5: "4", 6: "b5", 7: "5", 8: "b6", 9: "6", 10: "b7", 11: "7" };
const ROMAN = ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"];

const fmt = (s) => String(s).replace(/##/g, "𝄪").replace(/#/g, "♯").replace(/b/g, "♭");
const mod12 = (n) => ((n % 12) + 12) % 12;
const accFor = (diff) => ({ 0: "", 1: "#", 2: "##", "-1": "b", "-2": "bb" }[diff] ?? "");
const notePc = (name) => mod12(NOTE_PC[name[0]] + (name[1] === "#" ? 1 : name[1] === "b" ? -1 : 0));

/** Spell the 7 notes of a major scale (one letter per degree). */
function spellScale(parentPc) {
  const li = LETTERS.indexOf(PARENT_NAMES[parentPc][0]);
  return MAJOR_STEPS.map((st, i) => {
    const pc = mod12(parentPc + st);
    const L = (li + i) % 7;
    let diff = mod12(pc - LETTER_PC[L]);
    if (diff > 6) diff -= 12;
    return { pc, name: LETTERS[L] + accFor(diff) };
  });
}

const MODES = {
  major: { key: "major", roman: "I", degree: 0, color: "#F59E0B", title: "Major", suffix: "Major", greek: "Ionian",
    steps: [0, 2, 4, 5, 7, 9, 11], vibe: "Bright · settled · home", signature: "3", sigText: "Major 3rd = the sunshine", pentaDrop: [5, 11] },
  minor: { key: "minor", roman: "vi", degree: 5, color: "#A855F7", title: "Relative Minor", suffix: "Minor", greek: "Aeolian",
    steps: [0, 2, 3, 5, 7, 8, 10], vibe: "Emotional · dark · reflective", signature: "b6", sigText: "♭6 = the sadness", pentaDrop: [2, 8] },
  dorian: { key: "dorian", roman: "ii", degree: 1, color: "#06B6D4", title: "Companion Dorian", suffix: "Dorian", greek: "Dorian",
    steps: [0, 2, 3, 5, 7, 9, 10], vibe: "Groovy · soulful · cool", signature: "6", sigText: "Natural 6 = the soul", pentaDrop: [2, 9] },
};
const MODE_KEYS = ["major", "minor", "dorian"];
const parentFromRoot = (mk, rootPc) => mod12(rootPc - MAJOR_STEPS[MODES[mk].degree]);
const stepToSemi = (steps, n) => 12 * Math.floor(n / 7) + steps[((n % 7) + 7) % 7];

/* ---------- chords ---------- */
const QUALITY = /^(maj7|maj9|maj|M7|Δ|m7b5|ø|dim7|dim|°|aug|\+|min|m|-)?(\d{1,2})?(sus[24]?)?(add\d{1,2})?$/;

/** Chord tones as [semitones, degree number] pairs. */
function chordTones(q) {
  const T = (...p) => p;
  if (/^(maj9)/.test(q)) return T([0, 1], [4, 3], [7, 5], [11, 7], [14, 2]);
  if (/^(maj7|M7|Δ)/.test(q)) return T([0, 1], [4, 3], [7, 5], [11, 7]);
  if (/^(m7b5|ø)/.test(q)) return T([0, 1], [3, 3], [6, 5], [10, 7]);
  if (/^dim7/.test(q)) return T([0, 1], [3, 3], [6, 5], [9, 7]);
  if (/^(dim|°)/.test(q)) return T([0, 1], [3, 3], [6, 5]);
  if (/^(aug|\+)/.test(q)) return T([0, 1], [4, 3], [8, 5]);
  const minor = /^(min|m(?!aj)|-)/.test(q);
  const r = q.replace(/^(min|m(?!aj)|-|maj)/, "");
  const t = [[0, 1], [minor ? 3 : 4, 3], [7, 5]];
  if (/^5/.test(r)) return T([0, 1], [7, 5]);
  if (/sus2/.test(r)) t[1] = [2, 2];
  else if (/sus/.test(r)) t[1] = [5, 4];
  if (/^7/.test(r)) t.push([10, 7]);
  if (/^9/.test(r)) t.push([10, 7], [14, 2]);
  if (/^11/.test(r)) t.push([10, 7], [17, 4]);
  if (/^13/.test(r)) t.push([10, 7], [21, 6]);
  if (/^6/.test(r)) t.push([9, 6]);
  if (/add9|add2/.test(r)) t.push([14, 2]);
  return t;
}

/** Parse a chord symbol like "F#m7", "D/F#", "Bb5", "A7sus4". Returns null if not a chord. */
function parseChord(sym) {
  const clean = sym.trim().replace(/[()]/g, "");
  const [main, bass] = clean.split("/");
  const m = /^([A-G])([#b]?)(.*)$/.exec(main || "");
  if (!m || !QUALITY.test(m[3])) return null;
  const rootName = m[1] + m[2];
  const rootPc = notePc(rootName);
  const tones = chordTones(m[3]).map(([semi, deg]) => {
    const L = (LETTERS.indexOf(rootName[0]) + deg - 1) % 7;
    const pc = mod12(rootPc + semi);
    let diff = mod12(pc - LETTER_PC[L]);
    if (diff > 6) diff -= 12;
    return { semi, deg, pc, name: LETTERS[L] + accFor(diff) };
  });
  let bassPc = rootPc;
  if (bass) {
    const b = /^([A-G])([#b]?)$/.exec(bass);
    if (!b) return null;
    bassPc = notePc(b[1] + b[2]);
  }
  const has = (s) => tones.some((t) => t.semi === s);
  return {
    sym: clean, rootName, rootPc, bassPc, tones,
    pcs: new Set(tones.map((t) => t.pc)),
    minor: has(3) && !has(4) && !has(6),
    dim: has(3) && has(6),
  };
}

/** Pull every chord symbol out of pasted text (lyrics, bar lines and other words are ignored). */
function extractChords(text) {
  return text
    .split(/[\s|,]+/)
    .map((tok) => tok.replace(/[.:;]+$/, ""))
    .filter(Boolean)
    .map(parseChord)
    .filter(Boolean);
}

/** Score all 36 keys (12 roots × Major / Minor / Dorian) against a chord list. */
function detectKey(chords) {
  if (!chords.length) return null;
  const counts = {};
  chords.forEach((c) => { counts[c.rootPc] = (counts[c.rootPc] || 0) + 1; });
  let best = null;
  for (let r = 0; r < 12; r++) {
    MODE_KEYS.forEach((mk, mi) => {
      const M = MODES[mk];
      const set = new Set(M.steps.map((s) => mod12(r + s)));
      let fit = 0;
      chords.forEach((c) => {
        const inside = [...c.pcs].filter((p) => set.has(p)).length;
        fit += inside / c.pcs.size;
      });
      const tonicOk = (c) => c.rootPc === r && (mk === "major" ? !c.minor : c.minor);
      let score = fit;
      if (tonicOk(chords[0])) score += 1.2;
      if (tonicOk(chords[chords.length - 1])) score += 0.8;
      if (chords.some(tonicOk)) score += 0.6 + 0.15 * (counts[r] || 0);
      score += [0.02, 0.01, 0][mi]; // tie-break: Major, then Minor, then Dorian
      if (!best || score > best.score) best = { rootPc: r, mode: mk, score, fit: fit / chords.length };
    });
  }
  return best;
}

/** Full improv breakdown for a song. */
function analyzeSong(song) {
  const rootPc = notePc(song.k);
  const mk = song.m;
  const M = MODES[mk];
  const parentPc = parentFromRoot(mk, rootPc);
  const scale = spellScale(parentPc);
  const scaleSet = new Set(scale.map((n) => n.pc));
  const nameOf = Object.fromEntries(scale.map((n) => [n.pc, n.name]));
  const noteAt = (semi) => nameOf[mod12(rootPc + semi)];

  const sections = song.s.map(([name, chordStr, beats]) => {
    const chords = chordStr.split(/\s+/).filter(Boolean).map((sym) => {
      const c = parseChord(sym);
      if (!c) return { sym, bad: true };
      const rel = mod12(c.rootPc - rootPc);
      let roman = ROMAN[rel];
      if (c.minor || c.dim) roman = roman.replace(/[IV]+/, (x) => x.toLowerCase());
      if (c.dim) roman += "°";
      const outside = c.tones.filter((t) => !scaleSet.has(t.pc)).map((t) => {
        const near = [mod12(t.pc - 1), mod12(t.pc + 1)].find((p) => scaleSet.has(p));
        return { ...t, replaces: near !== undefined ? nameOf[near] : null };
      });
      const third = c.tones.find((t) => t.deg === 3) || c.tones.find((t) => t.deg === 1);
      return { ...c, roman, outside, target: third };
    });
    return { name, beats: beats || 4, chords };
  });

  const penta = M.steps.filter((s) => !M.pentaDrop.includes(s)).map(noteAt);
  const extras = M.pentaDrop.map(noteAt);
  const R = fmt(song.k);
  let best;
  if (mk === "major") {
    best = { scale: `${R} Major Pentatonic`, notes: penta, text: `Your safe, sweet home base. For singing melodies, add ${fmt(extras[0])} and ${fmt(extras[1])} from the full ${R} Major scale.` };
  } else if (mk === "minor") {
    best = { scale: `${R} Minor Pentatonic`, notes: penta, text: `Soulful and bluesy everywhere. Add ${fmt(extras[0])} (the 2nd) for sweetness and ${fmt(extras[1])} (the ♭6) for that dark, emotional pull.` };
  } else {
    best = { scale: `${R} Minor Pentatonic + the 6th`, notes: [...penta, extras[1]], text: `Start with minor pentatonic, then lean on ${fmt(extras[1])}, the Dorian 6th. That single note is what makes it groove.` };
  }

  const outsideMoves = [];
  sections.forEach((sec) => sec.chords.forEach((c) => {
    if (c.bad) return;
    c.outside.forEach((o) => {
      const key = `${c.sym}-${o.name}`;
      if (!outsideMoves.some((x) => x.key === key))
        outsideMoves.push({ key, chord: c.sym, note: o.name, replaces: o.replaces, section: sec.name });
    });
  }));

  return { song, rootPc, mk, parentPc, scale, nameOf, sections, best, outsideMoves };
}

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
const FRETS = Array.from({ length: 16 }, (_, i) => i);
const SINGLE_DOTS = [3, 5, 7, 9, 15];
const BOX_OFFSETS = [0, 3, 5, 7, 10];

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
   AUDIO ENGINE (Web Audio · Karplus-Strong plucked string + warm pad)
   ========================================================================= */
class GuitarAudio {
  constructor() { this.ctx = null; this.master = null; this.cache = new Map(); this.voices = new Set(); }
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
    const sr = this.ctx.sampleRate;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const N = Math.max(2, Math.floor(sr / f - 0.5));
    const len = Math.floor(sr * 2.6);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < N; i++) { prev = 0.62 * (Math.random() * 2 - 1) + 0.38 * prev; d[i] = prev * 0.75; }
    for (let i = N; i < len; i++) d[i] = 0.9972 * 0.5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
    const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
    const entry = { buf, rate: (f * (N + 0.5)) / sr }; // exact pitch correction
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
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 4500;
    const body = ctx.createBiquadFilter(); body.type = "peaking"; body.frequency.value = 220; body.gain.value = 3;
    const g = ctx.createGain(); g.gain.value = level;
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
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1000; lp.Q.value = 0.4;
    lp.connect(g).connect(this.master);
    const srcs = [];
    midis.forEach((m) => {
      const fq = 440 * Math.pow(2, (m - 69) / 12);
      [["triangle", 0.6, -4], ["sawtooth", 0.22, 6]].forEach(([type, amp, det]) => {
        const o = ctx.createOscillator();
        o.type = type; o.frequency.value = fq; o.detune.value = det;
        const og = ctx.createGain(); og.gain.value = amp;
        o.connect(og).connect(lp);
        o.start(t0); o.stop(t0 + dur + 0.05);
        srcs.push(o);
      });
    });
    this.track(g, srcs);
  }
  /** Backing-band chord: bass + strummed voicing + soft pad. */
  chord(c, when, dur, beatSec) {
    const bass = 40 + mod12(c.bassPc - 4);
    const r = 52 + mod12(c.rootPc - 4);
    const uniq = [...new Set(c.tones.map((t) => t.semi % 12))].slice(0, 4);
    const voicing = [...uniq.map((s) => r + s), r + 12].sort((a, b) => a - b);
    const beats = Math.max(1, Math.round(dur / beatSec));
    for (let b = 0; b < beats; b++) {
      const t = when + b * beatSec;
      if (b % 2 === 0) this.pluck(b === 0 ? bass : 40 + mod12(c.rootPc + 7 - 4), t, 0.7);
      const strong = b === 0;
      voicing.forEach((m, i) => this.pluck(m, t + i * 0.018 + (b % 2 ? 0.01 : 0), strong ? 0.42 : 0.24));
    }
    this.drone([r, r + (uniq[1] ?? 7), r + 7], when, dur, 0.035);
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
   LICKS & EXAMPLES
   ========================================================================= */
const LICKS = {
  major: { name: "Sunny resolve", steps: [2, 4, 5, 7, 5, 4, 2, 0], beats: [0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 1.5] },
  minor: { name: "Bittersweet sigh", steps: [4, 5, 4, 2, 1, 2, 0], beats: [0.5, 0.5, 1, 0.5, 0.5, 0.5, 2] },
  dorian: { name: "Soulful 6th groove", steps: [0, 2, 3, 5, 4, 5, 2, 0], beats: [0.5, 0.5, 0.5, 1, 0.5, 1, 0.5, 1.5] },
};
const FEEL_STEPS = [0, 2, 4, 5, 4, 2, 1, 0];
const FEEL_DURS = [0.45, 0.45, 0.45, 0.6, 0.45, 0.45, 0.45, 0.9];

const BG = "#080B12";
const PANEL = "#111521";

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
  const [penta, setPenta] = useState(false);
  const [playing, setPlaying] = useState(null);
  const [trail, setTrail] = useState(() => new Set());
  const [targets, setTargets] = useState(null); // { pcs:Set, names:{pc:name} }
  const [feelMode, setFeelMode] = useState(null);
  const [nowPlaying, setNowPlaying] = useState(null);
  const [slow, setSlow] = useState(false);
  const [stepMode, setStepMode] = useState(false);
  const [lickIdx, setLickIdx] = useState(-1);
  const [ripples, setRipples] = useState([]);
  const [audioReady, setAudioReady] = useState(false);

  // Song advisor
  const [query, setQuery] = useState("");
  const [showSug, setShowSug] = useState(false);
  const [song, setSong] = useState(null); // analysis object
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [jamPos, setJamPos] = useState(null); // { si, ci }

  const timers = useRef([]);
  const rippleId = useRef(0);
  const fretRef = useRef(null);

  /* ---------- iOS audio unlock ---------- */
  useEffect(() => {
    const evs = ["touchend", "pointerdown", "click", "keydown"];
    const unlock = () => {
      if (audio.unlock()) setAudioReady(true);
      setTimeout(() => {
        if (audio.ctx && audio.ctx.state === "running") {
          setAudioReady(true);
          evs.forEach((e) => document.removeEventListener(e, unlock, true));
        }
      }, 50);
    };
    evs.forEach((e) => document.addEventListener(e, unlock, true));
    return () => evs.forEach((e) => document.removeEventListener(e, unlock, true));
  }, []);

  /* ---------- theory ---------- */
  const scale = useMemo(() => spellScale(parentPc), [parentPc]);
  const scalePcs = useMemo(() => new Set(scale.map((n) => n.pc)), [scale]);
  const nameOf = useMemo(() => Object.fromEntries(scale.map((n) => [n.pc, n.name])), [scale]);
  const rootOf = useCallback((mk) => scale[MODES[mk].degree].pc, [scale]);
  const keyName = (mk) => `${fmt(scale[MODES[mk].degree].name)} ${MODES[mk].suffix}`;

  const shownMode = feelMode || activeMode;
  const rootPc = rootOf(shownMode);
  const M = MODES[shownMode];

  const boxRange = useCallback((k) => {
    const rMinor = mod12(scale[5].pc - 4);
    const start = rMinor + BOX_OFFSETS[k - 1];
    let lo = start - 1, hi = start + 3;
    if (hi > 15) { lo -= 12; hi -= 12; }
    if (lo < 0) lo = 0;
    return [lo, hi];
  }, [scale]);
  const range = box ? boxRange(box) : null;

  /* ---------- playback helpers ---------- */
  const at = (sec, fn) => timers.current.push(setTimeout(fn, Math.max(0, sec) * 1000));
  const stopAll = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    audio.stopAll();
    setPlaying(null);
    setTargets(null);
    setFeelMode(null);
    setNowPlaying(null);
    setLickIdx(-1);
    setJamPos(null);
    setTrail(new Set());
  }, []);
  useEffect(() => () => stopAll(), [stopAll]);
  const light = (pos) => {
    setPlaying(pos);
    setTrail((prev) => new Set(prev).add(`${pos.s}-${pos.f}`));
  };
  const speed = slow ? 0.7 : 1;

  /* ---------- key changes (always stop playback first) ---------- */
  const chooseMode = (mk) => { stopAll(); setActiveMode(mk); };
  const pickRoot = (pc) => { stopAll(); setParentPc(parentFromRoot(pickBy, pc)); setActiveMode(pickBy); };

  /* ---------- scale path ---------- */
  const scalePath = useMemo(() => {
    const rp = rootOf(activeMode);
    let lo, hi;
    if (box) [lo, hi] = boxRange(box);
    else { const ra = mod12(rp - 4); lo = Math.max(0, ra - 1); hi = ra + 3; }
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

  /* ---------- lick ---------- */
  const lick = useMemo(() => {
    const L = LICKS[activeMode];
    const Mo = MODES[activeMode];
    const lroot = 50 + mod12(rootOf(activeMode) - 2);
    const center = locate(lroot, 6).f + 1;
    return {
      ...L,
      notes: L.steps.map((st) => {
        const semi = stepToSemi(Mo.steps, st);
        const midi = lroot + semi;
        return { midi, semi, ...locate(midi, center) };
      }),
    };
  }, [activeMode, rootOf]);

  const triadOf = (mk, bass) => [bass, bass + 7, bass + 12, bass + 12 + MODES[mk].steps[2]];
  const pcsTargets = (pcs) => ({ pcs: new Set(pcs), names: {} });

  /* ---------- 1. Scale path ---------- */
  const playScale = () => {
    stopAll();
    const base = audio.ensure().currentTime + 0.12;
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
    const base = audio.ensure().currentTime + 0.12;
    const SEG = 4.6;
    setNowPlaying("feel");
    MODE_KEYS.forEach((mk, k) => {
      const m = MODES[mk];
      const rp = rootOf(mk);
      const t0 = k * SEG;
      audio.drone(triadOf(mk, 40 + mod12(rp - 4)), base + t0, SEG - 0.1);
      at(t0 + 0.1, () => {
        setFeelMode(mk);
        setTargets(pcsTargets([rp, mod12(rp + m.steps[2]), mod12(rp + 7)]));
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
    at(3 * SEG + 0.3, () => { setFeelMode(null); setTargets(null); setPlaying(null); setNowPlaying(null); });
  };

  /* ---------- 3. Lick ---------- */
  const lickDrone = (when, dur) => audio.drone(triadOf(activeMode, 40 + mod12(rootOf(activeMode) - 4)), when, dur, 0.07);
  const playLick = () => {
    stopAll();
    const base = audio.ensure().currentTime + 0.15;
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
    const now = audio.ensure().currentTime;
    if (i === 0) setTrail(new Set());
    lickDrone(now, 1.8);
    audio.pluck(n.midi, now + 0.02, 0.85);
    light(n);
    setLickIdx(i);
    setNowPlaying("step");
  };

  /* ---------- Song advisor ---------- */
  const suggestions = useMemo(() => searchSongs(query), [query]);

  const selectSong = (s) => {
    const a = analyzeSong(s);
    setSong(a);
    setQuery(s.a && s.a !== "—" ? `${s.t} — ${s.a}` : s.t);
    setShowSug(false);
    setPasteOpen(false);
  };

  const loadSong = (a = song) => {
    if (!a) return;
    stopAll();
    setParentPc(a.parentPc);
    setActiveMode(a.mk);
    setPickBy(a.mk);
  };

  const jamOverSong = (a = song) => {
    if (!a) return;
    loadSong(a);
    const seq = [];
    a.sections.forEach((sec, si) => sec.chords.forEach((c, ci) => { if (!c.bad) seq.push({ c, si, ci, beats: sec.beats }); }));
    if (!seq.length) return;
    const beatSec = 60 / a.song.bpm / speed;
    const ctx = audio.ensure();
    let when = ctx.currentTime + 0.2;
    let i = 0;
    setNowPlaying("jam");
    const tick = () => {
      const ev = seq[i % seq.length];
      const dur = ev.beats * beatSec;
      audio.chord(ev.c, when, dur, beatSec);
      at(when - ctx.currentTime, () => {
        setJamPos({ si: ev.si, ci: ev.ci });
        setTargets({
          pcs: new Set(ev.c.tones.map((t) => t.pc)),
          names: Object.fromEntries(ev.c.tones.map((t) => [t.pc, t.name])),
          chord: ev.c,
        });
      });
      when += dur;
      i++;
      at(when - ctx.currentTime - 0.35, tick); // schedule ahead, loops until Stop
    };
    tick();
    setTimeout(() => fretRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  };

  const analyzePasted = () => {
    const chords = extractChords(pasteText);
    if (!chords.length) {
      setPasteError("I couldn't find any chords. Try something like: Am F C G");
      return;
    }
    setPasteError("");
    const k = detectKey(chords);
    const name = spellScale(parentFromRoot(k.mode, k.rootPc))[MODES[k.mode].degree].name;
    const syms = chords.map((c) => c.sym).filter((s, i, arr) => i === 0 || s !== arr[i - 1]).slice(0, 32);
    const title = query.trim() && !suggestions.length ? query.trim() : "Your song";
    const s = { t: title, a: "", g: "From your chords", k: name, m: k.mode, bpm: 90, s: [["Your progression", syms.join(" ")]], custom: true, fit: k.fit };
    setSong(analyzeSong(s));
    setQuery(title === "Your song" ? "" : title);
    setPasteOpen(false);
  };

  /* ---------- fretboard ---------- */
  const tap = (s, f) => {
    audio.pluck(STRINGS[s].midi + f, undefined, 0.85);
    const id = ++rippleId.current;
    setRipples((r) => [...r, { id, s, f }]);
    setTimeout(() => setRipples((r) => r.filter((x) => x.id !== id)), 650);
  };

  const pickerRoots = useMemo(() => FRETS.slice(0, 12).map((pc) => {
    const par = parentFromRoot(pickBy, pc);
    return { pc, label: fmt(spellScale(par)[MODES[pickBy].degree].name), selected: par === parentPc && rootOf(pickBy) === pc };
  }), [pickBy, parentPc, rootOf]);

  const rootRing = { [rootOf("major")]: MODES.major.color, [rootOf("minor")]: MODES.minor.color, [rootOf("dorian")]: MODES.dorian.color };

  const renderNode = (s, f) => {
    const midi = STRINGS[s].midi + f;
    const pc = midi % 12;
    const isPlay = playing && playing.s === s && playing.f === f;
    const ripEls = ripples.filter((r) => r.s === s && r.f === f).map((r) => (
      <span key={r.id} className="stm-ripple" style={{ borderColor: scalePcs.has(pc) ? M.color : "#e2e8f0" }} />
    ));
    const isTarget = targets && targets.pcs.has(pc);
    const inBox = !range || (f >= range[0] && f <= range[1]);

    if (!scalePcs.has(pc)) {
      // Non-scale frets stay empty wood — except a chord tone that steps outside the key during a jam.
      if (!isTarget) return <>{ripEls}</>;
      return (
        <>
          {ripEls}
          <span className="stm-node stm-outside" style={{ opacity: inBox ? 1 : 0.2 }}>
            {fmt(targets.names[pc] || PARENT_NAMES[pc])}
          </span>
        </>
      );
    }
    const rel = mod12(pc - rootPc);
    const iv = INTERVAL[rel];
    const isRoot = pc === rootPc;
    const isChord = iv === "3" || iv === "b3" || iv === "5";
    const onTrail = trail.has(`${s}-${f}`);
    const pentaOff = penta && M.pentaDrop.includes(rel);

    let label = "";
    if (labelMode === "notes") label = fmt(nameOf[pc]);
    else if (labelMode === "intervals") label = fmt(iv);
    else if (labelMode === "fingers" && range && inBox) label = f === 0 ? "O" : String(Math.max(1, Math.min(4, f - range[0])));

    const shadows = [];
    let bg, fg, border;
    if (isRoot) { bg = M.color; fg = "#0b0b0f"; border = M.color; shadows.push(`0 0 14px ${M.color}aa`); }
    else if (isChord) { bg = `${M.color}38`; fg = "#fff"; border = M.color; }
    else { bg = "rgba(10,13,20,0.9)"; fg = "#e2e8f0"; border = "rgba(203,213,225,0.55)"; }
    if (allRoots && rootRing[pc]) shadows.unshift(`0 0 0 2px ${BG}, 0 0 0 4.5px ${rootRing[pc]}`);
    if (onTrail && !isPlay) shadows.unshift(`0 0 0 2px ${M.color}`);
    if (isPlay) { bg = "#fff"; fg = "#0b0b0f"; shadows.length = 0; shadows.push(`0 0 0 3px ${M.color}`, `0 0 22px 4px ${M.color}`); }

    let opacity = inBox || isPlay ? 1 : 0.16;
    if (pentaOff && !isPlay && !isTarget) opacity *= 0.3;

    return (
      <>
        {ripEls}
        <span
          className={`stm-node ${isTarget && !isPlay ? "stm-target" : ""}`}
          style={{
            background: bg, color: fg, borderColor: border,
            boxShadow: shadows.join(", ") || "none",
            opacity,
            transform: isPlay ? "scale(1.28)" : pentaOff ? "scale(0.82)" : "scale(1)",
            "--glow": M.color,
            zIndex: isPlay ? 5 : 2,
          }}
        >
          {label}
        </span>
      </>
    );
  };

  const shownRotation = useMemo(() => {
    const i = MODES[shownMode].degree;
    return [...scale.slice(i), ...scale.slice(0, i)];
  }, [scale, shownMode]);

  const busy = !!nowPlaying && nowPlaying !== "step";
  const songLoaded = song && song.parentPc === parentPc && song.mk === activeMode;
  const jamChord = nowPlaying === "jam" && targets?.chord ? targets.chord : null;
  const chordsUrl = (q) => `https://www.google.com/search?q=${encodeURIComponent(`${q} ${/[֐-׿]/.test(q) ? "אקורדים" : "chords"}`)}`;

  /* =======================================================================
     RENDER
     ======================================================================= */
  return (
    <div className="min-h-screen w-full overflow-x-hidden text-slate-100" style={{ background: BG, fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
      <style>{CSS}</style>
      <div className="mx-auto max-w-6xl px-3 pb-16 pt-5 sm:px-6">
        {/* Header */}
        <header className="mb-4 flex items-center justify-between gap-3">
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

        {/* ===== Song search ===== */}
        <section className="relative mb-4 rounded-2xl p-3 ring-1 ring-white/10 sm:p-4" style={{ background: `linear-gradient(135deg, #1a1430, ${PANEL} 45%, #0f1d24)` }}>
          <div className="mb-2 flex items-center gap-2">
            <Music size={16} className="text-amber-400" />
            <h2 className="text-sm font-extrabold sm:text-base">Find Song Scale &amp; Improv Guide</h2>
          </div>
          <div className="relative">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShowSug(true); }}
              onFocus={() => setShowSug(true)}
              onBlur={() => setTimeout(() => setShowSug(false), 150)}
              onKeyDown={(e) => { if (e.key === "Enter" && suggestions[0]) selectSong(suggestions[0]); if (e.key === "Escape") setShowSug(false); }}
              placeholder='Type a song… "Hotel California", "Oye Como Va", "הנה מה טוב"'
              dir="auto"
              className="h-12 w-full rounded-xl bg-black/40 pl-10 pr-10 text-base text-white placeholder-slate-500 outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-amber-400"
              aria-label="Search for a song"
            />
            {query && (
              <button onClick={() => { setQuery(""); setShowSug(false); }} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-white" aria-label="Clear search">
                <X size={16} />
              </button>
            )}
            {showSug && query && suggestions.length > 0 && (
              <ul className="absolute left-0 right-0 top-[52px] z-30 overflow-hidden rounded-xl ring-1 ring-white/15 shadow-2xl" style={{ background: "#151a27" }}>
                {suggestions.map((s) => (
                  <li key={s.t + s.a}>
                    <button
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectSong(s)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-white/5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{s.t}</span>
                        <span className="block truncate text-xs text-slate-400">{s.a} · {s.g}{s.al?.[0] && /[֐-׿]/.test(s.al[0]) ? ` · ${s.al[0]}` : ""}</span>
                      </span>
                      <span className="shrink-0 rounded-md px-2 py-0.5 text-xs font-extrabold" style={{ background: `${MODES[s.m].color}26`, color: MODES[s.m].color }}>
                        {fmt(s.k)} {MODES[s.m].suffix}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {query && !suggestions.length && !song?.custom && (
            <div className="mt-3 rounded-xl bg-black/30 p-3 text-sm ring-1 ring-white/10">
              <p className="text-slate-300">
                <span className="font-bold text-white">“{query}”</span> isn't in the built-in list yet. Paste its chords and I'll work out the key and your improv scale.
              </p>
              <a href={chordsUrl(query)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:underline">
                Look up the chords <ExternalLink size={12} />
              </a>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <button onClick={() => setPasteOpen((v) => !v)} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/5 px-3 font-semibold text-slate-200 ring-1 ring-white/10 hover:bg-white/10">
              <ClipboardPaste size={14} /> Paste any song's chords
            </button>
            <span>{SONGS.length} songs built in · works with Hebrew chord sheets too</span>
          </div>

          {(pasteOpen || (query && !suggestions.length && !song?.custom)) && (
            <div className="mt-3">
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={3}
                dir="auto"
                placeholder={"Paste chords or a whole chord sheet (lyrics are ignored), e.g.\nAm  F  C  G"}
                className="w-full rounded-xl bg-black/40 p-3 text-base text-white placeholder-slate-500 outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-amber-400"
              />
              <div className="mt-2 flex items-center gap-3">
                <button onClick={analyzePasted} className="min-h-[44px] rounded-xl bg-amber-400 px-4 text-sm font-extrabold text-slate-900 active:scale-95">
                  Analyze chords
                </button>
                {pasteError && <span className="text-xs text-rose-400">{pasteError}</span>}
              </div>
            </div>
          )}
        </section>

        {/* ===== Song breakdown ===== */}
        {song && (
          <SongCard
            a={song}
            loaded={songLoaded}
            jamming={nowPlaying === "jam"}
            jamPos={jamPos}
            onLoad={() => loadSong()}
            onJam={() => (nowPlaying === "jam" ? stopAll() : jamOverSong())}
            onClose={() => { if (nowPlaying === "jam") stopAll(); setSong(null); setQuery(""); }}
            onPenta={() => { loadSong(); setPenta(true); }}
          />
        )}

        {/* ===== Key picker ===== */}
        <section className="mb-4 rounded-2xl p-3 ring-1 ring-white/10 sm:p-4" style={{ background: PANEL }}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-300">Or pick a key as</span>
            <div className="min-w-[240px] flex-1 sm:max-w-sm">
              <Seg small value={pickBy} onChange={setPickBy} options={MODE_KEYS.map((k) => ({ v: k, l: MODES[k].suffix }))} />
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {pickerRoots.map((r) => (
              <button
                key={r.pc}
                onClick={() => pickRoot(r.pc)}
                className="min-h-[42px] rounded-lg text-sm font-bold transition active:scale-95"
                style={r.selected
                  ? { background: MODES[pickBy].color, color: "#0b0b0f", boxShadow: `0 0 14px ${MODES[pickBy].color}88` }
                  : { background: "rgba(255,255,255,0.05)", color: "#e2e8f0" }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </section>

        {/* ===== Companion cards ===== */}
        <section className="mb-3 grid grid-cols-3 gap-2 sm:gap-3">
          {MODE_KEYS.map((mk) => {
            const m = MODES[mk];
            const rp = rootOf(mk);
            const active = shownMode === mk;
            const triad = [rp, mod12(rp + m.steps[2]), mod12(rp + 7)].map((p) => fmt(nameOf[p]));
            return (
              <button
                key={mk}
                onClick={() => chooseMode(mk)}
                className="relative overflow-hidden rounded-2xl p-2.5 text-left transition active:scale-[0.98] sm:p-4"
                style={{
                  background: active ? `linear-gradient(160deg, ${m.color}30, ${PANEL} 70%)` : PANEL,
                  boxShadow: active ? `0 0 0 2px ${m.color}, 0 8px 30px -8px ${m.color}88` : "0 0 0 1px rgba(255,255,255,0.08)",
                }}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="rounded-md px-1.5 py-0.5 text-[11px] font-black sm:text-xs" style={{ background: m.color, color: "#0b0b0f" }}>{m.roman}</span>
                  {active && <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: m.color }} />}
                </div>
                <div className="text-[11px] font-semibold text-slate-400 sm:text-xs">{m.title}</div>
                <div className="text-base font-extrabold leading-tight sm:text-2xl" style={{ color: active ? m.color : "#f8fafc" }}>{keyName(mk)}</div>
                <div className="mt-1 hidden text-xs text-slate-300 sm:block">{m.vibe}</div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.steps.map((st) => {
                    const iv = INTERVAL[st];
                    const sig = iv === m.signature;
                    return (
                      <span key={st} className="rounded px-1 text-[10px] font-bold sm:text-xs" style={sig ? { background: m.color, color: "#0b0b0f" } : { color: "#cbd5e1" }}>
                        {fmt(iv)}
                      </span>
                    );
                  })}
                </div>
                <div className="mt-1.5 text-[10px] text-slate-400 sm:text-xs">
                  Home chord <span className="font-bold text-slate-100">{triad.join(" · ")}</span>
                </div>
                <div className="mt-0.5 hidden text-[11px] sm:block" style={{ color: m.color }}>{m.sigText}</div>
              </button>
            );
          })}
        </section>

        {/* Shared notes */}
        <section className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl px-3 py-2 ring-1 ring-white/10" style={{ background: PANEL }}>
          <span className="mr-1 text-xs font-semibold text-slate-300">Same 7 notes, starting from home:</span>
          {shownRotation.map((n, i) => {
            const st = MODES[shownMode].steps[i];
            const off = penta && MODES[shownMode].pentaDrop.includes(st);
            return (
              <span key={n.pc} className="rounded-md px-2 py-0.5 text-sm font-bold"
                style={i === 0 ? { background: M.color, color: "#0b0b0f" } : { background: "rgba(255,255,255,0.07)", opacity: off ? 0.4 : 1 }}>
                {fmt(n.name)}
                <span className="ml-1 text-[10px] font-semibold opacity-70">{fmt(INTERVAL[st])}</span>
              </span>
            );
          })}
        </section>

        {/* Fretboard controls */}
        <section className="mb-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Seg small value={labelMode} onChange={setLabelMode} options={[{ v: "notes", l: "Notes" }, { v: "intervals", l: "Intervals" }, { v: "fingers", l: "Fingers" }]} />
          <Seg small value={orientation} onChange={setOrientation} options={[
            { v: "h", l: "Horizontal", icon: <RectangleHorizontal size={14} /> },
            { v: "v", l: "Vertical", icon: <RectangleVertical size={14} /> },
          ]} />
          <div className="flex items-center gap-2">
            <span className="pl-1 text-xs font-semibold text-slate-300">Box</span>
            <div className="flex-1">
              <Seg small value={box} onChange={setBox} options={[{ v: 0, l: "All" }, ...[1, 2, 3, 4, 5].map((b) => ({ v: b, l: String(b) }))]} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <ToggleWide on={allRoots} onClick={() => setAllRoots((v) => !v)} icon={<Crosshair size={14} />} label="All 3 roots"
              extra={<span className="flex gap-0.5">{MODE_KEYS.map((k) => <span key={k} className="h-2 w-2 rounded-full" style={{ background: MODES[k].color }} />)}</span>} />
            <ToggleWide on={penta} onClick={() => setPenta((v) => !v)} icon={<Target size={14} />} label="Pentatonic" />
          </div>
        </section>
        {labelMode === "fingers" && !box && <p className="mb-2 text-xs text-slate-400">Pick a Box (1–5) to see which finger plays each note.</p>}

        {/* Status line */}
        <div ref={fretRef} className="mb-2 min-h-[32px] text-sm">
          {jamChord ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-extrabold" style={{ background: `${M.color}26`, color: M.color }}>
                <Drum size={15} /> {fmt(jamChord.sym)}
              </span>
              <span className="text-xs text-slate-300">
                Target: <b className="text-white">{jamChord.tones.slice(0, 3).map((t) => fmt(t.name)).join(" · ")}</b>
                {jamChord.tones.some((t) => !scalePcs.has(t.pc)) && <span className="ml-1 text-rose-300">(dashed = outside the scale)</span>}
              </span>
              <button onClick={stopAll} className="ml-auto inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-bold">
                <Square size={11} fill="currentColor" /> Stop jam
              </button>
            </div>
          ) : feelMode ? (
            <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold" style={{ background: `${MODES[feelMode].color}22`, color: MODES[feelMode].color }}>
              <Waves size={15} /> Now: {keyName(feelMode)} — land on {fmt(MODES[feelMode].steps[2] === 4 ? "1 · 3 · 5" : "1 · b3 · 5")} (pulsing)
            </span>
          ) : (
            <span className="text-xs text-slate-400">Tap any fret to hear it. Filled node = home ({fmt(nameOf[rootPc])}); outlined = home-chord notes.</span>
          )}
        </div>

        <Fretboard orientation={orientation} renderNode={renderNode} onTap={tap} range={range} color={M.color} />

        {/* Listen & follow along */}
        <section className="mt-4 rounded-2xl p-3 ring-1 ring-white/10 sm:p-4" style={{ background: PANEL }}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold">Listen &amp; follow along</h2>
            <div className="flex gap-2">
              <Toggle on={slow} onClick={() => setSlow((v) => !v)} icon={<Gauge size={15} />} label="Slow-mo 0.7×" />
              <Toggle on={stepMode} onClick={() => { stopAll(); setStepMode((v) => !v); }} icon={<Footprints size={15} />} label="Step-through" />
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

          <div className="mt-3 rounded-xl bg-black/30 p-3 ring-1 ring-white/5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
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
                <button onClick={() => stepLick(-1)} className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 active:scale-95" aria-label="Previous note"><ChevronLeft size={20} /></button>
              )}
              {lick.notes.map((n, i) => {
                const iv = INTERVAL[mod12(n.semi)];
                const on = i === lickIdx;
                const sig = iv === MODES[activeMode].signature;
                return (
                  <div key={i} className="flex min-w-[42px] flex-col items-center rounded-lg px-2 py-1 transition"
                    style={{
                      background: on ? MODES[activeMode].color : "rgba(255,255,255,0.06)",
                      color: on ? "#0b0b0f" : "#f1f5f9",
                      boxShadow: sig && !on ? `inset 0 0 0 1.5px ${MODES[activeMode].color}` : "none",
                      transform: on ? "translateY(-2px)" : "none",
                    }}>
                    <span className="text-sm font-extrabold">{fmt(nameOf[n.midi % 12])}</span>
                    <span className="text-[10px] font-semibold opacity-75">{fmt(iv)}</span>
                    <span className="text-[9px] opacity-60">{STRINGS[n.s].name}{n.f}</span>
                  </div>
                );
              })}
              {stepMode && (
                <button onClick={() => stepLick(1)} className="grid h-11 w-11 place-items-center rounded-xl active:scale-95" style={{ background: MODES[activeMode].color, color: "#0b0b0f" }} aria-label="Next note"><ChevronRight size={20} /></button>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">Under each note: string + fret (e.g. A5 = A string, 5th fret). Outlined notes are this mood's signature sound.</p>
          </div>
        </section>

        <p className="mt-4 text-center text-[11px] text-slate-500">iPhone: if you hear nothing, turn off the silent switch and tap once more.</p>
      </div>
    </div>
  );
}

/* =========================================================================
   SONG BREAKDOWN CARD
   ========================================================================= */
function SongCard({ a, loaded, jamming, jamPos, onLoad, onJam, onClose, onPenta }) {
  const { song, mk, scale } = a;
  const M = MODES[mk];
  const rootName = fmt(song.k);
  const fam = MODE_KEYS.map((k) => ({ k, name: `${fmt(scale[MODES[k].degree].name)} ${MODES[k].suffix}` }));

  return (
    <section className="mb-4 overflow-hidden rounded-2xl ring-1 ring-white/10" style={{ background: PANEL }}>
      <div className="p-3 sm:p-4" style={{ background: `linear-gradient(120deg, ${M.color}2e, transparent 60%)` }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-300">{[song.a, song.g].filter(Boolean).join(" · ")}</div>
            <h3 className="truncate text-xl font-extrabold sm:text-2xl" dir="auto">{song.t}</h3>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-slate-300 hover:text-white" aria-label="Close song">
            <X size={16} />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-lg px-3 py-1.5 text-base font-extrabold sm:text-lg" style={{ background: M.color, color: "#0b0b0f" }}>
            {rootName} {M.suffix} <span className="text-sm font-bold opacity-70">({M.greek})</span>
          </span>
          <span className="text-xs text-slate-300">≈ {song.bpm} BPM</span>
        </div>
        {song.ck && <p className="mt-2 text-xs text-slate-400">Shown in a common sing-along key. Recordings may differ, so transpose to match your version.</p>}
        {song.custom && <p className="mt-2 text-xs text-slate-400">Key detected from your chords ({Math.round(song.fit * 100)}% of chord notes fit this scale).</p>}

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="text-xs font-semibold text-slate-400">Same-note family:</span>
          {fam.map((f) => (
            <span key={f.k} className="rounded-md px-2 py-0.5 text-xs font-bold"
              style={f.k === mk ? { background: `${MODES[f.k].color}33`, color: MODES[f.k].color, boxShadow: `inset 0 0 0 1px ${MODES[f.k].color}` } : { background: "rgba(255,255,255,0.06)", color: MODES[f.k].color }}>
              {MODES[f.k].roman} · {f.name}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4">
        {/* Best scale */}
        <div className="rounded-xl bg-black/30 p-3 ring-1 ring-white/5">
          <div className="mb-1 text-xs font-bold text-amber-400">#1 BEST SCALE FOR THE WHOLE SONG</div>
          <div className="text-lg font-extrabold">{a.best.scale}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {a.best.notes.map((n, i) => (
              <span key={i} className="rounded bg-white/10 px-1.5 text-sm font-bold">{fmt(n)}</span>
            ))}
          </div>
          <p className="mt-2 text-sm text-slate-200">{a.best.text}</p>
          {song.tip && <p className="mt-2 text-sm text-slate-300"><span className="font-bold text-white">Song tip:</span> {song.tip}</p>}
          <button onClick={onPenta} className="mt-2 text-xs font-semibold underline decoration-dotted" style={{ color: M.color }}>
            Show the pentatonic on the fretboard
          </button>
        </div>

        {/* Changes to watch */}
        <div className="rounded-xl bg-black/30 p-3 ring-1 ring-white/5">
          <div className="mb-1 text-xs font-bold text-cyan-400">CHORD CHANGES TO WATCH</div>
          {a.outsideMoves.length ? (
            <ul className="space-y-1.5 text-sm text-slate-200">
              {a.outsideMoves.slice(0, 5).map((o) => (
                <li key={o.key}>
                  Over <b className="text-white">{fmt(o.chord)}</b>: play <b style={{ color: M.color }}>{fmt(o.note)}</b>
                  {o.replaces && <> instead of {fmt(o.replaces)}</>}
                  <span className="text-xs text-slate-400"> ({o.section})</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-200">Every chord stays inside the scale, so you can improvise freely. To sound pro, land on each chord's <b>3rd</b> (shown under the chord) as it arrives.</p>
          )}
          <p className="mt-2 text-xs text-slate-400">During the jam, each chord's notes pulse on the fretboard. Land on them when the chord changes.</p>
        </div>
      </div>

      {/* Progression */}
      <div className="px-3 pb-3 sm:px-4 sm:pb-4">
        {a.sections.map((sec, si) => (
          <div key={si} className="mb-2">
            <div className="mb-1 text-xs font-semibold text-slate-400">{sec.name}</div>
            <div className="flex flex-wrap gap-1.5">
              {sec.chords.map((c, ci) => {
                const on = jamPos && jamPos.si === si && jamPos.ci === ci;
                const out = !c.bad && c.outside.length > 0;
                return (
                  <div key={ci} className="flex min-w-[52px] flex-col items-center rounded-lg px-2 py-1 transition"
                    style={{
                      background: on ? M.color : "rgba(255,255,255,0.06)",
                      color: on ? "#0b0b0f" : "#f8fafc",
                      boxShadow: out && !on ? "inset 0 0 0 1.5px #fb7185" : "none",
                      transform: on ? "translateY(-2px) scale(1.05)" : "none",
                    }}>
                    <span className="text-sm font-extrabold">{fmt(c.sym)}</span>
                    {!c.bad && <span className="text-[10px] font-semibold opacity-70">{c.roman}</span>}
                    {!c.bad && <span className="text-[10px] font-bold opacity-90">→ {fmt(c.target.name)}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <p className="mb-3 text-[11px] text-slate-400">Under each chord: its role in the key and the note to land on. Red outline = it borrows a note from outside the scale.</p>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={onLoad} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl text-sm font-extrabold ring-1 transition active:scale-95"
            style={loaded ? { background: "rgba(255,255,255,0.06)", color: "#94a3b8", borderColor: "transparent" } : { background: "rgba(255,255,255,0.1)", color: "#fff" }}>
            <Guitar size={16} /> {loaded ? "On the fretboard" : "Load onto fretboard"}
          </button>
          <button onClick={onJam} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition active:scale-95"
            style={{ background: M.color, color: "#0b0b0f", boxShadow: jamming ? `0 0 20px ${M.color}` : "none" }}>
            {jamming ? <><Square size={14} fill="currentColor" /> Stop jam</> : <><Play size={16} fill="currentColor" /> Jam over song</>}
          </button>
        </div>
      </div>
    </section>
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
      `repeating-linear-gradient(${H ? "0deg" : "90deg"}, rgba(0,0,0,0.12) 0 2px, transparent 2px 7px), linear-gradient(${H ? "180deg" : "90deg"}, #3a2215, #24130b 55%, #321d12)`,
  };
  return (
    <div className={`rounded-2xl p-2 ring-1 ring-white/10 sm:p-3 ${H ? "overflow-x-auto" : ""}`} style={{ background: "#0c0f17", WebkitOverflowScrolling: "touch" }}>
      <div className={H ? "flex min-w-[700px] w-full" : "flex w-full flex-col"}>
        {H && (
          <div className="flex w-5 shrink-0 flex-col pr-1">
            {stringOrder.map((s) => <div key={s} className="flex h-10 items-center justify-end text-[10px] font-bold text-slate-400">{STRINGS[s].name}</div>)}
          </div>
        )}
        {!H && (
          <div className="flex pl-6">
            {stringOrder.map((s) => <div key={s} className="flex-1 pb-1 text-center text-[10px] font-bold text-slate-400">{STRINGS[s].name}</div>)}
          </div>
        )}
        {FRETS.map((f) => {
          const inRange = range && f >= range[0] && f <= range[1];
          const outer = H
            ? { flex: f === 0 ? "0 0 42px" : `${Math.pow(0.965, f)} 1 0`, minWidth: f === 0 ? 42 : 40 }
            : { height: f === 0 ? 40 : Math.round(50 * Math.pow(0.975, f)) };
          const fretLine = f === 0 ? "6px solid #e9e1cb" : "2px solid #a9adb5";
          const woodStyle = {
            ...(f === 0 ? { background: "#141820" } : wood),
            ...(H ? { borderRight: fretLine } : { borderBottom: fretLine }),
            boxShadow: inRange ? `inset 0 0 0 999px ${color}1f` : "none",
          };
          return (
            <div key={f} className={`flex ${H ? "flex-col" : "flex-row"}`} style={outer}>
              {!H && <div className="flex w-6 shrink-0 items-center justify-center text-[10px] font-bold" style={{ color: inRange ? color : "#7c8799" }}>{f}</div>}
              <div className={`relative flex flex-1 ${H ? "flex-col" : "flex-row"}`} style={woodStyle}>
                {SINGLE_DOTS.includes(f) && <Inlay H={H} pos={50} />}
                {f === 12 && (<><Inlay H={H} pos={33.3} /><Inlay H={H} pos={66.7} /></>)}
                {stringOrder.map((s) => (
                  <div key={s} onClick={() => onTap(s, f)}
                    className="relative flex cursor-pointer select-none items-center justify-center"
                    style={{ flex: H ? "0 0 40px" : "1 1 0%", touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>
                    <span className="pointer-events-none absolute"
                      style={H
                        ? { left: 0, right: 0, top: "50%", height: STRINGS[s].thick, marginTop: -STRINGS[s].thick / 2, background: STRINGS[s].wound ? "linear-gradient(#e7c98f,#9c7a45)" : "linear-gradient(#f4f6f8,#9aa1aa)", opacity: f === 0 ? 0.55 : 0.95 }
                        : { top: 0, bottom: 0, left: "50%", width: STRINGS[s].thick, marginLeft: -STRINGS[s].thick / 2, background: STRINGS[s].wound ? "linear-gradient(90deg,#e7c98f,#9c7a45)" : "linear-gradient(90deg,#f4f6f8,#9aa1aa)", opacity: f === 0 ? 0.55 : 0.95 }} />
                    {renderNode(s, f)}
                  </div>
                ))}
              </div>
              {H && <div className="pt-1 text-center text-[10px] font-bold" style={{ color: inRange ? color : "#7c8799" }}>{f}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Inlay({ H, pos }) {
  return (
    <span className="pointer-events-none absolute h-3.5 w-3.5 rounded-full"
      style={{
        ...(H ? { top: `${pos}%`, left: "50%" } : { left: `${pos}%`, top: "50%" }),
        transform: "translate(-50%,-50%)",
        background: "radial-gradient(circle at 35% 30%, #ffffff, #e8e4f0 40%, #b9c6d6 75%, #9fb0c4)",
        boxShadow: "0 0 6px rgba(255,255,255,0.25)",
        opacity: 0.8,
      }} />
  );
}

/* =========================================================================
   SMALL UI PIECES
   ========================================================================= */
function Seg({ options, value, onChange, small }) {
  return (
    <div className="flex rounded-xl bg-white/5 p-1 ring-1 ring-white/10">
      {options.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)}
          className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 font-semibold transition ${small ? "text-xs" : "text-sm"} ${value === o.v ? "bg-white text-slate-900 shadow" : "text-slate-300 hover:text-white"}`}>
          {o.icon}{o.l}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onClick, icon, label }) {
  return (
    <button onClick={onClick}
      className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold ring-1 transition ${on ? "bg-white text-slate-900 ring-white" : "bg-white/5 text-slate-200 ring-white/10"}`}>
      {icon}{label}
    </button>
  );
}

function ToggleWide({ on, onClick, icon, label, extra }) {
  return (
    <button onClick={onClick}
      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold ring-1 transition ${on ? "bg-white text-slate-900 ring-white" : "bg-white/5 text-slate-200 ring-white/10"}`}>
      {icon}{label}{extra}
    </button>
  );
}

function ActionBtn({ color, active, onClick, icon, title, sub }) {
  return (
    <button onClick={onClick} className="flex min-h-[64px] items-center gap-3 rounded-xl p-3 text-left transition active:scale-[0.98]"
      style={{ background: active ? `${color}26` : "rgba(255,255,255,0.05)", boxShadow: active ? `0 0 0 1.5px ${color}` : "inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: color, color: "#0b0b0f" }}>
        {active ? <Square size={14} fill="currentColor" /> : icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-extrabold">{title}</span>
        <span className="block truncate text-xs text-slate-300">{sub}</span>
      </span>
      {!active && <Play size={14} className="ml-auto shrink-0 text-slate-400" />}
    </button>
  );
}

const CSS = `
.stm-node{position:relative;display:grid;place-items:center;width:28px;height:28px;border-radius:9999px;border:2px solid;font-size:11px;font-weight:800;line-height:1;pointer-events:none;transition:transform .14s ease, background .14s ease, opacity .2s ease, box-shadow .14s ease;}
.stm-outside{background:rgba(8,11,18,.92);color:#fecdd3;border:2px dashed #fb7185;z-index:3;animation:stm-out 1s ease-in-out infinite}
.stm-target{animation:stm-pulse 1s ease-in-out infinite;}
@keyframes stm-pulse{0%,100%{box-shadow:0 0 0 2px var(--glow),0 0 6px var(--glow)}50%{box-shadow:0 0 0 5px var(--glow),0 0 22px var(--glow)}}
@keyframes stm-out{0%,100%{box-shadow:0 0 4px #fb7185}50%{box-shadow:0 0 16px #fb7185}}
.stm-ripple{position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:9999px;border:2px solid;pointer-events:none;animation:stm-ripple .6s ease-out forwards;z-index:6}
@keyframes stm-ripple{from{transform:scale(.8);opacity:1}to{transform:scale(2.4);opacity:0}}
@media (prefers-reduced-motion:reduce){.stm-target,.stm-ripple,.stm-outside{animation:none}}
`;
