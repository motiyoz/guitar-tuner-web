// מסך הבית: תפריט תחתון, "היום שלי", שאלת רמה בפתיחה הראשונה, ולשוניות שמאחדות מסכים
'use strict';
{
const { $, $$, ico, store, S, save, toast } = App;

// ---------- לשוניות שמאחדות מסכים ----------
function seg(ids, labels, screens) {
  screens.forEach((id, j) => {
    const el = document.createElement('div');
    el.className = 'seg2';
    el.innerHTML = labels.map((l, i) => `<button class="${i === j ? 'on' : ''}" data-to="${ids[i]}">${l}</button>`).join('');
    $('#s-' + id + ' > header.bar').after(el);
    el.onclick = e => { const b = e.target.closest('[data-to]'); if (b && !b.classList.contains('on')) App.show(b.dataset.to, { how: 'fade' }); };
  });
}
seg(['metro', 'drums'], ['קליק', 'תופים'], ['metro', 'drums']);
seg(['chords', 'find'], ['ספריית אקורדים', 'מה האקורד?'], ['chords', 'find']);
$('#s-drums > header.bar h1').textContent = 'מטרונום ותופים';
$('#s-metro > header.bar h1').textContent = 'מטרונום ותופים';
$('#s-find > header.bar h1').textContent = 'אקורדים';

// ---------- תפריט תחתון ----------
let tab = store.get('homeTab', 'today');
const ADV_AT = 30; // אחוז בקורס שבו הכלים המתקדמים נפתחים למתחילים
const advOpen = () => S.level !== 'new' || S.showAdv || App.course.pct() >= ADV_AT;
function renderTab() {
  $$('#tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const adv = advOpen(); let hid = 0;
  $$('#homeList .it').forEach(it => {
    const inTab = it.dataset.cat.split(' ').includes(tab);
    const lock = it.hasAttribute('data-adv') && !adv;
    if (inTab && lock) hid++;
    it.hidden = !inTab || lock;
  });
  const today = tab === 'today';
  $('#s-home .hello').hidden = !today;
  if ($('#today')) $('#today').hidden = !today;
  $('#myday').hidden = !today;
  $('#advNote').hidden = !hid;
  $('#advTx').textContent = hid === 1 ? 'עוד כלי אחד ייפתח כשתתקדמו בקורס.' : 'עוד ' + hid + ' כלים ייפתחו כשתתקדמו בקורס.';
  if (today) renderDay();
}
$('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; store.set('homeTab', tab); renderTab(); $('#s-home').scrollTo({ top: 0 }); };
$('#advShow').onclick = () => { S.showAdv = true; save(); renderTab(); toast('כל הכלים מוצגים'); };

// ---------- היום שלי ----------
const day = document.createElement('div');
day.className = 'myday'; day.id = 'myday';
($('#today') || $('#s-home .hello')).after(day);
function steps() {
  const out = [], R = App.review, C = App.course, P = App.practice;
  const due = R ? R.due().length : 0, rv = store.get('events', {}).review || 0;
  if (due) out.push({ k: 'review', t: 'חזרה חכמה', s: due + ' אקורדים מחכים לחזרה', i: 'repeat', done: false });
  const nx = C.nextLesson();
  const doneToday = Object.values(store.get('course', {})).some(t => new Date(t).toDateString() === new Date().toDateString());
  if (nx) out.push({ k: 'lesson', id: nx.id, t: 'השיעור הבא', s: C.lessonName(nx), i: 'chord', done: doneToday });
  else if (App.scales) { const L = App.scales.LESSONS.find(l => !App.scales.done()[l.id]); if (L) out.push({ k: 'scales', t: 'הסולם הבא', s: 'קורס הסולמות', i: 'wave', done: false }); }
  const plan = !!P.plans()[P.dayKey()];
  out.push({ k: 'plan', t: 'אימון יומי', s: (S.goal || 10) + ' דקות מודרכות', i: 'metro', done: plan });
  return out;
}
function renderDay() {
  const st = steps(), cur = st.findIndex(s => !s.done);
  day.innerHTML = `<h4 class="md-h">היום שלי</h4>` + st.map((s, j) => `<button class="md-it${s.done ? ' done' : ''}${j === cur ? ' now' : ''}" data-k="${s.k}"${s.id ? ` data-id="${s.id}"` : ''}>
    <span class="md-n">${s.done ? ico('check') : j + 1}</span><span class="tx"><b>${s.t}</b><span class="${s.k === 'lesson' ? 'lat' : ''}">${s.s}</span></span>${j === cur ? '<span class="md-go">עכשיו</span>' : ''}</button>`).join('')
    + (cur < 0 ? '<p class="md-all">סיימתם את כל מה שתוכנן להיום. כל הכבוד!</p>' : '');
}
day.onclick = e => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  const k = b.dataset.k;
  if (k === 'review') App.show('review');
  else if (k === 'lesson') App.course.openLesson(b.dataset.id);
  else if (k === 'scales') App.show('scales');
  else App.show('plan');
};

// ---------- שאלת רמה בפתיחה הראשונה ----------
const LV = [['new', 'מתחיל לגמרי', 'עוד לא ניגנתי, או רק כמה פעמים'], ['some', 'יודע כמה אקורדים', 'מנגן קצת ורוצה להתקדם'], ['play', 'כבר מנגן', 'מחפש כלים, שירים ואתגרים']];
function askLevel() {
  const o = document.createElement('div');
  o.className = 'lvq';
  o.innerHTML = `<div class="lvq-card"><h2>ברוכים הבאים!</h2><p>שאלה אחת לפני שמתחילים: איך אתם מנגנים היום?</p>
    ${LV.map(([id, t, s]) => `<button class="it lvq-it" data-l="${id}"><span class="tx"><b>${t}</b><span>${s}</span></span></button>`).join('')}
    <small>אפשר לשנות את זה בכל רגע בהגדרות.</small></div>`;
  $('#app').appendChild(o);
  o.onclick = e => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    setLevel(b.dataset.l); o.remove();
    if (!store.get('seenIntro', false)) { store.set('seenIntro', true); setTimeout(() => Tutorials.open('start'), 300); }
  };
}
function setLevel(l) {
  S.level = l; save();
  tab = l === 'play' ? 'tools' : 'today'; store.set('homeTab', tab);
  if ($('#level')) $('#level').value = l;
  renderTab();
}
// בחירה בהגדרות
const lg = document.createElement('label');
lg.className = 'row-s';
lg.innerHTML = 'הרמה שלי<select id="level">' + LV.map(([id, t]) => `<option value="${id}">${t}</option>`).join('') + '</select>';
$('#lefty').closest('.group').prepend(lg);
$('#level').value = S.level || 'some';
$('#level').onchange = e => setLevel(e.target.value);

App.hooks.home.push(renderTab);
App.hooks.show.push(id => document.body.classList.toggle('at-home', id === 'home'));
App.hooks.start.push(() => { renderTab(); if (!S.level && !/rec=/.test(location.search)) askLevel(); });
App.home = { renderTab, renderDay, setLevel };
}
