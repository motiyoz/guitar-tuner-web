// חזרה חכמה: כל אקורד ומעבר שנלמדו חוזרים במרווחים הולכים וגדלים
'use strict';
{
const { $, $$, ico, setIco, store, S, toast, keyName, parseKey, diagram, chordMatch } = App;
const C = () => App.course;
const IV = [1, 2, 4, 7, 14, 30, 60];
const DAY = 864e5;
const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / DAY); };

let srs = store.get('srs', {});
const saveSrs = () => store.set('srs', srs);
function items() {
  const cd = store.get('course', {});
  return C().lessons.filter(l => C().isDone(l.id)).map(l => {
    if (!srs[l.id]) { const d = new Date(cd[l.id] || Date.now()); srs[l.id] = { b: 0, due: Math.floor((d - d.getTimezoneOffset() * 6e4) / DAY) + 1 }; }
    return { id: l.id, kind: l.kind, keys: l.kind === 'c' ? [l.key] : l.seq };
  });
}
const due = () => items().filter(x => srs[x.id].due <= today());

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-review';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>חזרה חכמה</h1>
    <span class="cb plain"></span>
  </header>
  <div class="rv-top" id="rvTop"></div>
  <div class="rv-card" id="rvCard">
    <small id="rvKind"></small>
    <div class="rv-name lat" id="rvName"></div>
    <div class="rv-seq" id="rvSeq"></div>
    <div class="rv-dg" id="rvDg" hidden></div>
    <button class="chip" id="rvShow">הצג תרשים</button>
  </div>
  <div class="prog"><div class="track"><i id="rvMeter"></i></div></div>
  <p class="rv-hint" id="rvHint"></p>
  <div class="ctl">
    <button class="cb" id="rvHear" aria-label="השמעה">${ico('vol')}</button>
    <button class="cb" id="rvNo" aria-label="עוד לא">${ico('close')}</button>
    <button class="play" id="rvMic" aria-label="מיקרופון">${ico('mic')}</button>
    <button class="cb" id="rvYes" aria-label="הצלחתי">${ico('check')}</button>
    <span class="cb plain"></span>
  </div>
  <p class="rv-note">כל אקורד שמצליחים לנגן מהזיכרון חוזר בעוד יותר ימים: 1, 2, 4, 7, 14, 30. אקורד ששכחתם חוזר כבר מחר.</p>
  <h4 class="gh">מה בזיכרון</h4>
  <div class="rv-boxes" id="rvBoxes"></div>`;
$('#mini').before(sec);
App.screens.push('review');

let queue = [], cur = null, peek = false, on = false, hold = 0, step = 0, last = 0, doneToday = 0;
function start() {
  queue = due().sort((a, b) => srs[a.id].b - srs[b.id].b); doneToday = 0;
  nextCard();
}
function nextCard() {
  cur = queue.shift() || null; peek = false; hold = 0; step = 0;
  render();
}
function render() {
  const all = items(), d = all.filter(x => srs[x.id].due <= today()).length;
  $('#rvTop').innerHTML = `<div><b class="lat">${cur ? queue.length + 1 : 0}</b><small>נשארו היום</small></div><div><b class="lat">${doneToday}</b><small>חזרתם עכשיו</small></div><div><b class="lat">${all.length}</b><small>בזיכרון</small></div>`;
  const has = !!cur;
  $('#rvCard').classList.toggle('empty', !has);
  $$('#rvMic, #rvYes, #rvNo, #rvHear').forEach(b => b.disabled = !has);
  if (!has) {
    stopMic();
    $('#rvKind').textContent = '';
    $('#rvName').textContent = all.length ? '✓' : '';
    $('#rvSeq').innerHTML = all.length ? '<p>אין חזרות להיום. נתראה מחר!</p>' : '<p>עוד אין מה לחזור. מסיימים שיעור בקורס האקורדים והוא יופיע כאן מחר.</p>';
    $('#rvDg').hidden = true; $('#rvShow').hidden = true;
    $('#rvHint').textContent = '';
  } else {
    const k = cur.keys[step % cur.keys.length];
    $('#rvKind').textContent = cur.kind === 'c' ? 'נגנו את האקורד מהזיכרון' : 'נגנו את המעבר לפי הסדר';
    $('#rvName').textContent = keyName(k);
    $('#rvSeq').innerHTML = cur.kind === 'c' ? '' : cur.keys.map((x, i) => `<span class="chip lat${i === step ? ' on' : i < step ? ' done' : ''}">${keyName(x)}</span>`).join('<i>→</i>');
    const v = C().voiceOf(k);
    $('#rvDg').innerHTML = v ? diagram(v, 120) : ''; $('#rvDg').hidden = !peek; $('#rvShow').hidden = peek;
    $('#rvHint').textContent = on ? 'מקשיב…' : 'לחצו על המיקרופון ונגנו, או סמנו בעצמכם';
  }
  const by = IV.map(() => 0); all.forEach(x => by[Math.min(srs[x.id].b, IV.length - 1)]++);
  $('#rvBoxes').innerHTML = IV.map((n, i) => `<div class="rv-box"><b class="lat">${by[i]}</b><small>${n === 1 ? 'כל יום' : 'כל ' + n + ' ימים'}</small></div>`).join('');
  $('#rvMeter').style.width = '0';
}
function grade(ok) {
  if (!cur) return;
  const r = srs[cur.id];
  if (ok) { r.b = peek ? Math.max(1, r.b) : Math.min(r.b + 1, IV.length - 1); r.due = today() + IV[r.b]; doneToday++; App.emit('review'); }
  else { r.b = 0; r.due = today() + 1; queue.push(cur); }
  saveSrs();
  if (ok && S.tunedSound) Audio.beep(1568, .15, .1);
  if (ok && !queue.length) toast('סיימתם את החזרה להיום. כל הכבוד!');
  nextCard();
}
function loop(ts) {
  if (!on || !cur) return;
  requestAnimationFrame(loop);
  if (ts - last < 60) return; last = ts;
  const r = Audio.chroma(); if (!r) return;
  const { root, type } = parseKey(cur.keys[step % cur.keys.length]);
  const m = r.rms > .008 ? chordMatch(r.c, root, type) : 0;
  hold = m > .55 ? hold + 1 : Math.max(Math.min(hold, 0), hold - 1);
  $('#rvMeter').style.width = Math.max(0, Math.min(100, hold / 7 * 100)) + '%';
  if (hold >= 7) {
    hold = -8; step++;
    if (step >= cur.keys.length) grade(true);
    else { if (S.tunedSound) Audio.beep(1318, .1, .08); render(); }
  }
}
function stopMic() { on = false; setIco($('#rvMic'), 'mic'); $('#rvMic').classList.remove('live'); }
$('#rvMic').onclick = async () => {
  if (on) { stopMic(); render(); return; }
  try { await Audio.startMic(); } catch (e) { toast('צריך לאשר גישה למיקרופון'); return; }
  on = true; setIco($('#rvMic'), 'pause'); $('#rvMic').classList.add('live'); render(); requestAnimationFrame(loop);
};
$('#rvYes').onclick = () => grade(true);
$('#rvNo').onclick = () => { if (cur) toast('האקורד יחזור בסוף הסבב ושוב מחר'); grade(false); };
$('#rvShow').onclick = () => { peek = true; render(); };
$('#rvHear').onclick = () => { if (!cur) return; cur.keys.forEach((k, i) => setTimeout(() => { const v = C().voiceOf(k); if (v) App.strum.hitV('D', 0, v); }, i * 900)); };

App.hooks.show.push(id => { if (id === 'review') start(); else if (on) stopMic(); });
App.hooks.home.push(() => { const h = $('#hReview'); if (h) { const n = due().length; h.textContent = n ? n + ' לחזרה היום' : items().length ? 'אין חזרות להיום' : 'אקורדים שלמדתם חוזרים בזמן הנכון'; } saveSrs(); });
App.review = { due, items, srs: () => srs };
}
