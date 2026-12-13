// לוגיקת האפליקציה
'use strict';
{
const VERSION = '2.1.0';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const ico = (id, cls = '') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
const setIco = (btn, id) => { btn.querySelector('use').setAttribute('href', '#i-' + id); };

// ---------- אחסון ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('gt.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('gt.' + k, JSON.stringify(v)); } catch (e) {} },
};
const S = Object.assign({
  a4: 440, tol: 3, notation: 'letters', flats: false, tunedSound: true, vibrate: true, autoNext: true,
  inst: 'guitar', tuning: 0, mode: 'auto', custom: [], bpm: 90, sig: '4/4', subdiv: 1, accent: true, swBest: 0,
}, store.get('settings', {}));
const save = () => store.set('settings', S);

function toast(msg, ms = 2400) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms);
}
function pcName(pc) {
  const n = (S.flats ? NOTE_NAMES_FLAT : NOTE_NAMES)[((pc % 12) + 12) % 12];
  if (S.notation === 'solfege') return NOTE_HE[n[0]] + (n[1] === '#' ? '♯' : n[1] === 'b' ? '♭' : '');
  return n.replace('#', '♯').replace(/^([A-G])b$/, '$1♭');
}
const noteLabel = m => pcName(m % 12);
const octave = m => Math.floor(m / 12) - 1;

// ---------- ניווט ----------
const SCREENS = ['home', 'tuner', 'metro', 'chords', 'train', 'learn', 'settings'];
let current = 'home';
function show(id) {
  if (!SCREENS.includes(id)) id = 'home';
  current = id;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 's-' + id));
  if (id !== 'tuner') setRef(false);
  if (id !== 'train') stopTrainers();
  if (id === 'tuner' && Audio.micOn()) startLoop();
  if (id === 'home') renderHome();
  updateMini();
  const sc = $('#s-' + id); if (sc) sc.scrollTop = 0;
  const hs = id === 'settings' ? 'prefs' : id;
  if (location.hash.slice(1) !== hs) history.replaceState(null, '', '#' + hs);
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { show(g.dataset.go); if (g.dataset.t) trainTab(g.dataset.t); return; }
  const t = e.target.closest('[data-tut]');
  if (t) Tutorials.open(t.dataset.tut);
});
const hashId = () => { const h = location.hash.slice(1); return h === 'prefs' ? 'settings' : h; };
window.addEventListener('hashchange', () => { const h = hashId(); if (h && h !== current && document.getElementById('s-' + h)) show(h); });
// כפתור "חזור" של אנדרואיד
window.addEventListener('popstate', () => {});

// ---------- חלון בחירה ----------
function sheet(title, build) {
  $('#sheetTitle').textContent = title;
  const body = $('#sheetBody'); body.innerHTML = '';
  build(body);
  $('#sheet').hidden = false;
}
const closeSheet = () => $('#sheet').hidden = true;
$('#sheetClose').onclick = closeSheet;
$('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };
function opt(label, sub, on, fn) {
  const b = document.createElement('button');
  b.className = 'opt' + (on ? ' on' : '');
  b.innerHTML = '<span></span><small></small>';
  b.firstChild.textContent = label; b.lastChild.textContent = sub || '';
  b.onclick = fn;
  return b;
}

// =====================================================
// בית
// =====================================================
function renderHome() {
  const h = new Date().getHours();
  $('#greet').textContent = h < 5 ? 'לילה טוב,' : h < 12 ? 'בוקר טוב,' : h < 17 ? 'צהריים טובים,' : h < 21 ? 'ערב טוב,' : 'לילה טוב,';
  $('#hTuner').textContent = inst().name + ' • ' + tuning().name;
  $('#hMetro').textContent = S.bpm + ' פעימות • ' + S.sig;
  $('#hSwitch').textContent = 'שיא: ' + S.swBest + ' מעברים בדקה';
  $('#hDetect').textContent = 'שלב ' + (dLevel + 1) + ' • המיקרופון בודק';
}
$('#homeChips').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  $$('#homeChips .chip').forEach(c => c.classList.toggle('on', c === b));
  $$('#homeList .it').forEach(it => it.hidden = b.dataset.f !== 'all' && it.dataset.cat !== b.dataset.f);
};

// פס צף: מצב המכוון או המטרונום כשלא נמצאים במסך שלהם
let lastNote = null;
function updateMini() {
  const m = $('#mini');
  if (mOn && current !== 'metro') {
    m.hidden = false; $('#miniTxt').textContent = 'מטרונום פועל · ' + S.bpm;
    $('#miniDot').textContent = '♩'; m.onclick = () => show('metro');
  } else if (Audio.micOn() && current === 'home' && lastNote) {
    m.hidden = false; $('#miniTxt').textContent = 'מכוון · ' + lastNote.txt;
    $('#miniDot').textContent = lastNote.n; m.onclick = () => show('tuner');
  } else m.hidden = true;
}

// =====================================================
// מכוון
// =====================================================
const inst = () => INSTRUMENTS.find(i => i.id === S.inst) || INSTRUMENTS[0];
function tunings() {
  const i = inst();
  return i.tunings.concat(S.custom.filter(c => c.inst === i.id).map(c => ({ ...c, isCustom: true })));
}
const tuning = () => tunings()[S.tuning] || tunings()[0];
const MODES = { auto: 'אוטומטי', manual: 'ידני', chromatic: 'כרומטי' };
let targets = [], manualIdx = 0, doneSet = new Set(), curIdx = -1;

// טבעת: 60 שנתות, הקשת המוארת מראה את הסטייה (±50 סנט = ±180°)
function drawRing(cents, state) {
  let s = '';
  for (let k = 0; k < 60; k++) {
    const a = (k / 60) * Math.PI * 2, r1 = 136, r2 = k % 5 ? 128 : 121;
    const deg = k <= 30 ? k * 6 : (k - 60) * 6;
    const lit = cents != null && (cents < 0 ? (deg < 0 && deg >= cents * 3.6) : (deg > 0 && deg <= cents * 3.6));
    const col = k === 0 ? '#c8f169' : lit ? (state === 'ok' ? '#c8f169' : '#f08a5d') : '#ffffff22';
    s += `<line x1="${(145 + r1 * Math.sin(a)).toFixed(1)}" y1="${(145 - r1 * Math.cos(a)).toFixed(1)}" x2="${(145 + r2 * Math.sin(a)).toFixed(1)}" y2="${(145 - r2 * Math.cos(a)).toFixed(1)}" stroke="${col}" stroke-width="${k === 0 ? 4 : 2.4}"/>`;
  }
  if (cents != null) {
    const a = Math.max(-50, Math.min(50, cents)) * 3.6 * Math.PI / 180;
    s += `<circle cx="${(145 + 136 * Math.sin(a)).toFixed(1)}" cy="${(145 - 136 * Math.cos(a)).toFixed(1)}" r="9" fill="${state === 'ok' ? '#c8f169' : '#f08a5d'}" stroke="#0e0d12" stroke-width="3"/>`;
  }
  $('#ring').innerHTML = s;
}
function strLabel(k) { return 'מיתר ' + (targets.length - k) + ' · ' + noteLabel(targets[k].midi); }

function renderTuner() {
  const i = inst(), t = tuning();
  $('#instBtn').textContent = i.name;
  $('#tuneBtn').textContent = t.name;
  $('#modeBtn').textContent = MODES[S.mode];
  $('#modeBtn').classList.toggle('on', S.mode !== 'auto');
  targets = t.notes.map(n => ({ midi: noteToMidi(n), name: n }));
  manualIdx = Math.min(manualIdx, targets.length - 1);
  const pg = $('#pegs');
  pg.classList.toggle('many', targets.length > 7);
  pg.classList.toggle('dim', S.mode === 'chromatic');
  const act = S.mode === 'manual' ? manualIdx : curIdx;
  pg.innerHTML = targets.map((t, k) =>
    `<button class="str${k === act ? ' on' : ''}${doneSet.has(k) ? ' done' : ''}" data-k="${k}" aria-label="${strLabel(k)}">${noteLabel(t.midi)}</button>`).join('');
}
function selectString(k, sound = true) {
  manualIdx = Math.max(0, Math.min(targets.length - 1, k));
  if (S.mode !== 'manual') { S.mode = 'manual'; save(); }
  renderTuner();
  const f = midiToFreq(targets[manualIdx].midi, S.a4);
  if (refOn) Audio.tone(f); else if (sound) Audio.pluck(f, 0, 1.6, .3);
  if (!Audio.micOn()) idleText();
}
$('#pegs').onclick = e => { const p = e.target.closest('.str'); if (p) selectString(+p.dataset.k); };
$('#strPrev').onclick = () => selectString((S.mode === 'manual' ? manualIdx : Math.max(0, curIdx)) - 1);
$('#strNext').onclick = () => selectString((S.mode === 'manual' ? manualIdx : Math.max(-1, curIdx)) + 1);

$('#modeBtn').onclick = () => sheet('מצב כיוון', body => {
  [['auto', 'מזהה לבד איזה מיתר מנוגן'], ['manual', 'מכוון רק את המיתר שבחרת'], ['chromatic', 'מזהה כל תו, בלי כיוון מוגדר']].forEach(([m, d]) => {
    const o = opt(MODES[m], d, S.mode === m, () => { S.mode = m; save(); renderTuner(); idleText(); closeSheet(); });
    o.querySelector('small').style.fontFamily = 'var(--font)';
    body.append(o);
  });
});
$('#instBtn').onclick = () => sheet('בחר כלי', body => {
  INSTRUMENTS.forEach(i => body.append(opt(i.name, i.tunings[0].notes.map(n => n.replace(/-?\d/, '')).join(' '), i.id === S.inst, () => {
    S.inst = i.id; S.tuning = 0; doneSet.clear(); manualIdx = 0; save(); renderTuner(); closeSheet();
  })));
});
$('#tuneBtn').onclick = $('#tuneBtn2').onclick = openTunings;
function openTunings() {
  sheet('כיוון · ' + inst().name, body => {
    tunings().forEach((t, k) => {
      const o = opt(t.name, t.notes.map(n => n.replace(/-?\d/, '')).join(' '), k === S.tuning, () => {
        S.tuning = k; doneSet.clear(); manualIdx = 0; save(); renderTuner(); closeSheet();
      });
      if (t.isCustom) {
        const d = document.createElement('span'); d.className = 'del'; d.textContent = 'מחק'; d.setAttribute('role', 'button');
        d.onclick = ev => { ev.stopPropagation(); S.custom = S.custom.filter(c => c.id !== t.id); S.tuning = 0; save(); renderTuner(); openTunings(); };
        o.append(d);
      }
      body.append(o);
    });
    const c = document.createElement('div'); c.className = 'custom';
    const base = tuning().notes;
    const choices = []; for (let m = 21; m <= 88; m++) choices.push(m);
    c.innerHTML = '<b>כיוון משלך</b><input type="text" id="cName" placeholder="שם הכיוון" maxlength="24"><div class="strs" id="cStrs"></div><button class="pill" id="cSave" style="justify-content:center">שמור כיוון</button>';
    body.append(c);
    const strs = c.querySelector('#cStrs');
    base.forEach((n, k) => {
      const sel = document.createElement('select');
      sel.setAttribute('aria-label', 'מיתר ' + (base.length - k));
      sel.innerHTML = choices.map(m => `<option value="${m}"${m === noteToMidi(n) ? ' selected' : ''}>${midiToName(m, S.flats)}</option>`).join('');
      sel.onchange = () => Audio.pluck(midiToFreq(+sel.value, S.a4), 0, 1.2, .3);
      strs.append(sel);
    });
    c.querySelector('#cSave').onclick = () => {
      const name = c.querySelector('#cName').value.trim() || 'הכיוון שלי';
      const notes = Array.from(strs.children, s => midiToName(+s.value));
      S.custom.push({ id: Date.now(), inst: S.inst, name, notes });
      S.tuning = tunings().length - 1; save(); renderTuner(); closeSheet(); toast('הכיוון נשמר');
    };
  });
}

// צליל ייחוס
let refOn = false;
function setRef(on) {
  refOn = on; $('#refBtn').setAttribute('aria-pressed', on);
  if (!on) Audio.stopTone();
  else Audio.tone(midiToFreq(targets[S.mode === 'manual' ? manualIdx : Math.max(0, curIdx)].midi, S.a4));
}
$('#refBtn').onclick = () => {
  if (!refOn && S.mode !== 'manual') { S.mode = 'manual'; manualIdx = Math.max(0, curIdx); save(); renderTuner(); }
  setRef(!refOn);
};

// מיקרופון
async function micStart() {
  $('#micErr').textContent = '';
  try {
    await Audio.startMic();
    store.set('micOk', true);
    micUI(); startLoop(); idle();
    return true;
  } catch (e) {
    const framed = !window.Capacitor && window.top !== window;
    $('#micErr').textContent = framed
      ? 'בגרסת האתר אין גישה למיקרופון. אפשר לכוון לפי השמיעה עם כפתור הצליל, או להשתמש באפליקציה לזיהוי אוטומטי.'
      : e && e.name === 'NotAllowedError'
      ? 'הגישה למיקרופון נחסמה. יש לאשר אותה בהגדרות הטלפון ולנסות שוב.'
      : 'לא הצלחתי להפעיל את המיקרופון. ודא שאין אפליקציה אחרת שמשתמשת בו.';
    return false;
  }
}
function micUI() {
  const on = Audio.micOn();
  setIco($('#micBtn'), on ? 'micoff' : 'mic');
  $('#micBtn').classList.toggle('live', on);
  $('#micBtn').setAttribute('aria-label', on ? 'כבה מיקרופון' : 'הפעל מיקרופון');
  $('#glow').classList.toggle('off', !on);
}
$('#micBtn').onclick = async () => {
  if (Audio.micOn()) { Audio.stopMic(); micUI(); idleText(true); updateMini(); return; }
  await micStart();
};

let loopOn = false, hist = [], lastGood = 0, tunedSince = 0, tunedFired = false, smoothCents = 0, lastT = 0;
function startLoop() { if (!loopOn) { loopOn = true; requestAnimationFrame(tick); } }
function tick(ts) {
  if (!Audio.micOn() || (current !== 'tuner' && current !== 'home')) { loopOn = false; return; }
  requestAnimationFrame(tick);
  if (ts - lastT < 45) return; lastT = ts;
  const lo = Math.min(...targets.map(t => midiToFreq(t.midi, S.a4)));
  const minF = S.mode === 'chromatic' ? 30 : Math.max(26, lo * 0.7);
  const r = Audio.detectPitch(minF, 1700);
  if (!r) return;
  const now = performance.now();
  if (r.rms < 0.006 || r.clarity < 0.82 || !r.freq) {
    if (now - lastGood > 1200) idle();
    return;
  }
  lastGood = now;
  hist.push(r.freq); if (hist.length > 5) hist.shift();
  update(hist.slice().sort((a, b) => a - b)[hist.length >> 1]);
}
function idleText(off) {
  const k = S.mode === 'manual' ? manualIdx : -1;
  $('#lyPrev').innerHTML = '&nbsp;'; $('#lyNext').innerHTML = '&nbsp;';
  if (off || !Audio.micOn()) {
    $('#tTitle').textContent = k >= 0 ? strLabel(k) : 'הפעל את המיקרופון';
    $('#tSub').textContent = 'לחץ על הכפתור הירוק למטה';
    $('#hint').textContent = 'המכוון רק מאזין, שום דבר לא נשמר';
  } else {
    $('#tTitle').textContent = k >= 0 ? strLabel(k) : 'מקשיב…';
    $('#tSub').textContent = S.mode === 'chromatic' ? 'כל תו' : inst().name + ' · ' + tuning().name;
    $('#hint').textContent = k >= 0 ? 'נגן את המיתר והנח לו להדהד' : 'נגן מיתר אחד';
  }
  $('#hint').className = 'c';
}
function idle() {
  hist = [];
  drawRing(null);
  $('#noteName').textContent = '–'; $('#hzTxt').innerHTML = '&nbsp;';
  $('#dial').classList.remove('ok'); $('#glow').classList.remove('ok');
  $('#tKnob').style.left = '50%'; $('#tFill').style.width = '0';
  idleText();
  tunedSince = 0; tunedFired = false;
}
function update(f) {
  const exact = 69 + 12 * Math.log2(f / S.a4);
  let tgt, idx = -1;
  if (S.mode === 'chromatic') tgt = Math.round(exact);
  else if (S.mode === 'manual') { idx = manualIdx; tgt = targets[idx].midi; }
  else {
    let best = 1e9;
    targets.forEach((t, k) => { const d = Math.abs(exact - t.midi); if (d < best) { best = d; idx = k; } });
    tgt = targets[idx].midi;
  }
  if (idx !== curIdx && S.mode === 'auto') { curIdx = idx; renderTuner(); }
  const cents = (exact - tgt) * 100;
  smoothCents = Math.abs(cents - smoothCents) > 30 ? cents : smoothCents * 0.6 + cents * 0.4;
  const c = Math.max(-50, Math.min(50, smoothCents));
  const ok = Math.abs(smoothCents) <= S.tol;
  drawRing(c, ok ? 'ok' : '');
  $('#noteName').innerHTML = `${noteLabel(tgt)}<sub>${octave(tgt)}</sub>`;
  $('#hzTxt').textContent = f.toFixed(1) + ' Hz';
  const pct = 50 + c;
  $('#tKnob').style.left = pct + '%';
  $('#tFill').style.width = pct + '%';
  $('#dial').classList.toggle('ok', ok); $('#glow').classList.toggle('ok', ok);
  lastNote = { n: noteLabel(tgt), txt: ok ? 'מכוון ✓' : smoothCents < 0 ? 'נמוך' : 'גבוה' };
  if (current === 'home') updateMini();
  // כותרת ושורות "מילים"
  $('#tTitle').textContent = idx >= 0 ? strLabel(idx) : noteLabel(tgt) + octave(tgt);
  const abs = Math.abs(smoothCents).toFixed(0);
  $('#tSub').textContent = ok ? 'מדויק' : (smoothCents < 0 ? 'נמוך ב-' : 'גבוה ב-') + abs + ' סנט';
  if (idx >= 0) {
    $('#lyPrev').textContent = idx > 0 ? strLabel(idx - 1) + (doneSet.has(idx - 1) ? ' · מכוון ✓' : '') : ' ';
    $('#lyNext').textContent = idx < targets.length - 1 ? 'הבא: ' + strLabel(idx + 1) : ' ';
  }
  const h = $('#hint');
  if (ok) {
    h.className = 'c ok'; h.textContent = '✓ מכוון';
    if (!tunedSince) tunedSince = performance.now();
    if (!tunedFired && performance.now() - tunedSince > 600) {
      tunedFired = true;
      if (S.tunedSound) Audio.beep(1568, .18, .12);
      if (S.vibrate && navigator.vibrate) navigator.vibrate(60);
      if (idx >= 0) {
        doneSet.add(idx);
        if (S.mode === 'manual' && S.autoNext && idx < targets.length - 1) {
          setTimeout(() => { manualIdx = idx + 1; renderTuner(); if (refOn) setRef(true); }, 700);
        }
        renderTuner();
        if (doneSet.size === targets.length) toast('כל המיתרים מכוונים. נגינה נעימה!');
      }
    }
  } else {
    tunedSince = 0; tunedFired = false;
    const far = Math.abs(smoothCents) >= 50;
    h.className = 'c';
    h.textContent = smoothCents < 0 ? (far ? 'הדק הרבה את היתד ⬆' : 'הדק מעט את היתד ⬆') : (far ? 'שחרר הרבה את היתד ⬇' : 'שחרר מעט את היתד ⬇');
  }
}

// =====================================================
// מטרונום
// =====================================================
const TEMPOS = [[40, 'לרגו'], [60, 'לרגטו'], [66, 'אדג׳ו'], [76, 'אנדנטה'], [108, 'מודרטו'], [120, 'אלגרו'], [168, 'ויואצ׳ה'], [200, 'פרסטו'], [999, 'פרסטיסימו']];
const SIGS = ['4/4', '3/4', '2/4', '6/8', '5/4', '7/8', '12/8'];
const SUBS = [[1, 'רבעים'], [2, 'שמיניות'], [3, 'טריולות'], [4, 'שש־עשריות']];
const TIMERS = [0, 60, 180, 300, 600];
let mOn = false, mNext = 0, mBeat = 0, mSub = 0, mTimer = null, mQueue = [], timerIdx = 0, timerEnd = 0;
function sigBeats() {
  const [n, d] = S.sig.split('/').map(Number);
  return d === 8 && n % 3 === 0 && n > 3 ? n / 3 : n;
}
function drawBpm() {
  const p = (S.bpm - 30) / 220, L = 2 * Math.PI * 132, a = p * Math.PI * 2;
  $('#bpmSvg').innerHTML = `<circle cx="150" cy="150" r="132" stroke="#25242c" stroke-width="14"/>
    <circle cx="150" cy="150" r="132" stroke="#c8f169" stroke-width="14" stroke-dasharray="${(L * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 150 150)"/>
    <circle cx="${(150 + 132 * Math.sin(a)).toFixed(1)}" cy="${(150 - 132 * Math.cos(a)).toFixed(1)}" r="15" fill="#f4f3f7" stroke="#0e0d12" stroke-width="4"/>`;
}
function renderMetro() {
  $('#bpmOut').textContent = S.bpm;
  $('#tempoName').textContent = 'פעימות לדקה · ' + TEMPOS.find(t => S.bpm < t[0])[1];
  $('#sigChips').innerHTML = SIGS.map(s => `<button class="chip lat${s === S.sig ? ' on' : ''}" data-s="${s}">${s}</button>`).join('');
  $('#subTxt').textContent = SUBS.find(s => s[0] === S.subdiv)[1];
  $('#accTxt').textContent = S.accent ? 'פעמה 1' : 'כבויה';
  const n = sigBeats();
  $('#beats').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k === 0 && S.accent ? 'acc' : ''}"></i>`).join('');
  drawBpm();
}
function setBpm(v) { S.bpm = Math.max(30, Math.min(250, Math.round(v))); save(); $('#bpmOut').textContent = S.bpm; $('#tempoName').textContent = 'פעימות לדקה · ' + TEMPOS.find(t => S.bpm < t[0])[1]; drawBpm(); }
$('#bpmMinus').onclick = () => setBpm(S.bpm - 1);
$('#bpmPlus').onclick = () => setBpm(S.bpm + 1);
$('#sigChips').onclick = e => { const b = e.target.closest('.chip'); if (b) { S.sig = b.dataset.s; mBeat = 0; save(); renderMetro(); } };
$('#subBtn').onclick = () => { const i = SUBS.findIndex(s => s[0] === S.subdiv); S.subdiv = SUBS[(i + 1) % SUBS.length][0]; save(); renderMetro(); };
$('#accBtn').onclick = () => { S.accent = !S.accent; save(); renderMetro(); };
$('#timerBtn').onclick = () => {
  timerIdx = (timerIdx + 1) % TIMERS.length;
  timerEnd = TIMERS[timerIdx] && mOn ? performance.now() + TIMERS[timerIdx] * 1000 : 0;
  showTimer();
};
function showTimer() {
  const t = TIMERS[timerIdx];
  if (!t) { $('#timerTxt').textContent = 'כבוי'; return; }
  const left = timerEnd ? Math.max(0, Math.ceil((timerEnd - performance.now()) / 1000)) : t;
  $('#timerTxt').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
}
// גרירה על הטבעת
{
  const ring = $('#bpmRing'); let drag = false;
  const at = e => {
    const r = ring.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    let a = Math.atan2(x, -y); if (a < 0) a += Math.PI * 2;
    setBpm(30 + a / (Math.PI * 2) * 220);
  };
  ring.addEventListener('pointerdown', e => { drag = true; ring.setPointerCapture(e.pointerId); at(e); });
  ring.addEventListener('pointermove', e => { if (drag) at(e); });
  ring.addEventListener('pointerup', () => drag = false);
  ring.addEventListener('pointercancel', () => drag = false);
}
function schedule() {
  const c = Audio.context();
  const compound = S.sig.endsWith('/8') && sigBeats() !== +S.sig.split('/')[0];
  const subs = compound ? 3 : S.subdiv;
  const spb = 60 / S.bpm;
  while (mNext < c.currentTime + 0.12) {
    const kind = mSub > 0 ? 'sub' : (mBeat === 0 && S.accent ? 'accent' : 'beat');
    Audio.click(mNext, kind);
    if (mSub === 0) mQueue.push({ t: mNext, b: mBeat });
    mNext += spb / subs;
    if (++mSub >= subs) { mSub = 0; mBeat = (mBeat + 1) % sigBeats(); }
  }
  if (timerEnd) { showTimer(); if (performance.now() >= timerEnd) { metroToggle(false); toast('הזמן נגמר. כל הכבוד!'); } }
}
function drawBeats() {
  if (!mOn) return;
  const c = Audio.context();
  while (mQueue.length && mQueue[0].t <= c.currentTime) {
    const q = mQueue.shift();
    $$('#beats i').forEach((d, k) => d.classList.toggle('hit', k === q.b));
  }
  requestAnimationFrame(drawBeats);
}
function metroToggle(force) {
  mOn = force === undefined ? !mOn : force;
  setIco($('#metroBtn'), mOn ? 'pause' : 'play');
  $('#metroBtn').classList.toggle('live', mOn);
  clearInterval(mTimer);
  if (mOn) {
    const c = Audio.context();
    mNext = c.currentTime + 0.08; mBeat = 0; mSub = 0; mQueue = [];
    timerEnd = TIMERS[timerIdx] ? performance.now() + TIMERS[timerIdx] * 1000 : 0;
    mTimer = setInterval(schedule, 25); schedule(); requestAnimationFrame(drawBeats);
  } else { $$('#beats i').forEach(d => d.classList.remove('hit')); timerEnd = 0; showTimer(); }
  updateMini();
}
$('#metroBtn').onclick = () => metroToggle();
let taps = [];
$('#tapBtn').onclick = $('#tapBtn2').onclick = () => {
  const t = performance.now();
  taps = taps.filter(x => t - x < 2500); taps.push(t);
  Audio.beep(1000, .04, .15);
  if (taps.length >= 2) {
    const ds = taps.slice(1).map((x, k) => x - taps[k]);
    setBpm(60000 / (ds.reduce((a, b) => a + b) / ds.length));
  }
};

// =====================================================
// אקורדים
// =====================================================
let cRoot = 7, cType = 'maj', cVoice = 0;
function diagram(v, w = 130) {
  const frets = v.frets, n = frets.length;
  const played = frets.filter(f => f !== null && f > 0);
  const max = played.length ? Math.max(...played) : 0;
  const min = played.length ? Math.min(...played) : 0;
  const start = max <= 4 ? 1 : min;
  const rows = 5, sx = 22, sy = 30, gw = 100, gh = 120, dx = gw / (n - 1), dy = gh / rows;
  let s = `<svg class="dg" viewBox="0 0 ${sx * 2 + gw} ${sy + gh + 8}" width="${w}" role="img" aria-label="תרשים אקורד">`;
  for (let r = 1; r <= rows; r++) s += `<line class="ln" x1="${sx}" y1="${sy + r * dy}" x2="${sx + gw}" y2="${sy + r * dy}"/>`;
  for (let k = 0; k < n; k++) s += `<line class="ln" x1="${sx + k * dx}" y1="${sy}" x2="${sx + k * dx}" y2="${sy + gh}"/>`;
  s += start === 1 ? `<line class="nut" x1="${sx - 1}" y1="${sy}" x2="${sx + gw + 1}" y2="${sy}"/>` : `<line class="ln" x1="${sx}" y1="${sy}" x2="${sx + gw}" y2="${sy}"/><text class="pos" x="${sx - 7}" y="${sy + dy * .65}" text-anchor="end">${start}</text>`;
  const fing = v.fingers || [];
  const bi = fing.map((f, k) => f === 1 ? k : -1).filter(k => k >= 0);
  if (bi.length > 1) {
    const y = sy + (frets[bi[0]] - start + .5) * dy;
    s += `<line class="br" x1="${sx + bi[0] * dx}" y1="${y}" x2="${sx + bi[bi.length - 1] * dx}" y2="${y}" stroke-width="15"/>`;
  }
  frets.forEach((f, k) => {
    const x = sx + k * dx;
    if (f === null) s += `<path class="mx" d="M${x - 4.5} ${sy - 18}l9 9m0 -9l-9 9"/>`;
    else if (f === 0) s += `<circle class="oc" cx="${x}" cy="${sy - 13}" r="5"/>`;
    else {
      const y = sy + (f - start + .5) * dy;
      s += `<circle class="dot" cx="${x}" cy="${y}" r="8.5"/>`;
      if (fing[k]) s += `<text class="fn" x="${x}" y="${y + 4}">${fing[k]}</text>`;
    }
  });
  return s + '</svg>';
}
function strum(frets, gap = 0.035) {
  frets.forEach((f, k) => { if (f !== null) Audio.pluck(midiToFreq(STD_MIDI[k] + f, S.a4), k * gap, 2.4, .2); });
}
const typeOf = id => CHORD_TYPES.find(t => t.id === id);
function renderChords() {
  $('#types').innerHTML = CHORD_TYPES.map(t => `<button class="chip${t.id === cType ? ' on' : ''}" data-t="${t.id}">${t.label}</button>`).join('');
  const vs = chordVoicings(cRoot, cType);
  cVoice = Math.min(cVoice, vs.length - 1);
  const v = vs[cVoice];
  $('#chordTitle').textContent = pcName(cRoot) + typeOf(cType).sym;
  $('#chordNotes').textContent = typeOf(cType).label + ' · ' + chordNotes(cRoot, cType).map(pcName).join(' ');
  $('#heroDiag').innerHTML = v ? diagram(v, 130) : '';
  $('#vLabel').textContent = vs.length > 1 ? (cVoice + 1) + '/' + vs.length + ' · ' + v.label : (v ? v.label : '');
  $('#vPrev').hidden = $('#vNext').hidden = vs.length < 2;
  $('#roots').innerHTML = NOTE_NAMES.map((n, k) => {
    const v0 = chordVoicings(k, cType)[0];
    return `<button class="cc${k === cRoot ? ' on' : ''}" data-r="${k}"><b class="lat">${pcName(k)}${typeOf(cType).sym}</b>${v0 ? diagram(v0, 82) : ''}</button>`;
  }).join('');
}
$('#types').onclick = e => { const b = e.target.closest('.chip'); if (b) { cType = b.dataset.t; cVoice = 0; renderChords(); } };
$('#roots').onclick = e => { const b = e.target.closest('.cc'); if (b) { cRoot = +b.dataset.r; cVoice = 0; renderChords(); $('#s-chords').scrollTo({ top: 0, behavior: 'smooth' }); } };
$('#chordPlay').onclick = () => { const v = chordVoicings(cRoot, cType)[cVoice]; if (v) strum(v.frets); };
$('#vNext').onclick = () => { const n = chordVoicings(cRoot, cType).length; cVoice = (cVoice + 1) % n; renderChords(); };
$('#vPrev').onclick = () => { const n = chordVoicings(cRoot, cType).length; cVoice = (cVoice - 1 + n) % n; renderChords(); };
$('#searchBtn').onclick = () => { const s = $('#chordSearch'); s.hidden = !s.hidden; if (!s.hidden) s.focus(); };
$('#chordSearch').oninput = e => {
  const m = /^\s*([A-Ga-g])([#b♯♭]?)(.*)$/.exec(e.target.value);
  if (!m) return;
  let pc = NOTE_NAMES.indexOf(m[1].toUpperCase());
  if (m[2] === '#' || m[2] === '♯') pc++; if (m[2] === 'b' || m[2] === '♭') pc--;
  pc = (pc + 12) % 12;
  const rest = m[3].trim().replace(/^min$/i, 'm').replace(/^major$/i, '');
  const t = CHORD_TYPES.find(t => t.sym === rest) || CHORD_TYPES.find(t => t.sym.toLowerCase() === rest.toLowerCase());
  cRoot = pc; cVoice = 0; if (t) cType = t.id;
  renderChords();
};

// =====================================================
// אימון
// =====================================================
const LEVELS = [
  ['G:maj', 'C:maj', 'D:maj', 'E:min', 'A:min'],
  ['G:maj', 'C:maj', 'D:maj', 'E:min', 'A:min', 'E:maj', 'A:maj', 'D:min'],
  ['G:maj', 'C:maj', 'D:maj', 'E:min', 'A:min', 'E:maj', 'A:maj', 'D:min', 'G:7', 'C:7', 'D:7', 'E:7', 'A:7', 'B:7'],
  ['F:maj', 'B:min', 'F#:min', 'B:maj', 'C#:min', 'Bb:maj', 'G:min', 'C:min'],
];
const parseKey = k => { const [r, t] = k.split(':'); return { root: (noteToMidi(r + '4') % 12), type: t }; };
const keyName = k => { const { root, type } = parseKey(k); return pcName(root) + typeOf(type).sym; };
function stopTrainers() { dStop(); swStop(); }
function trainTab(t) {
  stopTrainers();
  $$('#trainSeg .chip').forEach(x => x.classList.toggle('on', x.dataset.t === t));
  $$('.tpanel').forEach(p => p.classList.toggle('on', p.id === 't-' + t));
}
$('#trainSeg').onclick = e => { const b = e.target.closest('.chip'); if (b) trainTab(b.dataset.t); };

function chordMatch(ch, root, type) {
  const notes = chordNotes(root, type);
  let inS = 0, outS = 0;
  for (let k = 0; k < 12; k++) (notes.includes(k) ? (inS += ch[k]) : (outS += ch[k]));
  const avgIn = inS / notes.length, avgOut = outS / (12 - notes.length);
  const rootOk = ch[root] > 0.25;
  const minNote = Math.min(...notes.map(n => ch[n]));
  return Math.max(0, Math.min(1, (avgIn - avgOut * 1.6) / 0.45)) * (rootOk ? 1 : .4) * (minNote > .1 ? 1 : minNote > .05 ? .6 : .3);
}

// -- נגן את האקורד --
let dOn = false, dKey = null, dHold = 0, dScore = 0, dStreak = 0, dLevel = 0, dLast = 0;
function dPick() {
  const pool = LEVELS[dLevel];
  let k; do { k = pool[Math.floor(Math.random() * pool.length)]; } while (k === dKey && pool.length > 1);
  dKey = k; dHold = 0;
  const { root, type } = parseKey(k);
  $('#dTarget .t-name').textContent = keyName(k);
  $('#dTarget .t-diag').innerHTML = diagram(chordVoicings(root, type)[0], 130);
  $('#dTarget').classList.remove('ok');
  $('#dHint').textContent = dOn ? 'נגן את האקורד והחזק אותו' : 'לחץ על המיקרופון כדי להתחיל';
  $('#dMeter').style.width = '0';
}
function dLoop(ts) {
  if (!dOn) return;
  requestAnimationFrame(dLoop);
  if (ts - dLast < 60) return; dLast = ts;
  const r = Audio.chroma(); if (!r) return;
  const { root, type } = parseKey(dKey);
  const m = r.rms > 0.008 ? chordMatch(r.c, root, type) : 0;
  dHold = m > 0.55 ? dHold + 1 : Math.max(Math.min(dHold, 0), dHold - 1);
  $('#dMeter').style.width = Math.max(0, Math.min(100, dHold / 8 * 100)) + '%';
  if (dHold >= 8) {
    dScore += 10 + dStreak * 2; dStreak++;
    $('#dScore').textContent = dScore; $('#dStreak').textContent = dStreak;
    $('#dTarget').classList.add('ok'); $('#dHint').textContent = 'מצוין!';
    if (S.tunedSound) Audio.beep(1568, .15, .1);
    if (dStreak % 8 === 0 && dLevel < LEVELS.length - 1) { dLevel++; $('#dLevel').textContent = dLevel + 1; toast('עלית לשלב ' + (dLevel + 1)); }
    dHold = -12; setTimeout(() => dOn && dPick(), 900);
  }
}
function dStop() { dOn = false; setIco($('#dStart'), 'mic'); $('#dStart').classList.remove('live'); }
$('#dStart').onclick = async () => {
  if (dOn) { dStop(); $('#dHint').textContent = 'עצרת. לחץ שוב כדי להמשיך'; return; }
  try { await Audio.startMic(); } catch (e) { toast('צריך לאשר גישה למיקרופון'); return; }
  dOn = true; setIco($('#dStart'), 'pause'); $('#dStart').classList.add('live'); dPick(); requestAnimationFrame(dLoop);
};
$('#dSkip').onclick = () => { dStreak = 0; $('#dStreak').textContent = 0; dPick(); };
$('#dHear').onclick = () => { const { root, type } = parseKey(dKey); strum(chordVoicings(root, type)[0].frets); };

// -- מעברים --
const SW_CHORDS = ['G:maj', 'C:maj', 'D:maj', 'E:min', 'A:min', 'E:maj', 'A:maj', 'D:min', 'F:maj', 'G:7', 'C:7', 'D:7', 'E:7', 'A:7', 'B:7', 'B:min'];
function fillSw() {
  ['#swA', '#swB'].forEach((id, j) => {
    const cur = $(id).value || SW_CHORDS[j];
    $(id).innerHTML = SW_CHORDS.map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${keyName(k)}</option>`).join('');
  });
  swShow();
}
let swOn = false, swNowK = 0, swCount = 0, swEnd = 0, swHold = 0, swLast = 0;
function swShow() {
  const a = $('#swA').value, b = $('#swB').value;
  $('#swNow').textContent = keyName(swNowK ? b : a); $('#swNext').textContent = keyName(swNowK ? a : b);
}
$('#swA').onchange = $('#swB').onchange = () => { swNowK = 0; swShow(); };
function swAdvance() {
  swCount++; $('#swCount').textContent = swCount; swNowK ^= 1; swHold = -6; swShow();
  if (S.tunedSound) Audio.beep(1320, .08, .08);
}
function swLoop(ts) {
  if (!swOn) return;
  requestAnimationFrame(swLoop);
  if (ts - swLast < 60) return; swLast = ts;
  const left = Math.max(0, Math.ceil((swEnd - performance.now()) / 1000));
  $('#swTime').textContent = left;
  if (!left) { swFinish(); return; }
  if (!Audio.micOn()) return;
  const r = Audio.chroma(); if (!r) return;
  const { root, type } = parseKey(swNowK ? $('#swB').value : $('#swA').value);
  const m = r.rms > 0.008 ? chordMatch(r.c, root, type) : 0;
  swHold = m > 0.5 ? swHold + 1 : Math.max(Math.min(swHold, 0), swHold - 1);
  $('#swMeter').style.width = Math.max(0, Math.min(100, swHold / 5 * 100)) + '%';
  if (swHold >= 5) swAdvance();
}
function swStop() { swOn = false; setIco($('#swStart'), 'play'); $('#swStart').classList.remove('live'); }
function swFinish() {
  swStop();
  if (swCount > S.swBest) { S.swBest = swCount; save(); toast('שיא חדש: ' + swCount + ' מעברים בדקה!'); }
  else toast(swCount + ' מעברים בדקה');
  $('#swBest').textContent = S.swBest;
}
$('#swStart').onclick = async () => {
  if (swOn) { swStop(); return; }
  try { await Audio.startMic(); } catch (e) { toast('בלי מיקרופון – הקש על האקורד בכל מעבר'); }
  swOn = true; swCount = 0; swNowK = 0; swHold = 0; swEnd = performance.now() + 60000;
  $('#swCount').textContent = 0; setIco($('#swStart'), 'pause'); $('#swStart').classList.add('live'); swShow(); requestAnimationFrame(swLoop);
};
$('#swFace').onclick = () => { if (swOn) swAdvance(); };

// -- אוזן --
let eMode = 'note', eAns = null, eOk = 0, eBad = 0, ePlay = null, eDone = false;
const INTERVALS = [['סקונדה קטנה', 1], ['סקונדה גדולה', 2], ['טרצה קטנה', 3], ['טרצה גדולה', 4], ['קווארטה', 5], ['טריטון', 6], ['קווינטה', 7], ['סקסטה קטנה', 8], ['סקסטה גדולה', 9], ['ספטימה קטנה', 10], ['ספטימה גדולה', 11], ['אוקטבה', 12]];
function eOptions() {
  if (eMode === 'note') return NOTE_NAMES.map((n, k) => [pcName(k), k]);
  if (eMode === 'quality') return [['מז׳ור', 'maj'], ['מינור', 'min']];
  return INTERVALS;
}
function eRender() {
  $('#eAnswers').innerHTML = eOptions().map(([l, v]) => `<button data-v="${v}">${l}</button>`).join('');
  $('#eOk').textContent = eOk; $('#eBad').textContent = eBad;
  $('#ePct').textContent = eOk + eBad ? Math.round(eOk / (eOk + eBad) * 100) + '%' : '–';
}
$('#earSeg').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  eMode = b.dataset.e; eAns = null; ePlay = null;
  $$('#earSeg .chip').forEach(x => x.classList.toggle('on', x === b));
  $('#eHint').textContent = 'לחץ על הכפתור הירוק כדי לשמוע';
  eRender();
};
function eNew() {
  eDone = false;
  if (eMode === 'note') { const m = 52 + Math.floor(Math.random() * 18); eAns = m % 12; ePlay = () => Audio.pluck(midiToFreq(m, S.a4), 0, 2, .35); }
  else if (eMode === 'quality') {
    const root = 48 + Math.floor(Math.random() * 12), q = Math.random() < .5 ? 'maj' : 'min';
    eAns = q; const iv = q === 'maj' ? [0, 4, 7, 12] : [0, 3, 7, 12];
    ePlay = () => iv.forEach((i, k) => Audio.pluck(midiToFreq(root + i, S.a4), k * .05, 2.2, .22));
  } else {
    const root = 48 + Math.floor(Math.random() * 12), iv = INTERVALS[Math.floor(Math.random() * INTERVALS.length)][1];
    eAns = iv; ePlay = () => { Audio.pluck(midiToFreq(root, S.a4), 0, 1.4, .3); Audio.pluck(midiToFreq(root + iv, S.a4), .75, 1.6, .3); };
  }
}
$('#ePlay').onclick = () => { if (ePlay == null || eDone) { eNew(); eRender(); } ePlay(); $('#eHint').textContent = 'מה שמעת?'; };
$('#eAnswers').onclick = e => {
  const b = e.target.closest('button'); if (!b || ePlay == null || eDone) return;
  const right = String(eAns) === b.dataset.v;
  b.classList.add(right ? 'right' : 'wrong');
  if (right) { eOk++; eDone = true; $('#eHint').textContent = 'נכון! לחץ לשאלה הבאה'; }
  else { eBad++; $('#eHint').textContent = 'לא בדיוק, נסה שוב'; ePlay(); }
  $('#eOk').textContent = eOk; $('#eBad').textContent = eBad;
  $('#ePct').textContent = Math.round(eOk / (eOk + eBad) * 100) + '%';
};

// =====================================================
// הדרכות והגדרות
// =====================================================
const TH = { start: 'g6', tuner: 'g1', manual: 'g1', tunings: 'g4', metro: 'g2', chords: 'g3', train: 'g7', install: 'g5' };
const TI = { start: 'help', tuner: 'tuner', manual: 'wave', tunings: 'sliders', metro: 'metro', chords: 'chord', train: 'star', install: 'check' };
const learnRow = (t, kind) => `<button class="it" data-${kind}="${t.id}"><span class="th ${TH[t.id] || 'g6'}">${ico(TI[t.id] || 'video')}</span><span class="tx"><b>${t.title}</b><span>${kind === 'v' ? 'סרטון · ' : 'מדריך מונפש · '}${t.steps.length} שלבים</span></span><span class="go">${ico('play')}</span></button>`;
$('#tutList').innerHTML = Tutorials.list.map(t => learnRow(t, 'tut')).join('');
$('#videoList').innerHTML = Tutorials.list.map(t => learnRow(t, 'v')).join('');
$('#learnChips').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  $$('#learnChips .chip').forEach(c => c.classList.toggle('on', c === b));
  $('#tutList').hidden = b.dataset.l !== 'tut'; $('#videoList').hidden = b.dataset.l !== 'vid';
};
$('#videoList').onclick = e => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  const t = Tutorials.list.find(x => x.id === b.dataset.v);
  $('#vpTitle').textContent = t.title;
  const v = $('#vpVideo'); v.src = 'videos/' + t.id + '.mp4'; v.poster = 'videos/' + t.id + '.jpg';
  $('#vplayer').hidden = false; v.play().catch(() => {});
};
const closeVideo = () => { const v = $('#vpVideo'); v.pause(); v.removeAttribute('src'); v.load(); $('#vplayer').hidden = true; };
$('#vpClose').onclick = closeVideo;
$('#vplayer').onclick = e => { if (e.target.id === 'vplayer') closeVideo(); };

function bindSetting(id, key, kind) {
  const el = $('#' + id);
  if (kind === 'check') el.checked = S[key]; else el.value = S[key];
  const out = $('#' + id + 'Out'); if (out) out.textContent = S[key];
  el.oninput = el.onchange = () => {
    S[key] = kind === 'check' ? el.checked : kind === 'num' ? +el.value : el.value;
    if (out) out.textContent = S[key];
    save(); renderTuner(); renderChords(); fillSw(); eRender();
  };
}
bindSetting('a4', 'a4', 'num'); bindSetting('tol', 'tol', 'num'); bindSetting('notation', 'notation');
bindSetting('flats', 'flats', 'check'); bindSetting('tunedSound', 'tunedSound', 'check');
bindSetting('vibrate', 'vibrate', 'check'); bindSetting('autoNext', 'autoNext', 'check');
$('#ver').textContent = VERSION;

if ('serviceWorker' in navigator && !window.Capacitor && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ---------- הפעלה ----------
renderTuner(); renderMetro(); renderChords(); fillSw(); eRender(); dPick(); idle(); micUI();
$('#swBest').textContent = S.swBest;
document.addEventListener('visibilitychange', () => { if (document.hidden) setRef(false); });
show(document.getElementById('s-' + hashId()) ? hashId() : 'home');
if (store.get('micOk', false) && navigator.permissions) {
  navigator.permissions.query({ name: 'microphone' }).then(p => { if (p.state === 'granted') micStart(); }).catch(() => {});
}
if (!store.get('seenIntro', false) && !/rec=/.test(location.search)) { store.set('seenIntro', true); setTimeout(() => Tutorials.open('start'), 400); }
}
