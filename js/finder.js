// מה האקורד? לוחצים על הצוואר הווירטואלי, או מנגנים למיקרופון, ומקבלים את שם האקורד
'use strict';
{
const { $, $$, ico, setIco, store, S, toast, pcName, diagram, strum, chordMatch, typeOf } = App;

let fr = store.get('finder', [null, 3, 2, 0, 1, 0]);
const saveFr = () => store.set('finder', fr);

// ---------- זיהוי מתוך הסריגים ----------
function identify(frets) {
  const played = frets.map((f, s) => f === null ? null : STD_MIDI[s] + f).filter(m => m !== null);
  if (played.length < 2) return [];
  const pcs = [...new Set(played.map(m => m % 12))], bass = Math.min(...played) % 12;
  const out = [];
  for (let r = 0; r < 12; r++) for (const t of CHORD_TYPES) {
    const set = t.iv.map(i => (r + i) % 12);
    if (!pcs.every(p => set.includes(p))) continue;
    const miss = set.filter(p => !pcs.includes(p));
    const fifth = (r + 7) % 12;
    if (miss.length > 1 || (miss.length === 1 && miss[0] !== fifth) || !pcs.includes(r)) continue;
    if (pcs.length < 3 && t.iv.length > 2) continue;
    let sc = 10 - miss.length * 3 - (t.iv.length - 3) * .5 + (bass === r ? 3 : 0) - (['aug', 'dim', 'sus2', '6'].includes(t.id) ? .5 : 0);
    out.push({ r, t, sc, bass, miss: miss.length });
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, 4);
}
const nameOf = o => pcName(o.r) + o.t.sym + (o.bass !== o.r ? '/' + pcName(o.bass) : '');

// ---------- מסך ----------
const sec = document.createElement('section');
sec.className = 'screen'; sec.id = 's-find';
sec.innerHTML = `
  <header class="bar">
    <button class="cb" data-go="home" aria-label="חזרה">${ico('back')}</button>
    <h1>מה האקורד?</h1>
    <span class="cb plain"></span>
  </header>
  <div class="hero"><div class="hero-tx"><small class="fd-k" id="fdKind">לפי הצוואר</small><div class="nm lat" id="fdName">C</div><div class="sub" id="fdSub"></div></div><div class="hero-dg" id="fdDg"></div></div>
  <div class="chips sub" id="fdAlt"></div>
  <div class="neck-wrap" id="fdNeck"></div>
  <p class="fd-hint">לוחצים על הסריג שבו האצבע נמצאת בכל מיתר. לחיצה נוספת משתיקה את המיתר, ולחיצה ליד הראש משאירה אותו פתוח.</p>
  <div class="ctl">
    <span class="cb plain"></span>
    <button class="cb" id="fdClear" aria-label="ניקוי">${ico('close')}</button>
    <button class="play" id="fdPlay" aria-label="השמעה">${ico('play')}</button>
    <button class="cb" id="fdMic" aria-label="זיהוי מהמיקרופון">${ico('mic')}</button>
    <span class="cb plain"></span>
  </div>
  <p class="fd-hint" id="fdMicHint">אפשר גם לנגן אקורד, ללחוץ על המיקרופון ולשמוע מה ניגנתם.</p>`;
$('#mini').before(sec);
App.screens.push('find');

function fit() { const n = $('#fdName').textContent.length; $('#fdName').classList.toggle('long', n > 4 && n <= 6); $('#fdName').classList.toggle('xl', n > 6); }
function render() {
  const res = identify(fr), best = res[0];
  const marks = fr.map((f, s) => f === null ? { s, f: 0, t: '×', c: 'mx' } : { s, f, t: pcName((STD_MIDI[s] + f) % 12), c: best && (STD_MIDI[s] + f) % 12 === best.r ? 'root' : 'in' });
  $('#fdNeck').innerHTML = App.neck.neck({ frets: 12, marks, tap: true });
  if (mic) return;
  $('#fdKind').textContent = 'לפי הצוואר';
  $('#fdName').textContent = best ? nameOf(best) : '?';
  $('#fdSub').textContent = best ? typeOf(best.t.id).label + (best.bass !== best.r ? ' · בס ' + pcName(best.bass) : '') + (best.miss ? ' · בלי הקווינטה' : '') + ' · ' + best.t.iv.map(i => pcName((best.r + i) % 12)).join(' ')
    : fr.filter(f => f !== null).length < 2 ? 'סמנו לפחות שני מיתרים' : 'לא מצאתי אקורד מוכר. נסו להזיז אצבע.';
  $('#fdDg').innerHTML = fr.some(f => f !== null) ? diagram({ frets: fr, fingers: [] }, 110) : '';
  $('#fdAlt').innerHTML = res.slice(1).map(o => `<span class="chip lat">${nameOf(o)}</span>`).join('');
  $('#fdAlt').hidden = res.length < 2;
  fit();
}
$('#fdNeck').onclick = e => {
  const h = e.target.closest('.hit'); if (!h) return;
  const s = +h.dataset.s, f = +h.dataset.f;
  fr[s] = fr[s] === f ? null : f; saveFr();
  if (fr[s] !== null) App.neck.playAt(s, fr[s]);
  if (mic) stopMic();
  render();
  if (identify(fr).length) App.emit('finder');
};
$('#fdPlay').onclick = () => strum(fr);
$('#fdClear').onclick = () => { fr = [null, null, null, null, null, null]; saveFr(); render(); };

// ---------- זיהוי מהמיקרופון ----------
let mic = false, last = 0, hold = { k: '', n: 0 };
const ALL = []; for (let r = 0; r < 12; r++) ['maj', 'min', '7', 'm7', 'maj7', 'sus2', 'sus4'].forEach(t => ALL.push({ r, t: typeOf(t) }));
function loop(ts) {
  if (!mic) return;
  requestAnimationFrame(loop);
  if (ts - last < 80) return; last = ts;
  const x = Audio.chroma(); if (!x || x.rms < .008) return;
  let best = null, bs = 0;
  ALL.forEach(o => { const m = chordMatch(x.c, o.r, o.t.id) - (o.t.iv.length - 3) * .04; if (m > bs) { bs = m; best = o; } });
  if (!best || bs < .5) return;
  const k = best.r + best.t.id;
  hold = hold.k === k ? { k, n: hold.n + 1 } : { k, n: 1 };
  if (hold.n === 3) {
    $('#fdName').textContent = pcName(best.r) + best.t.sym; fit();
    $('#fdSub').textContent = best.t.label + ' · ' + best.t.iv.map(i => pcName((best.r + i) % 12)).join(' ');
    const v = chordVoicings(best.r, best.t.id)[0]; $('#fdDg').innerHTML = v ? diagram(v, 110) : '';
    App.emit('finder');
  }
}
function stopMic() { mic = false; setIco($('#fdMic'), 'mic'); $('#fdMic').classList.remove('live'); $('#fdMicHint').textContent = 'אפשר גם לנגן אקורד, ללחוץ על המיקרופון ולשמוע מה ניגנתם.'; }
$('#fdMic').onclick = async () => {
  if (mic) { stopMic(); render(); return; }
  try { await Audio.startMic(); } catch (e) { toast('צריך לאשר גישה למיקרופון'); return; }
  mic = true; setIco($('#fdMic'), 'pause'); $('#fdMic').classList.add('live');
  $('#fdKind').textContent = 'מהמיקרופון'; $('#fdName').textContent = '…'; $('#fdSub').textContent = 'נגנו אקורד והניחו לו להדהד'; $('#fdAlt').hidden = true;
  $('#fdMicHint').textContent = 'מקשיב… כל אקורד שתנגנו יופיע למעלה.';
  requestAnimationFrame(loop);
};

App.hooks.show.push(id => { if (id === 'find') render(); else if (mic) stopMic(); });
App.finder = { identify };
}
