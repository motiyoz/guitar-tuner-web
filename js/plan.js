// אימון יומי: מעקב זמן תרגול, רצף ימים, תוכנית מודרכת ותזכורת
'use strict';
{
const { $, $$, ico, setIco, store, S, save, toast } = App;

// ---------- מעקב זמן ----------
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
let log = store.get('log', {}), plans = store.get('plans', {});
if (S.goal == null) S.goal = 10;
const NOT_PRACTICE = ['home', 'settings', 'learn', 'tuner', 'plan'];
let lastInput = Date.now();
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => lastInput = Date.now(), { passive: true }));
const busy = () => App.metroOn() || (App.strum && App.strum.playing()) || (App.micOn() && App.current !== 'tuner');
setInterval(() => {
  if (document.hidden) return;
  const active = (!NOT_PRACTICE.includes(App.current) && Date.now() - lastInput < 90000) || busy() || sess;
  if (!active) return;
  const k = dayKey(); log[k] = (log[k] || 0) + 5; store.set('log', log);
  if (App.current === 'home') today();
}, 5000);
App.hooks.practice.push(() => { lastInput = Date.now(); });

const met = k => (log[k] || 0) >= 300 || plans[k];
function streak() {
  let d = new Date(), n = 0;
  if (!met(dayKey(d))) d = addDays(d, -1);
  while (met(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}
const mins = k => Math.floor((log[k] || 0) / 60);
App.practice = { log: () => log, plans: () => plans, streak, dayKey, mins };

// ---------- כרטיס "היום" במסך הבית ----------
const FLAME = '<svg class="flame" viewBox="0 0 24 24"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/></svg>';
const card = document.createElement('button');
card.className = 'today'; card.id = 'today'; card.dataset.go = 'plan';
$('#s-home .hello').after(card);
function ring(p) {
  const r = 22, c = 2 * Math.PI * r;
  return `<svg class="tring" viewBox="0 0 56 56"><circle cx="28" cy="28" r="${r}" class="bgc"/>${p ? `<circle cx="28" cy="28" r="${r}" class="fgc" stroke-dasharray="${c * Math.min(1, p)} ${c}" transform="rotate(-90 28 28)"/>` : ''}</svg>`;
}
function today() {
  const k = dayKey(), m = mins(k), n = streak(), done = plans[k];
  card.innerHTML = `<span class="tr">${ring(m / S.goal)}<b class="lat">${m}</b></span>
    <span class="tx"><b>${done ? 'האימון הושלם' : m >= S.goal ? 'עמדת ביעד היום' : 'היום ' + m + ' מתוך ' + S.goal + ' דק׳'}</b>
    <span>${FLAME}${n ? 'רצף ' + n + (n === 1 ? ' יום' : ' ימים') : 'מתחילים רצף'}</span></span>
    <span class="pill">${done ? 'עוד אימון' : 'אימון היום'}</span>`;
}
App.hooks.home.push(today);

// ---------- תוכנית ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-plan';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>אימון יומי</h1>
    <span class="cb plain"></span>
  </header>
  <div class="week" id="plWeek"></div>
  <h4 class="gh">כמה זמן יש לך היום?</h4>
  <div class="chips" id="plLen"></div>
  <div class="segs" id="plSegs"></div>
  <button class="pill wide" id="plStart">מתחילים</button>
  <h4 class="gh">תזכורת יומית</h4>
  <div class="group">
    <label class="row-s">להזכיר לי לתרגל<input type="checkbox" class="sw" id="remOn"></label>
    <label class="row-s">בשעה<input type="time" id="remTime" class="tm lat" value="19:00"></label>
    <button class="row-s" id="remTest">בדיקה: תזכורת בעוד 5 שניות<b>שלח</b></button>
  </div>
  <p class="note-s" id="remNote"></p>`;
$('#mini').before(sec);
App.screens.push('plan');

const SEG = {
  warm: { t: 'חימום: מעברים', i: 'swap' },
  lesson: { t: 'שיעור בקורס', i: 'chord' },
  strum: { t: 'פריטה', i: 'metro' },
  review: { t: 'חזרה על אקורד', i: 'star' },
  ear: { t: 'אימון שמיעה', i: 'ear' },
};
const LENS = { 10: [['warm', 2], ['lesson', 4], ['strum', 4]], 20: [['warm', 3], ['lesson', 7], ['strum', 5], ['review', 5]], 30: [['warm', 4], ['lesson', 10], ['strum', 7], ['review', 5], ['ear', 4]] };
const C = () => App.course;
function doneChords() { return C().lessons.filter(l => l.kind === 'c' && C().isDone(l.id)); }
function build(len) {
  const segs = [], dc = doneChords(), nx = C().nextLesson();
  let carry = 0;
  for (const [k, m] of LENS[len]) {
    const s = { k, min: m + carry }; carry = 0;
    if (k === 'warm') { const a = dc.length >= 2 ? dc.slice(-2).map(l => l.key) : ['E:min', 'A:min']; s.sub = a.map(App.keyName).join(' ↔ '); s.pair = a; }
    if (k === 'lesson') { if (!nx) { s.k = 'review'; } else { s.sub = C().lessonName(nx); s.id = nx.id; } }
    if (s.k === 'review') {
      if (!dc.length) { carry = s.min; continue; }
      const old = dc.slice().sort((a, b) => (store.get('course', {})[a.id] || 0) - (store.get('course', {})[b.id] || 0))[0];
      s.sub = App.keyName(old.key); s.id = old.id;
    }
    if (k === 'strum') s.sub = App.strum.pat().n;
    if (k === 'ear') s.sub = 'תו, מז׳ור או מינור, מרווח';
    segs.push(s);
  }
  if (carry) segs[segs.length - 1].min += carry;
  return segs;
}
function render() {
  const t = new Date();
  $('#plWeek').innerHTML = Array.from({ length: 7 }, (_, j) => {
    const d = addDays(t, j - 6), k = dayKey(d), m = mins(k);
    return `<span class="wd${met(k) ? ' ok' : ''}${j === 6 ? ' now' : ''}"><small>${'אבגדהוש'[d.getDay()]}׳</small><i>${met(k) ? ico('check') : ''}</i><small class="lat">${m ? m + '′' : ''}</small></span>`;
  }).join('');
  $('#plLen').innerHTML = [10, 20, 30].map(n => `<button class="chip${S.goal === n ? ' on' : ''}" data-n="${n}">${n} דקות</button>`).join('');
  const segs = build(S.goal);
  $('#plSegs').innerHTML = segs.map((s, j) => `<div class="seg"><span class="seg-n lat">${j + 1}</span><span class="tx"><b>${SEG[s.k].t}</b><span class="${s.k === 'warm' || s.k === 'review' ? 'lat' : ''}">${s.sub || ''}</span></span><span class="seg-m lat">${s.min}′</span></div>`).join('');
  $('#plStart').textContent = sess ? 'האימון פועל · המשך' : 'מתחילים · ' + S.goal + ' דקות';
  remUI();
}
$('#plLen').onclick = e => { const b = e.target.closest('.chip'); if (b) { S.goal = +b.dataset.n; save(); render(); } };

// ---------- הרצת אימון ----------
let sess = null, sTimer = null;
const bar = document.createElement('div');
bar.className = 'sess'; bar.id = 'sess'; bar.hidden = true;
bar.innerHTML = `<button class="cb sm" id="sStop" aria-label="סיום האימון">${ico('close')}</button><span class="s-tx" id="sTx"></span><b class="lat" id="sTime"></b><button class="cb sm" id="sPause" aria-label="השהיה">${ico('pause')}</button><button class="cb sm" id="sNext" aria-label="לתרגיל הבא">${ico('skip')}</button>`;
$('#mini').before(bar);

function go(s) {
  if (s.k === 'warm') { App.show('train'); App.trainTab('switch'); ['#swA', '#swB'].forEach((id, j) => { const el = $(id); if ([...el.options].some(o => o.value === s.pair[j])) { el.value = s.pair[j]; el.dispatchEvent(new Event('change')); } }); }
  if (s.k === 'review' && App.review && App.review.due().length) App.show('review');
  else if (s.k === 'lesson' || s.k === 'review') C().openLesson(s.id);
  if (s.k === 'strum') App.strum.open();
  if (s.k === 'ear') { App.show('train'); App.trainTab('ear'); }
}
function startSess() {
  if (sess) { go(sess.segs[sess.i]); return; }
  sess = { segs: build(S.goal), i: 0, left: 0, paused: false };
  sess.left = sess.segs[0].min * 60;
  App.sayKey('pl-start');
  document.body.classList.add('in-sess'); bar.hidden = false;
  clearInterval(sTimer); sTimer = setInterval(tick, 1000);
  paint(); go(sess.segs[0]);
}
function paint() {
  if (!sess) return;
  const s = sess.segs[sess.i];
  $('#sTx').textContent = (sess.i + 1) + '/' + sess.segs.length + ' · ' + SEG[s.k].t;
  $('#sTime').textContent = Math.floor(sess.left / 60) + ':' + String(sess.left % 60).padStart(2, '0');
  setIco($('#sPause'), sess.paused ? 'play' : 'pause');
  bar.classList.toggle('paused', sess.paused);
}
function tick() {
  if (!sess || sess.paused || document.hidden) return;
  sess.left--;
  if (sess.left <= 0) return nextSeg(true);
  paint();
}
function nextSeg(auto) {
  if (!sess) return;
  if (auto) { Audio.beep(1318, .12, .15); Audio.beep(1760, .2, .15, .16); if (S.vibrate && navigator.vibrate) navigator.vibrate([80, 60, 80]); }
  sess.i++;
  if (sess.i >= sess.segs.length) return finish(auto);
  sess.left = sess.segs[sess.i].min * 60;
  if (auto) setTimeout(() => App.sayKey('pl-next'), 500);
  paint(); go(sess.segs[sess.i]);
}
function finish(auto) {
  const k = dayKey();
  if (auto) { plans[k] = true; store.set('plans', plans); setTimeout(() => App.sayKey('pl-done'), 500); toast('כל הכבוד! האימון של היום הושלם · רצף ' + streak(), 3500); }
  endSess(); App.show('plan');
}
function endSess() { sess = null; clearInterval(sTimer); bar.hidden = true; document.body.classList.remove('in-sess'); render(); }
$('#plStart').onclick = startSess;
$('#sPause').onclick = () => { sess.paused = !sess.paused; paint(); };
$('#sNext').onclick = () => nextSeg(false);
let stopArm = 0;
$('#sStop').onclick = () => {
  if (Date.now() - stopArm > 3000) { stopArm = Date.now(); toast('לחצו שוב כדי לסיים את האימון'); return; }
  endSess(); toast('האימון הופסק');
};

// ---------- תזכורת ----------
const native = !!(window.Capacitor && window.Capacitor.nativePromise && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const LN = (m, o) => window.Capacitor.nativePromise('LocalNotifications', m, o || {});
let rem = Object.assign({ on: false, time: '19:00' }, store.get('remind', {}));
function remUI() {
  $('#remOn').checked = rem.on; $('#remTime').value = rem.time;
  $('#remOn').disabled = $('#remTime').disabled = !native;
  $('#remTest').hidden = !native || !rem.on;
  $('#remNote').textContent = native ? (rem.on ? 'התזכורת תגיע כל יום בשעה ' + rem.time + '.' : '') : 'התזכורות פועלות באפליקציה שמותקנת בטלפון, לא באתר.';
}
async function perm() {
  try { let p = await LN('checkPermissions'); if (p.display !== 'granted') p = await LN('requestPermissions'); return p.display === 'granted'; } catch (e) { return false; }
}
async function applyRem(quiet) {
  if (!native) return;
  try {
    await LN('cancel', { notifications: [{ id: 1 }] });
    if (!rem.on) return;
    if (!(await perm())) { rem.on = false; store.set('remind', rem); remUI(); toast('צריך לאשר התראות כדי לקבל תזכורת', 3200); return; }
    const [h, m] = rem.time.split(':').map(Number);
    await LN('schedule', { notifications: [{ id: 1, title: 'זמן לנגן', body: 'כמה דקות של תרגול ושומרים על הרצף', schedule: { on: { hour: h, minute: m }, allowWhileIdle: true } }] });
    if (!quiet) toast('תזכורת נקבעה לשעה ' + rem.time);
  } catch (e) { toast('לא הצלחתי לקבוע תזכורת', 3000); }
}
$('#remOn').onchange = e => { rem.on = e.target.checked; store.set('remind', rem); remUI(); applyRem(); };
$('#remTime').onchange = e => { rem.time = e.target.value || '19:00'; store.set('remind', rem); remUI(); applyRem(); };
$('#remTest').onclick = async () => {
  if (!(await perm())) { toast('צריך לאשר התראות'); return; }
  try { await LN('schedule', { notifications: [{ id: 2, title: 'בדיקת תזכורת', body: 'כך תיראה התזכורת היומית', schedule: { at: new Date(Date.now() + 5000).toISOString(), allowWhileIdle: true } }] }); toast('התזכורת תגיע בעוד 5 שניות. אפשר לצאת מהאפליקציה'); }
  catch (e) { toast('הבדיקה נכשלה', 3000); }
};

App.hooks.show.push(id => { if (id === 'plan') render(); });
App.hooks.start.push(() => { today(); if (rem.on) applyRem(true); });
App.plan = { streak, today };
}
