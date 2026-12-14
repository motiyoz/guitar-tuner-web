// מכונת תופים: סגנונות מוכנים, עריכה בלחיצה, וממשק לנגינה מתוך מסכים אחרים
'use strict';
{
const { $, $$, ico, setIco, store, S, toast } = App;

// x מכה · o מכה רכה · O היי־האט פתוח · . שקט
const STYLES = [
  { id: 'rock', n: 'רוק בסיסי', beats: 4, sub: 4, bpm: 100, K: 'x.......x.x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' },
  { id: 'pop', n: 'פופ', beats: 4, sub: 4, bpm: 96, K: 'x.....x.x.......', S: '....x.......x...', H: 'xoxoxoxoxoxoxoxo' },
  { id: 'ballad', n: 'בלדה', beats: 4, sub: 2, bpm: 70, K: 'x....x..', S: '..x...x.', H: 'xoxoxoxo' },
  { id: 'shuffle', n: 'שאפל', beats: 4, sub: 3, bpm: 90, K: 'x.....x..x..', S: '...x.....x..', H: 'x.ox.ox.ox.o' },
  { id: 'hora', n: 'הורה', beats: 4, sub: 2, bpm: 120, K: 'x...x...', S: '..x...x.', H: '.x.x.x.x' },
  { id: 'chassid', n: 'ריקוד שמח', beats: 4, sub: 2, bpm: 130, K: 'x.x.x.x.', S: '.x.x.x.x', H: 'oooooooo' },
  { id: 'march', n: 'מארש', beats: 2, sub: 4, bpm: 110, K: 'x...x...', S: 'o.o.x.oo', H: '........' },
  { id: 'waltz', n: 'ואלס', beats: 3, sub: 2, bpm: 90, K: 'x.....', S: '..x.x.', H: 'x.x.x.' },
  { id: '68', n: 'שש־שמיניות', beats: 2, sub: 3, bpm: 60, K: 'x.....', S: '...x..', H: 'xooxoo' },
];
const ROWS = [['H', 'היי־האט'], ['S', 'סנר'], ['K', 'בס']];

// ---------- סינתזה ----------
let noise = null;
function noiseBuf(c) {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  noise = c.createBuffer(1, c.sampleRate * .5, c.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}
let master = null;
function out(c) {
  if (master && master.context === c) return master;
  master = c.createGain(); master.gain.value = 1; master.connect(c.destination); return master;
}
function env(c, t, peak, dur) {
  const g = c.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); g.connect(out(c)); return g;
}
function kick(c, t, v) {
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + .13);
  o.connect(env(c, t, .9 * v, .38)); o.start(t); o.stop(t + .4);
}
function snare(c, t, v) {
  const n = c.createBufferSource(); n.buffer = noiseBuf(c);
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200;
  n.connect(f); f.connect(env(c, t, .45 * v, .17)); n.start(t); n.stop(t + .2);
  const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + .08);
  o.connect(env(c, t, .35 * v, .1)); o.start(t); o.stop(t + .12);
}
function hat(c, t, v, open) {
  const n = c.createBufferSource(); n.buffer = noiseBuf(c);
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500;
  const d = open ? .3 : .045;
  n.connect(f); f.connect(env(c, t, .22 * v, d)); n.start(t); n.stop(t + d + .02);
}
function hit(row, ch, t, vol = 1) {
  if (ch === '.' || !ch) return;
  const c = Audio.context(), v = (ch === 'o' ? .45 : 1) * vol;
  if (row === 'K') kick(c, t, v); else if (row === 'S') snare(c, t, v); else hat(c, t, v, ch === 'O');
}
// מנגן צעד אחד של סגנון, לשימוש גם בבונה המהלכים
function step(style, i, t, vol = 1) {
  const g = grid(style);
  ROWS.forEach(([r]) => hit(r, g[r][i % g[r].length], t, vol));
}
// מחפש סגנון שמתאים למשקל של דפוס
function styleFor(beats, sub) {
  return STYLES.find(s => s.beats === beats && s.sub === sub) || STYLES.find(s => s.beats === beats) || STYLES[0];
}

// ---------- מצב ----------
let st = Object.assign({ s: 0, bpm: {}, edit: {} }, store.get('drums', {}));
const saveSt = () => store.set('drums', st);
const sty = () => STYLES[st.s];
const grid = s => Object.assign({ K: s.K, S: s.S, H: s.H }, st.edit[s.id] || {});
const bpmOf = s => st.bpm[s.id] || s.bpm;

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-drums';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>מכונת תופים</h1>
    <span class="cb plain"></span>
  </header>
  <div class="chips" id="drStyles"></div>
  <div class="dr-grid" id="drGrid"></div>
  <p class="dr-hint">לוחצים על משבצת כדי להוסיף או להוריד מכה. לחיצה נוספת הופכת אותה לרכה.</p>
  <div class="sp-row">
    <div class="sp-tempo"><button class="cb sm" id="drMinus" aria-label="לאט יותר">${ico('minus')}</button><b class="lat" id="drBpm">90</b><span>פעימות</span><button class="cb sm" id="drPlus" aria-label="מהר יותר">${ico('plus')}</button></div>
    <button class="chip" id="drReset">חזרה למקור</button>
  </div>
  <div class="ctl">
    <span class="cb plain"></span><span class="cb plain"></span>
    <button class="play" id="drPlay" aria-label="נגן">${ico('play')}</button>
    <span class="cb plain"></span><span class="cb plain"></span>
  </div>
  <p class="sp-bars">מנגנים יחד עם התופים כדי לשמור על קצב יציב. אפשר להפעיל תופים גם בבונה המהלכים.</p>`;
$('#mini').before(sec);
App.screens.push('drums');

function render() {
  const s = sty(), g = grid(s), n = s.beats * s.sub;
  $('#drStyles').innerHTML = STYLES.map((x, i) => `<button class="chip${i === st.s ? ' on' : ''}" data-i="${i}">${x.n}</button>`).join('');
  $('#drGrid').style.setProperty('--n', n);
  $('#drGrid').innerHTML = ROWS.map(([r, name]) => `<span class="dr-l">${name}</span><div class="dr-row" data-r="${r}">${
    Array.from({ length: n }, (_, i) => { const c = g[r][i] || '.'; return `<button class="dr-c${i % s.sub === 0 ? ' b' : ''}${c === 'x' || c === 'O' ? ' on' : c === 'o' ? ' soft' : ''}" data-i="${i}" aria-label="${name} ${i + 1}"></button>`; }).join('')}</div>`).join('')
    + `<span class="dr-l"></span><div class="dr-row nums">${Array.from({ length: n }, (_, i) => `<small class="lat">${i % s.sub === 0 ? i / s.sub + 1 : ''}</small>`).join('')}</div>`;
  $('#drBpm').textContent = bpmOf(s);
  $('#drReset').hidden = !st.edit[s.id];
}

let playing = false, timer = null, nextT = 0, slot = 0, ui = [];
function schedule() {
  const c = Audio.context(), s = sty(), n = s.beats * s.sub, dt = 60 / bpmOf(s) / s.sub;
  while (nextT < c.currentTime + .12) {
    const i = slot % n; step(s, i, nextT);
    ui.push(setTimeout(() => playing && $$('#drGrid .dr-row:not(.nums)').forEach(row => [...row.children].forEach((b, j) => b.classList.toggle('now', j === i))), Math.max(0, (nextT - c.currentTime) * 1000)));
    nextT += dt; slot++;
  }
}
function play() {
  if (playing) return stop();
  if (App.metroOn && App.metroOn()) App.metroToggle(false);
  playing = true; slot = 0; nextT = Audio.context().currentTime + .1;
  schedule(); timer = setInterval(schedule, 25);
  setIco($('#drPlay'), 'pause'); $('#drPlay').classList.add('live');
}
function stop() {
  playing = false; clearInterval(timer); ui.forEach(clearTimeout); ui = [];
  setIco($('#drPlay'), 'play'); $('#drPlay').classList.remove('live');
  $$('#drGrid .now').forEach(b => b.classList.remove('now'));
}
$('#drPlay').onclick = play;
$('#drStyles').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; st.s = +b.dataset.i; saveSt(); slot = 0; render(); };
$('#drGrid').onclick = e => {
  const b = e.target.closest('.dr-c'); if (!b) return;
  const s = sty(), r = b.closest('.dr-row').dataset.r, i = +b.dataset.i, g = grid(s);
  const cur = g[r][i] || '.', nx = cur === '.' ? 'x' : cur === 'x' || cur === 'O' ? 'o' : '.';
  const row = g[r].padEnd(s.beats * s.sub, '.').split(''); row[i] = nx;
  st.edit[s.id] = Object.assign({}, st.edit[s.id], { [r]: row.join('') }); saveSt();
  if (nx !== '.') hit(r, nx, Audio.context().currentTime + .01);
  render();
};
$('#drReset').onclick = () => { delete st.edit[sty().id]; saveSt(); render(); toast('הסגנון חזר למקור'); };
const setBpm = v => { st.bpm[sty().id] = Math.max(40, Math.min(220, v)); saveSt(); $('#drBpm').textContent = bpmOf(sty()); };
$('#drMinus').onclick = () => setBpm(bpmOf(sty()) - 5);
$('#drPlus').onclick = () => setBpm(bpmOf(sty()) + 5);

App.hooks.show.push(id => { if (id !== 'drums' && playing) stop(); if (id === 'drums') render(); });
App.drums = { STYLES, step, styleFor, hit, grid, playing: () => playing, stop };
render();
}
