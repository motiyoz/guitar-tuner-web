// גיבוי מלא לקובץ, שחזור מקובץ, ושיתוף קבצים (משמש גם את ההקלטות)
'use strict';
{
const { $, store, toast } = App;
const native = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const call = (p, m, o) => Capacitor.nativePromise(p, m, o);

function b64(blob) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
}
// שומר ומשתף קובץ: באפליקציה דרך חלון השיתוף, בדפדפן בשיתוף או בהורדה
async function shareFile(name, blob, title) {
  if (native()) {
    const data = await b64(blob);
    const { uri } = await call('Filesystem', 'writeFile', { path: name, data, directory: 'CACHE' });
    await call('Share', 'share', { title, dialogTitle: title, files: [uri] });
    return;
  }
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function snapshot() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gt.')) data[k] = localStorage.getItem(k); }
  return { app: 'guitar-tuner', v: 1, at: Date.now(), data };
}
async function exportAll() {
  const d = new Date(), stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const blob = new Blob([JSON.stringify(snapshot())], { type: 'application/json' });
  try { await shareFile('guitar-backup-' + stamp + '.json', blob, 'גיבוי הגיטרה'); store.set('lastBackup', Date.now()); renderInfo(); }
  catch (e) { toast('לא הצלחתי לשמור את הגיבוי'); }
}
function importText(txt) {
  let j; try { j = JSON.parse(txt); } catch (e) { toast('הקובץ לא נראה כמו גיבוי של האפליקציה'); return; }
  if (!j || j.app !== 'guitar-tuner' || !j.data) { toast('הקובץ לא נראה כמו גיבוי של האפליקציה'); return; }
  Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith('gt.') && typeof v === 'string') localStorage.setItem(k, v); });
  toast('הגיבוי שוחזר. האפליקציה נטענת מחדש…', 2000);
  setTimeout(() => location.reload(), 1200);
}

// ---------- הגדרות ----------
const grp = document.createElement('div');
grp.innerHTML = `<h4 class="gh">גיבוי מלא</h4>
  <div class="group xfer">
    <p class="xnote">כל ההתקדמות, השירים, המהלכים וההגדרות בקובץ אחד. שומרים אותו בדרייב, בוואטסאפ או במייל, ובמכשיר אחר בוחרים "שחזור". ההקלטות לא נכללות, אפשר לשתף כל אחת בנפרד.</p>
    <div class="xrow"><button class="pill" id="bkSave">שמירת גיבוי</button><button class="pill ghost" id="bkLoad">שחזור מגיבוי</button></div>
    <small class="bk-info" id="bkInfo"></small>
    <input type="file" id="bkFile" accept=".json,application/json" hidden>
  </div>`;
const anchor = $('#courseReset').closest('.group');
anchor.before(...grp.children);
function renderInfo() {
  const t = store.get('lastBackup', 0);
  $('#bkInfo').textContent = t ? 'גיבוי אחרון: ' + new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }) : 'עוד לא נשמר גיבוי';
}
renderInfo();
$('#bkSave').onclick = exportAll;
let sure = 0;
$('#bkLoad').onclick = () => {
  if (Date.now() - sure > 2500) { sure = Date.now(); toast('השחזור מחליף את הנתונים כאן בנתונים מהקובץ. לחצו שוב כדי לבחור קובץ', 2500); return; }
  $('#bkFile').value = ''; $('#bkFile').click();
};
$('#bkFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => importText(String(r.result)); r.readAsText(f); };

App.files = { shareFile, native, snapshot, importText };
}
