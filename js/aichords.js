// זיהוי אקורדים משיר: ניתוח קובץ שמע מהטלפון, או האזנה חיה, עם תצוגה מסונכרנת
'use strict';
{
const { $, $$, ico, setIco, store, S, toast, keyName, parseKey, diagram, pcName } = App;
const voice = k => App.course.voiceOf(k);
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

// ---------- אחסון השמע של שירים שנותחו ----------
let dbp = null;
function db() { return dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('gt-ai', 1); r.onupgradeneeded = () => r.result.createObjectStore('audio'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function idb(mode, fn) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('audio', mode); const q = fn(t.objectStore('audio')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); }

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-ai';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>זיהוי אקורדים</h1>
    <span class="cb plain"></span>
  </header>
  <div class="seg2" id="aiMode"><button class="on" data-m="file">משיר בטלפון</button><button data-m="live">האזנה חיה</button></div>

  <div id="aiFile">
    <div class="ai-intro" id="aiPick">
      <p>בוחרים קובץ שמע של שיר מהטלפון. מודל בינה מלאכותית מזהה את התווים, והאפליקציה מחשבת מהם את האקורדים. אחר כך השיר מתנגן והאקורדים מתחלפים בזמן אמת.</p>
      <button class="pill wide" id="aiChoose">בחירת שיר מהטלפון</button>
      <small>הקובץ נשאר במכשיר. שום דבר לא נשלח לאינטרנט.</small>
      <input type="file" id="aiIn" accept="audio/*" hidden>
    </div>
    <div class="ai-busy" id="aiBusy" hidden><b id="aiBusyTx">טוען את המודל…</b><div class="track"><i id="aiBusyBar"></i></div><small>אפשר להמשיך להשתמש בטלפון. שיר של 4 דקות לוקח בערך דקה עד שתיים.</small></div>
    <div id="aiRes" hidden>
      <div class="ai-now">
        <div class="ai-cur"><small id="aiKey"></small><b class="lat" id="aiCur">–</b><div id="aiDg"></div></div>
        <div class="ai-nx"><small>הבא <bdi class="lat" id="aiIn2"></bdi></small><b class="lat" id="aiNx">–</b><div id="aiDg2"></div></div>
      </div>
      <div class="ai-tl" id="aiTl"></div>
      <div class="ai-player">
        <button class="play" id="aiPlay" aria-label="נגינה">${ico('play')}</button>
        <div class="ai-seek"><input type="range" id="aiSeek" min="0" max="1000" value="0"><div class="ai-times lat"><span id="aiT">0:00</span><span id="aiD">0:00</span></div></div>
      </div>
      <div class="chips sub">
        <button class="chip" id="aiEdit">תיקון אקורדים</button>
        <button class="chip" id="aiSave">שמירה לספר השירים</button>
        <button class="chip" id="aiOther">שיר אחר</button>
      </div>
      <p class="ai-note" id="aiNote">הזיהוי משוער. אם אקורד נשמע לא נכון, לוחצים "תיקון אקורדים" ואז על האקורד.</p>
    </div>
  </div>

  <div id="aiLive" hidden>
    <div class="ai-now">
      <div class="ai-cur big"><small id="aiLKey">מקשיבים לשיר שמתנגן בחדר</small><b class="lat" id="aiLCur">–</b><div id="aiLDg"></div></div>
    </div>
    <div class="ai-hist" id="aiHist"></div>
    <div class="ctl">
      <span class="cb plain"></span><span class="cb plain"></span>
      <button class="play" id="aiMic" aria-label="האזנה">${ico('mic')}</button>
      <button class="cb" id="aiLSave" aria-label="שמירה כטיוטה">${ico('book')}</button>
      <span class="cb plain"></span>
    </div>
    <p class="ai-note">משמיעים את השיר מרמקול ליד הטלפון, בחדר שקט. יש עיכוב של שנייה־שתיים. לדיוק הכי טוב עדיף לנתח קובץ מהטלפון.</p>
  </div>`;
$('#mini').before(sec);
App.screens.push('ai');

// ---------- ניתוח קובץ ----------
let res = null, blob = null, el = null, url = null, raf = 0, editing = false, songId = null;
function busy(on, tx, p) {
  $('#aiPick').hidden = on || !!res; $('#aiBusy').hidden = !on; $('#aiRes').hidden = on || !res;
  if (tx) $('#aiBusyTx').textContent = tx;
  if (p != null) $('#aiBusyBar').style.width = Math.round(p * 100) + '%';
}
async function analyze(file) {
  stopPlay(); res = null; songId = null; blob = file;
  busy(true, 'טוען את המודל…', 0);
  try {
    const ab = await file.arrayBuffer();
    const buf = await Audio.context().decodeAudioData(ab.slice(0));
    if (buf.duration > 900) { toast('השיר ארוך מדי. עד 15 דקות'); busy(false); return; }
    await ChordAI.load();
    busy(true, 'מזהה את התווים…', 0);
    const r = await ChordAI.analyzeBuffer(buf, p => busy(true, 'מזהה את התווים… ' + Math.round(p * 100) + '%', p));
    res = Object.assign(r, { dur: buf.duration, name: file.name.replace(/\.[^.]+$/, '') });
    App.emit('aiChords');
    setup(); busy(false);
  } catch (e) {
    busy(false); res = null; $('#aiPick').hidden = false;
    toast(/load/.test(e && e.message) ? 'לא הצלחתי לטעון את המודל' : 'לא הצלחתי לקרוא את הקובץ. נסו קובץ MP3 או M4A', 3200);
  }
}
function setup() {
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob);
  el = document.createElement('audio'); el.src = url; el.preload = 'auto';
  el.onplay = () => { setIco($('#aiPlay'), 'pause'); $('#aiPlay').classList.add('live'); loop(); };
  el.onpause = el.onended = () => { setIco($('#aiPlay'), 'play'); $('#aiPlay').classList.remove('live'); cancelAnimationFrame(raf); };
  $('#aiD').textContent = fmt(res.dur);
  const k = res.key;
  $('#aiKey').textContent = k ? 'סולם ' + pcName(k.root) + (k.mode === 'min' ? ' מינור' : ' מז׳ור') : '';
  renderTl(); show(0);
  $('#aiRes').hidden = false; $('#aiPick').hidden = true;
}
function segAt(t) { let i = -1; res.segs.forEach((s, j) => { if (s.t <= t + .05) i = j; }); return i; }
let lastI = -2;
function show(t) {
  const i = segAt(t);
  $('#aiT').textContent = fmt(t);
  if (!editing) $('#aiSeek').value = Math.round(t / res.dur * 1000);
  if (i === lastI) { const n = res.segs[i + 1]; $('#aiIn2').textContent = n ? Math.max(0, n.t - t).toFixed(1) + '״' : ''; return; }
  lastI = i;
  const s = res.segs[i], n = res.segs.slice(i + 1).find(x => x.key);
  $('#aiCur').textContent = s && s.key ? keyName(s.key) : '–';
  const v = s && s.key && voice(s.key); $('#aiDg').innerHTML = v ? diagram(v, 104) : '';
  $('#aiNx').textContent = n ? keyName(n.key) : '–';
  const v2 = n && voice(n.key); $('#aiDg2').innerHTML = v2 ? diagram(v2, 72) : '';
  $$('#aiTl .ai-b').forEach(b => b.classList.toggle('now', +b.dataset.i === i));
  const cur = $('#aiTl .ai-b.now'); if (cur) { const tl = $('#aiTl'); tl.scrollTo({ left: cur.offsetLeft - tl.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' }); }
}
function renderTl() {
  $('#aiTl').innerHTML = res.segs.map((s, i) => `<button class="ai-b${s.key ? '' : ' n'}" data-i="${i}" style="--w:${Math.max(44, s.d * 22)}px"><b class="lat">${s.key ? keyName(s.key) : '·'}</b><small class="lat">${fmt(s.t)}</small></button>`).join('');
  lastI = -2;
}
function loop() { if (!el || el.paused) return; show(el.currentTime); raf = requestAnimationFrame(loop); }
function stopPlay() { if (el) el.pause(); }
$('#aiChoose').onclick = () => { $('#aiIn').value = ''; $('#aiIn').click(); };
$('#aiIn').onchange = e => { const f = e.target.files[0]; if (f) analyze(f); };
$('#aiPlay').onclick = () => { if (!el) return; if (App.metroOn && App.metroOn()) App.metroToggle(false); el.paused ? el.play().catch(() => toast('לא הצלחתי לנגן את הקובץ')) : el.pause(); };
$('#aiSeek').oninput = e => { if (!el) return; el.currentTime = e.target.value / 1000 * res.dur; show(el.currentTime); };
$('#aiTl').onclick = e => {
  const b = e.target.closest('.ai-b'); if (!b) return;
  const i = +b.dataset.i, s = res.segs[i];
  if (editing) return fix(i);
  if (el) { el.currentTime = s.t; show(s.t); }
};
$('#aiEdit').onclick = () => { editing = !editing; $('#aiEdit').classList.toggle('on', editing); $('#aiTl').classList.toggle('edit', editing); $('#aiNote').textContent = editing ? 'לוחצים על אקורד בפס כדי להחליף אותו. לחיצה נוספת על "תיקון אקורדים" מסיימת.' : 'הזיהוי משוער. אם אקורד נשמע לא נכון, לוחצים "תיקון אקורדים" ואז על האקורד.'; };
function fix(i) {
  const s = res.segs[i], k = res.key;
  const scale = k ? k.scale : [0, 2, 4, 5, 7, 9, 11];
  const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const opts = [];
  scale.slice(0, 7).forEach(r => ['maj', 'min', '7'].forEach(t => opts.push(NAMES[r] + ':' + t)));
  NAMES.forEach(r => ['maj', 'min'].forEach(t => { const x = r + ':' + t; if (!opts.includes(x)) opts.push(x); }));
  App.sheet('אקורד ב-' + fmt(s.t), body => {
    const w = document.createElement('div'); w.className = 'ai-pick';
    w.innerHTML = opts.map(x => `<button class="chip lat${x === s.key ? ' on' : ''}" data-k="${x}">${keyName(x)}</button>`).join('') + `<button class="chip" data-k="">ללא אקורד</button>`;
    w.onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      s.key = b.dataset.k || null;
      // מאחדים עם שכנים זהים
      res.segs = res.segs.reduce((a, x) => { const l = a[a.length - 1]; if (l && l.key === x.key) l.d = +(l.d + x.d).toFixed(2); else a.push(x); return a; }, []);
      App.closeSheet(); renderTl(); show(el ? el.currentTime : 0);
      if (songId) persist();
      const v = s.key && voice(s.key); if (v) App.playFrets(v.frets);
    };
    body.appendChild(w);
  });
}
// טקסט לספר השירים: ארבעה אקורדים בשורה, לפי הסדר
function sheetText(segs) {
  const ks = segs.filter(s => s.key && s.d >= .8).map(s => s.key);
  const seq = ks.filter((k, i) => k !== ks[i - 1]);
  const lines = []; for (let i = 0; i < seq.length; i += 4) lines.push(seq.slice(i, i + 4).map(k => { const [r, t] = k.split(':'); return '[' + r + (t === 'min' ? 'm' : t === 'maj' ? '' : t) + ']'; }).join('   '));
  return '{זוהה אוטומטית}\n' + lines.join('\n');
}
async function persist() {
  const list = App.songs.list(), song = list.find(x => x.id === songId); if (!song) return;
  song.ai = { segs: res.segs, key: res.key, dur: res.dur };
  store.set('songs', list);
}
$('#aiSave').onclick = async () => {
  if (!res) return;
  try {
    if (!songId) {
      songId = App.songs.add({ title: res.name || 'שיר שזוהה', by: 'זיהוי אקורדים', text: sheetText(res.segs) });
      await idb('readwrite', s => s.put(blob, songId));
    } else {
      const song = App.songs.list().find(x => x.id === songId); if (song) song.text = sheetText(res.segs);
    }
    await persist(); App.emit('aiSave');
    toast('נשמר בספר השירים, עם השמע לנגינה מסונכרנת');
  } catch (e) { toast('לא הצלחתי לשמור. אולי אין מקום פנוי'); }
};
$('#aiOther').onclick = () => { stopPlay(); res = null; songId = null; $('#aiRes').hidden = true; $('#aiPick').hidden = false; $('#aiChoose').click(); };

// פתיחה מתוך שיר שנשמר
async function openSong(id) {
  const song = App.songs.list().find(x => x.id === id); if (!song || !song.ai) return false;
  const b = await idb('readonly', s => s.get(id)).catch(() => null);
  if (!b) { toast('השמע של השיר לא נמצא במכשיר הזה'); return false; }
  stopPlay(); blob = b; songId = id;
  res = { segs: song.ai.segs.map(s => Object.assign({}, s)), key: song.ai.key, dur: song.ai.dur, name: song.title };
  mode('file'); App.show('ai'); setup(); return true;
}

// ---------- האזנה חיה ----------
let stopLive = null, hist = [], lastKey = null;
function mode(m) {
  $$('#aiMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  $('#aiFile').hidden = m !== 'file'; $('#aiLive').hidden = m !== 'live';
  if (m !== 'live') liveStop(); else stopPlay();
}
$('#aiMode').onclick = e => { const b = e.target.closest('[data-m]'); if (b) mode(b.dataset.m); };
function renderHist() { $('#aiHist').innerHTML = hist.slice(-16).map(k => `<span class="chip lat">${keyName(k)}</span>`).join(''); const h = $('#aiHist'); h.scrollLeft = -h.scrollWidth; }
function liveStop() { if (stopLive) { stopLive(); stopLive = null; } setIco($('#aiMic'), 'mic'); $('#aiMic').classList.remove('live'); }
$('#aiMic').onclick = async () => {
  if (stopLive) { liveStop(); $('#aiLKey').textContent = 'עצרתם. לחצו שוב כדי להמשיך'; return; }
  setIco($('#aiMic'), 'pause'); $('#aiMic').classList.add('live');
  $('#aiLKey').textContent = 'טוען את המודל…';
  let bp; try { bp = await ChordAI.load(); } catch (e) { liveStop(); toast('לא הצלחתי לטעון את המודל'); return; }
  if (!$('#aiMic').classList.contains('live')) return;
  if (Audio.micOn()) Audio.stopMic();
  $('#aiLKey').textContent = 'מקשיב…';
  stopLive = ChordAI.live(bp, r => {
    if (r.error) { liveStop(); toast('צריך לאשר גישה למיקרופון'); return; }
    if (r.quiet) { $('#aiLKey').textContent = 'שקט… משמיעים את השיר'; return; }
    const k = r.songKey;
    $('#aiLKey').textContent = k ? 'סולם משוער: ' + pcName(k.root) + (k.mode === 'min' ? ' מינור' : ' מז׳ור') : 'מקשיב…';
    if (!r.key || r.key === lastKey) return;
    lastKey = r.key; hist.push(r.key); renderHist();
    $('#aiLCur').textContent = keyName(r.key);
    const v = voice(r.key); $('#aiLDg').innerHTML = v ? diagram(v, 120) : '';
    App.emit('aiLive');
  });
};
$('#aiLSave').onclick = () => {
  if (hist.length < 2) { toast('עוד לא זוהו מספיק אקורדים'); return; }
  const id = App.songs.add({ title: 'טיוטה מהאזנה', by: 'זיהוי אקורדים', text: sheetText(hist.map(k => ({ key: k, d: 1 }))) });
  liveStop(); App.songs.open(id); toast('נשמר כטיוטה בספר השירים');
};

App.hooks.show.push(id => { if (id !== 'ai') { stopPlay(); liveStop(); } });
App.ai = { openSong, analyze };
}
