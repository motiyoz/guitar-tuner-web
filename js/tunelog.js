// יציבות הכיוון ומצב מיתרים חדשים
'use strict';
{
const { $, $$, ico, store, S, save, toast } = App;
const T = () => App.tuner;

// ---------- איסוף: הסטייה הראשונה של כל מיתר בכל כיוון ----------
let log = store.get('tlog', []);
let sess = null, lastAt = 0, runIdx = -1, run = 0, runC = [];
function reading(e) {
  if (e.fired) return nsFired(e);
  if (e.idx < 0 || Math.abs(e.cents) > 60) { run = 0; return; }
  const now = Date.now();
  if (!sess || now - lastAt > 180000 || sess.key !== T().key()) {
    sess = { t: now, key: T().key(), d: {} };
    log.push(sess); if (log.length > 80) log.shift();
  }
  if (now - lastAt > 1000) runIdx = -1;
  lastAt = now;
  if (e.idx !== runIdx) { runIdx = e.idx; run = 0; runC = []; }
  run++; runC.push(e.cents);
  if (run === 6) {
    const c = Math.round(runC.slice().sort((a, b) => a - b)[3]);
    if (sess.d[e.idx] == null) { sess.d[e.idx] = c; store.set('tlog', log); }
    nsFirst(e.idx, c);
  }
}
App.hooks.tune.push(reading);

// ---------- מצב מיתרים חדשים ----------
let ns = null; // { round, first: {idx: cents} }
const STABLE = 6;
const bar = document.createElement('div');
bar.className = 'ns-bar'; bar.id = 'nsBar'; bar.hidden = true;
$('#pegs').before(bar);
const chips = $('#s-tuner .chips');
chips.insertAdjacentHTML('beforeend', '<button class="chip" id="nsBtn">מיתרים חדשים</button><button class="chip" id="stabBtn">יציבות</button>');

function nsStart() {
  ns = { round: 1, first: {}, wait: false }; runIdx = -1; T().reset(); nsRender();
  toast('מכוונים את כל המיתרים כרגיל, ואז נמתח ונבדוק שוב');
}
function nsStop() { ns = null; nsRender(); }
function nsFirst(idx, c) { if (ns && !ns.wait && ns.first[idx] == null) { ns.first[idx] = c; nsRender(); } }
function nsFired(e) {
  if (!ns || ns.wait || !e.all) return;
  const n = T().targets().length, vals = Array.from({ length: n }, (_, k) => ns.first[k]);
  const steady = ns.round >= 2 && vals.every(v => v != null && Math.abs(v) <= STABLE);
  if (steady) {
    ns.done = true; nsRender(); App.emit('newStrings');
    toast('המיתרים התייצבו אחרי ' + ns.round + ' סבבים. נגינה נעימה!', 3500);
    return;
  }
  ns.wait = true; nsRender();
}
function nsNext() { runIdx = -1; ns.round++; ns.first = {}; ns.wait = false; T().reset(); nsRender(); }
function nsRender() {
  $('#nsBtn').classList.toggle('on', !!ns);
  bar.hidden = !ns; if (!ns) return;
  const n = T().targets().length;
  const cells = Array.from({ length: n }, (_, k) => {
    const v = ns.first[k], cls = v == null ? '' : Math.abs(v) <= STABLE ? ' ok' : ' off';
    return `<span class="ns-c${cls}"><small>${n - k}</small><b class="lat">${v == null ? '·' : (v > 0 ? '+' : '') + v}</b></span>`;
  }).reverse().join('');
  const msg = ns.done ? 'המיתרים התייצבו. אפשר לנגן!'
    : ns.wait ? 'עכשיו מותחים: אוחזים כל מיתר באמצע ומושכים אותו בעדינות כמה פעמים לאורך הצוואר. אחר כך לוחצים "לסבב הבא".'
    : ns.round === 1 ? 'סבב 1: מכוונים את כל המיתרים כרגיל.'
    : 'סבב ' + ns.round + ': בודקים כמה כל מיתר ירד אחרי המתיחה, ומכוונים שוב.';
  bar.innerHTML = `<div class="ns-h"><b>מיתרים חדשים · סבב ${ns.round}</b><button class="cb sm" id="nsX" aria-label="סגירה">${ico('close')}</button></div>
    <p>${msg}</p>${ns.round > 1 || Object.keys(ns.first).length ? `<div class="ns-row">${cells}</div><small class="ns-l">הסטייה בסנטים כשהמיתר נוגן לראשונה בסבב. ירוק = יציב</small>` : ''}
    ${ns.wait ? '<button class="pill wide" id="nsGo">לסבב הבא</button>' : ''}`;
}
bar.onclick = e => { if (e.target.closest('#nsX')) nsStop(); else if (e.target.closest('#nsGo')) nsNext(); };
$('#nsBtn').onclick = () => ns ? nsStop() : nsStart();
$('#stabBtn').onclick = () => App.show('stab');

// ---------- מסך יציבות ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-stab';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="tuner" aria-label="חזרה">${ico('back')}</button>
    <h1>יציבות הכיוון</h1>
    <span class="cb plain"></span>
  </header>
  <div class="hero"><div class="hero-tx"><div class="sp-name" id="stbHead"></div><div class="sub" id="stbSub"></div></div></div>
  <h4 class="gh">כמה כל מיתר זז מאז הכיוון הקודם</h4>
  <div class="stb-list" id="stbList"></div>
  <p class="stb-l">כל עמודה היא פעם אחת שכיוונתם. מתחת לקו = המיתר ירד, מעל הקו = עלה.</p>
  <div class="group stb-g"><button class="row-s" id="stbClear">מחיקת ההיסטוריה<b>מחיקה</b></button></div>`;
$('#mini').before(sec);
App.screens.push('stab');

function renderStab() {
  const key = T().key(), ss = log.filter(s => s.key === key && Object.keys(s.d).length).slice(-24);
  const tg = T().targets(), n = tg.length;
  $('#stbSub').textContent = T().name() + ' · ' + ss.length + ' כיוונים';
  if (ss.length < 2) {
    $('#stbHead').textContent = 'עוד אין מספיק נתונים';
    $('#stbSub').textContent = 'מכוונים כמה פעמים בימים שונים, ונראה כאן כמה כל מיתר זז מאז הפעם הקודמת.';
    $('#stbList').innerHTML = ''; return;
  }
  const rows = [];
  let worst = null;
  for (let k = n - 1; k >= 0; k--) {
    const v = ss.map(s => s.d[k]);
    const has = v.filter(x => x != null);
    const avg = has.length ? has.reduce((a, b) => a + Math.abs(b), 0) / has.length : 0;
    const mean = has.length ? has.reduce((a, b) => a + b, 0) / has.length : 0;
    if (has.length && (!worst || avg > worst.avg)) worst = { k, avg, mean };
    const w = 240, h = 44, bw = w / 24;
    const bars = v.map((x, i) => {
      if (x == null) return '';
      const c = Math.max(-25, Math.min(25, x)), y = c < 0 ? h / 2 : h / 2 - c / 25 * h / 2, hh = Math.max(2, Math.abs(c) / 25 * h / 2);
      return `<rect x="${(24 - v.length + i) * bw + 1}" y="${y}" width="${bw - 2}" height="${hh}" rx="1.5" class="${Math.abs(x) <= S.tol ? 'ok' : Math.abs(x) <= 15 ? 'mid' : 'far'}"/>`;
    }).join('');
    rows.push(`<div class="stb-r"><span class="stb-n">${T().strLabel(k)}</span><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}"/>${bars}</svg><b class="lat">${avg.toFixed(0)}<small>סנט</small></b></div>`);
  }
  $('#stbList').innerHTML = rows.join('');
  const all = ss.flatMap(s => Object.values(s.d)), avgAll = all.reduce((a, b) => a + Math.abs(b), 0) / all.length;
  $('#stbHead').textContent = avgAll <= 5 ? 'הכיוון יציב מאוד' : avgAll <= 15 ? 'הכיוון די יציב' : 'המיתרים זזים הרבה';
  $('#stbSub').textContent = 'בממוצע מיתר זז ' + avgAll.toFixed(0) + ' סנט בין כיוון לכיוון. ' + (worst && worst.avg > 10
    ? T().strLabel(worst.k) + ' זז הכי הרבה' + (worst.mean < -8 ? ' ויורד שוב ושוב. אם המיתרים חדשים זה טבעי. אם לא, כדאי לבדוק את היתד או להחליף מיתר.' : '.')
    : 'כל המיתרים מחזיקים טוב.');
}
let clr = 0;
$('#stbClear').onclick = () => {
  if (Date.now() - clr > 1500) { clr = Date.now(); toast('לחצו שוב כדי למחוק'); return; }
  log = log.filter(s => s.key !== T().key()); store.set('tlog', log); sess = null; renderStab(); toast('ההיסטוריה נמחקה');
};
App.hooks.show.push(id => { if (id === 'stab') renderStab(); if (id === 'tuner') nsRender(); });
App.tunelog = { log: () => log, ns: () => ns };
}
