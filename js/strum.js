// מקצבי פריטה: דפוסים מדורגים, נגינה מסונכרנת וכוכבים לפי קצב
'use strict';
{
const { $, $$, ico, setIco, store, S, save, toast, parseKey, keyName } = App;

// D למטה · U למעלה · X מכה מושתקת · B צליל בס · - יד באוויר
const PATTERNS = [
  { id: 'q', n: 'רבעים', d: 'מכה אחת למטה בכל פעמה. סופרים בקול "אחת, שתיים, שלוש, ארבע".', beats: 4, sub: 2, s: 'D-D-D-D-', bpm: 70 },
  { id: 'e', n: 'שמיניות', d: 'למטה על הפעמה ולמעלה ב"ו". היד זזה כל הזמן כמו מטוטלת.', beats: 4, sub: 2, s: 'DUDUDUDU', bpm: 70 },
  { id: 'ddu', n: 'למטה, למטה־למעלה', d: 'שתי פעמות לאורך, ואז פעמה מחולקת. היד ממשיכה לזוז גם כשלא פוגעים.', beats: 4, sub: 2, s: 'D-DUD-DU', bpm: 75 },
  { id: 'pop', n: 'הדפוס הנפוץ', d: 'למטה, למטה־למעלה, למעלה־למטה־למעלה. מתאים להמון שירים.', beats: 4, sub: 2, s: 'D-DU-UDU', bpm: 80 },
  { id: 'waltz', n: 'ואלס', d: 'שלוש פעמות בתיבה. הפעמה הראשונה חזקה, השתיים האחרות קלות.', beats: 3, sub: 2, s: 'D-DUDU', bpm: 80 },
  { id: 'bass', n: 'בס ופריטה', d: 'צליל בס של האקורד על הפעמה, ואז מכה קלה על המיתרים הדקים.', beats: 4, sub: 2, s: 'B-D-B-DU', bpm: 75 },
  { id: 'chuck', n: 'עם השתקה', d: 'X היא מכה מושתקת: כף היד נוחתת על המיתרים ומשתיקה אותם, כמו תוף.', beats: 4, sub: 2, s: 'D-XUD-XU', bpm: 80 },
  { id: 'off', n: 'אוף־ביט', d: 'פוגעים רק בין הפעמות, למעלה. היד יורדת באוויר על הפעמה.', beats: 4, sub: 2, s: '-U-U-U-U', bpm: 85 },
  { id: '68', n: 'שש־שמיניות', d: 'שתי פעמות ארוכות, וכל אחת מתחלקת לשלוש. מרגישים "אחת־ו־ו, שתיים־ו־ו".', beats: 2, sub: 3, s: 'D-UD-U', bpm: 60 },
  { id: '16', n: 'שש־עשריות', d: 'כל פעמה מתחלקת לארבע. מתחילים לאט מאוד ומעלים קצב בהדרגה.', beats: 4, sub: 4, s: 'D-DU-UDUD-DU-UDU', bpm: 60 },
];
const COUNT = { 2: ['', 'ו'], 3: ['', 'ו', 'ו'], 4: ['', 'ה', 'ו', 'ה'] };
const CHORDS = ['G:maj', 'C:maj', 'D:maj', 'E:min', 'A:min'];
const PROG = ['G:maj', 'D:maj', 'E:min', 'C:maj'];

let st = Object.assign({ p: 0, chord: 'G:maj', prog: false, click: true, bpm: {} }, store.get('strum', {}));
let best = store.get('strumBest', {}); // id -> הקצב הגבוה שתורגל 8 תיבות ברצף
const saveSt = () => store.set('strum', st);
const pat = () => PATTERNS[st.p];
const bpmOf = p => st.bpm[p.id] || p.bpm;
const stars = p => { const b = best[p.id] || 0; return b >= p.bpm + 40 ? 3 : b >= p.bpm + 20 ? 2 : b >= p.bpm ? 1 : 0; };
const starStr = n => '★'.repeat(n) + '☆'.repeat(3 - n);

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-strum';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>מקצבי פריטה</h1>
    <span class="cb plain"></span>
  </header>
  <div class="hero sp-hero"><div class="hero-tx"><div class="sp-name" id="spName"></div><div class="sub" id="spDesc"></div><div class="sp-stars" id="spStars"></div></div></div>
  <div class="sp-grid" id="spGrid"></div>
  <div class="sp-row">
    <div class="sp-tempo"><button class="cb sm" id="spMinus" aria-label="לאט יותר">${ico('minus')}</button><b class="lat" id="spBpm">80</b><span>פעימות</span><button class="cb sm" id="spPlus" aria-label="מהר יותר">${ico('plus')}</button></div>
    <button class="chip" id="spClick">קליק</button>
  </div>
  <div class="chips sub" id="spChords"></div>
  <div class="ctl">
    <span class="cb plain"></span>
    <button class="cb" id="spPrev" aria-label="הדפוס הקודם">${ico('prev')}</button>
    <button class="play" id="spPlay" aria-label="נגן">${ico('play')}</button>
    <button class="cb" id="spNext" aria-label="הדפוס הבא">${ico('back')}</button>
    <span class="cb plain"></span>
  </div>
  <p class="sp-bars" id="spBars"></p>
  <h4 class="gh">כל הדפוסים</h4>
  <div class="sp-list" id="spList"></div>`;
$('#mini').before(sec);
App.screens.push('strum');

const arrow = (c) => c === 'D' ? '<svg viewBox="0 0 24 24"><path d="M12 3v17M5 13l7 7 7-7"/></svg>'
  : c === 'U' ? '<svg viewBox="0 0 24 24"><path d="M12 21V4M5 11l7-7 7 7"/></svg>'
  : c === 'X' ? '<b class="lat">X</b>' : c === 'B' ? '<b class="lat">B</b>' : '<i></i>';

function render() {
  const p = pat();
  $('#spName').textContent = (st.p + 1) + '. ' + p.n;
  $('#spDesc').textContent = p.d;
  $('#spStars').textContent = starStr(stars(p));
  $('#spStars').title = 'כוכב לכל רמת קצב: ' + p.bpm + ', ' + (p.bpm + 20) + ', ' + (p.bpm + 40);
  $('#spGrid').style.setProperty('--n', p.s.length);
  $('#spGrid').classList.toggle('dense', p.s.length > 8);
  $('#spGrid').innerHTML = [...p.s].map((c, i) => {
    const beat = i % p.sub === 0;
    return `<div class="sp-cell${beat ? ' beat' : ''}" data-i="${i}"><span class="sp-a ${c === '-' ? 'rest' : ''}">${arrow(c)}</span><small class="lat">${beat ? i / p.sub + 1 : COUNT[p.sub][i % p.sub]}</small></div>`;
  }).join('');
  $('#spBpm').textContent = bpmOf(p);
  $('#spClick').classList.toggle('on', st.click);
  $('#spChords').innerHTML = CHORDS.map(k => `<button class="chip${!st.prog && st.chord === k ? ' on' : ''} lat" data-k="${k}">${keyName(k)}</button>`).join('')
    + `<button class="chip${st.prog ? ' on' : ''}" data-k="prog">מהלך של 4</button>`;
  $('#spList').innerHTML = PATTERNS.map((q, i) => `<button class="it sp-it${i === st.p ? ' on' : ''}" data-p="${i}"><span class="sp-num lat">${i + 1}</span><span class="tx"><b>${q.n}</b><span class="lat sp-mini">${[...q.s].map(c => c === '-' ? '·' : c === 'D' ? '↓' : c === 'U' ? '↑' : c).join(' ')}</span></span><span class="sp-st">${starStr(stars(q))}</span></button>`).join('');
  $('#spBars').textContent = playing ? 'תיבה ' + (bars + 1) + ' · אחרי 8 תיבות ברצף הקצב נשמר' : 'מנגנים יחד עם האפליקציה 8 תיבות ברצף כדי לקבל כוכב';
}

// ---------- נגינה ----------
let playing = false, timer = null, nextT = 0, slot = 0, bars = 0, ui = [];
const voice = k => App.course.voiceOf(k);
function chordAt(bar) { return st.prog ? PROG[bar % PROG.length] : st.chord; }
function hit(c, t, bar) {
  const v = voice(chordAt(bar)); if (!v) return;
  hitV(c, t - Audio.context().currentTime, v);
}
function hitV(c, when, v, gain = 1) {
  const played = v.frets.map((f, k) => f === null ? null : { k, m: STD_MIDI[k] + f }).filter(Boolean);
  if (c === 'D') played.forEach((o, j) => Audio.pluck(midiToFreq(o.m, S.a4), when + j * 0.012, 1.6, 0.17 * gain));
  else if (c === 'U') played.slice(-4).reverse().forEach((o, j) => Audio.pluck(midiToFreq(o.m, S.a4), when + j * 0.01, 1.1, 0.11 * gain));
  else if (c === 'X') Audio.chuck(when, 0.4 * gain);
  else if (c === 'B') Audio.pluck(midiToFreq(played[0].m, S.a4), when, 1.8, 0.24 * gain);
}
function schedule() {
  const c0 = Audio.context(), p = pat(), dt = 60 / bpmOf(p) / p.sub;
  while (nextT < c0.currentTime + 0.12) {
    const i = slot % p.s.length, bar = Math.floor(slot / p.s.length);
    hit(p.s[i], nextT, bar);
    if (st.click && i % p.sub === 0) Audio.click(nextT, i === 0 ? 'accent' : 'beat');
    const at = (nextT - c0.currentTime) * 1000;
    ui.push(setTimeout(() => mark(i, bar), Math.max(0, at)));
    nextT += dt; slot++;
  }
}
function mark(i, bar) {
  if (!playing) return;
  $$('#spGrid .sp-cell').forEach(c => c.classList.toggle('now', +c.dataset.i === i));
  if (i === 0 && bar !== bars) {
    bars = bar;
    if (bars === 8) credit();
    $('#spBars').textContent = 'תיבה ' + (bars + 1) + (bars < 8 ? ' · אחרי 8 תיבות ברצף הקצב נשמר' : ' · הקצב נשמר');
    if (st.prog) $('#spChords').dataset.cur = chordAt(bar);
  }
}
function credit() {
  const p = pat(), b = bpmOf(p), before = stars(p);
  if (b > (best[p.id] || 0)) { best[p.id] = b; store.set('strumBest', best); }
  const after = stars(p);
  if (after > before) toast(after === 3 ? 'שלושה כוכבים! שלטת בדפוס הזה' : 'קיבלת כוכב. נסו להעלות את הקצב ב-20');
  else toast('8 תיבות ברצף בקצב ' + b);
  $('#spStars').textContent = starStr(after);
  App.hooks.practice.forEach(f => f('strum'));
}
function play() {
  if (playing) return stop();
  if (App.metroOn && App.metroOn()) App.metroToggle(false);
  playing = true; slot = 0; bars = 0;
  nextT = Audio.context().currentTime + 0.15;
  schedule(); timer = setInterval(schedule, 25);
  setIco($('#spPlay'), 'pause'); $('#spPlay').classList.add('live');
  $('#spBars').textContent = 'תיבה 1 · אחרי 8 תיבות ברצף הקצב נשמר';
}
function stop() {
  playing = false; clearInterval(timer); ui.forEach(clearTimeout); ui = [];
  setIco($('#spPlay'), 'play'); $('#spPlay').classList.remove('live');
  $$('#spGrid .sp-cell').forEach(c => c.classList.remove('now'));
  render();
}
const restart = () => { if (playing) { stop(); play(); } };
function setBpm(v) { const p = pat(); st.bpm[p.id] = Math.max(40, Math.min(200, v)); saveSt(); $('#spBpm').textContent = bpmOf(p); bars = 0; slot = slot - (slot % p.s.length) + p.s.length; }
function pick(i) { const was = playing; stop(); st.p = (i + PATTERNS.length) % PATTERNS.length; saveSt(); render(); if (was) play(); }

$('#spPlay').onclick = play;
$('#spPrev').onclick = () => pick(st.p - 1);
$('#spNext').onclick = () => pick(st.p + 1);
$('#spMinus').onclick = () => setBpm(bpmOf(pat()) - 5);
$('#spPlus').onclick = () => setBpm(bpmOf(pat()) + 5);
$('#spClick').onclick = () => { st.click = !st.click; saveSt(); $('#spClick').classList.toggle('on', st.click); };
$('#spChords').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.k === 'prog') st.prog = !st.prog; else { st.prog = false; st.chord = b.dataset.k; }
  saveSt(); const was = playing; render(); if (was) { playing = true; }
};
$('#spList').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { pick(+b.dataset.p); sec.scrollTo({ top: 0, behavior: 'smooth' }); } };

App.hooks.show.push(id => { if (id !== 'strum' && playing) stop(); if (id === 'strum') render(); });
App.strum = { PATTERNS, pat, hitV, stars, open: i => { if (i != null) { st.p = i; saveSt(); } App.show('strum'); }, total: () => PATTERNS.reduce((a, p) => a + stars(p), 0), playing: () => playing };
render();
}
