// נתונים: כלים, כיוונים, אקורדים
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NOTE_HE = { C: 'דו', D: 'רה', E: 'מי', F: 'פה', G: 'סול', A: 'לה', B: 'סי' };

// "E2" -> מספר MIDI
function noteToMidi(n) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) return null;
  let pc = NOTE_NAMES.indexOf(m[1]);
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  return (parseInt(m[3], 10) + 1) * 12 + pc;
}
function midiToName(m, flat) {
  const pc = ((m % 12) + 12) % 12;
  return (flat ? NOTE_NAMES_FLAT : NOTE_NAMES)[pc] + (Math.floor(m / 12) - 1);
}
function midiToFreq(m, a4) { return a4 * Math.pow(2, (m - 69) / 12); }

const T = (name, notes) => ({ name, notes: notes.split(' ') });

// הכיוונים כתובים מהמיתר העבה לדק
const INSTRUMENTS = [
  { id: 'guitar', name: 'גיטרה', strings: 6, tunings: [
    T('סטנדרטי', 'E2 A2 D3 G3 B3 E4'),
    T('Drop D', 'D2 A2 D3 G3 B3 E4'),
    T('חצי טון למטה', 'Eb2 Ab2 Db3 Gb3 Bb3 Eb4'),
    T('טון שלם למטה', 'D2 G2 C3 F3 A3 D4'),
    T('Drop C#', 'Db2 Ab2 Db3 Gb3 Bb3 Eb4'),
    T('Drop C', 'C2 G2 C3 F3 A3 D4'),
    T('Open G', 'D2 G2 D3 G3 B3 D4'),
    T('Open D', 'D2 A2 D3 F#3 A3 D4'),
    T('Open E', 'E2 B2 E3 G#3 B3 E4'),
    T('Open A', 'E2 A2 E3 A3 C#4 E4'),
    T('Open C', 'C2 G2 C3 G3 C4 E4'),
    T('DADGAD', 'D2 A2 D3 G3 A3 D4'),
    T('Double Drop D', 'D2 A2 D3 G3 B3 D4'),
    T('ניו סטנדרט', 'C2 G2 D3 A3 E4 G4'),
  ]},
  { id: 'guitar12', name: 'גיטרה 12 מיתרים', strings: 12, tunings: [
    T('סטנדרטי', 'E3 E2 A3 A2 D4 D3 G4 G3 B3 B3 E4 E4'),
  ]},
  { id: 'guitar7', name: 'גיטרה 7 מיתרים', strings: 7, tunings: [
    T('סטנדרטי', 'B1 E2 A2 D3 G3 B3 E4'),
    T('Drop A', 'A1 E2 A2 D3 G3 B3 E4'),
  ]},
  { id: 'bass4', name: 'בס 4 מיתרים', strings: 4, tunings: [
    T('סטנדרטי', 'E1 A1 D2 G2'),
    T('Drop D', 'D1 A1 D2 G2'),
    T('חצי טון למטה', 'Eb1 Ab1 Db2 Gb2'),
  ]},
  { id: 'bass5', name: 'בס 5 מיתרים', strings: 5, tunings: [
    T('סטנדרטי', 'B0 E1 A1 D2 G2'),
  ]},
  { id: 'bass6', name: 'בס 6 מיתרים', strings: 6, tunings: [
    T('סטנדרטי', 'B0 E1 A1 D2 G2 C3'),
  ]},
  { id: 'ukulele', name: 'יוקלילי', strings: 4, tunings: [
    T('סטנדרטי', 'G4 C4 E4 A4'),
    T('Low G', 'G3 C4 E4 A4'),
    T('בריטון', 'D3 G3 B3 E4'),
    T('D (קלאסי)', 'A4 D4 F#4 B4'),
  ]},
  { id: 'violin', name: 'כינור', strings: 4, tunings: [T('סטנדרטי', 'G3 D4 A4 E5')] },
  { id: 'viola', name: 'ויולה', strings: 4, tunings: [T('סטנדרטי', 'C3 G3 D4 A4')] },
  { id: 'cello', name: "צ'לו", strings: 4, tunings: [T('סטנדרטי', 'C2 G2 D3 A3')] },
  { id: 'banjo', name: "בנג'ו 5 מיתרים", strings: 5, tunings: [
    T('Open G', 'G4 D3 G3 B3 D4'),
    T('Double C', 'G4 C3 G3 C4 D4'),
  ]},
  { id: 'mandolin', name: 'מנדולינה', strings: 4, tunings: [T('סטנדרטי', 'G3 D4 A4 E5')] },
  { id: 'bouzouki', name: 'בוזוקי (טטרכורדו)', strings: 4, tunings: [T('סטנדרטי', 'C3 F3 A3 D4')] },
  { id: 'oud', name: 'עוד', strings: 6, tunings: [
    T('ערבי', 'C2 F2 A2 D3 G3 C4'),
    T('טורקי', 'C#2 F#2 B2 E3 A3 D4'),
  ]},
  { id: 'balalaika', name: 'בללייקה', strings: 3, tunings: [T('סטנדרטי', 'E4 E4 A4')] },
];

// ---------- אקורדים ----------
const CHORD_TYPES = [
  { id: 'maj', label: 'מז\'ור', sym: '', iv: [0, 4, 7] },
  { id: 'min', label: 'מינור', sym: 'm', iv: [0, 3, 7] },
  { id: '7', label: 'ספטים', sym: '7', iv: [0, 4, 7, 10] },
  { id: 'm7', label: 'מינור 7', sym: 'm7', iv: [0, 3, 7, 10] },
  { id: 'maj7', label: 'מז\'ור 7', sym: 'maj7', iv: [0, 4, 7, 11] },
  { id: 'sus2', label: 'sus2', sym: 'sus2', iv: [0, 2, 7] },
  { id: 'sus4', label: 'sus4', sym: 'sus4', iv: [0, 5, 7] },
  { id: 'dim', label: 'מוקטן', sym: 'dim', iv: [0, 3, 6] },
  { id: 'aug', label: 'מוגדל', sym: 'aug', iv: [0, 4, 8] },
  { id: '6', label: '6', sym: '6', iv: [0, 4, 7, 9] },
  { id: 'add9', label: 'add9', sym: 'add9', iv: [0, 2, 4, 7] },
  { id: '9', label: '9', sym: '9', iv: [0, 2, 4, 7, 10] },
];

const X = null;
// צורות ניידות (ביחס לסרגל), מהמיתר העבה לדק
const E_SHAPE = { maj: [0,2,2,1,0,0], min: [0,2,2,0,0,0], '7': [0,2,0,1,0,0], m7: [0,2,0,0,0,0],
  maj7: [0,X,1,1,0,X], sus4: [0,2,2,2,0,0], dim: [0,1,2,0,X,X], aug: [0,3,2,1,1,0], '6': [0,2,2,1,2,0] };
const A_SHAPE = { maj: [X,0,2,2,2,0], min: [X,0,2,2,1,0], '7': [X,0,2,0,2,0], m7: [X,0,2,0,1,0],
  maj7: [X,0,2,1,2,0], sus2: [X,0,2,2,0,0], sus4: [X,0,2,2,3,0], dim: [X,0,1,2,1,X], aug: [X,0,3,2,2,1],
  '6': [X,0,2,2,2,2], add9: [X,0,2,4,2,0], '9': [X,0,2,4,2,3] };
// אקורדים פתוחים קלאסיים
const OPEN = {
  'C:maj': [X,3,2,0,1,0], 'C:7': [X,3,2,3,1,0], 'C:maj7': [X,3,2,0,0,0], 'C:add9': [X,3,2,0,3,0],
  'D:maj': [X,X,0,2,3,2], 'D:min': [X,X,0,2,3,1], 'D:7': [X,X,0,2,1,2], 'D:maj7': [X,X,0,2,2,2],
  'D:m7': [X,X,0,2,1,1], 'D:sus2': [X,X,0,2,3,0], 'D:sus4': [X,X,0,2,3,3],
  'G:maj': [3,2,0,0,0,3], 'G:7': [3,2,0,0,0,1], 'G:maj7': [3,2,0,0,0,2], 'G:6': [3,2,0,0,0,0],
  'B:7': [X,2,1,2,0,2], 'F:maj7': [X,X,3,2,1,0],
};
const STD_MIDI = [40, 45, 50, 55, 59, 64];

function chordVoicings(rootPc, typeId) {
  const out = [];
  const key = NOTE_NAMES[rootPc] + ':' + typeId;
  if (OPEN[key]) out.push({ frets: OPEN[key], label: 'פתוח' });
  const r6 = ((rootPc - 4) % 12 + 12) % 12; // סרגל לצורת E
  const r5 = ((rootPc - 9) % 12 + 12) % 12; // סרגל לצורת A
  const add = (shape, base, label) => {
    if (!shape) return;
    const f = shape.map(v => v === X ? X : v + base);
    if (out.some(o => o.frets.join() === f.join())) return;
    out.push({ frets: f, label: base === 0 ? 'פתוח' : label });
  };
  const e = [[E_SHAPE[typeId], r6], [A_SHAPE[typeId], r5]].sort((a, b) => a[1] - b[1]);
  for (const [s, b] of e) add(s, b, (s === E_SHAPE[typeId] ? 'צורת E' : 'צורת A') + ', סרגל ' + b);
  for (const [s, b] of e) if (b + 12 <= 15 && b < 3) add(s, b + 12, (s === E_SHAPE[typeId] ? 'צורת E' : 'צורת A') + ', סרגל ' + (b + 12));
  return out.map(v => ({ ...v, fingers: assignFingers(v.frets) }));
}

function assignFingers(frets) {
  const played = frets.map((f, i) => ({ f, i })).filter(o => o.f !== X && o.f > 0);
  const fingers = frets.map(() => 0);
  if (!played.length) return fingers;
  const min = Math.min(...played.map(o => o.f));
  const atMin = played.filter(o => o.f === min);
  let next = 1;
  const allIdx = frets.map((f, i) => f !== X ? i : -1).filter(i => i >= 0);
  const firstPlayed = allIdx[0];
  const barre = atMin.length >= 2 && frets[firstPlayed] === min && !frets.some(f => f === 0);
  if (barre) { atMin.forEach(o => fingers[o.i] = 1); next = 2; }
  const rest = played.filter(o => !(barre && o.f === min)).sort((a, b) => a.f - b.f || a.i - b.i);
  rest.forEach((o, k) => {
    // בברה: אצבע לפי המרחק מהסרגל, כל עוד נשארות אצבעות לשאר התווים
    if (barre) next = Math.max(next, Math.min(o.f - min + 1, 4 - (rest.length - 1 - k)));
    fingers[o.i] = Math.min(4, next++);
  });
  return fingers;
}

function chordNotes(rootPc, typeId) {
  const t = CHORD_TYPES.find(t => t.id === typeId);
  return t.iv.map(i => (rootPc + i) % 12);
}
function chordName(rootPc, typeId) {
  return NOTE_NAMES[rootPc] + CHORD_TYPES.find(t => t.id === typeId).sym;
}
