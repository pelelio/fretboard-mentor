import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  Play, Square, Route, Waves, ChevronLeft, ChevronRight, Gauge, Guitar, RectangleHorizontal,
  RectangleVertical, Crosshair, Search, X, Music, ExternalLink, Drum, Layers, MessageCircle,
  Mic2, ListMusic, Keyboard,
} from "lucide-react";
import {
  INTERVAL, PARENT_NAMES, MODES, MODE_KEYS, STRINGS, FRETS, BOX_OFFSETS,
  fmt, mod12, spellScale, parentFromRoot, stepToSemi, parseChord, extractChords, detectKey, analyzeSong, locate,
} from "./theory.js";
import { audio } from "./audio.js";
import { SONGS, searchSongs } from "./songs.js";
import { LICK_STYLES } from "./licks.js";

const BG = "#080B12";
const PANEL = "#111521";
const COLOR_NOTE = "#F472B6"; // pink ring for the 2 diatonic color notes
const CR_BPM = 88;
const FEEL_STEPS = [0, 2, 4, 5, 4, 2, 1, 0];
const FEEL_DURS = [0.45, 0.45, 0.45, 0.6, 0.45, 0.45, 0.45, 0.9];

function useMedia(query) {
  const [match, setMatch] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const h = () => setMatch(mq.matches);
    h();
    if (mq.addEventListener) mq.addEventListener("change", h);
    else mq.addListener(h);
    return () => (mq.removeEventListener ? mq.removeEventListener("change", h) : mq.removeListener(h));
  }, [query]);
  return match;
}

/** Positions + timing for a lick in the active key. */
function buildLick(lick, mk, rootPc) {
  const steps = MODES[mk].steps;
  const lroot = 50 + mod12(rootPc - 2); // D3 … C#4
  const center = locate(lroot, 7).f + 1;
  return {
    ...lick,
    notes: lick.steps.map((st) => {
      const semi = stepToSemi(steps, st);
      const midi = lroot + semi;
      return { midi, semi, ...locate(midi, center) };
    }),
  };
}

/* =========================================================================
   APP
   ========================================================================= */
export default function App() {
  const isDesktop = useMedia("(min-width: 768px)");

  // Key & display
  const [parentPc, setParentPc] = useState(0);
  const [pickBy, setPickBy] = useState("major");
  const [activeMode, setActiveMode] = useState("major");
  const [labelMode, setLabelMode] = useState("notes");
  const [orientation, setOrientation] = useState("v");
  const [box, setBox] = useState(0);
  const [allRoots, setAllRoots] = useState(false);
  const [colorLayer, setColorLayer] = useState(false);

  // Playback visuals
  const [playing, setPlaying] = useState(null);
  const [trail, setTrail] = useState(() => new Set());
  const [targets, setTargets] = useState(null); // { pcs:Set, chord? }
  const [feelMode, setFeelMode] = useState(null);
  const [nowPlaying, setNowPlaying] = useState(null); // scale | feel | lick | step | jam | cr
  const [phase, setPhase] = useState(null); // { kind:'count', n } | { kind:'call' } | { kind:'resp', bar, beat }
  const [slow, setSlow] = useState(false);
  const [ripples, setRipples] = useState([]);
  const [audioReady, setAudioReady] = useState(false);

  // Licks
  const [lickStyle, setLickStyle] = useState("blues");
  const [lickIdx, setLickIdx] = useState(-1);

  // Song analyzer
  const [tab, setTab] = useState("search");
  const [query, setQuery] = useState("");
  const [showSug, setShowSug] = useState(false);
  const [song, setSong] = useState(null);
  const [chordText, setChordText] = useState("");
  const [chordErr, setChordErr] = useState("");
  const [jamPos, setJamPos] = useState(null);

  const timers = useRef([]);
  const rippleId = useRef(0);
  const fretRef = useRef(null);

  /* ---------- iOS Safari audio unlock: first touch / click / key anywhere ---------- */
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
    const start = mod12(scale[5].pc - 4) + BOX_OFFSETS[k - 1];
    let lo = start - 1, hi = start + 3;
    if (hi > 15) { lo -= 12; hi -= 12; }
    if (lo < 0) lo = 0;
    return [lo, hi];
  }, [scale]);
  const range = box ? boxRange(box) : null;

  /* ---------- scheduling ---------- */
  const at = (sec, fn) => timers.current.push(setTimeout(fn, Math.max(0, sec) * 1000));
  const sched = (when, fn) => at(when - audio.ctx.currentTime, fn);
  const stopAll = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    audio.stopAll();
    setPlaying(null);
    setTargets(null);
    setFeelMode(null);
    setNowPlaying(null);
    setPhase(null);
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
  const countIn = (start, beat) => {
    for (let i = 0; i < 4; i++) {
      audio.click(start + i * beat, i === 0, 0.9);
      sched(start + i * beat, () => setPhase({ kind: "count", n: i + 1 }));
    }
    return start + 4 * beat;
  };
  const scrollToNeck = () => {
    if (!isDesktop) setTimeout(() => fretRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
  };

  const chooseMode = (mk) => { stopAll(); setActiveMode(mk); };
  const pickRoot = (pc) => { stopAll(); setParentPc(parentFromRoot(pickBy, pc)); setActiveMode(pickBy); };

  /* ---------- Scale path ---------- */
  const scalePath = useMemo(() => {
    const rp = rootOf(activeMode);
    let lo, hi;
    if (box) [lo, hi] = boxRange(box);
    else { const ra = mod12(rp - 4); lo = Math.max(0, ra - 1); hi = ra + 3; }
    const notes = [];
    STRINGS.forEach((st, s) => {
      for (let f = lo; f <= hi; f++) if (scalePcs.has((st.midi + f) % 12)) notes.push({ s, f, midi: st.midi + f });
    });
    notes.sort((a, b) => a.midi - b.midi || a.s - b.s);
    const uniq = notes.filter((n, i) => i === 0 || n.midi !== notes[i - 1].midi);
    const first = uniq.findIndex((n) => n.midi % 12 === rp);
    let last = -1;
    uniq.forEach((n, i) => { if (n.midi % 12 === rp) last = i; });
    const up = first >= 0 && last > first ? uniq.slice(first, last + 1) : uniq;
    return [...up, ...up.slice(0, -1).reverse()];
  }, [activeMode, box, boxRange, rootOf, scalePcs]);

  const playScale = () => {
    stopAll();
    const base = audio.now + 0.12;
    const step = 0.3 / speed;
    setNowPlaying("scale");
    scrollToNeck();
    scalePath.forEach((n, i) => {
      audio.pluck(n.midi, base + i * step, i === 0 || i === scalePath.length - 1 ? 0.9 : 0.75);
      sched(base + i * step, () => light(n));
    });
    sched(base + scalePath.length * step + 0.6, () => { setPlaying(null); setNowPlaying(null); });
  };

  /* ---------- Feel comparison ---------- */
  const triadOf = (mk, bass) => [bass, bass + 7, bass + 12, bass + 12 + MODES[mk].steps[2]];
  const playFeel = () => {
    stopAll();
    const base = audio.now + 0.12;
    const SEG = 4.6;
    setNowPlaying("feel");
    scrollToNeck();
    MODE_KEYS.forEach((mk, k) => {
      const m = MODES[mk];
      const rp = rootOf(mk);
      const t0 = base + k * SEG;
      audio.drone(triadOf(mk, 40 + mod12(rp - 4)), t0, SEG - 0.1);
      sched(t0, () => {
        setFeelMode(mk);
        setTargets({ pcs: new Set([rp, mod12(rp + m.steps[2]), mod12(rp + 7)]) });
        setTrail(new Set());
      });
      const mroot = 52 + mod12(rp - 4);
      const center = locate(mroot, 7).f + 1;
      let t = t0 + 0.2;
      FEEL_STEPS.forEach((st, i) => {
        const midi = mroot + stepToSemi(m.steps, st);
        const pos = locate(midi, center);
        audio.pluck(midi, t, 0.8);
        sched(t, () => light(pos));
        t += FEEL_DURS[i];
      });
    });
    sched(base + 3 * SEG + 0.2, () => { setFeelMode(null); setTargets(null); setPlaying(null); setNowPlaying(null); });
  };

  /* ---------- Lick trainer ---------- */
  const styleObj = LICK_STYLES.find((s) => s.key === lickStyle);
  const lick = useMemo(() => buildLick(styleObj.licks[activeMode], activeMode, rootOf(activeMode)), [styleObj, activeMode, rootOf]);
  const lickDrone = (when, dur) => audio.drone(triadOf(activeMode, 40 + mod12(rootOf(activeMode) - 4)), when, dur, 0.07);

  const playLick = () => {
    stopAll();
    const beat = 0.42 / speed;
    const base = audio.now + 0.15;
    const total = lick.beats.reduce((a, b) => a + b, 0) * beat;
    setNowPlaying("lick");
    scrollToNeck();
    lickDrone(base, total + 1.3);
    let t = base + 0.3;
    lick.notes.forEach((n, i) => {
      audio.pluck(n.midi, t, 0.85);
      sched(t, () => { light(n); setLickIdx(i); });
      t += lick.beats[i] * beat;
    });
    sched(t + 1.1, () => { setPlaying(null); setNowPlaying(null); setLickIdx(-1); });
  };
  const stepLick = (dir) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const len = lick.notes.length;
    const i = lickIdx < 0 || nowPlaying !== "step" ? (dir > 0 ? 0 : len - 1) : (lickIdx + dir + len) % len;
    const n = lick.notes[i];
    if (i === 0) setTrail(new Set());
    lickDrone(audio.now, 1.8);
    audio.pluck(n.midi, audio.now + 0.02, 0.85);
    light(n);
    setLickIdx(i);
    setNowPlaying("step");
  };

  /* ---------- Call & Response ---------- */
  const startCallResponse = () => {
    stopAll();
    const mk = activeMode;
    const rp = rootOf(mk);
    const tonic = parseChord(scale[MODES[mk].degree].name + (mk === "major" ? "" : "m"));
    const landing = new Set([rp, mod12(rp + MODES[mk].steps[2]), mod12(rp + 7)]);
    const lk = lick;
    const beat = 60 / (CR_BPM * speed);
    const lickBeats = lk.beats.reduce((a, b) => a + b, 0);
    const stretch = Math.min(1, 7.5 / lickBeats); // the Call always fits inside 2 bars
    setNowPlaying("cr");
    scrollToNeck();
    let T = countIn(audio.now + 0.25, beat);
    const cycle = () => {
      const t0 = T;
      for (let bar = 0; bar < 4; bar++) audio.chord(tonic, t0 + bar * 4 * beat, 4 * beat, beat, bar < 2 ? 0.75 : 1);
      for (let b = 0; b < 16; b++) audio.click(t0 + b * beat, b % 4 === 0, 0.35);
      sched(t0, () => { setPhase({ kind: "call" }); setTargets(null); setTrail(new Set()); });
      let t = t0;
      lk.notes.forEach((n, i) => {
        audio.pluck(n.midi, t, 0.95);
        sched(t, () => { light(n); setLickIdx(i); });
        t += lk.beats[i] * beat * stretch;
      });
      for (let b = 0; b < 8; b++) {
        sched(t0 + (8 + b) * beat, () => {
          if (b === 0) { setPlaying(null); setLickIdx(-1); setTargets({ pcs: landing }); }
          setPhase({ kind: "resp", bar: 1 + Math.floor(b / 4), beat: (b % 4) + 1 });
        });
      }
      T = t0 + 16 * beat;
      sched(T - 0.4, cycle);
    };
    cycle();
  };

  /* ---------- Song analyzer ---------- */
  const suggestions = useMemo(() => searchSongs(query), [query]);
  const selectSong = (s) => {
    setSong(analyzeSong(s));
    setQuery(s.a ? `${s.t} — ${s.a}` : s.t);
    setShowSug(false);
    loadSongInto(analyzeSong(s));
  };
  const loadSongInto = (a) => {
    stopAll();
    setParentPc(a.parentPc);
    setActiveMode(a.mk);
    setPickBy(a.mk);
  };
  const analyzeChords = () => {
    const chords = extractChords(chordText);
    if (!chords.length) { setChordErr("No chords found. Try: Am - F - C - G"); return; }
    setChordErr("");
    const k = detectKey(chords);
    const name = spellScale(parentFromRoot(k.mode, k.rootPc))[MODES[k.mode].degree].name;
    const syms = chords.map((c) => c.sym).filter((s, i, arr) => i === 0 || s !== arr[i - 1]).slice(0, 32);
    const s = { t: "Your progression", a: "", g: "Analyzed from your chords", k: name, m: k.mode, bpm: 90, s: [["Progression", syms.join(" ")]], custom: true, fit: k.fit };
    const a = analyzeSong(s);
    setSong(a);
    loadSongInto(a);
  };
  const jamOverSong = () => {
    if (!song) return;
    loadSongInto(song);
    const seq = [];
    song.sections.forEach((sec, si) => sec.chords.forEach((c, ci) => { if (!c.bad) seq.push({ c, si, ci, beats: sec.beats }); }));
    if (!seq.length) return;
    const beat = 60 / song.song.bpm / speed;
    let when = countIn(audio.now + 0.25, beat);
    let i = 0;
    setNowPlaying("jam");
    scrollToNeck();
    const tick = () => {
      const ev = seq[i % seq.length];
      const dur = ev.beats * beat;
      const start = when;
      audio.chord(ev.c, start, dur, beat);
      sched(start, () => {
        setPhase(null);
        setJamPos({ si: ev.si, ci: ev.ci });
        setTargets({ pcs: new Set(ev.c.tones.map((t) => t.pc)), chord: ev.c });
      });
      when += dur;
      i++;
      sched(when - 0.4, tick);
    };
    tick();
  };

  /* ---------- fretboard ---------- */
  const tap = (s, f) => {
    audio.pluck(STRINGS[s].midi + f, undefined, 0.85);
    const id = ++rippleId.current;
    setRipples((r) => [...r, { id, s, f }]);
    setTimeout(() => setRipples((r) => r.filter((x) => x.id !== id)), 650);
  };

  const rootRing = { [rootOf("major")]: MODES.major.color, [rootOf("minor")]: MODES.minor.color, [rootOf("dorian")]: MODES.dorian.color };

  const renderNode = (s, f) => {
    const pc = (STRINGS[s].midi + f) % 12;
    const ripEls = ripples.filter((r) => r.s === s && r.f === f).map((r) => (
      <span key={r.id} className="stm-ripple" style={{ borderColor: scalePcs.has(pc) ? M.color : "#e2e8f0" }} />
    ));
    if (!scalePcs.has(pc)) return <>{ripEls}</>; // Zero-clutter: non-scale frets stay empty wood

    const isPlay = playing && playing.s === s && playing.f === f;
    const isTarget = targets && targets.pcs.has(pc);
    const inBox = !range || (f >= range[0] && f <= range[1]);
    const rel = mod12(pc - rootPc);
    const iv = INTERVAL[rel];
    const isRoot = pc === rootPc;
    const isChordTone = iv === "3" || iv === "b3" || iv === "5";
    const isColor = colorLayer && M.pentaDrop.includes(rel);
    const onTrail = trail.has(`${s}-${f}`);

    let label = "";
    if (labelMode === "notes") label = fmt(nameOf[pc]);
    else if (labelMode === "intervals") label = fmt(iv);
    else if (labelMode === "fingers" && range && inBox) label = f === 0 ? "O" : String(Math.max(1, Math.min(4, f - range[0])));

    const shadows = [];
    let bg, fg, border, borderStyle = "solid";
    if (colorLayer) {
      if (isColor) { bg = "rgba(8,11,18,0.95)"; fg = "#FBCFE8"; border = COLOR_NOTE; borderStyle = "dashed"; shadows.push(`0 0 12px ${COLOR_NOTE}99`); }
      else if (isRoot) { bg = M.color; fg = "#0b0b0f"; border = M.color; shadows.push(`0 0 14px ${M.color}aa`); }
      else { bg = "#F1F5F9"; fg = "#0b0b0f"; border = "#ffffff"; shadows.push("0 0 8px rgba(255,255,255,0.35)"); }
    } else if (isRoot) { bg = M.color; fg = "#0b0b0f"; border = M.color; shadows.push(`0 0 14px ${M.color}aa`); }
    else if (isChordTone) { bg = `${M.color}38`; fg = "#fff"; border = M.color; }
    else { bg = "rgba(10,13,20,0.9)"; fg = "#e2e8f0"; border = "rgba(203,213,225,0.55)"; }
    if (allRoots && rootRing[pc]) shadows.unshift(`0 0 0 2px ${BG}, 0 0 0 4.5px ${rootRing[pc]}`);
    if (onTrail && !isPlay) shadows.unshift(`0 0 0 2px ${M.color}`);
    if (isPlay) { bg = "#fff"; fg = "#0b0b0f"; borderStyle = "solid"; border = M.color; shadows.length = 0; shadows.push(`0 0 0 3px ${M.color}`, `0 0 22px 4px ${M.color}`); }

    return (
      <>
        {ripEls}
        <span
          className={`stm-node ${isTarget && !isPlay ? "stm-target" : ""}`}
          style={{
            background: bg, color: fg, borderColor: border, borderStyle,
            boxShadow: shadows.join(", ") || "none",
            opacity: inBox || isPlay ? 1 : 0.16,
            transform: isPlay ? "scale(1.28)" : "scale(1)",
            "--glow": M.color,
            zIndex: isPlay ? 5 : 2,
          }}
        >
          {label}
          {isColor && !isPlay && <span className="stm-badge">{fmt(iv)}</span>}
        </span>
      </>
    );
  };

  const shownRotation = useMemo(() => {
    const i = MODES[shownMode].degree;
    return [...scale.slice(i), ...scale.slice(0, i)];
  }, [scale, shownMode]);

  const pickerRoots = useMemo(() => FRETS.slice(0, 12).map((pc) => {
    const par = parentFromRoot(pickBy, pc);
    return { pc, label: fmt(spellScale(par)[MODES[pickBy].degree].name), selected: par === parentPc && rootOf(pickBy) === pc };
  }), [pickBy, parentPc, rootOf]);

  const jamChord = nowPlaying === "jam" && targets?.chord ? targets.chord : null;
  const chordsUrl = (q) => `https://www.google.com/search?q=${encodeURIComponent(`${q} ${/[֐-׿]/.test(q) ? "אקורדים" : "chords"}`)}`;
  const colorNotes = MODES[activeMode].pentaDrop.map((st) => ({ iv: INTERVAL[st], name: nameOf[mod12(rootOf(activeMode) + st)] }));

  /* =======================================================================
     RENDER
     ======================================================================= */
  return (
    <div className="min-h-screen w-full overflow-x-hidden text-slate-100 md:flex md:h-screen md:overflow-hidden" style={{ background: BG, fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
      <style>{CSS}</style>

      {/* ================= LEFT: CONTROLS ================= */}
      <aside className="w-full px-3 pb-4 pt-4 sm:px-5 md:h-screen md:w-[42%] md:overflow-y-auto md:pb-10" style={{ background: BG }}>
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-amber-500 via-purple-500 to-cyan-500">
              <Guitar size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold leading-tight sm:text-xl">Scale Triangle Mentor</h1>
              <p className="text-xs text-slate-400">Studio improv trainer · same notes, three moods</p>
            </div>
          </div>
          {!audioReady && <span className="hidden rounded-full bg-white/5 px-3 py-1 text-[11px] text-slate-400 ring-1 ring-white/10 lg:inline">Tap anywhere for sound</span>}
        </header>

        {/* ===== 1. Song & Harmony Analyzer ===== */}
        <Panel className="relative" style={{ background: `linear-gradient(135deg, #1a1430, ${PANEL} 45%, #0f1d24)` }}>
          <PanelTitle icon={<Music size={16} className="text-amber-400" />} title="Song & Harmony Analyzer" />
          <Seg small value={tab} onChange={setTab} options={[
            { v: "search", l: "Search a song", icon: <Search size={13} /> },
            { v: "chords", l: "Type / paste chords", icon: <Keyboard size={13} /> },
          ]} />

          {tab === "search" ? (
            <div className="relative mt-3">
              <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setShowSug(true); }}
                onFocus={() => setShowSug(true)}
                onBlur={() => setTimeout(() => setShowSug(false), 150)}
                onKeyDown={(e) => { if (e.key === "Enter" && suggestions[0]) selectSong(suggestions[0]); if (e.key === "Escape") setShowSug(false); }}
                placeholder='"Hotel California", "Oye Como Va", "הנה מה טוב"…'
                dir="auto"
                aria-label="Search for a song"
                className="h-12 w-full rounded-xl bg-black/40 pl-10 pr-10 text-base text-white placeholder-slate-500 outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-amber-400"
              />
              {query && (
                <button onClick={() => { setQuery(""); setShowSug(false); }} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-white" aria-label="Clear search">
                  <X size={16} />
                </button>
              )}
              {showSug && query && suggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-[52px] z-30 overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/15" style={{ background: "#151a27" }}>
                  {suggestions.map((s) => (
                    <li key={s.t + s.a}>
                      <button onMouseDown={(e) => e.preventDefault()} onClick={() => selectSong(s)}
                        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-white/5">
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
              {query && !suggestions.length && (
                <div className="mt-3 rounded-xl bg-black/30 p-3 text-sm ring-1 ring-white/10">
                  <p className="text-slate-200"><b className="text-white">“{query}”</b> isn't in the built-in list. Grab its chords and paste them, and I'll find the key and your improv scale.</p>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <button onClick={() => setTab("chords")} className="text-xs font-bold text-amber-400 hover:underline">Type / paste chords →</button>
                    <a href={chordsUrl(query)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:underline">Look up the chords <ExternalLink size={12} /></a>
                  </div>
                </div>
              )}
              <p className="mt-2 text-[11px] text-slate-400">{SONGS.length} songs built in: rock, blues, soul, funk, pop & Israeli. Search in English or Hebrew.</p>
            </div>
          ) : (
            <div className="mt-3">
              <textarea
                value={chordText}
                onChange={(e) => setChordText(e.target.value)}
                rows={2}
                dir="auto"
                placeholder={"Am - F - C - G      or      Dm7 - G7 - Cmaj7\n(you can paste a whole chord sheet; lyrics are ignored)"}
                className="w-full rounded-xl bg-black/40 p-3 font-mono text-base text-white placeholder-slate-500 outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-amber-400"
              />
              <div className="mt-2 flex items-center gap-3">
                <button onClick={analyzeChords} className="min-h-[44px] rounded-xl bg-amber-400 px-5 text-sm font-extrabold text-slate-900 active:scale-95">Analyze</button>
                {chordErr && <span className="text-xs text-rose-400">{chordErr}</span>}
              </div>
            </div>
          )}
        </Panel>

        {song && (
          <SongCard
            a={song}
            jamming={nowPlaying === "jam"}
            counting={nowPlaying === "jam" && phase?.kind === "count"}
            jamPos={jamPos}
            onJam={() => (nowPlaying === "jam" ? stopAll() : jamOverSong())}
            onClose={() => { if (nowPlaying === "jam") stopAll(); setSong(null); }}
            onColor={() => { loadSongInto(song); setColorLayer(true); }}
          />
        )}

        {/* ===== 2. Key & Triangle ===== */}
        <Panel>
          <PanelTitle icon={<Layers size={16} className="text-cyan-400" />} title="Key & 3-Scale Companion Triangle" />
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">Pick a key as</span>
            <div className="min-w-[220px] flex-1">
              <Seg small value={pickBy} onChange={setPickBy} options={MODE_KEYS.map((k) => ({ v: k, l: MODES[k].suffix }))} />
            </div>
          </div>
          <div className="mb-3 grid grid-cols-6 gap-1.5">
            {pickerRoots.map((r) => (
              <button key={r.pc} onClick={() => pickRoot(r.pc)} className="min-h-[40px] rounded-lg text-sm font-bold transition active:scale-95"
                style={r.selected ? { background: MODES[pickBy].color, color: "#0b0b0f", boxShadow: `0 0 14px ${MODES[pickBy].color}88` } : { background: "rgba(255,255,255,0.06)", color: "#e2e8f0" }}>
                {r.label}
              </button>
            ))}
          </div>

          <div className="mb-3 grid grid-cols-3 gap-2">
            {MODE_KEYS.map((mk) => {
              const m = MODES[mk];
              const rp = rootOf(mk);
              const active = shownMode === mk;
              const triad = [rp, mod12(rp + m.steps[2]), mod12(rp + 7)].map((p) => fmt(nameOf[p]));
              return (
                <button key={mk} onClick={() => chooseMode(mk)} className="rounded-xl p-2.5 text-left transition active:scale-[0.98]"
                  style={{ background: active ? `linear-gradient(160deg, ${m.color}30, ${PANEL} 75%)` : "rgba(255,255,255,0.03)", boxShadow: active ? `0 0 0 2px ${m.color}, 0 8px 24px -10px ${m.color}` : "0 0 0 1px rgba(255,255,255,0.08)" }}>
                  <div className="flex items-center justify-between">
                    <span className="rounded px-1.5 text-[11px] font-black" style={{ background: m.color, color: "#0b0b0f" }}>{m.roman}</span>
                    {active && <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: m.color }} />}
                  </div>
                  <div className="mt-1 text-[10px] font-semibold text-slate-400 sm:text-[11px]">{m.title}</div>
                  <div className="text-[15px] font-extrabold leading-tight sm:text-lg" style={{ color: active ? m.color : "#f8fafc" }}>{keyName(mk)}</div>
                  <div className="mt-1 flex flex-wrap gap-x-1">
                    {m.steps.map((st) => {
                      const iv = INTERVAL[st];
                      return <span key={st} className="rounded px-0.5 text-[10px] font-bold" style={iv === m.signature ? { background: m.color, color: "#0b0b0f" } : { color: "#cbd5e1" }}>{fmt(iv)}</span>;
                    })}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">Home <b className="text-slate-100">{triad.join("·")}</b></div>
                </button>
              );
            })}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-300">Same 7 notes:</span>
            {shownRotation.map((n, i) => {
              const st = MODES[shownMode].steps[i];
              const isCol = colorLayer && MODES[shownMode].pentaDrop.includes(st);
              return (
                <span key={n.pc} className="rounded-md px-1.5 py-0.5 text-xs font-bold"
                  style={i === 0 ? { background: M.color, color: "#0b0b0f" } : isCol ? { color: COLOR_NOTE, boxShadow: `inset 0 0 0 1px ${COLOR_NOTE}` } : { background: "rgba(255,255,255,0.07)" }}>
                  {fmt(n.name)}<span className="ml-0.5 text-[9px] opacity-70">{fmt(INTERVAL[st])}</span>
                </span>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <ToggleWide on={colorLayer} onClick={() => setColorLayer((v) => !v)} icon={<Layers size={14} />} label="Pentatonic + Color notes" />
            <ToggleWide on={allRoots} onClick={() => setAllRoots((v) => !v)} icon={<Crosshair size={14} />} label="All 3 roots"
              extra={<span className="flex gap-0.5">{MODE_KEYS.map((k) => <span key={k} className="h-2 w-2 rounded-full" style={{ background: MODES[k].color }} />)}</span>} />
          </div>
          {colorLayer && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-black/30 px-3 py-2 text-xs text-slate-200">
              <span className="flex items-center gap-1.5"><span className="inline-block h-3.5 w-3.5 rounded-full bg-slate-100" /> Pentatonic skeleton ({MODES[activeMode].pentaName})</span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-dashed" style={{ borderColor: COLOR_NOTE }} />
                Color notes: {colorNotes.map((c) => `${fmt(c.name)} (${fmt(c.iv)})`).join(" & ")}
              </span>
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <ActionBtn color={M.color} active={nowPlaying === "scale"} onClick={nowPlaying === "scale" ? stopAll : playScale} icon={<Route size={16} />}
              title="Play scale path" sub={`${keyName(activeMode)}${box ? ` · Box ${box}` : ""}`} />
            <ActionBtn color="#e2e8f0" active={nowPlaying === "feel"} onClick={nowPlaying === "feel" ? stopAll : playFeel} icon={<Waves size={16} />}
              title="Feel comparison" sub={MODE_KEYS.map((k) => fmt(scale[MODES[k].degree].name) + (k === "major" ? "" : "m")).join(" → ")} />
          </div>
        </Panel>

        {/* ===== 3. Lick Trainer ===== */}
        <Panel>
          <div className="mb-2 flex items-center justify-between gap-2">
            <PanelTitle icon={<ListMusic size={16} className="text-purple-400" />} title="Multi-Style Lick Trainer" noMargin />
            <Toggle on={slow} onClick={() => setSlow((v) => !v)} icon={<Gauge size={14} />} label="0.7×" />
          </div>
          <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-2 xl:grid-cols-4">
            {LICK_STYLES.map((st) => (
              <button key={st.key} onClick={() => { stopAll(); setLickStyle(st.key); }}
                className="min-h-[40px] rounded-lg px-2 text-xs font-bold transition"
                style={lickStyle === st.key ? { background: "#fff", color: "#0b0b0f" } : { background: "rgba(255,255,255,0.06)", color: "#e2e8f0" }}>
                {st.name}
              </button>
            ))}
          </div>
          <p className="mb-2 text-xs text-slate-300">{styleObj.blurb}</p>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-extrabold">“{lick.name}” <span className="font-semibold" style={{ color: MODES[activeMode].color }}>in {keyName(activeMode)}</span></span>
          </div>
          <div className="mb-2 flex flex-wrap gap-1">
            {lick.notes.map((n, i) => {
              const iv = INTERVAL[mod12(n.semi)];
              const on = i === lickIdx;
              const sig = iv === MODES[activeMode].signature;
              return (
                <span key={i} className="flex min-w-[34px] flex-col items-center rounded-md px-1.5 py-0.5 transition"
                  style={{ background: on ? MODES[activeMode].color : "rgba(255,255,255,0.06)", color: on ? "#0b0b0f" : "#f1f5f9", boxShadow: sig && !on ? `inset 0 0 0 1.5px ${MODES[activeMode].color}` : "none" }}>
                  <span className="text-xs font-extrabold">{fmt(nameOf[n.midi % 12])}</span>
                  <span className="text-[9px] font-semibold opacity-75">{fmt(iv)}</span>
                </span>
              );
            })}
          </div>
          <TabView notes={lick.notes} active={lickIdx} color={MODES[activeMode].color} />
          <div className="mt-3 flex items-center gap-2">
            <button onClick={nowPlaying === "lick" ? stopAll : playLick}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl text-sm font-extrabold active:scale-95"
              style={{ background: MODES[activeMode].color, color: "#0b0b0f" }}>
              {nowPlaying === "lick" ? <><Square size={13} fill="currentColor" /> Stop</> : <><Play size={15} fill="currentColor" /> Play Lick</>}
            </button>
            <button onClick={() => stepLick(-1)} className="grid h-[46px] w-[46px] place-items-center rounded-xl bg-white/10 active:scale-95" aria-label="Previous note"><ChevronLeft size={20} /></button>
            <button onClick={() => stepLick(1)} className="grid h-[46px] w-[46px] place-items-center rounded-xl bg-white/10 active:scale-95" aria-label="Next note"><ChevronRight size={20} /></button>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">Arrows step through one note at a time. Outlined notes = this mood's signature sound.</p>
        </Panel>

        {/* ===== 4. Call & Response ===== */}
        <Panel>
          <PanelTitle icon={<MessageCircle size={16} className="text-emerald-400" />} title="Call & Response Improv" />
          <p className="text-xs text-slate-300">
            4-beat count-in → <b className="text-white">The Call</b>: 2 bars of the “{lick.name}” lick → <b className="text-white">Your Turn</b>: 2 open bars where the
            landing notes <b style={{ color: M.color }}>1 · {MODES[activeMode].steps[2] === 4 ? "3" : "♭3"} · 5</b> pulse. Answer on your guitar. Loops until you stop.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <button onClick={nowPlaying === "cr" ? stopAll : startCallResponse}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl text-sm font-extrabold active:scale-95"
              style={nowPlaying === "cr" ? { background: "rgba(255,255,255,0.12)", color: "#fff" } : { background: "#34D399", color: "#0b0b0f" }}>
              {nowPlaying === "cr" ? <><Square size={13} fill="currentColor" /> Stop</> : <><Mic2 size={16} /> Start Call & Response</>}
            </button>
            <span className="text-xs text-slate-400">{Math.round(CR_BPM * speed)} BPM</span>
          </div>
          {nowPlaying === "cr" && <PhaseBadge phase={phase} color={M.color} />}
        </Panel>

        <p className="mt-2 text-center text-[11px] text-slate-500">iPhone: no sound? Turn off the silent switch and tap once more.</p>
      </aside>

      {/* ================= RIGHT: FRETBOARD ================= */}
      <main ref={fretRef} className="flex w-full flex-col px-3 pb-6 pt-1 sm:px-5 md:h-screen md:w-[58%] md:overflow-y-auto md:pb-4 md:pl-2 md:pt-4">
        <div className="mb-2 grid grid-cols-2 gap-2 xl:grid-cols-[auto_auto_minmax(0,1fr)]">
          <Seg small value={orientation} onChange={setOrientation} options={[
            { v: "v", l: "Vertical", icon: <RectangleVertical size={13} /> },
            { v: "h", l: "Horizontal", icon: <RectangleHorizontal size={13} /> },
          ]} />
          <Seg small value={labelMode} onChange={setLabelMode} options={[{ v: "notes", l: "Notes" }, { v: "intervals", l: "Intervals" }, { v: "fingers", l: "Fingers" }]} />
          <div className="col-span-2 flex items-center gap-1.5 xl:col-span-1">
            <span className="text-[11px] font-semibold text-slate-400">Box</span>
            <div className="flex-1">
              <Seg small value={box} onChange={setBox} options={[{ v: 0, l: "All" }, ...[1, 2, 3, 4, 5].map((b) => ({ v: b, l: String(b) }))]} />
            </div>
          </div>
        </div>

        <StatusBar
          phase={phase} nowPlaying={nowPlaying} jamChord={jamChord} feelMode={feelMode} color={M.color}
          keyLabel={keyName(shownMode)} rootLabel={fmt(nameOf[rootPc])} lickName={lick.name}
          feelLabel={feelMode ? keyName(feelMode) : ""} feelThird={feelMode ? (MODES[feelMode].steps[2] === 4 ? "3" : "♭3") : ""}
          scalePcs={scalePcs} onStop={stopAll} fingersHint={labelMode === "fingers" && !box}
        />

        <div className={isDesktop ? "min-h-0 flex-1" : ""}>
          <Fretboard
            orientation={orientation}
            fill={isDesktop && orientation === "v"}
            nodeSize={isDesktop ? 32 : 28}
            renderNode={renderNode}
            onTap={tap}
            range={range}
            color={M.color}
          />
        </div>
      </main>
    </div>
  );
}

/* =========================================================================
   STATUS BAR (right panel)
   ========================================================================= */
function StatusBar({ phase, nowPlaying, jamChord, feelMode, color, keyLabel, rootLabel, lickName, feelLabel, feelThird, scalePcs, onStop, fingersHint }) {
  let content;
  if (phase?.kind === "count") {
    content = (
      <span className="inline-flex items-center gap-3 font-extrabold">
        <span className="text-slate-300">Count-in</span>
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className="grid h-8 w-8 place-items-center rounded-full text-base" style={n <= phase.n ? { background: color, color: "#0b0b0f" } : { background: "rgba(255,255,255,0.08)", color: "#94a3b8" }}>{n}</span>
        ))}
      </span>
    );
  } else if (phase?.kind === "call") {
    content = <span className="font-extrabold" style={{ color }}>The Call: listen and watch the frets · “{lickName}”</span>;
  } else if (phase?.kind === "resp") {
    content = (
      <span className="font-extrabold text-emerald-300">
        Your turn! Bar {phase.bar}/2 · beat {phase.beat} <span className="font-semibold text-slate-300">: land on the pulsing notes</span>
      </span>
    );
  } else if (jamChord) {
    const out = jamChord.tones.filter((t) => !scalePcs.has(t.pc));
    content = (
      <span className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-extrabold" style={{ background: `${color}26`, color }}>
          <Drum size={15} /> {fmt(jamChord.sym)}
        </span>
        <span className="text-xs text-slate-200">Target: <b className="text-white">{jamChord.tones.filter((t) => scalePcs.has(t.pc)).slice(0, 3).map((t) => fmt(t.name)).join(" · ")}</b></span>
        {out.length > 0 && <span className="text-xs text-rose-300">+ outside note {out.map((t) => fmt(t.name)).join(", ")} (not on the neck, so play it by ear)</span>}
      </span>
    );
  } else if (feelMode) {
    content = <span className="inline-flex items-center gap-2 font-semibold" style={{ color }}><Waves size={15} /> Now: {feelLabel}: land on 1 · {feelThird} · 5 (pulsing)</span>;
  } else if (nowPlaying === "lick" || nowPlaying === "step") {
    content = <span className="font-semibold" style={{ color }}>Lick: “{lickName}”. Follow the lit frets.</span>;
  } else if (nowPlaying === "scale") {
    content = <span className="font-semibold" style={{ color }}>Scale path: {keyLabel}</span>;
  } else {
    content = (
      <span className="text-xs text-slate-300">
        <b className="text-white">{keyLabel}</b> · filled node = home ({rootLabel}) · tap any note to hear it
        {fingersHint && <span className="text-slate-400"> · pick a Box to see finger numbers</span>}
      </span>
    );
  }
  const active = !!nowPlaying && nowPlaying !== "step";
  return (
    <div className="mb-2 flex min-h-[40px] items-center gap-2 rounded-xl px-3 py-1.5 text-sm ring-1 ring-white/10" style={{ background: PANEL }}>
      <div className="min-w-0 flex-1">{content}</div>
      {active && (
        <button onClick={onStop} className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-bold">
          <Square size={11} fill="currentColor" /> Stop
        </button>
      )}
    </div>
  );
}

function PhaseBadge({ phase, color }) {
  if (!phase) return null;
  const txt = phase.kind === "count" ? `Count-in… ${phase.n}` : phase.kind === "call" ? "The Call: listen" : `Your turn! Bar ${phase.bar} of 2`;
  return (
    <div className="mt-3 rounded-lg px-3 py-2 text-center text-sm font-extrabold"
      style={{ background: phase.kind === "resp" ? "rgba(52,211,153,0.15)" : `${color}22`, color: phase.kind === "resp" ? "#6EE7B7" : color }}>
      {txt}
    </div>
  );
}

/* =========================================================================
   SONG CARD
   ========================================================================= */
function SongCard({ a, jamming, counting, jamPos, onJam, onClose, onColor }) {
  const { song, mk, scale } = a;
  const M = MODES[mk];
  return (
    <section className="mb-4 overflow-hidden rounded-2xl ring-1 ring-white/10" style={{ background: PANEL }}>
      <div className="p-3 sm:p-4" style={{ background: `linear-gradient(120deg, ${M.color}2e, transparent 60%)` }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-300">{[song.a, song.g].filter(Boolean).join(" · ")}</div>
            <h3 className="truncate text-xl font-extrabold" dir="auto">{song.t}</h3>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-slate-300 hover:text-white" aria-label="Close song"><X size={16} /></button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="rounded-lg px-3 py-1 text-base font-extrabold" style={{ background: M.color, color: "#0b0b0f" }}>
            {fmt(song.k)} {M.suffix} <span className="text-xs font-bold opacity-70">({M.greek})</span>
          </span>
          <span className="text-xs text-slate-300">≈ {song.bpm} BPM · loaded on the neck</span>
        </div>
        {song.ck && <p className="mt-2 text-xs text-slate-400">Shown in a common sing-along key. Recordings may differ, so transpose to match your version.</p>}
        {song.custom && <p className="mt-2 text-xs text-slate-400">Key detected from your chords: {Math.round(song.fit * 100)}% of the chord notes fit this scale.</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {MODE_KEYS.map((k) => (
            <span key={k} className="rounded-md px-2 py-0.5 text-[11px] font-bold"
              style={k === mk ? { background: `${MODES[k].color}33`, color: MODES[k].color, boxShadow: `inset 0 0 0 1px ${MODES[k].color}` } : { background: "rgba(255,255,255,0.06)", color: MODES[k].color }}>
              {MODES[k].roman} · {fmt(scale[MODES[k].degree].name)} {MODES[k].suffix}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-3 p-3 sm:p-4">
        <div className="rounded-xl bg-black/30 p-3 ring-1 ring-white/5">
          <div className="mb-1 text-[11px] font-bold text-amber-400">SOLOING STRATEGY · #1 SCALE FOR THE WHOLE SONG</div>
          <div className="text-lg font-extrabold">{a.best.scale}</div>
          <div className="mt-1 flex flex-wrap gap-1">{a.best.notes.map((n, i) => <span key={i} className="rounded bg-white/10 px-1.5 text-sm font-bold">{fmt(n)}</span>)}</div>
          <p className="mt-2 text-sm text-slate-200">{a.best.text}</p>
          {song.tip && <p className="mt-2 text-sm text-slate-300"><b className="text-white">Song tip:</b> {song.tip}</p>}
          <button onClick={onColor} className="mt-2 text-xs font-semibold underline decoration-dotted" style={{ color: COLOR_NOTE }}>Show pentatonic + color notes on the neck</button>
        </div>

        <div className="rounded-xl bg-black/30 p-3 ring-1 ring-white/5">
          <div className="mb-1 text-[11px] font-bold text-cyan-400">CHORD CHANGES & TARGET NOTES</div>
          {a.outsideMoves.length ? (
            <ul className="space-y-1 text-sm text-slate-200">
              {a.outsideMoves.slice(0, 5).map((o) => (
                <li key={o.key}>Over <b className="text-white">{fmt(o.chord)}</b>: play <b style={{ color: M.color }}>{fmt(o.note)}</b>{o.replaces && <> instead of {fmt(o.replaces)}</>} <span className="text-xs text-slate-400">({o.section})</span></li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-200">Every chord stays inside the scale. To sound pro, land on each chord's <b>3rd</b> (shown under the chord) as it arrives.</p>
          )}
        </div>

        {a.sections.map((sec, si) => (
          <div key={si}>
            <div className="mb-1 text-xs font-semibold text-slate-400">{sec.name}</div>
            <div className="flex flex-wrap gap-1.5">
              {sec.chords.map((c, ci) => {
                const on = jamPos && jamPos.si === si && jamPos.ci === ci;
                const out = !c.bad && c.outside.length > 0;
                return (
                  <div key={ci} className="flex min-w-[50px] flex-col items-center rounded-lg px-2 py-1 transition"
                    style={{ background: on ? M.color : "rgba(255,255,255,0.06)", color: on ? "#0b0b0f" : "#f8fafc", boxShadow: out && !on ? "inset 0 0 0 1.5px #fb7185" : "none", transform: on ? "translateY(-2px) scale(1.05)" : "none" }}>
                    <span className="text-sm font-extrabold">{fmt(c.sym)}</span>
                    {!c.bad && <span className="text-[10px] font-semibold opacity-70">{c.roman}</span>}
                    {!c.bad && <span className="text-[10px] font-bold opacity-90">→ {fmt(c.target.name)}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <p className="text-[11px] text-slate-400">Under each chord: its role in the key and the note to land on. Red outline = it borrows a note from outside the scale.</p>

        <button onClick={onJam} className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition active:scale-95"
          style={{ background: M.color, color: "#0b0b0f", boxShadow: jamming ? `0 0 20px ${M.color}` : "none" }}>
          {jamming ? <><Square size={14} fill="currentColor" /> {counting ? "Counting in… (stop)" : "Stop jam"}</> : <><Play size={16} fill="currentColor" /> Jam Over Song (4-beat count-in)</>}
        </button>
      </div>
    </section>
  );
}

/* =========================================================================
   GUITAR TAB (auto-generated from the lick's fret positions)
   ========================================================================= */
function TabView({ notes, active, color }) {
  const w = Math.max(...notes.map((n) => String(n.f).length));
  const rows = [5, 4, 3, 2, 1, 0]; // high e on top, like real TAB
  return (
    <div className="overflow-x-auto rounded-lg bg-black/45 p-2.5 ring-1 ring-white/5">
      <pre className="m-0 font-mono text-[13px] leading-[1.45] text-slate-500">
        {rows.map((s) => (
          <div key={s} className="whitespace-pre">
            <span className="text-slate-400">{STRINGS[s].name}|-</span>
            {notes.map((n, i) => {
              const here = n.s === s;
              const txt = here ? String(n.f).padEnd(w, "-") : "-".repeat(w);
              const on = i === active;
              return (
                <React.Fragment key={i}>
                  <span style={on && here ? { background: color, color: "#0b0b0f", fontWeight: 800, borderRadius: 3 } : here ? { color: "#f8fafc", fontWeight: 700 } : on ? { background: `${color}22` } : undefined}>{txt}</span>
                  <span>--</span>
                </React.Fragment>
              );
            })}
            <span className="text-slate-400">|</span>
          </div>
        ))}
      </pre>
    </div>
  );
}

/* =========================================================================
   FRETBOARD
   ========================================================================= */
function Fretboard({ orientation, fill, nodeSize, renderNode, onTap, range, color }) {
  const H = orientation === "h";
  const order = H ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5]; // vertical: low E left → high e right
  const wood = {
    backgroundColor: "#2b1810",
    backgroundImage: `repeating-linear-gradient(${H ? "0deg" : "90deg"}, rgba(0,0,0,0.12) 0 2px, transparent 2px 7px), linear-gradient(${H ? "180deg" : "90deg"}, #3a2215, #24130b 55%, #321d12)`,
  };
  const cellH = Math.max(40, nodeSize + 10);
  const stringLine = (s, f) => (
    <span className="pointer-events-none absolute"
      style={H
        ? { left: 0, right: 0, top: "50%", height: STRINGS[s].thick, marginTop: -STRINGS[s].thick / 2, background: STRINGS[s].wound ? "linear-gradient(#e7c98f,#9c7a45)" : "linear-gradient(#f4f6f8,#9aa1aa)", opacity: f === 0 ? 0.55 : 0.95 }
        : { top: 0, bottom: 0, left: "50%", width: STRINGS[s].thick, marginLeft: -STRINGS[s].thick / 2, background: STRINGS[s].wound ? "linear-gradient(90deg,#e7c98f,#9c7a45)" : "linear-gradient(90deg,#f4f6f8,#9aa1aa)", opacity: f === 0 ? 0.55 : 0.95 }} />
  );

  return (
    <div className={`rounded-2xl p-2 ring-1 ring-white/10 sm:p-3 ${H ? "overflow-x-auto" : ""} ${fill ? "flex h-full flex-col" : ""}`}
      style={{ background: "#0c0f17", WebkitOverflowScrolling: "touch", "--n": `${nodeSize}px` }}>
      {H ? (
        <div className="flex w-full min-w-[700px]">
          <div className="flex w-5 shrink-0 flex-col pr-1">
            {order.map((s) => <div key={s} className="flex items-center justify-end text-[10px] font-bold text-slate-400" style={{ height: cellH }}>{STRINGS[s].name}</div>)}
          </div>
          {FRETS.map((f) => {
            const inRange = range && f >= range[0] && f <= range[1];
            return (
              <div key={f} className="flex flex-col" style={{ flex: f === 0 ? "0 0 44px" : `${Math.pow(0.965, f)} 1 0`, minWidth: f === 0 ? 44 : nodeSize + 12 }}>
                <div className="relative flex flex-col" style={{ ...(f === 0 ? { background: "#141820" } : wood), borderRight: f === 0 ? "6px solid #e9e1cb" : "2px solid #a9adb5", boxShadow: inRange ? `inset 0 0 0 999px ${color}1f` : "none" }}>
                  <Inlays f={f} H />
                  {order.map((s) => (
                    <div key={s} onClick={() => onTap(s, f)} className="relative flex cursor-pointer select-none items-center justify-center"
                      style={{ flex: `0 0 ${cellH}px`, touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>
                      {stringLine(s, f)}
                      {renderNode(s, f)}
                    </div>
                  ))}
                </div>
                <div className="pt-1 text-center text-[10px] font-bold" style={{ color: inRange ? color : "#7c8799" }}>{f}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`flex w-full flex-col ${fill ? "min-h-0 flex-1" : ""}`}>
          <div className="flex shrink-0 pl-7">
            {order.map((s) => <div key={s} className="flex-1 pb-1 text-center text-[11px] font-bold text-slate-400">{STRINGS[s].name}</div>)}
          </div>
          {FRETS.map((f) => {
            const inRange = range && f >= range[0] && f <= range[1];
            const rowStyle = fill
              ? { flex: f === 0 ? `0 0 ${nodeSize + 12}px` : `${Math.pow(0.972, f)} 1 0`, minHeight: nodeSize - 2 }
              : { height: f === 0 ? 40 : Math.round(50 * Math.pow(0.975, f)) };
            return (
              <div key={f} className="flex flex-row" style={rowStyle}>
                <div className="flex w-7 shrink-0 items-center justify-center text-[11px] font-bold" style={{ color: inRange ? color : "#7c8799" }}>{f}</div>
                <div className="relative flex flex-1 flex-row" style={{ ...(f === 0 ? { background: "#141820" } : wood), borderBottom: f === 0 ? "6px solid #e9e1cb" : "2px solid #a9adb5", boxShadow: inRange ? `inset 0 0 0 999px ${color}1f` : "none" }}>
                  <Inlays f={f} />
                  {order.map((s) => (
                    <div key={s} onClick={() => onTap(s, f)} className="relative flex flex-1 cursor-pointer select-none items-center justify-center"
                      style={{ touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}>
                      {stringLine(s, f)}
                      {renderNode(s, f)}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Inlays({ f, H }) {
  const dot = (pos) => (
    <span key={pos} className="pointer-events-none absolute h-3.5 w-3.5 rounded-full"
      style={{
        ...(H ? { top: `${pos}%`, left: "50%" } : { left: `${pos}%`, top: "50%" }),
        transform: "translate(-50%,-50%)",
        background: "radial-gradient(circle at 35% 30%, #ffffff, #e8e4f0 40%, #b9c6d6 75%, #9fb0c4)",
        boxShadow: "0 0 6px rgba(255,255,255,0.25)",
        opacity: 0.75,
      }} />
  );
  if ([3, 5, 7, 9, 15].includes(f)) return dot(50);
  if (f === 12) return <>{dot(33.3)}{dot(66.7)}</>;
  return null;
}

/* =========================================================================
   SMALL UI PIECES
   ========================================================================= */
function Panel({ children, className = "", style }) {
  return <section className={`mb-4 rounded-2xl p-3 ring-1 ring-white/10 sm:p-4 ${className}`} style={{ background: PANEL, ...style }}>{children}</section>;
}
function PanelTitle({ icon, title, noMargin }) {
  return <div className={`flex items-center gap-2 ${noMargin ? "" : "mb-2"}`}>{icon}<h2 className="text-sm font-extrabold sm:text-base">{title}</h2></div>;
}
function Seg({ options, value, onChange, small }) {
  return (
    <div className="flex rounded-xl bg-white/5 p-1 ring-1 ring-white/10">
      {options.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)}
          className={`flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 font-semibold transition ${small ? "text-xs" : "text-sm"} ${value === o.v ? "bg-white text-slate-900 shadow" : "text-slate-300 hover:text-white"}`}>
          {o.icon}{o.l}
        </button>
      ))}
    </div>
  );
}
function Toggle({ on, onClick, icon, label }) {
  return (
    <button onClick={onClick} className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold ring-1 transition ${on ? "bg-white text-slate-900 ring-white" : "bg-white/5 text-slate-200 ring-white/10"}`}>
      {icon}{label}
    </button>
  );
}
function ToggleWide({ on, onClick, icon, label, extra }) {
  return (
    <button onClick={onClick} className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold ring-1 transition ${on ? "bg-white text-slate-900 ring-white" : "bg-white/5 text-slate-200 ring-white/10"}`}>
      {icon}{label}{extra}
    </button>
  );
}
function ActionBtn({ color, active, onClick, icon, title, sub }) {
  return (
    <button onClick={onClick} className="flex min-h-[56px] items-center gap-2.5 rounded-xl p-2.5 text-left transition active:scale-[0.98]"
      style={{ background: active ? `${color}26` : "rgba(255,255,255,0.05)", boxShadow: active ? `0 0 0 1.5px ${color}` : "inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: color, color: "#0b0b0f" }}>
        {active ? <Square size={13} fill="currentColor" /> : icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-extrabold">{title}</span>
        <span className="block truncate text-[11px] text-slate-300">{sub}</span>
      </span>
    </button>
  );
}

const CSS = `
html,body,#root{background:${BG};}
.stm-node{position:relative;display:grid;place-items:center;width:var(--n,28px);height:var(--n,28px);border-radius:9999px;border:2px solid;font-size:11px;font-weight:800;line-height:1;pointer-events:none;transition:transform .14s ease, background .14s ease, opacity .2s ease, box-shadow .14s ease;}
.stm-badge{position:absolute;top:-7px;right:-9px;min-width:16px;height:14px;padding:0 3px;border-radius:7px;background:${COLOR_NOTE};color:#0b0b0f;font-size:9px;font-weight:900;display:grid;place-items:center;box-shadow:0 0 0 1.5px ${BG}}
.stm-target{animation:stm-pulse 1s ease-in-out infinite;}
@keyframes stm-pulse{0%,100%{box-shadow:0 0 0 2px var(--glow),0 0 6px var(--glow)}50%{box-shadow:0 0 0 5px var(--glow),0 0 22px var(--glow)}}
.stm-ripple{position:absolute;left:50%;top:50%;width:var(--n,28px);height:var(--n,28px);margin:calc(var(--n,28px) / -2) 0 0 calc(var(--n,28px) / -2);border-radius:9999px;border:2px solid;pointer-events:none;animation:stm-ripple .6s ease-out forwards;z-index:6}
@keyframes stm-ripple{from{transform:scale(.8);opacity:1}to{transform:scale(2.4);opacity:0}}
@media (prefers-reduced-motion:reduce){.stm-target,.stm-ripple{animation:none}}
`;
