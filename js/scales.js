// קורס סולמות: מסלול עולה ויורד בתיבה אחת, המיקרופון בודק כל תו
'use strict';
{
const { $, $$, ico, setIco, store, S, toast, pcName } = App;
const { neck, midiAt, playAt, SCALES } = App.neck;

const LESSONS = [
  { id: 'pmin5', sc: 'pmin', root: 9, lo: 5, hi: 8, tip: 'הצורה הכי מוכרת על הצוואר. אצבע 1 על סריג 5 ואצבע 4 על סריג 8.' },
  { id: 'cmaj0', sc: 'maj', root: 0, lo: 0, hi: 3, tip: 'דו מז׳ור במיקום הפתוח: דו, רה, מי, פה, סול, לה, סי, דו.' },
  { id: 'amin0', sc: 'min', root: 9, lo: 0, hi: 3, tip: 'אותם תווים כמו דו מז׳ור, אבל מתחילים ומסיימים בלה.' },
  { id: 'pmaj2', sc: 'pmaj', root: 7, lo: 2, hi: 5, tip: 'חמישה תווים בלבד, צליל שמח ופתוח.' },
  { id: 'blues5', sc: 'blues', root: 9, lo: 5, hi: 8, tip: 'הפנטטונית מהשיעור הראשון, עם תו אחד נוסף שנותן את צבע הבלוז.' },
  { id: 'pmin7', sc: 'pmin', root: 9, lo: 7, hi: 10, tip: 'המיקום השני של הפנטטונית. מתחבר לראשון כמו פאזל.' },
  { id: 'gmaj2', sc: 'maj', root: 7, lo: 2, hi: 5, tip: 'סול מז׳ור בתיבה אחת, בלי מיתרים פתוחים.' },
  { id: 'harm4', sc: 'harm', root: 9, lo: 4, hi: 8, tip: 'מינור עם תו שביעי מוגבה, צליל מזרחי מוכר.' },
];
const scOf = l => SCALES.find(x => x.id === l.sc);
const title = l => scOf(l).n + ' · ' + pcName(l.root);
function path(l) {
  const sc = scOf(l), pcs = sc.iv.map(i => (l.root + i) % 12), notes = [];
  for (let s = 0; s < 6; s++) for (let f = l.lo; f <= l.hi; f++) { const m = midiAt(s, f); if (pcs.includes(m % 12)) notes.push({ s, f, m }); }
  const asc = []; notes.forEach(n => { if (!asc.length || n.m > asc[asc.length - 1].m) asc.push(n); });
  const a = asc.findIndex(n => n.m % 12 === l.root), b = asc.length - 1 - asc.slice().reverse().findIndex(n => n.m % 12 === l.root);
  const up = asc.slice(a, b + 1);
  return up.concat(up.slice(0, -1).reverse());
}
let done = store.get('scales', {});
let cur = 0, P = [], idx = 0, listening = false, hold = 0, last = 0, lab = store.get('scaleLab', 'name');

const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-scales';
sec.innerHTML = `
  <header class="bar"><button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button><h1>קורס סולמות</h1><span class="cb plain"></span></header>
  <div class="hero sp-hero"><div class="hero-tx"><div class="sp-name" id="scName"></div><div class="sub" id="scTip"></div></div><div class="rh-big lat" id="scNow"></div></div>
  <div class="neck-wrap" id="scNeck"></div>
  <div class="lprog"><span>התקדמות <b class="lat" id="scCount"></b></span><div class="chips sub" id="scLab" style="padding:0"><button class="chip" data-l="name">שמות</button><button class="chip" data-l="deg">מדרגות</button></div></div>
  <div class="prog"><div class="track"><i id="scBar"></i></div></div>
  <div class="ctl">
    <span class="cb plain"></span>
    <button class="cb" id="scHear" aria-label="האזנה לסולם">${ico('wave')}</button>
    <button class="play" id="scMic" aria-label="התחל">${ico('mic')}</button>
    <button class="cb" id="scMark" aria-label="סמן שהצלחתי">${ico('check')}</button>
    <span class="cb plain"></span>
  </div>
  <p class="note-s" id="scHint"></p>
  <h4 class="gh">כל השיעורים</h4>
  <div class="sp-list" id="scList"></div>`;
$('#mini').before(sec);
App.screens.push('scales');

function render() {
  const l = LESSONS[cur], sc = scOf(l), pcs = sc.iv.map(i => (l.root + i) % 12);
  P = path(l);
  $('#scName').textContent = (cur + 1) + '. ' + title(l);
  $('#scTip').textContent = l.tip;
  $('#scNow').textContent = P[idx] ? pcName(P[idx].m % 12) : '✓';
  $$('#scLab .chip').forEach(c => c.classList.toggle('on', c.dataset.l === lab));
  const seen = new Set();
  const marks = [];
  P.forEach((n, i) => {
    const k = n.s + ':' + n.f; if (seen.has(k) && i !== idx) return; seen.add(k);
    const d = pcs.indexOf(n.m % 12);
    marks.push({ s: n.s, f: n.f, t: lab === 'deg' ? sc.deg[d] : pcName(n.m % 12), c: i === idx ? 'tgt' : i < idx && !P.slice(idx).some(q => q.s === n.s && q.f === n.f) ? 'done' : d === 0 ? 'root' : 'in' });
  });
  $('#scNeck').innerHTML = neck({ from: Math.max(0, l.lo - 1), frets: Math.max(l.hi + 1, 5), marks });
  $('#scCount').textContent = Math.min(idx, P.length) + '/' + P.length;
  $('#scBar').style.width = (idx / P.length * 100) + '%';
  $('#scHint').textContent = idx >= P.length ? 'הסולם הושלם! אפשר לעבור לשיעור הבא.' : listening ? 'נגנו את התו המסומן בירוק' : 'לחצו על המיקרופון ונגנו את התווים לפי הסדר: עולים ויורדים.';
  $('#scList').innerHTML = LESSONS.map((q, i) => `<button class="it sp-it${i === cur ? ' on' : ''}" data-i="${i}"><span class="sp-num lat">${i + 1}</span><span class="tx"><b>${title(q)}</b><span>סריגים ${q.lo}–${q.hi}</span></span><span class="sp-st">${done[q.id] ? ico('check') : ''}</span></button>`).join('');
}
function pick(i) { stop(); cur = i; idx = 0; render(); sec.scrollTo({ top: 0, behavior: 'smooth' }); }
$('#scList').onclick = e => { const b = e.target.closest('[data-i]'); if (b) pick(+b.dataset.i); };
$('#scLab').onclick = e => { const b = e.target.closest('.chip'); if (b) { lab = b.dataset.l; store.set('scaleLab', lab); render(); } };

function complete() {
  const l = LESSONS[cur], first = !done[l.id];
  done[l.id] = Date.now(); store.set('scales', done);
  stop(); Audio.beep(1318, .12, .1); Audio.beep(1760, .2, .1, .15);
  toast(first ? 'סולם חדש נלמד! ' + Object.keys(done).length + ' מתוך ' + LESSONS.length : 'כל הכבוד, עוד סיבוב מושלם');
  App.hooks.practice.forEach(f => f('scales'));
  render();
}
function loop(ts) {
  if (!listening) return;
  requestAnimationFrame(loop);
  if (ts - last < 45) return; last = ts;
  const r = Audio.detectPitch(70, 1400);
  if (!r || r.rms < 0.006 || r.clarity < 0.85 || !r.freq) { hold = 0; return; }
  const m = Math.round(69 + 12 * Math.log2(r.freq / S.a4));
  if (P[idx] && m === P[idx].m) {
    if (++hold >= 3) { hold = -6; idx++; if (idx >= P.length) complete(); else render(); }
  } else if (hold > 0) hold = 0; else hold = Math.min(hold + 1, 0);
}
function stop() { listening = false; setIco($('#scMic'), 'mic'); $('#scMic').classList.remove('live'); }
$('#scMic').onclick = async () => {
  if (listening) { stop(); render(); return; }
  try { await Audio.startMic(); } catch (e) { toast('אין גישה למיקרופון. אפשר להאזין ולסמן ✓ ידנית', 3200); return; }
  if (idx >= P.length) idx = 0;
  listening = true; hold = 0; setIco($('#scMic'), 'pause'); $('#scMic').classList.add('live'); render(); requestAnimationFrame(loop);
};
let demo = [];
$('#scHear').onclick = () => {
  stop(); demo.forEach(clearTimeout); demo = [];
  const gap = 0.32;
  P.forEach((n, i) => { Audio.pluck(midiToFreq(n.m, S.a4), i * gap, 1.2, 0.28); demo.push(setTimeout(() => { idx = i; render(); }, i * gap * 1000)); });
  demo.push(setTimeout(() => { idx = 0; render(); }, P.length * gap * 1000 + 300));
};
$('#scMark').onclick = () => { if (done[LESSONS[cur].id]) { toast('השיעור כבר מסומן'); return; } idx = P.length; complete(); };

App.hooks.show.push(id => { if (id !== 'scales') { stop(); demo.forEach(clearTimeout); } if (id === 'scales') render(); });
App.scales = { LESSONS, done: () => done };
}
