// סטטיסטיקה והישגים
'use strict';
{
const { $, $$, ico, store, S, toast } = App;
const P = () => App.practice;

function bestStreak() {
  const L = P().log(), pl = P().plans();
  const days = [...new Set(Object.keys(L).filter(k => L[k] >= 300).concat(Object.keys(pl)))].sort();
  let best = 0, run = 0, prev = null;
  days.forEach(k => { const d = new Date(k + 'T12:00'); run = prev && (d - prev) / 864e5 < 1.5 ? run + 1 : 1; prev = d; best = Math.max(best, run); });
  return Math.max(best, P().streak());
}
const total = () => Object.values(P().log()).reduce((a, b) => a + b, 0);
const ev = k => (store.get('events', {})[k] || 0);
const C = () => App.course;
const lvlDone = li => C().lessons.filter(l => l.li === li).every(l => C().isDone(l.id));
const strumStars = () => App.strum.PATTERNS.map(p => App.strum.stars(p));
const rhBest = () => Math.max(0, ...Object.values(App.rhythm.best()));
const fretBest = () => App.fret.best();

const ACH = [
  ['tune', 'מכוון ראשון', 'כיוונת את כל המיתרים', 'tuner', () => ev('tunedAll') > 0],
  ['lesson1', 'צעד ראשון', 'שיעור ראשון בקורס האקורדים', 'chord', () => C().lessons.some(l => C().isDone(l.id))],
  ['level1', 'שלב ראשון', 'סיימת את שלב 1 בקורס', 'chord', () => lvlDone(0)],
  ['level4', 'חצי הדרך', 'סיימת 4 שלבים בקורס', 'chord', () => [0, 1, 2, 3].every(lvlDone)],
  ['course', 'בוגר הקורס', 'סיימת את כל קורס האקורדים', 'star', () => C().pct() === 100],
  ['streak3', 'שלושה ברצף', 'שלושה ימי תרגול ברצף', 'flame', () => bestStreak() >= 3],
  ['streak7', 'שבוע שלם', 'שבעה ימי תרגול ברצף', 'flame', () => bestStreak() >= 7],
  ['streak30', 'חודש של תרגול', '30 ימי תרגול ברצף', 'flame', () => bestStreak() >= 30],
  ['min60', 'שעה ראשונה', 'שעה של תרגול בסך הכול', 'metro', () => total() >= 3600],
  ['min600', 'עשר שעות', 'עשר שעות של תרגול', 'metro', () => total() >= 36000],
  ['plan1', 'אימון מודרך', 'השלמת אימון יומי', 'check', () => Object.keys(P().plans()).length >= 1],
  ['plan10', 'עשרה אימונים', 'עשרה אימונים יומיים', 'check', () => Object.keys(P().plans()).length >= 10],
  ['strum1', 'כוכב ראשון', 'כוכב בדפוסי הפריטה', 'metro', () => strumStars().some(n => n > 0)],
  ['strum3', 'שליטה בדפוס', 'שלושה כוכבים בדפוס אחד', 'metro', () => strumStars().some(n => n === 3)],
  ['strumAll', 'כל הדפוסים', 'כוכב בכל דפוסי הפריטה', 'metro', () => strumStars().every(n => n > 0)],
  ['rh80', 'בזמן', '80% ומעלה בדיוק בקצב', 'target', () => rhBest() >= 80],
  ['rh95', 'מטרונום אנושי', '95% ומעלה בדיוק בקצב', 'target', () => rhBest() >= 95],
  ['sw20', 'ידיים זריזות', '20 מעברים בדקה', 'swap', () => S.swBest >= 20],
  ['sw40', 'ברק', '40 מעברים בדקה', 'swap', () => S.swBest >= 40],
  ['song', 'שיר משלי', 'הוספת שיר לספר השירים', 'book', () => App.songs.list().some(s => s.id !== 's1')],
  ['scale1', 'סולם ראשון', 'השלמת שיעור בקורס הסולמות', 'wave', () => Object.keys(App.scales.done()).length >= 1],
  ['scaleAll', 'כל הסולמות', 'השלמת את כל קורס הסולמות', 'wave', () => Object.keys(App.scales.done()).length >= App.scales.LESSONS.length],
  ['fret10', 'מכיר את הצוואר', '10 מתוך 10 ב"איפה התו"', 'target', () => Object.values(fretBest()).some(b => b.ok >= 10)],
  ['fretPro', 'מומחה צוואר', '10 מתוך 10 בשלב האחרון', 'target', () => (fretBest()[App.fret.LEVELS.length - 1] || {}).ok >= 10],
  ['pick1', 'אצבעות קלות', 'כוכב ראשון בפריטה באצבעות', 'hand', () => App.pick.total() >= 1],
  ['pick8', 'אמן הפריטה', 'כוכב בכל דפוסי הפריטה באצבעות', 'hand', () => App.pick.PATTERNS.every(p => App.pick.stars(p) > 0)],
  ['prog', 'מלחין', 'ניגנת מהלך בבונה המהלכים', 'list', () => ev('prog') > 0],
  ['rev10', 'זיכרון טוב', '10 חזרות חכמות', 'repeat', () => ev('review') >= 10],
  ['finder', 'בלש אקורדים', 'זיהית אקורד ב"מה האקורד?"', 'search', () => ev('finder') > 0],
  ['rec', 'על הקלטת', 'הקלטה ראשונה', 'rec', () => ev('rec') > 0],
  ['newStr', 'מיתרים חדשים', 'ייצבת סט מיתרים חדש', 'tuner', () => ev('newStrings') > 0],
  ['rev50', 'זיכרון של פיל', '50 חזרות חכמות', 'repeat', () => ev('review') >= 50],
];
let got = store.get('ach', {});
let queue = [], showing = false;
function check() {
  let fresh = [];
  ACH.forEach(([id, t, , , test]) => { if (!got[id]) { let ok = false; try { ok = test(); } catch (e) {} if (ok) { got[id] = Date.now(); fresh.push(t); } } });
  if (!fresh.length) return;
  store.set('ach', got);
  queue.push(...fresh); next();
}
function next() {
  if (showing || !queue.length) return;
  showing = true; toast('הישג חדש: ' + queue.shift(), 2600);
  if (S.tunedSound) { Audio.beep(1046, .1, .08); Audio.beep(1568, .18, .08, .12); }
  setTimeout(() => { showing = false; next(); }, 2800);
}

// ---------- מסך ----------
const FLAME = '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/></svg>';
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-stats';
sec.innerHTML = `
  <header class="bar"><button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button><h1>התקדמות</h1><span class="cb plain"></span></header>
  <div class="st-top" id="stTop"></div>
  <h4 class="gh">דקות תרגול בשבועיים האחרונים</h4>
  <div class="bars" id="stBars"></div>
  <h4 class="gh">שיאים</h4>
  <div class="recs" id="stRecs"></div>
  <h4 class="gh" id="stAchH">הישגים</h4>
  <div class="ach" id="stAch"></div>`;
$('#mini').before(sec);
App.screens.push('stats');
const fmt = s => s >= 3600 ? (s / 3600).toFixed(1) + ' שע׳' : Math.round(s / 60) + ' דק׳';
function render() {
  const L = P().log(), now = new Date(), dk = P().dayKey;
  const days = Array.from({ length: 14 }, (_, j) => { const d = new Date(now); d.setDate(now.getDate() - 13 + j); return { d, k: dk(d), m: Math.round((L[dk(d)] || 0) / 60) }; });
  const week = days.slice(7).reduce((a, x) => a + x.m, 0), max = Math.max(S.goal, ...days.map(x => x.m));
  $('#stTop').innerHTML = `<span><b class="lat">${P().streak()}</b>רצף ימים</span><span><b class="lat">${bestStreak()}</b>הרצף הארוך</span><span><b class="lat">${week}</b>דקות השבוע</span><span><b>${fmt(total())}</b>סך הכול</span>`;
  $('#stBars').innerHTML = days.map((x, j) => `<span class="bc${j === 13 ? ' now' : ''}"><i style="height:${x.m / max * 100}%"${x.m >= S.goal ? ' class="ok"' : ''}></i><small>${'אבגדהוש'[x.d.getDay()]}</small></span>`).join('');
  const sc = App.scales, st = strumStars();
  const recs = [
    ['chord', 'קורס אקורדים', C().pct() + '%'],
    ['metro', 'כוכבים בפריטה', st.reduce((a, b) => a + b, 0) + '/' + st.length * 3],
    ['target', 'דיוק בקצב', rhBest() ? rhBest() + '%' : '-'],
    ['swap', 'מעברים בדקה', S.swBest || '-'],
    ['wave', 'סולמות', Object.keys(sc.done()).length + '/' + sc.LESSONS.length],
    ['target', 'איפה התו', Object.values(fretBest()).length ? Math.max(...Object.values(fretBest()).map(b => b.ok)) + '/10' : '-'],
  ];
  $('#stRecs').innerHTML = recs.map(([i, t, v]) => `<div class="rec">${ico(i)}<span>${t}</span><b class="lat">${v}</b></div>`).join('');
  const n = Object.keys(got).length;
  $('#stAchH').textContent = 'הישגים · ' + n + ' מתוך ' + ACH.length;
  $('#stAch').innerHTML = ACH.map(([id, t, d, i]) => `<div class="badge${got[id] ? ' on' : ''}"><span class="bi">${i === 'flame' ? FLAME : ico(i)}</span><b>${t}</b><small>${got[id] ? new Date(got[id]).toLocaleDateString('he-IL') : d}</small></div>`).join('');
}
App.hooks.show.push(id => { check(); if (id === 'stats') render(); });
App.hooks.practice.push(() => setTimeout(check, 300));
App.hooks.start.push(() => setTimeout(check, 1500));
App.stats = { check, bestStreak };
}
