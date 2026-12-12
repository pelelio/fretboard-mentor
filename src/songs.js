/*
  Built-in song library for Scale Triangle Mentor.

  Fields
    t   title              a   artist           g  genre
    k   key root (as spelled in the song)        m  "major" | "minor" | "dorian"
    bpm approximate tempo
    s   sections: [name, "chords separated by spaces", beatsPerChord?]  (default 4 beats)
    tip one-line improv tip specific to the song (optional)
    al  extra search words, e.g. Hebrew names (optional)
    ck  true = traditional / sing-along song shown in a common guitar key
        (there is no single "original" key, or recordings vary)

  Only songs whose harmony fits the Major / Relative Minor / Dorian triangle are included.
  Chords that step outside the key (like F♯ in B minor) are kept on purpose:
  the app spots them and tells you which note to change.
*/
export const SONGS = [
  // ───────────── Classic rock ─────────────
  { t: "Hotel California", a: "Eagles", g: "Rock", k: "B", m: "minor", bpm: 74, al: ["מלון קליפורניה"],
    s: [["Verse / Solo", "Bm F# A E G D Em F#"]],
    tip: "The F♯ chord is the drama: grab its A♯ before you resolve home to B on Bm." },
  { t: "Stairway to Heaven", a: "Led Zeppelin", g: "Rock", k: "A", m: "minor", bpm: 72, al: ["מדרגות לגן עדן"],
    s: [["Intro", "Am E/G# C/G D/F# Fmaj7 G Am", 2], ["Solo", "Am G F G"]],
    tip: "The famous solo sits in A minor pentatonic around the 5th fret (Box 1)." },
  { t: "Smoke on the Water", a: "Deep Purple", g: "Rock", k: "G", m: "minor", bpm: 112,
    s: [["Verse", "Gm Bb C Gm"], ["Chorus", "C Ab Gm Gm"]],
    tip: "G minor pentatonic all the way; over the A♭ chord in the chorus, aim for A♭ or C." },
  { t: "Comfortably Numb", a: "Pink Floyd", g: "Rock", k: "B", m: "minor", bpm: 63,
    s: [["Verse / Solos", "Bm A G Em Bm"], ["Chorus", "D A C G D A"]],
    tip: "Both solos ride the verse chords: B minor pentatonic plus the 2nd (C♯) for long, singing bends." },
  { t: "Wish You Were Here", a: "Pink Floyd", g: "Rock", k: "G", m: "major", bpm: 60, al: ["הלוואי שהיית כאן"],
    s: [["Intro", "Em7 G Em7 G Em7 A7sus4 Em7 A7sus4 G", 2], ["Verse", "C D/F# Am G D/F# C Am G"]],
    tip: "The intro lick is G major pentatonic. Same notes as E minor pentatonic, but it lands on G." },
  { t: "Another Brick in the Wall (Part 2)", a: "Pink Floyd", g: "Rock", k: "D", m: "dorian", bpm: 104,
    s: [["Verse", "Dm Dm G Dm"]],
    tip: "The G major chord carries B natural, which is the Dorian 6th. Hit B over G for that cool, detached sound." },
  { t: "Nothing Else Matters", a: "Metallica", g: "Rock", k: "E", m: "minor", bpm: 46,
    s: [["Verse", "Em D C Em"], ["Chorus", "C A D C A D"]],
    tip: "E minor pentatonic; over the A chord the 3rd is C♯, so play C♯ instead of C." },
  { t: "Smells Like Teen Spirit", a: "Nirvana", g: "Grunge", k: "F", m: "minor", bpm: 117,
    s: [["Riff", "F5 Bb5 Ab5 Db5"]],
    tip: "Power chords only, so F minor pentatonic is safe everywhere. Add D♭ for darkness." },
  { t: "Seven Nation Army", a: "The White Stripes", g: "Rock", k: "E", m: "minor", bpm: 124,
    s: [["Riff", "E5 E5 G5 E5 D5 C5 B5 B5", 2]],
    tip: "The riff itself is E minor. Play it an octave up, then answer it with E minor pentatonic licks." },
  { t: "Zombie", a: "The Cranberries", g: "Rock", k: "E", m: "minor", bpm: 84,
    s: [["Loop", "Em C G D/F#"]],
    tip: "E minor pentatonic over the whole loop; land on B over Em and G over C." },
  { t: "Losing My Religion", a: "R.E.M.", g: "Rock", k: "A", m: "minor", bpm: 125,
    s: [["Verse", "Am Em Am Em Dm G"], ["Chorus", "F Dm G Am"]],
    tip: "A minor pentatonic; the mandolin hook sits around A–C–D–E." },
  { t: "Californication", a: "Red Hot Chili Peppers", g: "Rock", k: "A", m: "minor", bpm: 96,
    s: [["Verse", "Am F Am F"], ["Chorus", "C G D Am"]],
    tip: "The verse is plain A minor, but the chorus D chord brings F♯. Switch to A Dorian there." },
  { t: "Paint It Black", a: "The Rolling Stones", g: "Rock", k: "E", m: "minor", bpm: 160,
    s: [["Verse", "Em B7 Em B7"]],
    tip: "Over B7, swap D for D♯. That one note gives the Eastern, sitar-like pull." },
  { t: "All Along the Watchtower", a: "Jimi Hendrix", g: "Rock", k: "C#", m: "minor", bpm: 113,
    s: [["Loop", "C#m B A B"]],
    tip: "C♯ minor pentatonic with bends; target E over A and D♯ over B." },
  { t: "House of the Rising Sun", a: "The Animals", g: "Rock", k: "A", m: "minor", bpm: 75, al: ["בית השמש העולה"],
    s: [["Verse", "Am C D F Am C E E", 3]],
    tip: "Use F♯ over D, F over F, and G♯ over E. Three chords, three different 'flavours' of A minor." },
  { t: "Hurt", a: "Johnny Cash", g: "Rock", k: "A", m: "minor", bpm: 90,
    s: [["Verse", "Am C D Am C D"], ["Chorus", "G Am F C G Am F C"]],
    tip: "The verse is A Dorian (F♯ over D) and the chorus is A minor (F over F). Same root, two moods." },
  { t: "Wicked Game", a: "Chris Isaak", g: "Rock", k: "B", m: "dorian", bpm: 112,
    s: [["Loop", "Bm A E"]],
    tip: "B Dorian: the E major chord's G♯ is the 6th. Let that note ring with lots of reverb." },
  { t: "Creep", a: "Radiohead", g: "Rock", k: "G", m: "major", bpm: 92,
    s: [["Loop", "G B C Cm"]],
    tip: "G major pentatonic; over B play D♯, and over Cm play E♭. Those two notes are the heartbreak." },
  { t: "Boulevard of Broken Dreams", a: "Green Day", g: "Rock", k: "F", m: "dorian", bpm: 83,
    s: [["Verse", "Fm Ab Eb Bb"]],
    tip: "The B♭ major chord brings D natural (the Dorian 6th). F minor pentatonic + D." },
  { t: "With or Without You", a: "U2", g: "Rock", k: "D", m: "major", bpm: 110,
    s: [["Loop", "D A Bm G"]],
    tip: "D major pentatonic with long sustained notes. Less is more here." },
  { t: "Sultans of Swing", a: "Dire Straits", g: "Rock", k: "D", m: "minor", bpm: 148,
    s: [["Verse", "Dm C Bb A"], ["Chorus", "F C Bb Dm"]],
    tip: "D minor with a twist: over the A chord, play C♯ (and E) to set up the return to Dm." },
  { t: "Free Fallin'", a: "Tom Petty", g: "Rock", k: "F", m: "major", bpm: 84,
    s: [["Loop", "F Fsus4 F Csus4", 2]],
    tip: "F major pentatonic; play off the B♭ of the sus4 and release it to A." },
  { t: "Riders on the Storm", a: "The Doors", g: "Rock", k: "E", m: "dorian", bpm: 104,
    s: [["Groove", "Em Em A Em"]],
    tip: "E Dorian; the A chord's C♯ is the 6th. Keep phrases smoky and spacious." },
  { t: "A Horse with No Name", a: "America", g: "Folk rock", k: "E", m: "dorian", bpm: 123,
    s: [["Loop", "Em D6", 2]],
    tip: "Two-chord E Dorian vamp; C♯ over D6 is the colour note." },

  // ───────────── Blues & Latin rock ─────────────
  { t: "The Thrill Is Gone", a: "B.B. King", g: "Blues", k: "B", m: "minor", bpm: 92,
    s: [["Minor 12-bar", "Bm Bm Bm Bm Em Em Bm Bm G F# Bm Bm"]],
    tip: "B minor pentatonic plus C♯ (the 2nd) for B.B.'s sweet bends; A♯ over F♯." },
  { t: "Oye Como Va", a: "Santana", g: "Latin rock", k: "A", m: "dorian", bpm: 125,
    s: [["Groove", "Am7 D9"]],
    tip: "Two chords, one scale: A Dorian. Lean on F♯ over D9 for the Latin-soul flavour." },
  { t: "Black Magic Woman", a: "Santana", g: "Latin rock", k: "D", m: "minor", bpm: 120,
    s: [["Verse", "Dm Am Dm Gm Dm A7 Dm Dm"]],
    tip: "D minor; over A7 play C♯, the note that pulls you back home to D." },
  { t: "Evil Ways", a: "Santana", g: "Latin rock", k: "G", m: "dorian", bpm: 120,
    s: [["Groove", "Gm C"]],
    tip: "G Dorian vamp; the C major chord's E natural is the 6th. Organ-style phrases love it." },
  { t: "Smooth", a: "Santana ft. Rob Thomas", g: "Latin rock", k: "A", m: "minor", bpm: 116,
    s: [["Loop", "Am F E7 E7"]],
    tip: "A minor pentatonic; over E7 land on G♯ (its 3rd), then resolve up to A." },
  { t: "Hit the Road Jack", a: "Ray Charles", g: "R&B", k: "A", m: "minor", bpm: 172,
    s: [["Loop", "Am G F E7", 2]],
    tip: "Descending A minor line; G♯ over E7 every time." },

  // ───────────── Funk, soul & jazz ─────────────
  { t: "Billie Jean", a: "Michael Jackson", g: "Pop / Funk", k: "F#", m: "dorian", bpm: 117,
    s: [["Verse", "F#m G#m/F# F#m G#m/F#"]],
    tip: "F♯ Dorian: the G♯m chord brings D♯ (the 6th). Keep it rhythmic and short." },
  { t: "Get Lucky", a: "Daft Punk", g: "Funk / Disco", k: "B", m: "dorian", bpm: 116,
    s: [["Loop", "Bm D F#m E"]],
    tip: "B Dorian: G♯ over the E chord is what makes it groove." },
  { t: "Moondance", a: "Van Morrison", g: "Jazz / Soul", k: "A", m: "dorian", bpm: 130,
    s: [["Verse", "Am7 Bm7 Am7 Bm7"]],
    tip: "A Dorian; Bm7 contains F♯, the 6th. Swing your eighth notes." },
  { t: "So What", a: "Miles Davis", g: "Jazz", k: "D", m: "dorian", bpm: 136,
    s: [["A section", "Dm7", 8], ["Bridge", "Ebm7", 8]],
    tip: "The model Dorian tune: D Dorian, then the whole thing moves up a half step to E♭ Dorian on the bridge." },
  { t: "Ain't No Sunshine", a: "Bill Withers", g: "Soul", k: "A", m: "minor", bpm: 78,
    s: [["Verse", "Am Em G Am"]],
    tip: "A minor pentatonic, bluesy and slow; land on E over Em." },
  { t: "Stand By Me", a: "Ben E. King", g: "Soul", k: "A", m: "major", bpm: 118,
    s: [["Loop", "A F#m D E"]],
    tip: "A major pentatonic, or play F♯ minor pentatonic shapes; same notes." },
  { t: "Lean on Me", a: "Bill Withers", g: "Soul", k: "C", m: "major", bpm: 76,
    s: [["Verse", "C F C G C"]],
    tip: "C major pentatonic; gospel-style slides into E." },
  { t: "Rolling in the Deep", a: "Adele", g: "Pop / Soul", k: "C", m: "minor", bpm: 105,
    s: [["Verse", "Cm G Bb Bb"], ["Chorus", "Ab Bb Cm Cm"]],
    tip: "C minor; over G play B natural (its 3rd) for tension that resolves to C." },

  // ───────────── Reggae ─────────────
  { t: "No Woman, No Cry", a: "Bob Marley", g: "Reggae", k: "C", m: "major", bpm: 78,
    s: [["Loop", "C G Am F"]],
    tip: "C major pentatonic; Marley-style phrases end on E or C." },
  { t: "Redemption Song", a: "Bob Marley", g: "Reggae / Folk", k: "G", m: "major", bpm: 116,
    s: [["Verse", "G Em C G/B Am"]],
    tip: "G major pentatonic; keep it simple and vocal-like." },

  // ───────────── Pop & classics ─────────────
  { t: "Let It Be", a: "The Beatles", g: "Pop", k: "C", m: "major", bpm: 72,
    s: [["Verse", "C G Am F C G F C"]],
    tip: "C major pentatonic; the album solo is built from it." },
  { t: "Hey Jude", a: "The Beatles", g: "Pop", k: "F", m: "major", bpm: 74,
    s: [["Verse", "F C C7 F Bb F C F"], ["Outro", "F Eb Bb F"]],
    tip: "F major pentatonic; in the 'na-na-na' outro, E♭ replaces E." },
  { t: "Yesterday", a: "The Beatles", g: "Pop", k: "F", m: "major", bpm: 97,
    s: [["Verse", "F Em7 A7 Dm Bb C F"]],
    tip: "F major, but A7 brings C♯. Use it to lead into Dm." },
  { t: "Blackbird", a: "The Beatles", g: "Folk", k: "G", m: "major", bpm: 94,
    s: [["Verse", "G Am7 G/B C"]],
    tip: "G major; fingerpicked tenths. Melodies move between B and C." },
  { t: "Imagine", a: "John Lennon", g: "Pop", k: "C", m: "major", bpm: 76,
    s: [["Verse", "C Cmaj7 F"], ["Chorus", "F G C E7"]],
    tip: "C major; over E7 play G♯ to lead back to the F chord." },
  { t: "Hallelujah", a: "Leonard Cohen / Jeff Buckley", g: "Pop / Folk", k: "C", m: "major", bpm: 60, al: ["הללויה"],
    s: [["Verse", "C Am C Am F G C G"], ["Chorus", "F Am F C G C"]],
    tip: "C major pentatonic; long notes on E and A." },
  { t: "Knockin' on Heaven's Door", a: "Bob Dylan", g: "Rock", k: "G", m: "major", bpm: 69,
    s: [["Loop", "G D Am G D C"]],
    tip: "G major pentatonic; Clapton and Slash versions both live there." },
  { t: "Tears in Heaven", a: "Eric Clapton", g: "Pop / Ballad", k: "A", m: "major", bpm: 80,
    s: [["Verse", "A E/G# F#m A/E D/F# A/E E A"]],
    tip: "A major pentatonic; land on C♯ as the chords resolve home." },
  { t: "Wonderful Tonight", a: "Eric Clapton", g: "Ballad", k: "G", m: "major", bpm: 96,
    s: [["Loop", "G D C D"]],
    tip: "G major pentatonic; the intro lick moves between B and D." },
  { t: "Brown Eyed Girl", a: "Van Morrison", g: "Pop", k: "G", m: "major", bpm: 150,
    s: [["Verse", "G C G D"], ["Chorus", "C D G Em C D G D"]],
    tip: "G major pentatonic with 3rds: the intro riff is the lesson." },
  { t: "Have You Ever Seen the Rain", a: "Creedence Clearwater Revival", g: "Rock", k: "C", m: "major", bpm: 116,
    s: [["Verse", "C C G C"], ["Chorus", "F G C Am F G C C"]],
    tip: "C major pentatonic; country-rock bends from D to E." },
  { t: "Don't Stop Believin'", a: "Journey", g: "Rock", k: "E", m: "major", bpm: 119,
    s: [["Verse", "E B C#m A E B G#m A"]],
    tip: "E major pentatonic; arena-sized bends to G♯." },
  { t: "Purple Rain", a: "Prince", g: "Rock / Ballad", k: "Bb", m: "major", bpm: 58,
    s: [["Loop", "Bb Gm F Eb"]],
    tip: "B♭ major pentatonic with emotional bends; G minor pentatonic shapes give the same notes." },
  { t: "Wonderwall", a: "Oasis", g: "Britpop", k: "F#", m: "minor", bpm: 87,
    s: [["Verse", "F#m7 A Esus4 B7sus4"], ["Chorus", "D E F#m F#m"]],
    tip: "F♯ minor pentatonic (capo 2 shapes = E minor pentatonic shapes)." },
  { t: "Viva la Vida", a: "Coldplay", g: "Pop rock", k: "Ab", m: "major", bpm: 138,
    s: [["Loop", "Db Eb Ab Fm"]],
    tip: "A♭ major pentatonic; follow the strings' melody around C and E♭." },
  { t: "Someone Like You", a: "Adele", g: "Pop", k: "A", m: "major", bpm: 67,
    s: [["Verse", "A C#m F#m D"], ["Chorus", "E F#m D D"]],
    tip: "A major pentatonic; keep fills between the vocal lines." },
  { t: "Hello", a: "Adele", g: "Pop", k: "F", m: "minor", bpm: 79,
    s: [["Verse", "Fm Ab Eb Db"]],
    tip: "F minor pentatonic; C over Fm, E♭ over A♭." },
  { t: "Shape of You", a: "Ed Sheeran", g: "Pop", k: "C#", m: "minor", bpm: 96,
    s: [["Loop", "C#m F#m A B"]],
    tip: "C♯ minor pentatonic; short, percussive phrases like the marimba." },
  { t: "Perfect", a: "Ed Sheeran", g: "Pop", k: "Ab", m: "major", bpm: 63,
    s: [["Verse", "Ab Fm Db Eb"]],
    tip: "A♭ major; slow 6/8 feel with melodic 3rds." },
  { t: "Thinking Out Loud", a: "Ed Sheeran", g: "Pop / Soul", k: "D", m: "major", bpm: 79,
    s: [["Verse", "D D/F# G A"]],
    tip: "D major pentatonic; soulful slides into F♯." },
  { t: "Wake Me Up", a: "Avicii", g: "Pop / EDM", k: "B", m: "minor", bpm: 124,
    s: [["Chorus", "Bm G D A"]],
    tip: "B minor pentatonic; works great with a folky, open-string feel." },


  // ───────────── More rock, pop & classics ─────────────
  { t: "Chasing Cars", a: "Snow Patrol", g: "Pop rock", k: "A", m: "major", bpm: 104,
    s: [["Loop", "A E D D"]],
    tip: "A major pentatonic; simple repeated motifs, just like the song." },
  { t: "Fix You", a: "Coldplay", g: "Pop rock", k: "Eb", m: "major", bpm: 69,
    s: [["Verse", "Eb Gm Cm Bb"], ["Chorus", "Ab Eb Bb Bb"]],
    tip: "E♭ major pentatonic; long, rising notes toward the climax." },
  { t: "The Scientist", a: "Coldplay", g: "Pop rock", k: "F", m: "major", bpm: 74,
    s: [["Verse", "Dm Bb F F"]],
    tip: "F major pentatonic (= D minor pentatonic shapes); land on A over F." },
  { t: "Yellow", a: "Coldplay", g: "Pop rock", k: "B", m: "major", bpm: 87,
    s: [["Loop", "B F# E E"]],
    tip: "B major pentatonic; ring out D♯ and F♯." },
  { t: "Don't Look Back in Anger", a: "Oasis", g: "Britpop", k: "C", m: "major", bpm: 82,
    s: [["Verse", "C G Am E F G C Am G"]],
    tip: "C major; over the E chord play G♯ (the solo leans on it)." },
  { t: "Otherside", a: "Red Hot Chili Peppers", g: "Rock", k: "A", m: "minor", bpm: 123,
    s: [["Loop", "Am F C G"]],
    tip: "A minor pentatonic; Frusciante-style melodic two-note phrases." },
  { t: "Roxanne", a: "The Police", g: "Rock / Reggae", k: "G", m: "minor", bpm: 134,
    s: [["Verse", "Gm F Eb Dm Cm Dm Gm Gm"]],
    tip: "G minor; reggae offbeats, so leave space and play short phrases." },
  { t: "Message in a Bottle", a: "The Police", g: "Rock", k: "C#", m: "minor", bpm: 150,
    s: [["Riff", "C#m A B F#m"]],
    tip: "C♯ minor pentatonic; the riff uses wide add9 shapes. Try them as arpeggios." },
  { t: "Sunday Bloody Sunday", a: "U2", g: "Rock", k: "B", m: "minor", bpm: 103,
    s: [["Loop", "Bm D G G"]],
    tip: "B minor pentatonic; Edge-style repeated eighth notes on the high strings." },
  { t: "One", a: "U2", g: "Rock", k: "A", m: "minor", bpm: 91,
    s: [["Loop", "Am D Fmaj7 G"]],
    tip: "F♯ over the D chord, F over Fmaj7. A minor shifts colour inside one loop." },
  { t: "Hey There Delilah", a: "Plain White T's", g: "Pop", k: "D", m: "major", bpm: 104,
    s: [["Verse", "D F#m D F#m Bm G A A"]],
    tip: "D major pentatonic; gentle fingerpicked phrases." },
  { t: "Shallow", a: "Lady Gaga & Bradley Cooper", g: "Pop / Ballad", k: "G", m: "major", bpm: 96,
    s: [["Verse", "Em D G C G D"]],
    tip: "G major pentatonic (E minor pentatonic shapes); open-string drones sound great." },
  { t: "(Sittin' On) The Dock of the Bay", a: "Otis Redding", g: "Soul", k: "G", m: "major", bpm: 104,
    s: [["Verse", "G B C A"]],
    tip: "G major; D♯ over B and C♯ over A are the soulful passing notes." },
  { t: "I Will Survive", a: "Gloria Gaynor", g: "Disco", k: "A", m: "minor", bpm: 117,
    s: [["Loop", "Am7 Dm7 G Cmaj7 Fmaj7 Bm7b5 Esus4 E"]],
    tip: "A minor through the circle of fifths; G♯ over E." },
  { t: "Sweet Dreams (Are Made of This)", a: "Eurythmics", g: "Synth-pop", k: "C", m: "minor", bpm: 126,
    s: [["Loop", "Cm Ab G G"]],
    tip: "C minor; B natural over the G chord gives the hook its tension." },
  { t: "Still Got the Blues", a: "Gary Moore", g: "Blues rock", k: "A", m: "minor", bpm: 80,
    s: [["Verse / Solo", "Am7 Dm7 G Cmaj7 Fmaj7 Bm7b5 E7 E7"]],
    tip: "A minor (not just pentatonic): the full scale follows the circle of fifths; G♯ over E7." },
  { t: "Parisienne Walkways", a: "Gary Moore", g: "Blues rock", k: "A", m: "minor", bpm: 70,
    s: [["Verse", "Am7 Dm7 G7 Cmaj7 Fmaj7 Bm7b5 E7 Am7"]],
    tip: "A minor with long vibrato; G♯ over E7, then hold A." },
  { t: "Time", a: "Pink Floyd", g: "Rock", k: "F#", m: "minor", bpm: 123,
    s: [["Verse / Solo", "F#m7 Amaj7 F#m7 Amaj7"], ["Bridge", "Dmaj7 C#m7 Bm7 E"]],
    tip: "Gilmour's solo: F♯ minor pentatonic with big bends; add G♯ for sweetness." },
  { t: "Money", a: "Pink Floyd", g: "Rock / Blues", k: "B", m: "minor", bpm: 120,
    s: [["Minor blues", "Bm7 Bm7 Em7 Bm7 F#m7 Em7 Bm7 Bm7"]],
    tip: "B minor pentatonic, blues phrasing." },
  { t: "While My Guitar Gently Weeps", a: "The Beatles", g: "Rock", k: "A", m: "minor", bpm: 116,
    s: [["Verse", "Am Am/G D/F# Fmaj7 Am G D E"]],
    tip: "A minor; F♯ over D, F over Fmaj7, G♯ over E. Clapton's solo shows all three." },
  { t: "Something", a: "The Beatles", g: "Pop", k: "C", m: "major", bpm: 66,
    s: [["Verse", "C Cmaj7 C7 F D7 G G"]],
    tip: "C major; B♭ over C7 and F♯ over D7 are the passing colours." },
  { t: "Here Comes the Sun", a: "The Beatles", g: "Pop", k: "A", m: "major", bpm: 129,
    s: [["Verse", "A D E A D B7 E E"]],
    tip: "A major pentatonic; the D♯ in B7 pushes toward E." },

  // ───────────── Funk & jazz-funk ─────────────
  { t: "Chameleon", a: "Herbie Hancock", g: "Jazz-funk", k: "Bb", m: "dorian", bpm: 96,
    s: [["Vamp", "Bbm7 Eb7"]],
    tip: "B♭ Dorian; G natural over E♭7 is the funk." },
  { t: "Pick Up the Pieces", a: "Average White Band", g: "Funk", k: "C", m: "dorian", bpm: 106,
    s: [["Vamp", "Cm7 F7"]],
    tip: "C Dorian; land on A over F7." },

  // ───────────── Israeli & Jewish (traditional / sing-along) ─────────────
  { t: "Hine Ma Tov", a: "Traditional", g: "Israeli / Jewish", k: "E", m: "minor", bpm: 100, ck: true,
    al: ["הנה מה טוב", "hineh ma tov"],
    s: [["Verse", "Em Am B7 Em"]],
    tip: "E minor; play D♯ over B7, the classic 'Middle-Eastern' turn." },
  { t: "Erev Shel Shoshanim", a: "Yosef Hadar / Moshe Dor", g: "Israeli", k: "A", m: "minor", bpm: 70, ck: true,
    al: ["ערב של שושנים"],
    s: [["Verse", "Am Dm E7 Am"]],
    tip: "A minor; G♯ over E7 gives the longing, harmonic-minor sound." },
  { t: "Hevenu Shalom Aleichem", a: "Traditional", g: "Israeli / Jewish", k: "D", m: "minor", bpm: 120, ck: true,
    al: ["הבאנו שלום עליכם"],
    s: [["Verse", "Dm Gm A7 Dm"]],
    tip: "D minor; C♯ over A7, then home to D." },
  { t: "Od Yavo Shalom Aleinu", a: "Mosh Ben-Ari", g: "Israeli", k: "A", m: "minor", bpm: 120, ck: true,
    al: ["עוד יבוא שלום עלינו", "סלאם"],
    s: [["Verse", "Am Dm G C E7 Am"]],
    tip: "A minor pentatonic for the groove; G♯ over E7." },
  { t: "Tumbalalaika", a: "Traditional (Yiddish)", g: "Jewish folk", k: "A", m: "minor", bpm: 110, ck: true,
    al: ["טומבלליקה", "טום בלליקה"],
    s: [["Verse", "Am E7 Am Dm Am E7 Am"]],
    tip: "A minor; waltz feel, with G♯ every time E7 shows up." },
  { t: "Shalom Chaverim", a: "Traditional", g: "Israeli / Jewish", k: "A", m: "minor", bpm: 96, ck: true,
    al: ["שלום חברים"],
    s: [["Round", "Am Dm E7 Am"]],
    tip: "A minor; a round, so try answering each line with a short phrase." },
  { t: "Zum Gali Gali", a: "Traditional", g: "Israeli folk", k: "A", m: "minor", bpm: 110, ck: true,
    al: ["זום גלי גלי"],
    s: [["Verse", "Am Am E7 Am"]],
    tip: "A minor pentatonic for the chant; G♯ over E7." },
  { t: "Ose Shalom", a: "Nurit Hirsh", g: "Israeli", k: "A", m: "minor", bpm: 100, ck: true,
    al: ["עושה שלום", "oseh shalom"],
    s: [["Verse", "Am Dm G C F Dm E7 Am"]],
    tip: "A minor; G♯ over E7 for the final cadence." },
  { t: "Siman Tov u'Mazal Tov", a: "Traditional", g: "Israeli / Jewish", k: "C", m: "major", bpm: 130, ck: true,
    al: ["סימן טוב ומזל טוב", "mazal tov"],
    s: [["Loop", "C C G C"]],
    tip: "C major pentatonic; party energy with short, bouncy phrases." },
  { t: "Dodi Li", a: "Nira Chen", g: "Israeli", k: "E", m: "minor", bpm: 100, ck: true,
    al: ["דודי לי"],
    s: [["Verse", "Em Am B7 Em"]],
    tip: "E minor; D♯ over B7." },
];

/* ---------------- fuzzy search ---------------- */
const norm = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/[֑-ׇ]/g, "") // Hebrew vowel marks
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const bigrams = (s) => {
  const x = s.replace(/\s/g, "");
  const out = [];
  for (let i = 0; i < x.length - 1; i++) out.push(x.slice(i, i + 2));
  return out;
};
const dice = (a, b) => {
  const A = bigrams(a), B = bigrams(b);
  if (!A.length || !B.length) return a === b ? 1 : 0;
  const m = new Map();
  A.forEach((g) => m.set(g, (m.get(g) || 0) + 1));
  let hit = 0;
  B.forEach((g) => { const c = m.get(g); if (c) { hit++; m.set(g, c - 1); } });
  return (2 * hit) / (A.length + B.length);
};

const INDEX = SONGS.map((s, i) => {
  const hay = norm([s.t, s.a, ...(s.al || [])].join(" "));
  return { i, hay, tokens: hay.split(" "), title: norm(s.t), alias: (s.al || []).map(norm) };
});

export function searchSongs(query, limit = 6) {
  const q = norm(query);
  if (!q) return [];
  const all = q.split(" ").filter(Boolean);
  const long = all.filter((w) => w.length >= 3); // ignore "of", "של", "in"… when matching words
  const qt = long.length ? long : all;
  return INDEX.map((e) => {
    const tokenHits = qt.filter((w) => e.tokens.some((t) => t.startsWith(w))).length / qt.length;
    const fuzzy = Math.max(dice(q, e.title), ...e.alias.map((a) => dice(q, a)), dice(q, e.hay) * 0.9);
    const exact = e.hay.includes(q) ? 40 : 0;
    return { song: SONGS[e.i], score: tokenHits * 60 + fuzzy * 45 + exact };
  })
    .filter((r) => r.score >= 32)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.song);
}
