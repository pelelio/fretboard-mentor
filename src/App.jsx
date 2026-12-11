import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AudioLines, ArrowLeftRight, CircleHelp, Guitar, Headphones, Layers3,
  Music2, Play, Pause, RotateCcw, SlidersHorizontal, Sparkles, Volume2, VolumeX
} from 'lucide-react'

const NOTES = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const SHARP_NAMES = NOTES
const FLAT_NAMES = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B']
const SCALES = {
  'Major (Ionian)': [0,2,4,5,7,9,11],
  'Natural Minor (Aeolian)': [0,2,3,5,7,8,10],
  'Major Pentatonic': [0,2,4,7,9],
  'Minor Pentatonic': [0,3,5,7,10],
  'Blues Scale': [0,3,5,6,7,10],
  'Dorian': [0,2,3,5,7,9,10],
  'Mixolydian': [0,2,4,5,7,9,10]
}
const INTERVALS = {
  'Major (Ionian)': ['1','2','3','4','5','6','7'],
  'Natural Minor (Aeolian)': ['1','2','b3','4','5','b6','b7'],
  'Major Pentatonic': ['1','2','3','5','6'],
  'Minor Pentatonic': ['1','b3','4','5','b7'],
  'Blues Scale': ['1','b3','4','b5','5','b7'],
  'Dorian': ['1','2','b3','4','5','6','b7'],
  'Mixolydian': ['1','2','3','4','5','6','b7']
}
const STRINGS = [
  { name:'E', midi:64 }, { name:'B', midi:59 }, { name:'G', midi:55 },
  { name:'D', midi:50 }, { name:'A', midi:45 }, { name:'E', midi:40 }
]
const clamp = (n,a,b) => Math.max(a,Math.min(b,n))
const noteName = (midi, preferFlat=false) => (preferFlat ? FLAT_NAMES : SHARP_NAMES)[((midi%12)+12)%12]
const freq = midi => 440 * Math.pow(2,(midi-69)/12)
const keyIndex = key => NOTES.indexOf(key)
const relativeMajor = (root, scale) => (root + (scale === 'Minor Pentatonic' || scale === 'Natural Minor (Aeolian)' ? 3 : 0)) % 12
const relativeMinor = (root, scale) => (root + 9) % 12
const chordIntervals = { Am7:[0,3,7,10], D7:[0,4,7,10], Cmaj7:[0,4,7,11], G7:[0,4,7,10], Fmaj7:[0,4,7,11], Dm7:[0,3,7,10], Em7:[0,3,7,10], Gmaj7:[0,4,7,11], C7:[0,4,7,10], F7:[0,4,7,10] }

function App() {
  const [root, setRoot] = useState('A')
  const [scale, setScale] = useState('Minor Pentatonic')
  const [orientation, setOrientation] = useState('horizontal')
  const [labelMode, setLabelMode] = useState('names')
  const [box, setBox] = useState('All Neck')
  const [overlay, setOverlay] = useState(false)
  const [improv, setImprov] = useState(true)
  const [groove, setGroove] = useState('Am7 → D7')
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(0.22)
  const [activeChord, setActiveChord] = useState(0)
  const [lastNote, setLastNote] = useState(null)
  const [showTheory, setShowTheory] = useState(true)
  const audioRef = useRef(null)
  const loopRef = useRef(null)
  const voicesRef = useRef([])

  const rootMidi = keyIndex(root)
  const intervals = SCALES[scale]
  const scalePcs = useMemo(() => new Set(intervals.map(i => (rootMidi+i)%12)), [rootMidi, intervals])
  const relMajor = (rootMidi + (scale.includes('Minor') ? 3 : scale === 'Blues Scale' ? 3 : 0)) % 12
  const relMinor = (rootMidi + 9) % 12
  const companionRoot = scale === 'Natural Minor (Aeolian)' || scale === 'Minor Pentatonic' || scale === 'Blues Scale' ? (rootMidi + 3) % 12
    : scale === 'Dorian' ? (rootMidi + 10) % 12
    : scale === 'Mixolydian' ? (rootMidi + 5) % 12
    : relMinor
  const companionType = scale === 'Natural Minor (Aeolian)' ? 'Major (Ionian)'
    : scale === 'Major (Ionian)' ? 'Natural Minor (Aeolian)'
    : scale === 'Minor Pentatonic' ? 'Major Pentatonic'
    : scale === 'Major Pentatonic' ? 'Minor Pentatonic'
    : scale === 'Blues Scale' ? 'Major Pentatonic'
    : scale === 'Dorian' || scale === 'Mixolydian' ? 'Major (Ionian)'
    : 'Minor Pentatonic'
  const companionName = noteName(companionRoot)
  const isMinorMode = scale.includes('Minor') || scale === 'Blues Scale' || scale === 'Dorian'
  const selectedRootMidi = rootMidi

  const chordSets = useMemo(() => {
    if (groove === 'Am7 → D7') return [{name:'Am7', root:9, tones:[0,3,7,10]}, {name:'D7',root:2,tones:[0,4,7,10]}]
    const k = rootMidi
    return [
      {name:`${noteName(k)}maj7`,root:k,tones:[0,4,7,11]},
      {name:`${noteName((k+9)%12)}m7`,root:(k+9)%12,tones:[0,3,7,10]},
      {name:`${noteName((k+5)%12)}maj7`,root:(k+5)%12,tones:[0,4,7,11]},
      {name:`${noteName((k+7)%12)}7`,root:(k+7)%12,tones:[0,4,7,10]}
    ]
  }, [groove,rootMidi])
  const currentChord = chordSets[activeChord % chordSets.length]
  const targetPcs = new Set(currentChord.tones.map(i => (currentChord.root+i)%12))

  useEffect(() => {
    if (!playing) { clearInterval(loopRef.current); return }
    loopRef.current = setInterval(() => setActiveChord(v => (v+1)%chordSets.length), 2200)
    return () => clearInterval(loopRef.current)
  }, [playing, chordSets.length])

  useEffect(() => {
    if (playing) playChord(chordSets[activeChord % chordSets.length])
  }, [activeChord, playing])

  useEffect(() => () => {
    clearInterval(loopRef.current)
    voicesRef.current.forEach(v => { try { v.stop() } catch {} })
    if (audioRef.current) audioRef.current.close()
  }, [])

  function getAudio() {
    if (!audioRef.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return null
      audioRef.current = new Ctx()
    }
    if (audioRef.current.state === 'suspended') audioRef.current.resume()
    return audioRef.current
  }

  function pluck(midi, velocity=1, duration=1.5) {
    const ctx = getAudio()
    if (!ctx) return
    const now = ctx.currentTime
    const out = ctx.createGain()
    out.gain.setValueAtTime(0.0001, now)
    out.gain.exponentialRampToValueAtTime(Math.max(0.001,volume*velocity), now+0.008)
    out.gain.exponentialRampToValueAtTime(0.0001, now+duration)
    out.connect(ctx.destination)
    // A small harmonic stack gives a bright, plucked-string character.
    ;[1,2,3,4].forEach((harmonic,i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = i === 0 ? 'triangle' : 'sine'
      osc.frequency.value = freq(midi)*harmonic
      gain.gain.value = [1,0.28,0.12,0.045][i]
      osc.connect(gain); gain.connect(out)
      osc.start(now); osc.stop(now+duration+0.03)
    })
    setLastNote(`${noteName(midi)} · ${Math.round(freq(midi))} Hz`)
  }

  function playChord(chord) {
    chord.tones.forEach((tone,i) => pluck(48+chord.root+tone, 0.28, 1.8))
  }
  function togglePlay() {
    getAudio()
    if (!playing) { setActiveChord(0); setPlaying(true); playChord(chordSets[0]) }
    else setPlaying(false)
  }

  const boxFretRange = box === 'All Neck' ? [0,15] : (() => {
    const n = Number(box.replace('Box ',''))
    return [Math.max(0,(n-1)*3), Math.min(15,(n-1)*3+5)]
  })()

  function getCell(stringIndex, fret) {
    const midi = STRINGS[stringIndex].midi + fret
    const pc = midi % 12
    const inScale = scalePcs.has(pc)
    const inCompanion = overlay && new Set(SCALES[companionType].map(i => (companionRoot+i)%12)).has(pc)
    const isRoot = pc === rootMidi
    const isCompRoot = pc === companionRoot
    const isTarget = targetPcs.has(pc)
    const visible = fret >= boxFretRange[0] && fret <= boxFretRange[1]
    return {midi,pc,inScale,inCompanion,isRoot,isCompRoot,isTarget,visible}
  }

  function cellColor(c) {
    if (improv && c.inScale && !c.isTarget) return 'dim'
    if (improv && c.isTarget) return 'target'
    if (c.isRoot) return 'root'
    if (overlay && c.isCompRoot) return 'comp-root'
    if (c.inScale) return 'scale'
    if (c.inCompanion) return 'companion'
    return 'none'
  }

  const theoryTitle = scale.includes('Minor')
    ? `${root} ${scale} shares its notes with ${companionName} Major Pentatonic.`
    : `${root} ${scale} is built around ${root} as its home note.`
  const theoryText = scale === 'Minor Pentatonic'
    ? `${root} minor pentatonic and ${companionName} major pentatonic contain the same five pitch classes. The difference is which note feels resolved: ${root} is home in minor; ${companionName} is home in major.`
    : scale === 'Natural Minor (Aeolian)'
    ? `${root} natural minor is the 6th mode of its relative major, ${noteName((rootMidi+3)%12)} major. They share a key signature, but the tonal center changes the sound.`
    : `Hear the scale against its root, then notice how its characteristic intervals create its mood. ${companionName} is the relative companion shown for comparison.`
  const tip = improv
    ? `Over ${currentChord.name}, aim for its chord tones: ${currentChord.tones.map(i=>noteName((currentChord.root+i)%12)).join(', ')}. Try landing on the 3rd or 7th as the chord changes, then resolve to the root.`
    : `Phrase with intention: start on ${root}, leave a little space, and use repeated motifs. Try ending a phrase on a stable chord tone rather than always running the scale.`

  const fretNumbers = Array.from({length:16},(_,i)=>i)
  const strings = STRINGS

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Guitar size={21}/></div><div><div className="brand-name">FRETBOARD <span>MENTOR</span></div><div className="brand-sub">SEE IT · HEAR IT · FEEL IT</div></div></div>
      <div className="top-status"><span className="live-dot"/><span>INTERACTIVE PRACTICE</span></div>
    </header>

    <main className="main">
      <section className="hero-row">
        <div><div className="eyebrow"><Sparkles size={13}/> YOUR PERSONAL GUITAR WORKBENCH</div><h1>Find your <em>sound.</em></h1><p className="hero-copy">Explore the neck. Connect the scales. Play with purpose.</p></div>
        <div className="now-playing">{lastNote ? <><span className="tiny-label">LAST NOTE PLAYED</span><strong>{lastNote}</strong></> : <><span className="tiny-label">TUNING</span><strong> E A D G B E </strong></>}</div>
      </section>

      <section className="control-panel panel">
        <div className="panel-heading"><div className="section-kicker"><SlidersHorizontal size={14}/> SCALE EXPLORER</div><span className="pill">15 FRETS · STANDARD TUNING</span></div>
        <div className="control-grid">
          <label className="control"><span>ROOT NOTE</span><select value={root} onChange={e=>setRoot(e.target.value)}>{NOTES.map(n=><option key={n}>{n}</option>)}</select></label>
          <label className="control scale-select"><span>SCALE / MODE</span><select value={scale} onChange={e=>setScale(e.target.value)}>{Object.keys(SCALES).map(n=><option key={n}>{n}</option>)}</select></label>
          <label className="control"><span>POSITION FILTER</span><select value={box} onChange={e=>setBox(e.target.value)}>{['All Neck','Box 1','Box 2','Box 3','Box 4','Box 5'].map(n=><option key={n}>{n}</option>)}</select></label>
        </div>
        <div className="control-bottom">
          <div className="seg-wrap"><span className="micro-label">NOTE DISPLAY</span><div className="segmented">{[['names','Names'],['intervals','Intervals'],['dots','Dots']].map(([v,l])=><button key={v} className={labelMode===v?'selected':''} onClick={()=>setLabelMode(v)}>{l}</button>)}</div></div>
          <div className="seg-wrap"><span className="micro-label">NECK ORIENTATION</span><div className="segmented"><button className={orientation==='horizontal'?'selected':''} onClick={()=>setOrientation('horizontal')}>↔ Horizontal</button><button className={orientation==='vertical'?'selected':''} onClick={()=>setOrientation('vertical')}>↕ Vertical</button></div></div>
        </div>
      </section>

      <section className="fretboard-panel panel">
        <div className="fretboard-head"><div><div className="section-kicker"><Guitar size={14}/> THE FRETBOARD</div><div className="subheading">{root} {scale} <span>·</span> {box}</div></div><div className="neck-actions"><button className={`mini-toggle ${overlay?'active':''}`} onClick={()=>setOverlay(v=>!v)}><Layers3 size={14}/> Compare</button><button className={`mini-toggle ${improv?'active':''}`} onClick={()=>setImprov(v=>!v)}><Sparkles size={14}/> Target mode</button></div></div>
        <div className={`neck-wrap ${orientation==='vertical'?'vertical-neck':''}`}>
          {orientation==='horizontal' ? <div className="neck-horizontal">
            <div className="string-labels">{strings.map((s,i)=><div key={i}>{s.name}</div>)}</div>
            <div className="neck-grid">
              <div className="fret-numbers">{fretNumbers.map(f=><div key={f}>{f===0?'OPEN':f}</div>)}</div>
              <div className="strings-area">
                {strings.map((s,si)=><div className="string-row" key={si}><div className="string-line" style={{height:`${1.2+si*.45}px`}}/>{fretNumbers.map(f=>{const c=getCell(si,f),color=cellColor(c),active=c.visible&&(c.inScale||c.inCompanion||c.isTarget);let label=labelMode==='names'?noteName(c.midi):labelMode==='intervals'?(c.isRoot?'1':INTERVALS[scale][intervals.indexOf((c.pc-rootMidi+12)%12)]||'') : '';return <button key={f} aria-label={`${noteName(c.midi)} string ${s.name} fret ${f}`} className={`note-cell ${color} ${!c.visible?'outside':''} ${!active?'empty':''}`} onClick={()=>pluck(c.midi)}>{active&&labelMode!=='dots'?<span>{label||noteName(c.midi)}</span>:active&&labelMode==='dots'?<i/>:null}</button>})}</div>)}
                <div className="marker-row">{fretNumbers.map(f=><div key={f}>{[3,5,7,9,12,15].includes(f)?<i className={f===12?'double':''}/>:null}</div>)}</div>
              </div>
            </div>
          </div> : <div className="neck-vertical">
            <div className="vertical-fret-labels">{strings.map(s=><div key={s.midi}>{s.name}</div>)}</div>
            <div className="vertical-neck-grid">
              {fretNumbers.map(f=><div className="vertical-fret-col" key={f}><span className="vertical-fret-num">{f===0?'OPEN':f}</span>{strings.map((s,si)=>{const c=getCell(si,f),color=cellColor(c),active=c.visible&&(c.inScale||c.inCompanion||c.isTarget),label=labelMode==='names'?noteName(c.midi):labelMode==='intervals'?(c.isRoot?'1':INTERVALS[scale][intervals.indexOf((c.pc-rootMidi+12)%12)]||''):'';return <button key={si} className={`note-cell ${color} ${!c.visible?'outside':''} ${!active?'empty':''}`} onClick={()=>pluck(c.midi)} aria-label={`${noteName(c.midi)} fret ${f}`}>{active&&labelMode!=='dots'?<span>{label||noteName(c.midi)}</span>:active?<i/>:null}</button>})}{[3,5,7,9,12,15].includes(f)&&<b className="vertical-marker"/>}</div>)}
            </div>
          </div>}
        </div>
        <div className="legend">
          <span><i className="legend-dot gold"/> Root</span><span><i className="legend-dot blue"/> Scale tone</span><span><i className="legend-dot green"/> Chord tone / target</span>{overlay&&<span><i className="legend-dot purple"/> Companion root</span>}
          <span className="legend-hint">Tap any position to hear it</span>
        </div>
      </section>

      <section className="lower-grid">
        <div className="panel companion-panel">
          <div className="section-kicker"><ArrowLeftRight size={14}/> RELATIVE COMPANION</div>
          <div className="companion-cards">
            <div className={`comp-card ${isMinorMode?'current':''}`}><span className="micro-label">CURRENT HOME</span><strong>{root} <small>{scale.includes('Pentatonic')?'Minor Pent.':scale.includes('Minor')?'Minor':'Scale'}</small></strong><span className="card-caption">Tonal center</span></div>
            <div className="bridge"><ArrowLeftRight size={19}/><span>SAME NOTES*</span></div>
            <div className="comp-card companion"><span className="micro-label">COMPANION</span><strong>{companionName} <small>{companionType==='Major Pentatonic'?'Major Pent.':'Relative Minor'}</small></strong><span className="card-caption">Shift the home note</span></div>
          </div>
          <p className="footnote">* Exact shared-note relationship is guaranteed for the major/minor pentatonic pair. Other scale types show the relative-key reference.</p>
          <button className="text-action" onClick={()=>{setRoot(companionName);setScale(companionType)}}>Explore {companionName} {companionType} <span>→</span></button>
        </div>

        <div className="panel coach-panel">
          <div className="coach-head"><div className="section-kicker"><CircleHelp size={14}/> MINI-COACH</div><button className="icon-button" onClick={()=>setShowTheory(v=>!v)}>{showTheory?'−':'+'}</button></div>
          {showTheory&&<><h3>The theory link</h3><p>{theoryText}</p><div className="coach-divider"/><h3><Sparkles size={14}/> Improv tip</h3><p>{tip}</p></>}
        </div>
      </section>

      <section className="panel groove-panel">
        <div className="groove-left"><div className="section-kicker"><Headphones size={14}/> BACKING GROOVE</div><h2>Play over the changes.</h2><p>Follow the chord tones as the harmony moves.</p><label className="control groove-select"><span>PROGRESSION</span><select value={groove} onChange={e=>{setGroove(e.target.value);setActiveChord(0)}}><option>Am7 → D7</option><option>I – vi – IV – V</option></select></label></div>
        <div className="groove-right">
          <div className="chord-track">{chordSets.map((c,i)=><div key={i} className={`chord-chip ${activeChord===i?'current':''}`}><span>{String(i+1).padStart(2,'0')}</span><strong>{c.name}</strong></div>)}</div>
          <div className="groove-controls"><button className="play-button" onClick={togglePlay}>{playing?<Pause size={18} fill="currentColor"/>:<Play size={18} fill="currentColor"/>}{playing?'Pause groove':'Start groove'}</button><div className="volume-control"><Volume2 size={16}/><input type="range" min="0.04" max="0.5" step="0.01" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></div></div>
          <div className="groove-note"><AudioLines size={14}/>{playing?`Now targeting ${currentChord.name} · ${currentChord.tones.map(i=>noteName((currentChord.root+i)%12)).join(' · ')}`:'Press play to hear the synthesized chord loop'}</div>
        </div>
      </section>
      <footer><span>FRETBOARD MENTOR</span><span>Built for curious guitarists · Standard tuning · E A D G B E</span></footer>
    </main>
  </div>
}

export default App
