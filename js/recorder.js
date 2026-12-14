// ההקלטות שלי: מקליטים את הנגינה ושומרים רק במכשיר (IndexedDB)
'use strict';
{
const { $, $$, ico, setIco, store, S, toast } = App;

// ---------- אחסון ----------
let dbp = null;
function db() {
  return dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open('gt-rec', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('recs', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => { const t = d.transaction('recs', mode), s = t.objectStore('recs'); const q = fn(s); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); });
}
const all = () => tx('readonly', s => s.getAll());
const put = r => tx('readwrite', s => s.put(r));
const del = id => tx('readwrite', s => s.delete(id));

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-rec';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>ההקלטות שלי</h1>
    <span class="cb plain"></span>
  </header>
  <div class="rc-hero">
    <div class="rc-time lat" id="rcTime">0:00</div>
    <div class="rc-lv" id="rcLv">${'<i></i>'.repeat(24)}</div>
    <button class="rc-btn" id="rcBtn" aria-label="הקלטה"><span></span></button>
    <p id="rcHint">לוחצים על הכפתור ומנגנים. ההקלטה נשמרת רק במכשיר הזה.</p>
  </div>
  <div class="chips sub"><button class="chip" id="rcMetro">עם מטרונום</button></div>
  <h4 class="gh" id="rcListH">הקלטות</h4>
  <div class="rc-list" id="rcList"></div>`;
$('#mini').before(sec);
App.screens.push('rec');

const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const when = t => { const d = new Date(t); return d.toLocaleDateString('he-IL', { day: 'numeric', month: 'long' }) + ' · ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }); };

let recs = [];
async function renderList() {
  try { recs = (await all()).sort((a, b) => b.t - a.t); } catch (e) { recs = []; }
  $('#rcListH').hidden = !recs.length;
  $('#rcList').innerHTML = recs.length ? recs.map(r => `<div class="rc-it" data-id="${r.id}">
      <button class="cb sm rc-p" aria-label="נגינה">${ico(playing === r.id ? 'pause' : 'play')}</button>
      <div class="tx"><b>${r.name}</b><span>${when(r.t)} · <bdi class="lat">${fmt(r.dur)}</bdi></span><div class="rc-bar"><i style="width:${playing === r.id ? 100 * prog : 0}%"></i></div></div>
      <button class="cb sm rc-s" aria-label="שיתוף">${ico('share')}</button>
      <button class="cb sm rc-n" aria-label="שינוי שם">${ico('sliders')}</button>
      <button class="cb sm rc-x" aria-label="מחיקה">${ico('close')}</button></div>`).join('')
    : '<p class="rc-empty">עוד אין הקלטות. כדאי להקליט שיר פעם בשבוע ולשמוע את ההתקדמות.</p>';
}

// ---------- הקלטה ----------
let mr = null, stream = null, chunks = [], t0 = 0, tick = null, an = null, src = null, metro = store.get('recMetro', false);
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
async function start() {
  if (!window.MediaRecorder) { toast('המכשיר לא תומך בהקלטה'); return; }
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
  catch (e) { toast('צריך לאשר גישה למיקרופון'); return; }
  const type = TYPES.find(t => MediaRecorder.isTypeSupported(t)) || '';
  mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  mr.onstop = finish;
  mr.start(500); t0 = performance.now();
  const c = Audio.context(); src = c.createMediaStreamSource(stream); an = c.createAnalyser(); an.fftSize = 512; src.connect(an);
  tick = setInterval(meter, 80);
  $('#rcBtn').classList.add('on'); $('#rcHint').textContent = 'מקליט… לוחצים שוב כדי לעצור';
  if (metro && App.metroToggle && !App.metroOn()) App.metroToggle(true);
}
function meter() {
  const s = (performance.now() - t0) / 1000;
  $('#rcTime').textContent = fmt(s);
  const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d);
  let e = 0; for (const v of d) e += v * v; const lv = Math.min(1, Math.sqrt(e / d.length) * 6);
  const bars = $$('#rcLv i'); bars.forEach((b, i) => b.style.height = (i === bars.length - 1 ? 4 + lv * 36 : parseFloat(bars[i + 1].style.height || 4)) + 'px');
  if (s > 600) stop();
}
function stop() {
  if (!mr) return;
  clearInterval(tick); mr.stop(); stream.getTracks().forEach(t => t.stop());
  try { src.disconnect(); } catch (e) {}
  $('#rcBtn').classList.remove('on'); $('#rcHint').textContent = 'לוחצים על הכפתור ומנגנים. ההקלטה נשמרת רק במכשיר הזה.';
  if (App.metroOn && App.metroOn()) App.metroToggle(false);
}
async function finish() {
  const dur = (performance.now() - t0) / 1000; mr = null;
  $$('#rcLv i').forEach(b => b.style.height = '4px'); $('#rcTime').textContent = '0:00';
  if (dur < 1) { toast('ההקלטה קצרה מדי'); return; }
  const blob = new Blob(chunks, { type: chunks[0] && chunks[0].type || 'audio/webm' });
  const n = (store.get('recN', 0) || 0) + 1; store.set('recN', n);
  try { await put({ id: 'r' + Date.now(), t: Date.now(), dur, name: 'הקלטה ' + n, blob }); toast('ההקלטה נשמרה'); App.emit('rec'); }
  catch (e) { toast('לא הצלחתי לשמור. אולי אין מקום פנוי'); }
  renderList();
}
$('#rcBtn').onclick = () => mr ? stop() : start();
$('#rcMetro').classList.toggle('on', metro);
$('#rcMetro').onclick = () => { metro = !metro; store.set('recMetro', metro); $('#rcMetro').classList.toggle('on', metro); };

// ---------- השמעה ----------
let el = null, playing = null, prog = 0, url = null;
function stopPlay() { if (el) { el.pause(); el = null; } if (url) URL.revokeObjectURL(url); url = null; playing = null; prog = 0; }
$('#rcList').onclick = async e => {
  const it = e.target.closest('.rc-it'); if (!it) return;
  const r = recs.find(x => x.id === it.dataset.id); if (!r) return;
  if (e.target.closest('.rc-p')) {
    if (playing === r.id) { stopPlay(); renderList(); return; }
    stopPlay(); url = URL.createObjectURL(r.blob);
    const a = el = document.createElement('audio'); a.src = url; playing = r.id;
    a.ontimeupdate = () => { if (el !== a) return; prog = a.currentTime / r.dur; const b = $(`.rc-it[data-id="${r.id}"] .rc-bar i`); if (b) b.style.width = Math.min(100, prog * 100) + '%'; };
    a.onended = () => { if (el === a) { stopPlay(); renderList(); } };
    a.play().catch(() => toast('לא הצלחתי לנגן את ההקלטה'));
    renderList();
  } else if (e.target.closest('.rc-x')) {
    if (it.dataset.sure !== '1') { it.dataset.sure = '1'; toast('לחצו שוב כדי למחוק'); setTimeout(() => delete it.dataset.sure, 1500); return; }
    if (playing === r.id) stopPlay();
    await del(r.id); renderList();
  } else if (e.target.closest('.rc-s')) {
    const ext = /mp4/.test(r.blob.type) ? 'm4a' : /ogg/.test(r.blob.type) ? 'ogg' : 'webm';
    const safe = r.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'הקלטה';
    try { await App.files.shareFile(safe + '.' + ext, r.blob, r.name); } catch (err) { toast('לא הצלחתי לשתף את ההקלטה'); }
  } else if (e.target.closest('.rc-n')) {
    const nm = prompt('שם להקלטה', r.name);
    if (nm && nm.trim()) { r.name = nm.trim().slice(0, 40); await put(r); renderList(); }
  }
};

App.hooks.show.push(id => { if (id === 'rec') renderList(); else { if (mr) stop(); if (playing) stopPlay(); } });
App.rec = { all };
}
