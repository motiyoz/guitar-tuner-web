// מנוע זיהוי אקורדים: מודל Basic Pitch (רשת נוירונים מאומנת) מזהה את התווים,
// ומעליו: הדגשת הבס, זיהוי סולם, והחלקה לאורך זמן (ויטרבי)
'use strict';
window.ChordAI = (() => {
  const SR = 22050, FPS = SR / 256, LOW = 21;
  const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const TYPES = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10] };
  const W = [1, .9, .85, .7]; // משקל: יסוד, טרצה, קווינטה, ספטימה

  // ---------- טעינת המודל (רק כשצריך) ----------
  let ready = null;
  function load(base = 'lib/') {
    if (ready) return ready;
    ready = new Promise((ok, no) => {
      if (window.BP) return ok();
      const s = document.createElement('script'); s.src = base + 'bp.min.js';
      s.onload = ok; s.onerror = () => no(new Error('load'));
      document.head.appendChild(s);
    }).then(async () => {
      const tf = BP.tf;
      try { await tf.setBackend('webgl'); } catch (e) { await tf.setBackend('cpu'); }
      await tf.ready();
      const model = await tf.loadGraphModel(base + 'bp-model/model.json');
      return new BP.BasicPitch(model);
    });
    ready.catch(() => { ready = null; });
    return ready;
  }

  // ---------- המרה ל-22050 הרץ מונו ----------
  async function toMono22k(buf) {
    const len = Math.ceil(buf.duration * SR);
    const oc = new OfflineAudioContext(1, len, SR);
    const src = oc.createBufferSource(); src.buffer = buf; src.connect(oc.destination); src.start();
    const r = await oc.startRendering();
    return r.getChannelData(0);
  }
  function resample(data, from) {
    if (from === SR) return data;
    const ratio = from / SR, n = Math.floor(data.length / ratio), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * ratio, j = Math.floor(x), f = x - j;
      // ממוצע קטן לפני הדילול, נגד רעש גבוה
      const a = (data[j - 1] || 0) * .25 + data[j] * .5 + (data[j + 1] || 0) * .25;
      const b = data[j] * .25 + (data[j + 1] || 0) * .5 + (data[j + 2] || 0) * .25;
      out[i] = a + (b - a) * f;
    }
    return out;
  }

  // ---------- הרצת המודל ----------
  async function frames(bp, mono, onProgress) {
    const all = [];
    await bp.evaluateModel(mono, f => { for (const r of f) all.push(Float32Array.from(r)); }, p => onProgress && onProgress(p));
    return all;
  }

  // ---------- מתווים לאקורדים ----------
  const TPL = [];
  for (let r = 0; r < 12; r++) for (const t in TYPES) {
    const v = new Float32Array(12); TYPES[t].forEach((iv, i) => v[(r + iv) % 12] = W[i]);
    let n = 0; v.forEach(x => n += x * x); n = Math.sqrt(n);
    TPL.push({ r, t, v: v.map(x => x / n), key: NAMES[r] + ':' + t });
  }
  // פרופילי סולם (קרומהנסל)
  const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  function corr(a, b) { const ma = a.reduce((s, x) => s + x, 0) / 12, mb = b.reduce((s, x) => s + x, 0) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db || 1); }
  function keyOf(c) {
    let best = { s: -2 };
    for (let r = 0; r < 12; r++) for (const [m, P] of [['maj', KMAJ], ['min', KMIN]]) {
      const s = corr(c, P.map((_, i) => P[(i - r + 12) % 12])); if (s > best.s) best = { s, r, m };
    }
    const sc = (best.m === 'maj' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10, 11]).map(i => (best.r + i) % 12);
    return { root: best.r, mode: best.m, scale: sc };
  }
  // חלון זמן -> כרומה + בס
  function features(fr, a, b) {
    const c = new Float32Array(12), bass = new Float32Array(12); let e = 0;
    for (let f = a; f < b; f++) {
      const row = fr[f]; let low = -1;
      for (let i = 0; i < row.length; i++) {
        const v = row[i]; if (v < .12) continue;
        const m = LOW + i, pc = m % 12, w = v * (m < 48 ? .8 : m > 84 ? .5 : 1);
        c[pc] += w; e += v;
        if (low < 0 && m < 57 && v > .25) low = m;
      }
      if (low >= 0) bass[low % 12] += 1;
    }
    return { c, bass, e: e / Math.max(1, b - a) };
  }
  function scores(ft, key) {
    const mx = Math.max(...ft.c) || 1, c = ft.c.map(x => x / mx);
    let n = 0; c.forEach(x => n += x * x); n = Math.sqrt(n) || 1;
    const bm = Math.max(...ft.bass);
    return TPL.map(T => {
      let s = 0; for (let i = 0; i < 12; i++) s += c[i] * T.v[i]; s /= n;
      if (bm > 0) { if (ft.bass[T.r] === bm) s += .14; else if (TYPES[T.t].some(iv => ft.bass[(T.r + iv) % 12] === bm)) s += .03; }
      if (T.t === '7') s -= .04; // מעדיפים משולש כשאין עדות ברורה לספטימה
      if (key && TYPES[T.t].slice(0, 3).every(iv => key.scale.includes((T.r + iv) % 12))) s += .05;
      return s;
    });
  }
  // ויטרבי: אקורד לא מתחלף בלי סיבה טובה
  function viterbi(S, sw = 2.2, beta = 14) {
    const n = S.length, K = TPL.length; if (!n) return [];
    let prev = S[0].map(s => s * beta); const back = [];
    for (let t = 1; t < n; t++) {
      let bi = 0; for (let k = 1; k < K; k++) if (prev[k] > prev[bi]) bi = k;
      const cur = new Float32Array(K), bk = new Int16Array(K);
      for (let k = 0; k < K; k++) {
        const stay = prev[k], jump = prev[bi] - sw;
        if (stay >= jump) { cur[k] = stay; bk[k] = k; } else { cur[k] = jump; bk[k] = bi; }
        cur[k] += S[t][k] * beta;
      }
      back.push(bk); prev = cur;
    }
    let k = 0; for (let i = 1; i < K; i++) if (prev[i] > prev[k]) k = i;
    const path = [k]; for (let t = n - 2; t >= 0; t--) { k = back[t][k]; path.push(k); }
    return path.reverse();
  }
  // ניתוח שלם של שיר: מחזיר [{t, d, key}]
  function decode(fr, hop = .2) {
    const H = Math.max(1, Math.round(hop * FPS)), N = Math.floor(fr.length / H);
    const fts = []; const tot = new Float32Array(12);
    for (let i = 0; i < N; i++) { const f = features(fr, i * H, (i + 1) * H); fts.push(f); f.c.forEach((v, j) => tot[j] += v); }
    const key = keyOf(Array.from(tot));
    const S = fts.map(f => scores(f, key));
    const path = viterbi(S);
    const silent = fts.map(f => f.e < .15);
    let segs = [];
    path.forEach((k, i) => {
      const id = silent[i] ? -1 : k, t = i * H / FPS;
      const last = segs[segs.length - 1];
      if (last && last.id === id) last.d = t + H / FPS - last.t; else segs.push({ id, t, d: H / FPS });
    });
    // קטעים קצרים מדי מתמזגים בשכנים
    for (let pass = 0; pass < 2; pass++) {
      segs = segs.filter((s, i) => {
        if (s.d >= .6 || segs.length < 2) return true;
        const nb = segs[i - 1] || segs[i + 1]; nb.d += s.d; if (nb === segs[i + 1]) nb.t = s.t; return false;
      });
      segs = segs.reduce((a, s) => { const l = a[a.length - 1]; if (l && l.id === s.id) l.d += s.d; else a.push(s); return a; }, []);
    }
    return { key, segs: segs.map(s => ({ t: +s.t.toFixed(2), d: +s.d.toFixed(2), key: s.id < 0 ? null : TPL[s.id].key })) };
  }

  // ---------- האזנה חיה ----------
  // כל שנייה מריצים את המודל על השנייתיים האחרונות, ומחליקים בין חלונות
  function live(bp, onChord) {
    let ctx, src, sp, stream, buf = new Float32Array(0), busy = false, stopped = false, post = null, keyAcc = new Float32Array(12), timer;
    const N = SR * 2;
    (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (stopped) return stream.getTracks().forEach(t => t.stop());
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      src = ctx.createMediaStreamSource(stream); sp = ctx.createScriptProcessor(4096, 1, 1);
      const mute = ctx.createGain(); mute.gain.value = 0;
      src.connect(sp); sp.connect(mute); mute.connect(ctx.destination);
      sp.onaudioprocess = e => {
        const r = resample(e.inputBuffer.getChannelData(0), ctx.sampleRate);
        const nb = new Float32Array(Math.min(N, buf.length + r.length));
        nb.set(buf.subarray(Math.max(0, buf.length + r.length - N)), 0); nb.set(r.subarray(Math.max(0, r.length - N)), nb.length - Math.min(r.length, N));
        buf = nb;
      };
      timer = setInterval(tick, 700);
    })().catch(e => onChord({ error: e }));
    async function tick() {
      if (busy || stopped || buf.length < N * .9) return;
      busy = true;
      try {
        let rms = 0; for (let i = buf.length - SR; i < buf.length; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / SR);
        if (rms < .004) { onChord({ key: null, quiet: true }); return; }
        const fr = await frames(bp, buf.slice());
        const tail = fr.slice(Math.floor(fr.length * .45));
        const f = features(tail, 0, tail.length);
        f.c.forEach((v, i) => keyAcc[i] = keyAcc[i] * .97 + v);
        const key = keyAcc.some(v => v > 0) ? keyOf(Array.from(keyAcc)) : null;
        const s = scores(f, key);
        // החלקה: האקורד הקודם מקבל יתרון קטן
        post = post ? s.map((v, k) => v + post[k] * .35) : s;
        let k = 0; for (let i = 1; i < post.length; i++) if (post[i] > post[k]) k = i;
        const conf = s[k];
        onChord({ key: f.e < .15 ? null : TPL[k].key, conf, songKey: key });
      } catch (e) { onChord({ error: e }); }
      finally { busy = false; }
    }
    return () => { stopped = true; clearInterval(timer); try { sp && sp.disconnect(); src && src.disconnect(); ctx && ctx.close(); } catch (e) {} stream && stream.getTracks().forEach(t => t.stop()); };
  }

  async function analyzeBuffer(audioBuf, onProgress) {
    const bp = await load();
    const mono = await toMono22k(audioBuf);
    const fr = await frames(bp, mono, onProgress);
    return decode(fr);
  }
  return { load, analyzeBuffer, decode, frames, live, toMono22k, keyName: k => k };
})();
