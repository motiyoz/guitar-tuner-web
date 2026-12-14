// פריטה באצבעות: דפוסי ארפג'יו מדורגים, תצוגת טאב וכוכבים לפי קצב
'use strict';
{
const { $, $$, ico, setIco, store, S, toast, parseKey, keyName } = App;

// B בס (המיתר הנמוך של האקורד) · A בס מתחלף · 3/2/1 מספרי המיתרים הדקים · + צביטה · - שקט
const PATTERNS = [
  { id: 'thumb', n: 'אגודל על הבס', d: 'רק האגודל (p), מתחלף בין מיתר הבס לבין המיתר שלידו. האצבעות נחות על המיתרים הדקים.', beats: 4, sub: 2, s: 'B - A - B - A -', bpm: 70 },
  { id: 'pim', n: 'p-i-m', d: 'אגודל על הבס, אצבע מורה (i) על מיתר 3, אצבע אמה (m) על מיתר 2.', beats: 4, sub: 2, s: 'B 3 2 3 A 3 2 3', bpm: 70 },
  { id: 'pima', n: 'ארפג׳יו עולה', d: 'p-i-m-a: כל אצבע על המיתר שלה, מהבס אל המיתר הדק. הקמיצה (a) על מיתר 1.', beats: 4, sub: 2, s: 'B 3 2 1 A 3 2 1', bpm: 70 },
  { id: 'updown', n: 'עולה ויורד', d: 'עולים עד מיתר 1 וחוזרים למטה בלי לעצור. התנועה רציפה כמו גל.', beats: 4, sub: 2, s: 'B 3 2 1 2 3 2 3', bpm: 75 },
  { id: 'pinch', n: 'צביטה', d: 'האגודל והקמיצה פורטים יחד, כמו צביטה, ואחריהם i ו-m.', beats: 4, sub: 2, s: 'B+1 3 2 3 A+1 3 2 3', bpm: 70 },
  { id: 'waltz', n: 'ואלס בפריטה', d: 'בס על הפעמה הראשונה, ושתי צביטות קלות של i ו-m יחד.', beats: 3, sub: 2, s: 'B 3 2+1 3 2+1 3', bpm: 80 },
  { id: 'roll', n: 'גלגול בשש־שמיניות', d: 'שתי פעמות ארוכות, וכל אחת מתגלגלת על שלושה מיתרים.', beats: 2, sub: 3, s: 'B 3 2 1 2 3', bpm: 55 },
  { id: 'travis', n: 'טראוויס', d: 'האגודל שומר על בס קבוע בכל פעמה, והאצבעות פורטות בין הפעמות. הדפוס הקשה ביותר, מתחילים לאט.', beats: 4, sub: 2, s: 'B+1 2 A 3 B 1 A 2', bpm: 60 },
];
const CHORDS = ['A:min', 'E:min', 'C:maj', 'G:maj', 'D:maj'];
const PROG = ['A:min', 'G:maj', 'C:maj', 'E:min'];
const FINGER = { B: 'p', A: 'p', 3: 'i', 2: 'm', 1: 'a' };

let st = Object.assign({ p: 0, chord: 'A:min', prog: false, click: true, bpm: {} }, store.get('pick', {}));
let best = store.get('pickBest', {});
const saveSt = () => store.set('pick', st);
const pat = () => PATTERNS[st.p];
const toks = p => p.s.split(' ');
const bpmOf = p => st.bpm[p.id] || p.bpm;
const stars = p => { const b = best[p.id] || 0; return b >= p.bpm + 40 ? 3 : b >= p.bpm + 20 ? 2 : b >= p.bpm ? 1 : 0; };
const starStr = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const voice = k => App.course.voiceOf(k);

// המיתרים (0 = העבה) שמנגנים בכל צעד, לפי האקורד
function strings(tok, v) {
  if (tok === '-') return [];
  const fr = v.frets, low = fr.findIndex(f => f !== null);
  return tok.split('+').map(t => {
    if (t === 'B') return low;
    if (t === 'A') return low + 1 <= 3 && fr[low + 1] !== null ? low + 1 : low;
    const k = 6 - +t; return fr[k] === null ? -1 : k;
  }).filter(k => k >= 0);
}
function hitV(tok, when, v, gain = 1) {
  strings(tok, v).forEach(k => Audio.pluck(midiToFreq(STD_MIDI[k] + v.frets[k], S.a4), when, 1.8, (k < 3 ? .22 : .17) * gain));
}

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-pick';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>פריטה באצבעות</h1>
    <span class="cb plain"></span>
  </header>
  <div class="hero sp-hero"><div class="hero-tx"><div class="sp-name" id="pkName"></div><div class="sub" id="pkDesc"></div><div class="sp-stars" id="pkStars"></div></div></div>
  <div class="pk-tab" id="pkTab"></div>
  <p class="pk-key"><b class="lat">p</b> אגודל · <b class="lat">i</b> מורה · <b class="lat">m</b> אמה · <b class="lat">a</b> קמיצה</p>
  <div class="sp-row">
    <div class="sp-tempo"><button class="cb sm" id="pkMinus" aria-label="לאט יותר">${ico('minus')}</button><b class="lat" id="pkBpm">80</b><span>פעימות</span><button class="cb sm" id="pkPlus" aria-label="מהר יותר">${ico('plus')}</button></div>
    <button class="chip" id="pkClick">קליק</button>
  </div>
  <div class="chips sub" id="pkChords"></div>
  <div class="ctl">
    <span class="cb plain"></span>
    <button class="cb" id="pkPrev" aria-label="הדפוס הקודם">${ico('prev')}</button>
    <button class="play" id="pkPlay" aria-label="נגן">${ico('play')}</button>
    <button class="cb" id="pkNext" aria-label="הדפוס הבא">${ico('back')}</button>
    <span class="cb plain"></span>
  </div>
  <p class="sp-bars" id="pkBars"></p>
  <h4 class="gh">כל הדפוסים</h4>
  <div class="sp-list" id="pkList"></div>`;
$('#mini').before(sec);
App.screens.push('pick');

const curChord = bar => st.prog ? PROG[bar % PROG.length] : st.chord;
function tab(bar = 0) {
  const p = pat(), t = toks(p), v = voice(curChord(bar)); if (!v) return '';
  const cols = t.map(tok => strings(tok, v));
  // שורה עליונה = מיתר 1 (הדק), כמו בטאב
  let h = `<div class="pk-g" style="--n:${t.length}">`;
  for (let k = 5; k >= 0; k--) {
    h += `<span class="pk-s lat">${6 - k}</span>`;
    cols.forEach((c, i) => {
      const on = c.includes(k), tok = t[i].split('+').find(x => strings(x, v).includes(k));
      h += `<span class="pk-c${i % p.sub === 0 ? ' b' : ''}" data-i="${i}">${on ? `<i class="lat">${FINGER[tok]}</i>` : ''}</span>`;
    });
  }
  h += '<span></span>' + t.map((_, i) => `<small class="lat${i % p.sub === 0 ? ' b' : ''}">${i % p.sub === 0 ? i / p.sub + 1 : '·'}</small>`).join('');
  return h + '</div>';
}
function render() {
  const p = pat();
  $('#pkName').textContent = (st.p + 1) + '. ' + p.n;
  $('#pkDesc').textContent = p.d;
  $('#pkStars').textContent = starStr(stars(p));
  $('#pkTab').innerHTML = tab(bars);
  $('#pkBpm').textContent = bpmOf(p);
  $('#pkClick').classList.toggle('on', st.click);
  $('#pkChords').innerHTML = CHORDS.map(k => `<button class="chip${!st.prog && st.chord === k ? ' on' : ''} lat" data-k="${k}">${keyName(k)}</button>`).join('')
    + `<button class="chip${st.prog ? ' on' : ''}" data-k="prog">מהלך של 4</button>`;
  $('#pkList').innerHTML = PATTERNS.map((q, i) => `<button class="it sp-it${i === st.p ? ' on' : ''}" data-p="${i}"><span class="sp-num lat">${i + 1}</span><span class="tx"><b>${q.n}</b><span class="lat">${q.beats}/${q.sub === 3 ? 8 : 4} · ${q.bpm}+</span></span><span class="sp-st">${starStr(stars(q))}</span></button>`).join('');
  $('#pkBars').textContent = playing ? 'תיבה ' + (bars + 1) : 'מנגנים יחד עם האפליקציה 8 תיבות ברצף כדי לקבל כוכב';
}

let playing = false, timer = null, nextT = 0, slot = 0, bars = 0, ui = [];
function schedule() {
  const c = Audio.context(), p = pat(), t = toks(p), dt = 60 / bpmOf(p) / p.sub;
  while (nextT < c.currentTime + .12) {
    const i = slot % t.length, bar = Math.floor(slot / t.length), v = voice(curChord(bar));
    if (v) hitV(t[i], nextT - c.currentTime, v);
    if (st.click && i % p.sub === 0) Audio.click(nextT, i === 0 ? 'accent' : 'beat');
    ui.push(setTimeout(() => mark(i, bar), Math.max(0, (nextT - c.currentTime) * 1000)));
    nextT += dt; slot++;
  }
}
function mark(i, bar) {
  if (!playing) return;
  if (i === 0 && bar !== bars) {
    bars = bar;
    if (st.prog) $('#pkTab').innerHTML = tab(bar);
    if (bars === 8) credit();
    $('#pkBars').textContent = 'תיבה ' + (bars + 1) + (st.prog ? ' · ' + keyName(curChord(bar)) : '') + (bars < 8 ? ' · אחרי 8 תיבות הקצב נשמר' : ' · הקצב נשמר');
  }
  $$('#pkTab .pk-c').forEach(c => c.classList.toggle('now', +c.dataset.i === i));
}
function credit() {
  const p = pat(), b = bpmOf(p), before = stars(p);
  if (b > (best[p.id] || 0)) { best[p.id] = b; store.set('pickBest', best); }
  const after = stars(p);
  toast(after > before ? (after === 3 ? 'שלושה כוכבים! הדפוס בידיים שלך' : 'קיבלת כוכב. נסו להעלות את הקצב ב-20') : '8 תיבות ברצף בקצב ' + b);
  $('#pkStars').textContent = starStr(after);
  App.emit('pick');
}
function play() {
  if (playing) return stop();
  if (App.metroOn && App.metroOn()) App.metroToggle(false);
  playing = true; slot = 0; bars = 0;
  nextT = Audio.context().currentTime + .15;
  schedule(); timer = setInterval(schedule, 25);
  setIco($('#pkPlay'), 'pause'); $('#pkPlay').classList.add('live');
  $('#pkBars').textContent = 'תיבה 1 · אחרי 8 תיבות הקצב נשמר';
}
function stop() {
  playing = false; clearInterval(timer); ui.forEach(clearTimeout); ui = [];
  setIco($('#pkPlay'), 'play'); $('#pkPlay').classList.remove('live');
  bars = 0; render();
}
function setBpm(v) { const p = pat(); st.bpm[p.id] = Math.max(40, Math.min(200, v)); saveSt(); $('#pkBpm').textContent = bpmOf(p); const n = toks(p).length; slot = slot - (slot % n) + n; bars = -1; }
function pick(i) { const was = playing; stop(); st.p = (i + PATTERNS.length) % PATTERNS.length; saveSt(); render(); if (was) play(); }

$('#pkPlay').onclick = play;
$('#pkPrev').onclick = () => pick(st.p - 1);
$('#pkNext').onclick = () => pick(st.p + 1);
$('#pkMinus').onclick = () => setBpm(bpmOf(pat()) - 5);
$('#pkPlus').onclick = () => setBpm(bpmOf(pat()) + 5);
$('#pkClick').onclick = () => { st.click = !st.click; saveSt(); $('#pkClick').classList.toggle('on', st.click); };
$('#pkChords').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.k === 'prog') st.prog = !st.prog; else { st.prog = false; st.chord = b.dataset.k; }
  saveSt(); const keep = playing; playing = false; render(); playing = keep;
};
$('#pkList').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { pick(+b.dataset.p); sec.scrollTo({ top: 0, behavior: 'smooth' }); } };

App.hooks.show.push(id => { if (id !== 'pick' && playing) stop(); if (id === 'pick') render(); });
App.pick = { PATTERNS, toks, hitV, stars, total: () => PATTERNS.reduce((a, p) => a + stars(p), 0), playing: () => playing };
render();
}
