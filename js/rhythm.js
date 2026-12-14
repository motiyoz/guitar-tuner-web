// משחק דיוק בקצב: המיקרופון שומע מתי פרטת ומשווה לקצב
'use strict';
{
const { $, $$, ico, setIco, store, S, save, toast } = App;
const LEVELS = ['q', 'e', 'ddu', 'pop', 'waltz', 'chuck', 'off'];
const BARS = 4;
let st = Object.assign({ id: 'q', bpm: {}, clickAll: false }, store.get('rhythm', {}));
let best = store.get('rhythmBest', {});
const P = () => App.strum.PATTERNS.find(p => p.id === st.id);
const bpmOf = p => st.bpm[p.id] || p.bpm;
const latency = () => S.latency != null ? S.latency : ((Audio.context().outputLatency || 0) + (Audio.context().baseLatency || 0) + 0.03);

const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-rhythm';
sec.innerHTML = `
  <header class="bar"><button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button><h1>דיוק בקצב</h1><span class="cb plain"></span></header>
  <div class="hero rh-hero"><div class="hero-tx"><div class="sp-name" id="rhName"></div><div class="sub" id="rhSub"></div></div><div class="rh-big lat" id="rhBig"></div></div>
  <div class="sp-grid" id="rhGrid"></div>
  <div class="sp-row">
    <div class="sp-tempo"><button class="cb sm" id="rhMinus" aria-label="לאט יותר">${ico('minus')}</button><b class="lat" id="rhBpm"></b><span>פעימות</span><button class="cb sm" id="rhPlus" aria-label="מהר יותר">${ico('plus')}</button></div>
    <button class="chip" id="rhClick">קליק רציף</button>
  </div>
  <div class="chips sub" id="rhLv"></div>
  <div class="ctl">
    <span class="cb plain"></span>
    <button class="cb" id="rhCal" aria-label="כיול המיקרופון">${ico('sliders')}</button>
    <button class="play" id="rhGo" aria-label="התחל">${ico('mic')}</button>
    <span class="cb plain"></span>
    <span class="cb plain"></span>
  </div>
  <div class="rh-res" id="rhRes" hidden></div>
  <p class="note-s" id="rhNote">מנגנים את הדפוס ${BARS} תיבות אחרי ספירה של תיבה אחת. הקליק נשמע רק בספירה, כדי שהמיקרופון לא יתבלבל. עם אוזניות אפשר להפעיל "קליק רציף".</p>`;
$('#mini').before(sec);
App.screens.push('rhythm');

const arrow = c => c === 'D' ? '<svg viewBox="0 0 24 24"><path d="M12 3v17M5 13l7 7 7-7"/></svg>' : c === 'U' ? '<svg viewBox="0 0 24 24"><path d="M12 21V4M5 11l7-7 7 7"/></svg>' : c === '-' ? '<i></i>' : `<b class="lat">${c}</b>`;
function render() {
  const p = P();
  $('#rhName').textContent = p.n;
  $('#rhSub').textContent = best[p.id] != null ? 'השיא שלך: ' + best[p.id] + '%' : 'עוד לא שיחקת בדפוס הזה';
  $('#rhBig').textContent = '';
  $('#rhGrid').style.setProperty('--n', p.s.length);
  $('#rhGrid').innerHTML = [...p.s].map((c, i) => `<div class="sp-cell${i % p.sub === 0 ? ' beat' : ''}" data-i="${i}"><span class="sp-a ${c === '-' ? 'rest' : ''}">${arrow(c)}</span><small class="lat">${i % p.sub === 0 ? i / p.sub + 1 : ''}</small></div>`).join('');
  $('#rhBpm').textContent = bpmOf(p);
  $('#rhClick').classList.toggle('on', st.clickAll);
  $('#rhLv').innerHTML = LEVELS.map(id => { const q = App.strum.PATTERNS.find(x => x.id === id); return `<button class="chip${id === st.id ? ' on' : ''}" data-id="${id}">${q.n}${best[id] != null ? ' · ' + best[id] + '%' : ''}</button>`; }).join('');
}
const saveSt = () => store.set('rhythm', st);
$('#rhLv').onclick = e => { const b = e.target.closest('.chip'); if (b && !run) { st.id = b.dataset.id; saveSt(); $('#rhRes').hidden = true; render(); } };
$('#rhMinus').onclick = () => { if (run) return; const p = P(); st.bpm[p.id] = Math.max(40, bpmOf(p) - 5); saveSt(); render(); };
$('#rhPlus').onclick = () => { if (run) return; const p = P(); st.bpm[p.id] = Math.min(200, bpmOf(p) + 5); saveSt(); render(); };
$('#rhClick').onclick = () => { st.clickAll = !st.clickAll; saveSt(); render(); };

// ---------- משחק ----------
let run = null;
async function mic() { try { await Audio.startMic(); return true; } catch (e) { toast('צריך מיקרופון בשביל המשחק הזה', 3000); return false; } }
async function start() {
  if (run) return abort();
  if (!(await mic())) return;
  if (App.metroOn()) App.metroToggle(false);
  const p = P(), c = Audio.context(), beat = 60 / bpmOf(p), dt = beat / p.sub;
  const t0 = c.currentTime + 0.4, playStart = t0 + p.beats * beat, playEnd = playStart + BARS * p.s.length * dt;
  const expect = [];
  for (let b = 0; b < BARS; b++) [...p.s].forEach((ch, i) => { if (ch !== '-') expect.push({ t: playStart + (b * p.s.length + i) * dt, ch }); });
  for (let k = 0; k < p.beats; k++) Audio.click(t0 + k * beat, k === 0 ? 'accent' : 'beat');
  if (st.clickAll) for (let k = 0; k < BARS * p.beats; k++) Audio.click(playStart + k * beat, k % p.beats === 0 ? 'accent' : 'beat');
  const hits = [], stop = Audio.onsets(t => { if (t > playStart - 0.25 && t < playEnd + 0.25) hits.push(t); });
  run = { p, t0, playStart, playEnd, expect, hits, stop, timers: [] };
  $('#rhRes').hidden = true;
  setIco($('#rhGo'), 'close'); $('#rhGo').classList.add('live');
  // תצוגה
  for (let k = 0; k < p.beats; k++) run.timers.push(setTimeout(() => { $('#rhBig').textContent = p.beats - k; }, (t0 + k * beat - c.currentTime) * 1000));
  const total = BARS * p.s.length;
  for (let j = 0; j < total; j++) run.timers.push(setTimeout(() => {
    const i = j % p.s.length;
    $$('#rhGrid .sp-cell').forEach(x => x.classList.toggle('now', +x.dataset.i === i));
    if (i === 0) $('#rhBig').textContent = 'תיבה ' + (Math.floor(j / p.s.length) + 1);
  }, (playStart + j * dt - c.currentTime) * 1000));
  run.timers.push(setTimeout(finish, (playEnd + 0.35 - c.currentTime) * 1000));
}
function cleanup() {
  if (!run) return;
  run.timers.forEach(clearTimeout); if (run.stop) run.stop();
  setIco($('#rhGo'), 'mic'); $('#rhGo').classList.remove('live');
  $$('#rhGrid .sp-cell').forEach(x => x.classList.remove('now'));
}
function abort() { cleanup(); run = null; render(); }
function finish() {
  const r = run; cleanup(); run = null;
  const off = latency(), used = new Set();
  const res = r.expect.map(e => {
    let bi = -1, bd = 1;
    r.hits.forEach((h, i) => { if (used.has(i)) return; const d = h - off - e.t; if (Math.abs(d) < Math.abs(bd) && Math.abs(d) <= 0.15) { bd = d; bi = i; } });
    if (bi < 0) return { miss: true };
    used.add(bi); return { err: bd };
  });
  const extra = r.hits.length - used.size;
  const pts = res.map(x => x.miss ? 0 : Math.abs(x.err) <= 0.035 ? 100 : Math.abs(x.err) <= 0.07 ? 70 : 30);
  const score = Math.max(0, Math.round(pts.reduce((a, b) => a + b, 0) / pts.length - extra * 4));
  const ok = res.filter(x => !x.miss), mean = ok.length ? ok.reduce((a, x) => a + x.err, 0) / ok.length : 0;
  const sd = ok.length > 1 ? Math.sqrt(ok.reduce((a, x) => a + (x.err - mean) ** 2, 0) / ok.length) : 0;
  const n = k => pts.filter(v => v === k).length;
  const p = r.p, prev = best[p.id];
  if (prev == null || score > prev) { best[p.id] = score; store.set('rhythmBest', best); }
  App.hooks.practice.forEach(f => f('rhythm'));
  const ms = v => Math.round(Math.abs(v) * 1000);
  const tend = !ok.length ? 'לא שמעתי פריטות. בדקו שהמיקרופון קרוב לגיטרה.' : Math.abs(mean) < 0.015 ? 'יציב ובזמן. כל הכבוד!' : mean < 0 ? 'בממוצע ממהרים ב-' + ms(mean) + ' אלפיות שנייה' : 'בממוצע מאחרים ב-' + ms(mean) + ' אלפיות שנייה';
  // גרף: מעל הקו = מאוחר, מתחת = מוקדם
  const W = 300, H = 90, step = W / (res.length + 1);
  const dots = res.map((x, i) => { const cx = step * (i + 1); if (x.miss) return `<text x="${cx}" y="${H / 2 + 4}" class="gm">×</text>`; const y = H / 2 - Math.max(-1, Math.min(1, x.err / 0.15)) * (H / 2 - 6); const cls = Math.abs(x.err) <= 0.035 ? 'g1' : Math.abs(x.err) <= 0.07 ? 'g2' : 'g3'; return `<line x1="${cx}" y1="${H / 2}" x2="${cx}" y2="${y}" class="${cls}"/><circle cx="${cx}" cy="${y}" r="3.5" class="${cls}"/>`; }).join('');
  $('#rhRes').innerHTML = `<div class="rh-score"><b class="lat">${score}%</b><span>${prev != null && score > prev ? 'שיא חדש!' : prev != null ? 'השיא: ' + Math.max(prev, score) + '%' : 'תוצאה ראשונה'}</span></div>
    <p class="rh-tend">${tend}${ok.length > 2 ? ' · פיזור ' + ms(sd) + ' אלפיות' : ''}</p>
    <div class="stats"><span>מדויק<b class="lat">${n(100)}</b></span><span>טוב<b class="lat">${n(70) + n(30)}</b></span><span>פספוס<b class="lat">${n(0)}</b></span></div>
    <svg class="rh-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" class="mid"/>${dots}</svg>
    <div class="rh-leg"><span>למעלה: מאוחר</span><span>למטה: מוקדם</span></div>
    ${extra > 2 ? `<p class="rh-tend">נשמעו ${extra} פריטות מיותרות. ${st.clickAll ? 'אם אין אוזניות, כבו את "קליק רציף".' : ''}</p>` : ''}`;
  $('#rhRes').hidden = false;
  render();
  $('#rhBig').textContent = score + '%';
  $('#rhRes').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('#rhGo').onclick = start;

// ---------- כיול ----------
$('#rhCal').onclick = async () => {
  if (run) return;
  if (!(await mic())) return;
  toast('מכיילים: הגבירו את הקול, בלי אוזניות, ושקט בחדר', 3500);
  const c = Audio.context(), t0 = c.currentTime + 0.5, clicks = Array.from({ length: 8 }, (_, k) => t0 + k * 0.45), got = [];
  clicks.forEach(t => Audio.click(t, 'accent'));
  const stop = Audio.onsets(t => got.push(t));
  setTimeout(() => {
    stop();
    const d = clicks.map(t => { const h = got.find(x => x >= t - 0.005 && x <= t + 0.4); return h != null ? h - t : null; }).filter(x => x != null).sort((a, b) => a - b);
    if (d.length < 4) { toast('הכיול לא הצליח. הגבירו את הקול ונסו שוב', 3500); return; }
    S.latency = d[d.length >> 1]; save();
    toast('הכיול נשמר · השהיה של ' + Math.round(S.latency * 1000) + ' אלפיות שנייה', 3500);
  }, (t0 + 8 * 0.45 + 0.5 - c.currentTime) * 1000);
};

App.hooks.show.push(id => { if (id !== 'rhythm' && run) abort(); if (id === 'rhythm') render(); });
App.rhythm = { best: () => best };
}
