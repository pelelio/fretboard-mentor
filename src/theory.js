/* =========================================================================
   MUSIC THEORY CORE — scales, spelling, chords, key detection, song analysis
   ========================================================================= */
export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
export const PARENT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const INTERVAL = { 0: "1", 1: "b2", 2: "2", 3: "b3", 4: "3", 5: "4", 6: "b5", 7: "5", 8: "b6", 9: "6", 10: "b7", 11: "7" };
const ROMAN = ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"];

export const fmt = (s) => String(s).replace(/##/g, "𝄪").replace(/#/g, "♯").replace(/b/g, "♭");
export const mod12 = (n) => ((n % 12) + 12) % 12;
const accFor = (diff) => ({ 0: "", 1: "#", 2: "##", "-1": "b", "-2": "bb" }[diff] ?? "");
export const notePc = (name) => mod12(NOTE_PC[name[0]] + (name[1] === "#" ? 1 : name[1] === "b" ? -1 : 0));

/** The 7 notes of a major scale, spelled with one letter per degree. */
export function spellScale(parentPc) {
  const li = LETTERS.indexOf(PARENT_NAMES[parentPc][0]);
  return MAJOR_STEPS.map((st, i) => {
    const pc = mod12(parentPc + st);
    const L = (li + i) % 7;
    let diff = mod12(pc - LETTER_PC[L]);
    if (diff > 6) diff -= 12;
    return { pc, name: LETTERS[L] + accFor(diff) };
  });
}

/* pentaDrop = the two "color notes" that turn the pentatonic skeleton into the full scale */
export const MODES = {
  major: { key: "major", roman: "I", degree: 0, color: "#F59E0B", title: "Major", suffix: "Major", greek: "Ionian",
    steps: [0, 2, 4, 5, 7, 9, 11], vibe: "Bright · settled · home", signature: "3", sigText: "Major 3rd = the sunshine",
    pentaDrop: [5, 11], pentaName: "Major Pentatonic" },
  minor: { key: "minor", roman: "vi", degree: 5, color: "#A855F7", title: "Relative Minor", suffix: "Minor", greek: "Aeolian",
    steps: [0, 2, 3, 5, 7, 8, 10], vibe: "Emotional · dark · reflective", signature: "b6", sigText: "♭6 = the sadness",
    pentaDrop: [2, 8], pentaName: "Minor Pentatonic" },
  dorian: { key: "dorian", roman: "ii", degree: 1, color: "#06B6D4", title: "Companion Dorian", suffix: "Dorian", greek: "Dorian",
    steps: [0, 2, 3, 5, 7, 9, 10], vibe: "Groovy · soulful · cool", signature: "6", sigText: "Natural 6 = the soul",
    pentaDrop: [2, 9], pentaName: "Minor Pentatonic" },
};
export const MODE_KEYS = ["major", "minor", "dorian"];
export const parentFromRoot = (mk, rootPc) => mod12(rootPc - MAJOR_STEPS[MODES[mk].degree]);
export const stepToSemi = (steps, n) => 12 * Math.floor(n / 7) + steps[((n % 7) + 7) % 7];

/* ---------- chords ---------- */
const QUALITY = /^(maj7|maj9|maj|M7|Δ|m7b5|ø|dim7|dim|°|aug|\+|min|m|-)?(\d{1,2})?(sus[24]?)?(add\d{1,2})?$/;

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

/** "F#m7", "D/F#", "Bb5", "A7sus4" → chord object, or null if it isn't a chord. */
export function parseChord(sym) {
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

/** Every chord in pasted text. Handles "Am - F - C - G", "Am-F-C-G", bar lines, and ignores lyrics. */
export function extractChords(text) {
  return text
    .replace(/[-–—](?=\s*[A-G])/g, " ")
    .split(/[\s|,]+/)
    .map((tok) => tok.replace(/[.:;]+$/, ""))
    .filter(Boolean)
    .map(parseChord)
    .filter(Boolean);
}

/** Score all 36 keys (12 roots × Major / Minor / Dorian) against a chord list. */
export function detectKey(chords) {
  if (!chords.length) return null;
  const counts = {};
  chords.forEach((c) => { counts[c.rootPc] = (counts[c.rootPc] || 0) + 1; });
  let best = null;
  for (let r = 0; r < 12; r++) {
    MODE_KEYS.forEach((mk, mi) => {
      const set = new Set(MODES[mk].steps.map((s) => mod12(r + s)));
      let fit = 0;
      chords.forEach((c) => { fit += [...c.pcs].filter((p) => set.has(p)).length / c.pcs.size; });
      const tonicOk = (c) => c.rootPc === r && (mk === "major" ? !c.minor : c.minor);
      let score = fit;
      if (tonicOk(chords[0])) score += 1.2;
      if (tonicOk(chords[chords.length - 1])) score += 0.8;
      if (chords.some(tonicOk)) score += 0.6 + 0.15 * (counts[r] || 0);
      score += [0.02, 0.01, 0][mi];
      if (!best || score > best.score) best = { rootPc: r, mode: mk, score, fit: fit / chords.length };
    });
  }
  return best;
}

/** Full improv breakdown for a song object (see songs.js for the shape). */
export function analyzeSong(song) {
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
      const target = c.tones.find((t) => t.deg === 3) || c.tones.find((t) => t.deg === 1);
      return { ...c, roman, outside, target };
    });
    return { name, beats: beats || 4, chords };
  });

  const penta = M.steps.filter((s) => !M.pentaDrop.includes(s)).map(noteAt);
  const extras = M.pentaDrop.map(noteAt);
  const R = fmt(song.k);
  let best;
  if (mk === "major") {
    best = { scale: `${R} Major Pentatonic`, notes: penta,
      text: `Your safe, sweet home base. For singing melodies, add the color notes ${fmt(extras[0])} and ${fmt(extras[1])} from the full ${R} Major scale.` };
  } else if (mk === "minor") {
    best = { scale: `${R} Minor Pentatonic`, notes: penta,
      text: `Soulful and bluesy everywhere. Add the color notes ${fmt(extras[0])} (2nd) for sweetness and ${fmt(extras[1])} (♭6) for that dark, emotional pull.` };
  } else {
    best = { scale: `${R} Minor Pentatonic + the 6th`, notes: [...penta, extras[1]],
      text: `Start with minor pentatonic, then lean on ${fmt(extras[1])}, the Dorian 6th. That single color note is what makes it groove.` };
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

  const tonic = parseChord(song.k + (mk === "major" ? "" : "m"));
  return { song, rootPc, mk, parentPc, scale, nameOf, sections, best, outsideMoves, tonic };
}

/* =========================================================================
   GUITAR GEOMETRY
   ========================================================================= */
export const STRINGS = [
  { name: "E", midi: 40, thick: 3.2, wound: true },
  { name: "A", midi: 45, thick: 2.7, wound: true },
  { name: "D", midi: 50, thick: 2.2, wound: true },
  { name: "G", midi: 55, thick: 1.7, wound: true },
  { name: "B", midi: 59, thick: 1.3, wound: false },
  { name: "e", midi: 64, thick: 1.0, wound: false },
];
export const FRETS = Array.from({ length: 16 }, (_, i) => i);
export const BOX_OFFSETS = [0, 3, 5, 7, 10];

/** Best place to play a pitch near a given fret. */
export function locate(midi, center) {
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
