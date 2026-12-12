/*
  Multi-style lick library.
  Licks are written in SCALE STEPS of the active mode (0 = root, 2 = 3rd, 4 = 5th, 5 = 6th, 7 = octave,
  negative = below the root), so every lick auto-transposes to any key and always stays inside the
  active scale. beats = length of each note in beats (quarter notes).
*/
export const LICK_STYLES = [
  {
    key: "blues", name: "Blues / Rock",
    blurb: "Pentatonic attitude: strong root landings, the ♭7, room for bends.",
    licks: {
      minor: { name: "Box 1 cry", steps: [4, 6, 7, 6, 4, 3, 2, 0], beats: [0.5, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 2] },
      dorian: { name: "Dorian blues turn", steps: [2, 3, 4, 6, 7, 5, 4, 0], beats: [0.5, 0.5, 0.5, 0.5, 1, 0.5, 0.5, 2] },
      major: { name: "Country-rock run", steps: [5, 4, 2, 1, 0, -2, 0], beats: [0.5, 0.5, 0.5, 0.5, 1, 0.5, 2] },
    },
  },
  {
    key: "soul", name: "Soul / R&B",
    blurb: "Smooth, vocal phrasing that circles the 3rd and resolves gently.",
    licks: {
      major: { name: "Sweet 6ths", steps: [2, 4, 5, 4, 2, 1, 2, 0], beats: [0.5, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 2] },
      minor: { name: "Velvet minor", steps: [0, 2, 3, 4, 3, 2, 1, 0], beats: [0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 2] },
      dorian: { name: "Neo-soul sigh", steps: [4, 5, 4, 2, 3, 1, 0], beats: [0.5, 0.5, 1, 0.5, 0.5, 0.5, 2] },
    },
  },
  {
    key: "funk", name: "Funk / Dorian Groove",
    blurb: "Short, syncopated, repeated. The groove matters more than the notes.",
    licks: {
      dorian: { name: "Chicken-scratch 6th", steps: [0, 0, 2, 3, 5, 3, 2, 0], beats: [0.5, 0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 1] },
      minor: { name: "Tight minor riff", steps: [0, 0, 2, 3, 4, 3, 2, 0], beats: [0.5, 0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 1] },
      major: { name: "Major funk hook", steps: [0, 0, 2, 3, 4, 5, 4, 0], beats: [0.5, 0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 1] },
    },
  },
  {
    key: "ballad", name: "Melodic Ballad",
    blurb: "Long notes, stepwise motion, every note sung.",
    licks: {
      major: { name: "Singing resolve", steps: [4, 5, 4, 2, 1, 2, 0], beats: [1, 0.5, 0.5, 1, 0.5, 0.5, 2] },
      minor: { name: "Bittersweet line", steps: [4, 5, 4, 3, 2, 1, 0], beats: [1, 0.5, 0.5, 1, 0.5, 0.5, 2] },
      dorian: { name: "Hopeful minor", steps: [2, 3, 4, 5, 4, 2, 1, 0], beats: [0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 2] },
    },
  },
];
