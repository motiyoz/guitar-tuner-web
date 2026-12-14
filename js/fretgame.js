// משחק "איפה התו": לומדים את התווים על הצוואר
'use strict';
{
const { $, $$, ico, setIco, store, S, toast, pcName } = App;
const { neck, midiAt, playAt } = App.neck;
const ALL = [0, 1, 2, 3, 4, 5];
const LEVELS = [
  { n: 'מיתר 6 · סריגים 0–5', strings: [0], max: 5, acc: false },
  { n: 'מיתרים 6 ו־5', strings: [0, 1], max: 12, acc: false },
  { n: 'כל המיתרים · טבעיים', strings: ALL, max: 12, acc: false },
  { n: 'כל המיתרים · כולל חצאים', strings: ALL, max: 12, acc: true },
];
const Q = 10;
let lv = store.get('fretLv', 0), best = store.get('fretBest', {});
let g = null, useMic = false, listening = false, hold = 0, last = 0;

const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-fret';
sec.innerHTML = `
  <header class="bar"><button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button><h1>איפה התו?</h1><span class="cb plain"></span></header>
  <div class="chips sub" id="fgLv"></div>
  <div class="hero fg-hero" id="fgHero"><div class="hero-tx"><div class="sub" id="fgAsk"></div><div class="nm lat" id="fgNote">?</div></div><div class="fg-str" id="fgStr"></div></div>
  <div class="neck-wrap" id="fgNeck"></div>
  <div class="stats"><span>שאלה<b class="lat" id="fgQ">0/${Q}</b></span><span>נכון<b class="lat" id="fgOk">0</b></span><span>שיא<b class="lat" id="fgBest">-</b></span></div>
  <div class="ctl">
    <span class="cb plain"></span><span class="cb plain"></span>
    <button class="play" id="fgGo" aria-label="התחל">${ico('play')}</button>
    <button class="chip" id="fgMic">לנגן במקום ללחוץ</button>
    <span class="cb plain"></span>
  </div>
  <p class="note-s" id="fgHint">לוחצים על המקום הנכון בצוואר. ${Q} שאלות בכל סיבוב.</p>`;
$('#mini').before(sec);
App.screens.push('fret');

const natural = pc => !NOTE_NAMES[pc].includes('#');
function ask() {
  const L = LEVELS[lv];
  let s, f, pc;
  do { s = L.strings[Math.floor(Math.random() * L.strings.length)]; f = Math.floor(Math.random() * (L.max + 1)); pc = midiAt(s, f) % 12; }
  while ((!L.acc && !natural(pc)) || (g.last && g.last.pc === pc && g.last.s === s));
  g.cur = { s, pc, t: performance.now() }; g.last = g.cur;
  $('#fgAsk').textContent = 'מצאו את התו';
  $('#fgNote').textContent = pcName(pc);
  $('#fgStr').innerHTML = `<small>על מיתר</small><b class="lat">${6 - s}</b>`;
  $('#fgHero').classList.remove('ok', 'bad');
  draw([]);
  paint();
}
function draw(marks) {
  const L = LEVELS[lv];
  $('#fgNeck').innerHTML = neck({ frets: L.max, marks, tap: true, hl: g && g.cur ? g.cur.s : -1 });
}
function paint() {
  $('#fgQ').textContent = (g ? Math.min(g.n + (g.cur ? 1 : 0), Q) : 0) + '/' + Q;
  $('#fgOk').textContent = g ? g.ok : 0;
  const b = best[lv]; $('#fgBest').textContent = b ? b.ok + '/' + Q : '-';
}
function renderLv() {
  $('#fgLv').innerHTML = LEVELS.map((L, i) => `<button class="chip${i === lv ? ' on' : ''}" data-i="${i}">${L.n}${best[i] ? ' · ' + best[i].ok : ''}</button>`).join('');
  $('#fgMic').classList.toggle('on', useMic);
  if (!g) { $('#fgNote').textContent = '?'; $('#fgAsk').textContent = 'לחצו על הכפתור כדי להתחיל'; $('#fgStr').innerHTML = ''; draw([]); }
  paint();
}
function answer(s, f) {
  if (!g || !g.cur || g.wait) return;
  const L = LEVELS[lv], c = g.cur, good = s === c.s && midiAt(s, f) % 12 === c.pc;
  const right = []; for (let k = 0; k <= L.max; k++) if (midiAt(c.s, k) % 12 === c.pc) right.push({ s: c.s, f: k, t: pcName(c.pc), c: 'root' });
  if (good) { g.ok++; g.time += performance.now() - c.t; Audio.beep(1568, .08, .08); }
  else { Audio.beep(220, .15, .08); right.push({ s, f, t: pcName(midiAt(s, f) % 12), c: 'bad' }); }
  playAt(c.s, right[0].f);
  $('#fgHero').classList.add(good ? 'ok' : 'bad');
  draw(right);
  g.n++; g.wait = true; paint();
  setTimeout(() => { if (!g) return; g.wait = false; if (g.n >= Q) end(); else ask(); }, good ? 700 : 1600);
}
function end() {
  const r = { ok: g.ok, avg: g.ok ? g.time / g.ok / 1000 : 0 }, b = best[lv];
  const rec = !b || r.ok > b.ok || (r.ok === b.ok && r.avg < b.avg);
  if (rec) { best[lv] = r; store.set('fretBest', best); }
  toast(r.ok + ' מתוך ' + Q + (r.ok ? ' · ' + r.avg.toFixed(1) + ' שניות לתשובה' : '') + (rec ? ' · שיא חדש!' : ''), 3500);
  if (r.ok >= 9 && lv < LEVELS.length - 1 && !best[lv + 1]) toast('מצוין! נסו את השלב הבא', 3000);
  App.hooks.practice.forEach(f => f('fret'));
  stopMic(); g = null; setIco($('#fgGo'), 'play'); $('#fgGo').classList.remove('live'); renderLv();
}
$('#fgNeck').onclick = e => { const r = e.target.closest('.hit'); if (!r) return; if (!g) { App.neck.playAt(+r.dataset.s, +r.dataset.f); return; } if (!useMic) answer(+r.dataset.s, +r.dataset.f); };
$('#fgLv').onclick = e => { const b = e.target.closest('.chip'); if (b && !g) { lv = +b.dataset.i; store.set('fretLv', lv); renderLv(); } };
$('#fgGo').onclick = async () => {
  if (g) { stopMic(); g = null; setIco($('#fgGo'), 'play'); $('#fgGo').classList.remove('live'); renderLv(); return; }
  if (useMic) { try { await Audio.startMic(); } catch (e) { toast('אין גישה למיקרופון, עוברים ללחיצה'); useMic = false; } }
  g = { n: 0, ok: 0, time: 0 }; setIco($('#fgGo'), 'close'); $('#fgGo').classList.add('live'); ask();
  if (useMic) { listening = true; requestAnimationFrame(loop); }
};
$('#fgMic').onclick = () => { if (g) return; useMic = !useMic; renderLv(); $('#fgHint').textContent = useMic ? 'מנגנים את התו על המיתר המבוקש, והמיקרופון בודק.' : 'לוחצים על המקום הנכון בצוואר. ' + Q + ' שאלות בכל סיבוב.'; };
function loop(ts) {
  if (!listening || !g) return;
  requestAnimationFrame(loop);
  if (ts - last < 50 || g.wait) return; last = ts;
  const r = Audio.detectPitch(70, 1400);
  if (!r || r.rms < 0.006 || r.clarity < 0.85 || !r.freq) { hold = 0; return; }
  const m = Math.round(69 + 12 * Math.log2(r.freq / S.a4)), c = g.cur, L = LEVELS[lv];
  const f = m - STD_MIDI[c.s];
  if (++hold < 4) return;
  hold = 0;
  if (f >= 0 && f <= L.max) answer(c.s, f); else answer(c.s === 0 ? 1 : 0, 0);
}
function stopMic() { listening = false; }

App.hooks.show.push(id => { if (id !== 'fret' && g) { stopMic(); g = null; setIco($('#fgGo'), 'play'); $('#fgGo').classList.remove('live'); } if (id === 'fret') renderLv(); });
App.fret = { best: () => best, LEVELS };
}
