// ספר שירים אישי ומחשבון קאפו
'use strict';
{
const { $, $$, ico, setIco, store, S, save, toast, pcName, diagram, strum, typeOf } = App;

// ---------- אקורדים בטקסט ----------
const SUF = { '': 'maj', m: 'min', '7': '7', m7: 'm7', maj7: 'maj7', sus2: 'sus2', sus4: 'sus4', dim: 'dim', aug: 'aug', '6': '6', add9: 'add9', '9': '9', min: 'min', M7: 'maj7', sus: 'sus4' };
const CH_RE = /^([A-G])([#b♯♭]?)(maj7|M7|m7|min|m|7|sus2|sus4|sus|dim|aug|6|add9|9)?(?:\/([A-G])([#b♯♭]?))?$/;
const pcOf = (l, acc) => (NOTE_NAMES.indexOf(l) + (acc === '#' || acc === '♯' ? 1 : acc === 'b' || acc === '♭' ? -1 : 0) + 12) % 12;
function parseChord(tok) {
  const m = CH_RE.exec(tok.trim()); if (!m) return null;
  return { root: pcOf(m[1], m[2]), type: SUF[m[3] || ''], bass: m[4] ? pcOf(m[4], m[5]) : null, flat: m[2] === 'b' || m[2] === '♭' };
}
let flatPref = false;
const nm = pc => { if (!flatPref || S.notation === 'solfege') return pcName(pc); const n = NOTE_NAMES_FLAT[((pc % 12) + 12) % 12]; return n.replace(/^([A-G])b$/, '$1♭'); };
const chName = (c, sh) => nm(c.root + sh) + typeOf(c.type).sym + (c.bass != null ? '/' + nm(c.bass + sh) : '');
const setFlat = cs => { flatPref = S.flats || cs.some(c => c.flat); };
const isChordLine = l => { const t = l.trim().split(/\s+/).filter(x => !/^(\||-+|x\d|\(|\))$/i.test(x)); return t.length > 0 && t.every(x => parseChord(x)); };
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// שורת אקורדים מעל שורת מילים → סוגריים, לפי מיקום התו
function mergeAbove(chLine, lyr) {
  const out = [], re = /\S+/g; let m;
  while ((m = re.exec(chLine))) out.push([Math.min(m.index, lyr.length), m[0]]);
  let s = lyr;
  out.sort((a, b) => b[0] - a[0]).forEach(([i, c]) => {
    let j = i; while (j > 0 && s[j - 1] && s[j - 1] !== ' ') j--; // לתחילת המילה
    s = s.slice(0, j) + '[' + c + ']' + s.slice(j);
  });
  return s;
}
function normalize(text) {
  const L = text.replace(/\r/g, '').split('\n'), out = [];
  for (let i = 0; i < L.length; i++) {
    const a = L[i], b = L[i + 1];
    if (isChordLine(a) && b != null && b.trim() && !isChordLine(b) && !b.includes('[') && !/^\s*\{.*\}\s*$/.test(b)) { out.push(mergeAbove(a, b)); i++; }
    else out.push(a);
  }
  return out;
}
function chordsIn(text) {
  const set = new Map();
  normalize(text).forEach(l => {
    if (/^\s*\{.*\}\s*$/.test(l)) return;
    const toks = l.includes('[') ? [...l.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]) : isChordLine(l) ? l.trim().split(/\s+/) : [];
    toks.forEach(t => { const c = parseChord(t); if (c) set.set(chName(c, 0), c); });
  });
  return [...set.values()];
}

// ---------- קושי וקאפו ----------
function diff(root, type) {
  const v = chordVoicings(((root % 12) + 12) % 12, type)[0];
  if (!v) return 3;
  return v.label === 'פתוח' ? 1 : 3;
}
function capoRank(chords, tr) {
  return Array.from({ length: 8 }, (_, capo) => ({ capo, score: chords.reduce((a, c) => a + diff(c.root + tr - capo, c.type), 0) + capo * 0.05 }))
    .sort((a, b) => a.score - b.score);
}

// ---------- אחסון ----------
const SAMPLE = { id: 's1', title: 'ניגון לדוגמה', by: 'שיר לתרגול', tr: 0, capo: 0, text:
`{פתיחה}
Am Dm G C

{בית}
[Am]יה בה [Dm]בם, [G]יה בה בה [C]בם
[Am]יה בה [Dm]בם, [E]יה בה בה [Am]בם

{פזמון}
[F]אי יה [G]יה, [C]אי יה יה [Am]יה
[Dm]אי יה [E]יה, [Am]יה בה בם` };
let songs = store.get('songs', null);
if (!songs) { songs = [SAMPLE]; store.set('songs', songs); }
const saveSongs = () => store.set('songs', songs);
let cur = null, editId = null, editing = false;

// ---------- מסכים ----------
function screen(id, html) {
  const s = document.createElement('section'); s.className = 'screen'; s.id = 's-' + id; s.innerHTML = html;
  $('#mini').before(s); App.screens.push(id); return s;
}
screen('songs', `
  <header class="bar"><button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button><h1>ספר השירים</h1><button class="cb" id="sgNew" aria-label="שיר חדש">${ico('plus')}</button></header>
  <button class="it capo-it" data-go="capo"><span class="th g4">${ico('sliders')}</span><span class="tx"><b>מחשבון קאפו</b><span>איזה קאפו הופך שיר לקל לנגינה</span></span><span class="go">${ico('play')}</span></button>
  <div class="srch"><input id="sgFind" type="search" placeholder="חיפוש שיר" autocomplete="off"></div>
  <div class="list" id="sgList"></div>`);
const view = screen('song', `
  <header class="bar"><button class="cb" data-go="songs" aria-label="חזרה">${ico('back')}</button><h1 id="sgTitle"></h1><button class="cb" id="sgEdit" aria-label="עריכה">${ico('sliders')}</button></header>
  <div class="sg-tools">
    <div class="stepper"><button class="cb sm" id="trMinus" aria-label="סולם נמוך יותר">${ico('minus')}</button><span><small>סולם</small><b class="lat" id="trOut"></b></span><button class="cb sm" id="trPlus" aria-label="סולם גבוה יותר">${ico('plus')}</button></div>
    <div class="stepper"><button class="cb sm" id="cpMinus" aria-label="קאפו נמוך יותר">${ico('minus')}</button><span><small>קאפו</small><b class="lat" id="cpOut"></b></span><button class="cb sm" id="cpPlus" aria-label="קאפו גבוה יותר">${ico('plus')}</button></div>
  </div>
  <div class="chips sub" id="sgOpts"><button class="chip on" id="sgAi" hidden>נגינה עם השיר</button><button class="chip" id="cpBest">הצעת קאפו</button><button class="chip" id="fsMinus">א־</button><button class="chip" id="fsPlus">א+</button></div>
  <div class="sg-strip" id="sgStrip"></div>
  <div class="sg-body" id="sgBody"></div>
  <div class="sg-scroll"><button class="cb sm" id="spdMinus" aria-label="גלילה איטית">${ico('minus')}</button><button class="play sm" id="sgPlay" aria-label="גלילה אוטומטית">${ico('play')}</button><button class="cb sm" id="spdPlus" aria-label="גלילה מהירה">${ico('plus')}</button></div>`);
screen('songedit', `
  <header class="bar"><button class="cb" id="edBack" aria-label="ביטול">${ico('back')}</button><h1 id="edHead">שיר חדש</h1><button class="cb" id="edDel" aria-label="מחיקה">${ico('close')}</button></header>
  <div class="form">
    <input id="edTitle" placeholder="שם השיר" maxlength="80">
    <input id="edBy" placeholder="מבצע או מקור (לא חובה)" maxlength="80">
    <p class="xnote">כותבים אקורד בסוגריים מרובעים לפני המילה שבה מחליפים אותו, למשל <b class="lat">[G]</b>שלום. אפשר גם להדביק שורת אקורדים מעל שורת מילים, או לכתוב כותרת כמו <b>{פזמון}</b>.</p>
    <div class="chips sub" id="edChips"></div>
    <textarea id="edText" rows="14" placeholder="[Am]יה בה [Dm]בם..."></textarea>
    <button class="pill wide" id="edSave">שמירה</button>
  </div>`);
const capoScr = screen('capo', `
  <header class="bar"><button class="cb" data-go="songs" aria-label="חזרה">${ico('back')}</button><h1>מחשבון קאפו</h1><span class="cb plain"></span></header>
  <h4 class="gh">הסולם של השיר</h4>
  <div class="chips sub" id="kpRoot"></div>
  <div class="chips sub" id="kpQ"><button class="chip on" data-q="maj">מז׳ור</button><button class="chip" data-q="min">מינור</button></div>
  <div class="segs" id="kpRows"></div>
  <h4 class="gh">או: אקורדים של שיר</h4>
  <div class="form"><input id="kpIn" class="lat" dir="ltr" placeholder="F Bb C Dm" autocomplete="off"></div>
  <div class="segs" id="kpBest"></div>`);

// ---------- רשימה ----------
function keyOf(s) { const cs = chordsIn(s.text); setFlat(cs); const c = cs[0]; return c ? chName(c, s.tr || 0) : ''; }
function renderList() {
  const q = ($('#sgFind').value || '').trim();
  const L = songs.filter(s => !q || s.title.includes(q) || (s.by || '').includes(q));
  $('#sgList').innerHTML = L.length ? L.map(s => `<button class="it" data-id="${esc(s.id)}"><span class="th g3 lat">${esc(keyOf(s) || '♪')}</span><span class="tx"><b>${esc(s.title)}</b><span>${esc(s.by || '')}${s.by ? ' · ' : ''}${chordsIn(s.text).length} אקורדים${s.capo ? ' · קאפו ' + s.capo : ''}</span></span><span class="go">${ico('play')}</span></button>`).join('')
    : `<p class="empty">${q ? 'לא נמצא שיר כזה' : 'עדיין אין שירים. לחצו על + כדי להוסיף.'}</p>`;
}
$('#sgFind').oninput = renderList;
$('#sgList').onclick = e => { const b = e.target.closest('[data-id]'); if (b) openSong(b.dataset.id); };
$('#sgNew').onclick = () => openEdit(null);

// ---------- תצוגת שיר ----------
let fs = store.get('songFs', 18);
$('#sgAi').onclick = () => { if (App.ai) App.ai.openSong(cur.id); };
function openSong(id) { cur = songs.find(s => s.id === id); if (!cur) return; App.show('song'); renderSong();
  if (!store.get('pedalTip', false)) { store.set('pedalTip', true); setTimeout(() => toast('טיפ: אפשר לדפדף עם מקשי העוצמה או עם דוושת בלוטות׳', 3500), 800); } }
function renderSong() {
  const sh = (cur.tr || 0) - (cur.capo || 0);
  setFlat(chordsIn(cur.text));
  $('#sgTitle').textContent = cur.title;
  $('#sgAi').hidden = !cur.ai;
  const ch = chordsIn(cur.text);
  $('#trOut').textContent = ch[0] ? chName(ch[0], cur.tr || 0) : (cur.tr > 0 ? '+' : '') + (cur.tr || 0);
  $('#cpOut').textContent = cur.capo || 0;
  $('#sgStrip').innerHTML = ch.map(c => { const r = ((c.root + sh) % 12 + 12) % 12, v = chordVoicings(r, c.type)[0]; return `<button class="cc" data-r="${r}" data-t="${c.type}"><b class="lat">${esc(chName(c, sh))}</b>${v ? diagram(v, 64) : ''}</button>`; }).join('');
  const body = normalize(cur.text).map(l => {
    if (!l.trim()) return '<div class="sp"></div>';
    const h = /^\s*\{(.*)\}\s*$/.exec(l); if (h) return `<div class="sec-h">${esc(h[1])}</div>`;
    if (!l.includes('[') && isChordLine(l)) return `<div class="ch-row">${l.trim().split(/\s+/).map(t => { const c = parseChord(t); return `<b class="lat">${esc(c ? chName(c, sh) : t)}</b>`; }).join('')}</div>`;
    if (!l.includes('[')) return `<div class="ly">${esc(l)}</div>`;
    const parts = l.split(/\[([^\]]+)\]/);
    let s = parts[0] ? `<span class="sg"><b>&nbsp;</b><span>${esc(parts[0])}</span></span>` : '';
    for (let i = 1; i < parts.length; i += 2) {
      const c = parseChord(parts[i]);
      s += `<span class="sg"><b class="lat">${esc(c ? chName(c, sh) : parts[i])}</b><span>${esc(parts[i + 1] || '') || '&nbsp;'}</span></span>`;
    }
    return `<div class="ly">${s}</div>`;
  }).join('');
  $('#sgBody').innerHTML = body;
  $('#sgBody').style.fontSize = fs + 'px';
}
const setSong = (k, v) => { cur[k] = v; saveSongs(); renderSong(); };
$('#trMinus').onclick = () => setSong('tr', Math.max(-11, (cur.tr || 0) - 1));
$('#trPlus').onclick = () => setSong('tr', Math.min(11, (cur.tr || 0) + 1));
$('#cpMinus').onclick = () => setSong('capo', Math.max(0, (cur.capo || 0) - 1));
$('#cpPlus').onclick = () => setSong('capo', Math.min(9, (cur.capo || 0) + 1));
$('#cpBest').onclick = () => {
  const best = capoRank(chordsIn(cur.text), cur.tr || 0)[0];
  setSong('capo', best.capo);
  toast(best.capo ? 'קאפו בסריג ' + best.capo + ' · כך יש הכי מעט אקורדי ברה' : 'בלי קאפו זה כבר הכי נוח');
};
$('#fsMinus').onclick = () => { fs = Math.max(13, fs - 1); store.set('songFs', fs); $('#sgBody').style.fontSize = fs + 'px'; };
$('#fsPlus').onclick = () => { fs = Math.min(30, fs + 1); store.set('songFs', fs); $('#sgBody').style.fontSize = fs + 'px'; };
$('#sgStrip').onclick = e => { const b = e.target.closest('.cc'); if (b) { const v = chordVoicings(+b.dataset.r, b.dataset.t)[0]; if (v) strum(v.frets); } };
$('#sgEdit').onclick = () => openEdit(cur.id);

// גלילה אוטומטית
let scrolling = false, speed = store.get('songSpeed', 22), lastTs = 0, acc = 0;
function scrollLoop(ts) {
  if (!scrolling) return;
  if (lastTs) { acc += speed * (ts - lastTs) / 1000; const step = Math.floor(acc); if (step) { view.scrollTop += step; acc -= step; } }
  lastTs = ts;
  if (view.scrollTop + view.clientHeight >= view.scrollHeight - 2) return stopScroll();
  requestAnimationFrame(scrollLoop);
}
function stopScroll() { scrolling = false; setIco($('#sgPlay'), 'play'); $('#sgPlay').classList.remove('live'); }
$('#sgPlay').onclick = () => {
  if (scrolling) return stopScroll();
  scrolling = true; lastTs = 0; acc = 0; setIco($('#sgPlay'), 'pause'); $('#sgPlay').classList.add('live'); requestAnimationFrame(scrollLoop);
};
const setSpeed = d => { speed = Math.max(6, Math.min(80, speed + d)); store.set('songSpeed', speed); toast('מהירות גלילה ' + speed, 1000); };
$('#spdMinus').onclick = () => setSpeed(-4);
$('#spdPlus').onclick = () => setSpeed(4);

// ---------- עריכה ----------
const QUICK = ['G', 'C', 'D', 'Em', 'Am', 'E', 'A', 'Dm', 'F', 'B7', 'E7', 'G7'];
$('#edChips').innerHTML = QUICK.map(c => `<button class="chip lat" data-c="${c}">${c}</button>`).join('') + '<button class="chip" data-c="?">אחר…</button>';
function openEdit(id) {
  editId = id; const s = id ? songs.find(x => x.id === id) : null;
  $('#edHead').textContent = s ? 'עריכת שיר' : 'שיר חדש';
  $('#edTitle').value = s ? s.title : ''; $('#edBy').value = s ? s.by || '' : ''; $('#edText').value = s ? s.text : '';
  $('#edDel').hidden = !s;
  editing = true; App.show('songedit');
}
$('#edChips').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  let c = b.dataset.c;
  if (c === '?') { $('#edText').focus(); c = ''; }
  const t = $('#edText'), a = t.selectionStart ?? t.value.length;
  t.value = t.value.slice(0, a) + '[' + c + ']' + t.value.slice(t.selectionEnd ?? a);
  const pos = a + c.length + (c ? 2 : 1); t.focus(); t.setSelectionRange(pos, pos);
};
$('#edSave').onclick = () => {
  const title = $('#edTitle').value.trim(), text = $('#edText').value;
  if (!title) { toast('חסר שם לשיר'); $('#edTitle').focus(); return; }
  if (!text.trim()) { toast('השיר ריק'); return; }
  let s = editId && songs.find(x => x.id === editId);
  if (!s) { s = { id: 's' + Date.now().toString(36), tr: 0, capo: 0 }; songs.unshift(s); }
  Object.assign(s, { title, by: $('#edBy').value.trim(), text });
  saveSongs(); toast('השיר נשמר'); openSong(s.id);
};
$('#edBack').onclick = () => editId ? openSong(editId) : App.show('songs');
let delArm = 0;
$('#edDel').onclick = () => {
  if (Date.now() - delArm > 3000) { delArm = Date.now(); toast('לחצו שוב כדי למחוק את השיר'); return; }
  songs = songs.filter(x => x.id !== editId); saveSongs(); toast('השיר נמחק'); App.show('songs');
};

// ---------- מחשבון קאפו ----------
let kRoot = 7, kQ = 'maj';
const EASY = { maj: [0, 7, 2, 9, 4], min: [9, 4, 2] }; // C G D A E · Am Em Dm
function renderCapo() {
  $('#kpRoot').innerHTML = NOTE_NAMES.map((_, k) => `<button class="chip lat${k === kRoot ? ' on' : ''}" data-k="${k}">${pcName(k)}</button>`).join('');
  $$('#kpQ .chip').forEach(c => c.classList.toggle('on', c.dataset.q === kQ));
  const sym = kQ === 'min' ? 'm' : '';
  $('#kpRows').innerHTML = Array.from({ length: 10 }, (_, capo) => {
    const shape = ((kRoot - capo) % 12 + 12) % 12, easy = EASY[kQ].includes(shape);
    return `<div class="seg${easy ? ' easy' : ''}"><span class="seg-n lat">${capo}</span><span class="tx"><b>${capo ? 'קאפו בסריג ' + capo : 'בלי קאפו'}</b><span>מנגנים בצורות של <b class="lat">${pcName(shape)}${sym}</b></span></span><span class="seg-m">${easy ? ico('check') : ''}</span></div>`;
  }).join('');
  bestFor();
}
function bestFor() {
  const toks = ($('#kpIn').value || '').trim().split(/[\s,]+/).filter(Boolean), ch = toks.map(parseChord).filter(Boolean);
  setFlat(ch);
  if (!ch.length) { $('#kpBest').innerHTML = toks.length ? '<p class="empty">לא זיהיתי את האקורדים</p>' : ''; return; }
  $('#kpBest').innerHTML = capoRank(ch, 0).slice(0, 3).map((r, j) => `<div class="seg${j === 0 ? ' easy' : ''}"><span class="seg-n lat">${r.capo}</span><span class="tx"><b>${r.capo ? 'קאפו בסריג ' + r.capo : 'בלי קאפו'}${j === 0 ? ' · הכי נוח' : ''}</b><span class="lat sg-conv">${ch.map(c => chName(c, -r.capo)).join('  ')}</span></span></div>`).join('');
}
$('#kpRoot').onclick = e => { const b = e.target.closest('.chip'); if (b) { kRoot = +b.dataset.k; renderCapo(); } };
$('#kpQ').onclick = e => { const b = e.target.closest('.chip'); if (b) { kQ = b.dataset.q; renderCapo(); } };
$('#kpIn').oninput = bestFor;

// מעבר עמוד: דוושת בלוטות' (שולחת מקשי עמוד או חצים), מקלדת, או מקשי עוצמת השמע באפליקציה
function page(dir) {
  if (App.current !== 'song') return;
  if (scrolling) stopScroll();
  view.scrollBy({ top: dir * Math.round(view.clientHeight * .8), behavior: 'smooth' });
}
document.addEventListener('keydown', e => {
  if (App.current !== 'song' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
  const k = e.key;
  if (['PageDown', 'ArrowDown', 'ArrowLeft', ' ', 'Enter'].includes(k)) { e.preventDefault(); page(1); }
  else if (['PageUp', 'ArrowUp', 'ArrowRight'].includes(k)) { e.preventDefault(); page(-1); }
});
window.addEventListener('volumekey', e => page(e.dir === 'up' ? -1 : 1));
function volKeys(on) {
  if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) Capacitor.nativePromise('VolumeKeys', 'enable', { on }).catch(() => {});
}
App.hooks.show.push(id => {
  volKeys(id === 'song' && S.volPage !== false);
  if (id !== 'songedit') editing = false;
  if (id !== 'song' && scrolling) stopScroll();
  if (id === 'songs') renderList();
  if (id === 'capo') renderCapo();
});
App.hooks.guard.push(id => (id === 'song' && !cur) || (id === 'songedit' && !editing) ? 'songs' : id);
App.songs = { parseChord, chordsIn, capoRank, list: () => songs, add(s) { s.id = 's' + Date.now(); songs.unshift(Object.assign({ tr: 0, capo: 0 }, s)); saveSongs(); return s.id; }, open: openSong };
}
