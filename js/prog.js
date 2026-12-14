// בונה מהלכים: בוחרים סולם, מוסיפים אקורדים, ומנגנים בלולאה עם פריטה ותופים
'use strict';
{
const { $, $$, ico, setIco, store, S, toast, keyName, pcName, diagram } = App;

const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const DEG = {
  maj: [['I', 0, 'maj'], ['ii', 2, 'min'], ['iii', 4, 'min'], ['IV', 5, 'maj'], ['V', 7, 'maj'], ['vi', 9, 'min'], ['V7', 7, '7'], ['IVmaj7', 5, 'maj7']],
  min: [['i', 0, 'min'], ['III', 3, 'maj'], ['iv', 5, 'min'], ['v', 7, 'min'], ['VI', 8, 'maj'], ['VII', 10, 'maj'], ['V7', 7, '7'], ['V', 7, 'maj']],
};
const PRESETS = {
  maj: [['I V vi IV', [0, 4, 5, 3]], ['I IV V I', [0, 3, 4, 0]], ['vi IV I V', [5, 3, 0, 4]], ['I vi IV V', [0, 5, 3, 4]], ['ii V I', [1, 6, 0, 0]], ['I IV I V', [0, 3, 0, 4]]],
  min: [['i VI III VII', [0, 4, 1, 5]], ['i iv V i', [0, 2, 7, 0]], ['i VII VI V', [0, 5, 4, 7]], ['i iv VII III', [0, 2, 5, 1]]],
};
const key = (r, d) => ROOTS[(r + d[1]) % 12] + ':' + d[2];

let st = Object.assign({ root: 7, mode: 'maj', bars: null, feel: 's:3', bpm: 80, drums: true, loop: true, click: false, saved: [] }, store.get('prog', {}));
if (!st.bars) st.bars = PRESETS.maj[0][1].map(i => key(7, DEG.maj[i]));
const saveSt = () => store.set('prog', st);

function feel() {
  const [t, i] = st.feel.split(':');
  const p = (t === 's' ? App.strum.PATTERNS : App.pick.PATTERNS)[+i] || App.strum.PATTERNS[3];
  return { t, p, toks: t === 's' ? [...p.s] : App.pick.toks(p) };
}

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-prog';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>בונה מהלכים</h1>
    <button class="cb" id="pgSave" aria-label="שמירה">${ico('star')}</button>
  </header>
  <div class="pg-now">
    <div class="pg-cur"><small>עכשיו</small><b class="lat" id="pgCur">G</b><div id="pgDg"></div></div>
    <div class="pg-nx"><small>הבא</small><b class="lat" id="pgNx">D</b><div id="pgDg2"></div></div>
  </div>
  <div class="pg-bars" id="pgBars"></div>
  <p class="pg-hint">לוחצים על אקורד למטה כדי להוסיף תיבה. לחיצה על תיבה מוחקת אותה.</p>
  <div class="chips sub" id="pgDeg"></div>
  <div class="chips sub" id="pgKey"></div>
  <div class="chips sub" id="pgPre"></div>
  <h4 class="gh">ליווי</h4>
  <div class="chips sub" id="pgFeel"></div>
  <div class="sp-row">
    <div class="sp-tempo"><button class="cb sm" id="pgMinus" aria-label="לאט יותר">${ico('minus')}</button><b class="lat" id="pgBpm">80</b><span>פעימות</span><button class="cb sm" id="pgPlus" aria-label="מהר יותר">${ico('plus')}</button></div>
    <button class="chip" id="pgDrums">תופים</button>
    <button class="chip" id="pgLoop">לולאה</button>
  </div>
  <div class="ctl">
    <span class="cb plain"></span>
    <button class="cb" id="pgClear" aria-label="ניקוי">${ico('close')}</button>
    <button class="play" id="pgPlay" aria-label="נגן">${ico('play')}</button>
    <button class="cb" id="pgSong" aria-label="לספר השירים">${ico('book')}</button>
    <span class="cb plain"></span>
  </div>
  <h4 class="gh" id="pgSavedH">מהלכים שמורים</h4>
  <div class="sp-list" id="pgSaved"></div>`;
$('#mini').before(sec);
App.screens.push('prog');

const voice = k => App.course.voiceOf(k);
function render() {
  const D = DEG[st.mode];
  $('#pgKey').innerHTML = ROOTS.map((r, i) => `<button class="chip lat${i === st.root ? ' on' : ''}" data-r="${i}">${pcName(i)}</button>`).join('')
    + `<button class="chip${st.mode === 'maj' ? ' on' : ''}" data-m="maj">מז׳ור</button><button class="chip${st.mode === 'min' ? ' on' : ''}" data-m="min">מינור</button>`;
  $('#pgDeg').innerHTML = D.map((d, i) => `<button class="chip pg-d" data-d="${i}"><b class="lat">${keyName(key(st.root, d))}</b><small class="lat">${d[0]}</small></button>`).join('');
  $('#pgPre').innerHTML = PRESETS[st.mode].map(([n], i) => `<button class="chip" data-p="${i}"><bdi dir="ltr">${n.split(' ').join(' – ')}</bdi></button>`).join('');
  const SP = App.strum.PATTERNS, PP = App.pick.PATTERNS;
  $('#pgFeel').innerHTML = SP.map((p, i) => `<button class="chip${st.feel === 's:' + i ? ' on' : ''}" data-f="s:${i}">${p.n}</button>`).join('')
    + PP.map((p, i) => `<button class="chip${st.feel === 'p:' + i ? ' on' : ''}" data-f="p:${i}">פריטה: ${p.n}</button>`).join('');
  $('#pgBpm').textContent = st.bpm;
  $('#pgDrums').classList.toggle('on', st.drums);
  $('#pgLoop').classList.toggle('on', st.loop);
  bars();
  $('#pgSavedH').hidden = !st.saved.length;
  $('#pgSaved').innerHTML = st.saved.map((s, i) => `<div class="it sp-it pg-sv"><button class="tx" data-l="${i}"><b>${s.n}</b><span class="lat">${s.bars.map(keyName).join(' · ')}</span></button><button class="cb sm" data-x="${i}" aria-label="מחיקה">${ico('close')}</button></div>`).join('');
}
function bars() {
  $('#pgBars').innerHTML = st.bars.length ? st.bars.map((k, i) => `<button class="pg-b${i === pos ? ' now' : ''}" data-b="${i}"><b class="lat">${keyName(k)}</b><small class="lat">${i + 1}</small></button>`).join('')
    : '<p class="pg-empty">המהלך ריק. בחרו אקורדים או מהלך מוכן.</p>';
  now();
}
function now() {
  const n = st.bars.length, a = st.bars[Math.max(0, pos) % (n || 1)], b = st.bars[(Math.max(0, pos) + 1) % (n || 1)];
  $('#pgCur').textContent = a ? keyName(a) : '–';
  $('#pgNx').textContent = b && n > 1 ? keyName(b) : '–';
  const va = a && voice(a), vb = b && n > 1 && voice(b);
  $('#pgDg').innerHTML = va ? diagram(va, 110) : '';
  $('#pgDg2').innerHTML = vb ? diagram(vb, 80) : '';
}

// ---------- נגינה ----------
let playing = false, timer = null, nextT = 0, slot = 0, pos = -1, ui = [], dNext = 0, dSlot = 0;
function schedule() {
  const c = Audio.context(), f = feel(), n = f.toks.length, dt = 60 / st.bpm / f.p.sub;
  const ds = App.drums.styleFor(f.p.beats, f.p.sub), dn = ds.beats * ds.sub, ddt = 60 / st.bpm / ds.sub;
  while (nextT < c.currentTime + .12) {
    const i = slot % n, bar = Math.floor(slot / n);
    if (bar >= st.bars.length && !st.loop) { ui.push(setTimeout(stop, Math.max(0, (nextT - c.currentTime) * 1000))); clearInterval(timer); return; }
    const k = st.bars[bar % st.bars.length], v = voice(k);
    if (v) (f.t === 's' ? App.strum.hitV : App.pick.hitV)(f.toks[i], nextT - c.currentTime, v, .9);
    if (i === 0) { const b = bar % st.bars.length; ui.push(setTimeout(() => { if (playing) { pos = b; bars(); } }, Math.max(0, (nextT - c.currentTime) * 1000))); }
    nextT += dt; slot++;
  }
  while (dNext < c.currentTime + .12) { if (st.drums) App.drums.step(ds, dSlot % dn, dNext, .8); dNext += ddt; dSlot++; }
}
function play() {
  if (playing) return stop();
  if (!st.bars.length) { toast('הוסיפו אקורדים למהלך'); return; }
  if (App.metroOn && App.metroOn()) App.metroToggle(false);
  playing = true; slot = 0; dSlot = 0; pos = 0;
  nextT = dNext = Audio.context().currentTime + .15;
  schedule(); timer = setInterval(schedule, 25);
  setIco($('#pgPlay'), 'pause'); $('#pgPlay').classList.add('live');
  App.emit('prog');
}
function stop() {
  playing = false; clearInterval(timer); ui.forEach(clearTimeout); ui = [];
  setIco($('#pgPlay'), 'play'); $('#pgPlay').classList.remove('live');
  pos = -1; bars();
}
const edit = fn => { fn(); saveSt(); bars(); };

$('#pgPlay').onclick = play;
$('#pgDeg').onclick = e => {
  const b = e.target.closest('[data-d]'); if (!b) return;
  if (st.bars.length >= 16) { toast('אפשר עד 16 תיבות'); return; }
  const k = key(st.root, DEG[st.mode][+b.dataset.d]);
  edit(() => st.bars.push(k));
  const v = voice(k); if (v && !playing) App.strum.hitV('D', 0, v);
};
$('#pgBars').onclick = e => { const b = e.target.closest('[data-b]'); if (b) edit(() => st.bars.splice(+b.dataset.b, 1)); };
$('#pgKey').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  // מעבירים את המהלך לסולם החדש
  const old = st.root;
  if (b.dataset.m) {
    const from = DEG[st.mode], to = DEG[b.dataset.m];
    st.bars = st.bars.map(k => { const j = from.findIndex(d => key(old, d) === k); return j >= 0 ? key(old, to[j]) : k; });
    st.mode = b.dataset.m;
  } else {
    st.root = +b.dataset.r;
    const D = DEG[st.mode];
    st.bars = st.bars.map(k => { const j = D.findIndex(d => key(old, d) === k); return j >= 0 ? key(st.root, D[j]) : k; });
  }
  saveSt(); render();
};
$('#pgPre').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { st.bars = PRESETS[st.mode][+b.dataset.p][1].map(i => key(st.root, DEG[st.mode][i])); saveSt(); bars(); } };
$('#pgFeel').onclick = e => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  st.feel = b.dataset.f; const f = feel(); st.bpm = f.p.bpm + 10; saveSt();
  const was = playing; if (was) stop(); render(); if (was) play();
};
const setBpm = v => { st.bpm = Math.max(40, Math.min(200, v)); saveSt(); $('#pgBpm').textContent = st.bpm; };
$('#pgMinus').onclick = () => setBpm(st.bpm - 5);
$('#pgPlus').onclick = () => setBpm(st.bpm + 5);
$('#pgDrums').onclick = () => { st.drums = !st.drums; saveSt(); $('#pgDrums').classList.toggle('on', st.drums); };
$('#pgLoop').onclick = () => { st.loop = !st.loop; saveSt(); $('#pgLoop').classList.toggle('on', st.loop); };
let clr = 0;
$('#pgClear').onclick = () => { if (Date.now() - clr > 1500) { clr = Date.now(); toast('לחצו שוב כדי לנקות את המהלך'); return; } stop(); edit(() => st.bars = []); };
$('#pgSave').onclick = () => {
  if (!st.bars.length) return;
  const n = 'מהלך ב-' + pcName(st.root) + (st.mode === 'min' ? ' מינור' : ' מז׳ור') + ' · ' + st.bars.length + ' תיבות';
  st.saved.unshift({ n, bars: st.bars.slice(), root: st.root, mode: st.mode, feel: st.feel, bpm: st.bpm }); st.saved = st.saved.slice(0, 20);
  saveSt(); render(); toast('המהלך נשמר');
};
$('#pgSaved').onclick = e => {
  const x = e.target.closest('[data-x]'), l = e.target.closest('[data-l]');
  if (x) { st.saved.splice(+x.dataset.x, 1); saveSt(); render(); }
  else if (l) { const s = st.saved[+l.dataset.l]; Object.assign(st, { bars: s.bars.slice(), root: s.root, mode: s.mode, feel: s.feel, bpm: s.bpm }); saveSt(); stop(); render(); sec.scrollTo({ top: 0, behavior: 'smooth' }); }
};
$('#pgSong').onclick = () => {
  if (!st.bars.length || !App.songs) return;
  const lines = []; for (let i = 0; i < st.bars.length; i += 4) lines.push(st.bars.slice(i, i + 4).map(k => '[' + keyName(k).replace('♯', '#').replace('♭', 'b') + '] ').join(' '));
  const id = App.songs.add({ title: 'המהלך שלי', by: 'מבונה המהלכים', text: '{מהלך}\n' + lines.join('\n') });
  stop(); App.songs.open(id); toast('נוסף לספר השירים');
};

App.hooks.show.push(id => { if (id !== 'prog' && playing) stop(); if (id === 'prog') render(); });
App.prog = { playing: () => playing };
}
