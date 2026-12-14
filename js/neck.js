// צוואר הגיטרה: ציור משותף ומסך "מפת הצוואר"
'use strict';
{
const { $, $$, ico, store, S, save, toast, pcName, typeOf } = App;

// ---------- ציור ----------
// marks: [{s, f, t, c}] · s: 0 = המיתר העבה · c: מחלקת צבע
function neck({ frets = 12, marks = [], from = 0, tap = false, hl = -1 } = {}) {
  const W = 46, OPEN = 38, SP = 27, TOP = 22, n = 6;
  const H = TOP * 2 + SP * (n - 1);
  const x0 = OPEN, width = x0 + (frets - from) * W + 14;
  const xf = f => f === 0 ? OPEN / 2 : x0 + (f - from - 0.5) * W;
  const ys = s => TOP + (n - 1 - s) * SP;
  let g = `<svg class="neck${S.lefty ? ' lefty' : ''}" viewBox="0 0 ${width} ${H + 18}" width="${width}" height="${H + 18}">`;
  g += `<rect x="${x0}" y="${TOP - 10}" width="${width - x0 - 10}" height="${H - TOP * 2 + 20}" rx="6" class="wood"/>`;
  if (hl >= 0) g += `<rect x="0" y="${ys(hl) - 11}" width="${width - 6}" height="22" rx="11" class="hls"/>`;
  [3, 5, 7, 9, 15, 17].forEach(f => { if (f > from && f <= frets) g += `<circle cx="${xf(f)}" cy="${H / 2}" r="5" class="inl"/>`; });
  if (12 > from && 12 <= frets) g += `<circle cx="${xf(12)}" cy="${ys(1) + SP / 2}" r="5" class="inl"/><circle cx="${xf(12)}" cy="${ys(4) - SP / 2}" r="5" class="inl"/>`;
  for (let f = from; f <= frets; f++) { const x = x0 + (f - from) * W; g += `<line x1="${x}" y1="${TOP - 10}" x2="${x}" y2="${H - TOP + 10}" class="${f === 0 ? 'nut' : 'fr'}"/>`; }
  for (let s = 0; s < n; s++) g += `<line x1="${from === 0 ? 4 : x0}" y1="${ys(s)}" x2="${width - 10}" y2="${ys(s)}" class="st" stroke-width="${2.6 - s * 0.32}"/>`;
  for (let f = Math.max(1, from + 1); f <= frets; f++) if ([1, 3, 5, 7, 9, 12, 15].includes(f)) g += `<text x="${xf(f)}" y="${H + 12}" class="fnum">${f}</text>`;
  if (tap) for (let s = 0; s < n; s++) for (let f = from; f <= frets; f++) {
    const x = f === 0 ? 0 : x0 + (f - from - 1) * W;
    g += `<rect x="${x}" y="${ys(s) - SP / 2}" width="${f === 0 ? OPEN : W}" height="${SP}" class="hit" data-s="${s}" data-f="${f}"/>`;
  }
  marks.forEach(m => {
    if (m.f < from || m.f > frets) return;
    g += `<g class="mk ${m.c || ''}"><circle cx="${xf(m.f)}" cy="${ys(m.s)}" r="11.5"/>${m.t != null ? `<text x="${xf(m.f)}" y="${ys(m.s) + 4.2}">${m.t}</text>` : ''}</g>`;
  });
  return g + '</svg>';
}
const midiAt = (s, f) => STD_MIDI[s] + f;
const playAt = (s, f) => Audio.pluck(midiToFreq(midiAt(s, f), S.a4), 0, 1.8, 0.3);

// ---------- סולמות ----------
const SCALES = [
  { id: 'maj', n: 'מז׳ור', iv: [0, 2, 4, 5, 7, 9, 11], deg: ['1', '2', '3', '4', '5', '6', '7'] },
  { id: 'min', n: 'מינור טבעי', iv: [0, 2, 3, 5, 7, 8, 10], deg: ['1', '2', '♭3', '4', '5', '♭6', '♭7'] },
  { id: 'pmin', n: 'פנטטונית מינור', iv: [0, 3, 5, 7, 10], deg: ['1', '♭3', '4', '5', '♭7'] },
  { id: 'pmaj', n: 'פנטטונית מז׳ור', iv: [0, 2, 4, 7, 9], deg: ['1', '2', '3', '5', '6'] },
  { id: 'blues', n: 'בלוז', iv: [0, 3, 5, 6, 7, 10], deg: ['1', '♭3', '4', '♭5', '5', '♭7'] },
  { id: 'harm', n: 'מינור הרמוני', iv: [0, 2, 3, 5, 7, 8, 11], deg: ['1', '2', '♭3', '4', '5', '♭6', '7'] },
];

// ---------- מסך מפה ----------
let mp = Object.assign({ mode: 'all', root: 9, ch: 'min', sc: 'pmin', lab: 'name', frets: 12 }, store.get('neckMap', {}));
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-neck';
sec.innerHTML = `
  <header class="bar"><button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button><h1>מפת הצוואר</h1><span class="cb plain"></span></header>
  <div class="chips" id="nmMode"><button class="chip" data-m="all">כל התווים</button><button class="chip" data-m="chord">אקורד</button><button class="chip" data-m="scale">סולם</button></div>
  <div class="chips sub" id="nmRoot"></div>
  <div class="chips sub" id="nmType"></div>
  <div class="neck-wrap" id="nmNeck"></div>
  <div class="chips sub" id="nmLab"><button class="chip" data-l="name">שמות תווים</button><button class="chip" data-l="deg">מדרגות</button></div>
  <p class="note-s" id="nmNote"></p>`;
$('#mini').before(sec);
App.screens.push('neck');

function pcsFor() {
  if (mp.mode === 'chord') { const t = typeOf(mp.ch); return { pcs: t.iv.map(i => (mp.root + i) % 12), deg: t.iv.map(i => ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'][i % 12]) }; }
  if (mp.mode === 'scale') { const sc = SCALES.find(x => x.id === mp.sc); return { pcs: sc.iv.map(i => (mp.root + i) % 12), deg: sc.deg }; }
  return null;
}
function renderMap() {
  $$('#nmMode .chip').forEach(c => c.classList.toggle('on', c.dataset.m === mp.mode));
  $$('#nmLab .chip').forEach(c => c.classList.toggle('on', c.dataset.l === mp.lab));
  $('#nmRoot').hidden = $('#nmType').hidden = $('#nmLab').hidden = mp.mode === 'all';
  $('#nmRoot').innerHTML = NOTE_NAMES.map((_, k) => `<button class="chip lat${k === mp.root ? ' on' : ''}" data-r="${k}">${pcName(k)}</button>`).join('');
  $('#nmType').innerHTML = mp.mode === 'chord'
    ? CHORD_TYPES.map(t => `<button class="chip${t.id === mp.ch ? ' on' : ''}" data-t="${t.id}">${t.label}</button>`).join('')
    : SCALES.map(x => `<button class="chip${x.id === mp.sc ? ' on' : ''}" data-t="${x.id}">${x.n}</button>`).join('');
  const P = pcsFor(), marks = [];
  for (let s = 0; s < 6; s++) for (let f = 0; f <= mp.frets; f++) {
    const pc = midiAt(s, f) % 12;
    if (!P) { const nat = !NOTE_NAMES[pc].includes('#'); marks.push({ s, f, t: pcName(pc), c: nat ? 'nat' : 'acc' }); continue; }
    const i = P.pcs.indexOf(pc); if (i < 0) continue;
    marks.push({ s, f, t: mp.lab === 'deg' ? P.deg[i] : pcName(pc), c: i === 0 ? 'root' : 'in' });
  }
  $('#nmNeck').innerHTML = neck({ frets: mp.frets, marks, tap: true });
  $('#nmNote').textContent = !P ? 'לחיצה על תו משמיעה אותו. התווים הטבעיים בהירים, החצאים כהים.'
    : (mp.mode === 'chord' ? 'כל המקומות של התווים באקורד ' : 'כל התווים של סולם ') + pcName(mp.root) + (mp.mode === 'chord' ? typeOf(mp.ch).sym : ' ' + SCALES.find(x => x.id === mp.sc).n) + '. הירוק הוא הטוניקה.';
  store.set('neckMap', mp);
}
$('#nmMode').onclick = e => { const b = e.target.closest('.chip'); if (b) { mp.mode = b.dataset.m; renderMap(); } };
$('#nmRoot').onclick = e => { const b = e.target.closest('.chip'); if (b) { mp.root = +b.dataset.r; renderMap(); } };
$('#nmType').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; if (mp.mode === 'chord') mp.ch = b.dataset.t; else mp.sc = b.dataset.t; renderMap(); };
$('#nmLab').onclick = e => { const b = e.target.closest('.chip'); if (b) { mp.lab = b.dataset.l; renderMap(); } };
$('#nmNeck').onclick = e => { const r = e.target.closest('.hit'); if (r) playAt(+r.dataset.s, +r.dataset.f); };

App.hooks.show.push(id => { if (id === 'neck') renderMap(); });
App.neck = { neck, midiAt, playAt, SCALES };
}
