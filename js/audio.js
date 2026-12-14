// מנוע שמע: מיקרופון, זיהוי גובה צליל (YIN), כרומה לאקורדים, סינתיסייזר
'use strict';

const Audio = (() => {
  let ctx = null, stream = null, src = null, analyser = null, hp = null;
  let buf = null, fbuf = null;

  function context() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  async function startMic() {
    const c = context();
    if (stream) return true;
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    src = c.createMediaStreamSource(stream);
    hp = c.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 25;
    analyser = c.createAnalyser();
    analyser.fftSize = 8192;
    analyser.smoothingTimeConstant = 0;
    src.connect(hp); hp.connect(analyser);
    buf = new Float32Array(analyser.fftSize);
    fbuf = new Float32Array(analyser.frequencyBinCount);
    return true;
  }

  function stopMic() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
    if (src) src.disconnect();
    src = null; analyser = null;
  }

  const micOn = () => !!stream;

  // YIN: מחזיר {freq, clarity, rms}
  function detectPitch(minF = 27, maxF = 1600) {
    if (!analyser) return null;
    analyser.getFloatTimeDomainData(buf);
    const sr = ctx.sampleRate;
    // חלון קצר לתדרים גבוהים – חוסך חישוב
    const need = Math.min(buf.length, Math.pow(2, Math.ceil(Math.log2(sr / minF * 2.4))));
    const x = need < buf.length ? buf.subarray(buf.length - need) : buf;
    let rms = 0;
    for (let i = 0; i < x.length; i++) rms += x[i] * x[i];
    rms = Math.sqrt(rms / x.length);
    const maxTau = Math.min(Math.floor(sr / minF), (x.length >> 1) - 1);
    const minTau = Math.max(2, Math.floor(sr / maxF));
    const W = x.length - maxTau;
    const d = new Float32Array(maxTau + 1);
    // הפרש ריבועי
    for (let tau = 1; tau <= maxTau; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const v = x[i] - x[i + tau]; s += v * v; }
      d[tau] = s;
    }
    // נרמול מצטבר
    d[0] = 1; let run = 0;
    for (let tau = 1; tau <= maxTau; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
    const th = 0.15;
    let tau = -1;
    for (let t = minTau; t <= maxTau; t++) {
      if (d[t] < th) { while (t + 1 <= maxTau && d[t + 1] < d[t]) t++; tau = t; break; }
    }
    if (tau < 0) {
      let best = 1, bt = -1;
      for (let t = minTau; t <= maxTau; t++) if (d[t] < best) { best = d[t]; bt = t; }
      if (best > 0.35) return { freq: 0, clarity: 0, rms };
      tau = bt;
    }
    // אינטרפולציה פרבולית
    let bt = tau;
    if (tau > 1 && tau < maxTau) {
      const a = d[tau - 1], b = d[tau], c = d[tau + 1];
      const den = a + c - 2 * b;
      if (den) bt = tau + (a - c) / (2 * den);
    }
    return { freq: sr / bt, clarity: 1 - d[tau], rms };
  }

  // פרופיל כרומטי: 12 ערכים מנורמלים
  function chroma() {
    if (!analyser) return null;
    analyser.getFloatFrequencyData(fbuf);
    analyser.getFloatTimeDomainData(buf);
    let rms = 0;
    for (let i = 0; i < buf.length; i += 4) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / (buf.length / 4));
    const sr = ctx.sampleRate, n = analyser.fftSize;
    const c = new Float32Array(12);
    for (let k = 1; k < fbuf.length; k++) {
      const f = k * sr / n;
      if (f < 70) continue;
      if (f > 1400) break;
      const mag = Math.pow(10, fbuf[k] / 20);
      const m = 69 + 12 * Math.log2(f / 440);
      const pc = ((Math.round(m) % 12) + 12) % 12;
      const w = 1 - Math.min(1, Math.abs(m - Math.round(m)) * 2);
      c[pc] += mag * mag * w;
    }
    const max = Math.max(...c) || 1;
    return { c: Array.from(c, v => v / max), rms };
  }

  // מיתר מנוגן (Karplus-Strong)
  function pluck(freq, when = 0, dur = 2.2, gain = 0.35) {
    const c = context();
    const sr = c.sampleRate, len = Math.floor(sr * dur);
    const b = c.createBuffer(1, len, sr), out = b.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0;
    const decay = freq < 150 ? 0.998 : 0.996;
    for (let i = 0; i < len; i++) {
      const nx = (p + 1) % N;
      const v = ring[p];
      ring[p] = decay * 0.5 * (ring[p] + ring[nx]);
      out[i] = v;
      p = nx;
    }
    const s = c.createBufferSource(); s.buffer = b;
    const g = c.createGain(); g.gain.value = gain;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3500;
    s.connect(lp); lp.connect(g); g.connect(c.destination);
    s.start(c.currentTime + when);
    return s;
  }

  // צליל ייחוס רציף
  let held = null;
  function tone(freq) {
    stopTone();
    const c = context();
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 2;
    const g2 = c.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(0.22, c.currentTime + 0.05);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(c.destination);
    o.start(); o2.start();
    held = { o, o2, g };
  }
  function stopTone() {
    if (!held) return;
    const c = context();
    held.g.gain.setTargetAtTime(0, c.currentTime, 0.03);
    const h = held; held = null;
    setTimeout(() => { try { h.o.stop(); h.o2.stop(); } catch (e) {} }, 200);
  }

  function beep(freq = 1320, dur = 0.12, gain = 0.2, when = 0) {
    const c = context();
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = freq;
    const t = c.currentTime + when;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // קליק מטרונום בזמן מדויק
  function click(time, kind) {
    const c = context();
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = kind === 'accent' ? 1600 : kind === 'sub' ? 700 : 1000;
    const v = kind === 'accent' ? 0.5 : kind === 'sub' ? 0.15 : 0.32;
    g.gain.setValueAtTime(v, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    o.connect(g); g.connect(c.destination);
    o.start(time); o.stop(time + 0.06);
  }

  // מכה מושתקת: רעש קצר ומסונן
  function chuck(when = 0, gain = 0.35) {
    const c = context(), len = Math.floor(c.sampleRate * 0.06);
    const b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const s = c.createBufferSource(); s.buffer = b;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(c.destination);
    s.start(c.currentTime + Math.max(0, when));
  }

  // זיהוי פריטות (התקפות): קורא ל-cb עם זמן השעון של ההקשר
  function onsets(cb) {
    if (!hp) return null;
    const c = ctx, sr = c.sampleRate, N = 512, HOP = 64;
    const sp = c.createScriptProcessor(N, 1, 1), mute = c.createGain(); mute.gain.value = 0;
    let floor = 1e-5, prev = 1e-5, last = -1;
    sp.onaudioprocess = e => {
      const x = e.inputBuffer.getChannelData(0), t0 = e.playbackTime - N / sr;
      for (let h = 0; h < N; h += HOP) {
        let en = 0; for (let i = h; i < h + HOP; i++) en += x[i] * x[i];
        en /= HOP;
        const t = t0 + h / sr;
        if (en > floor * 10 && en > prev * 3.5 && en > 2e-5 && t - last > 0.09) { last = t; cb(t, en); }
        else floor = Math.max(1e-6, floor * 0.997 + en * 0.003);
        prev = prev * 0.6 + en * 0.4;
      }
    };
    hp.connect(sp); sp.connect(mute); mute.connect(c.destination);
    return () => { try { hp.disconnect(sp); } catch (e) {} sp.disconnect(); sp.onaudioprocess = null; };
  }

  return { onsets, chuck, context, startMic, stopMic, micOn, detectPitch, chroma, pluck, tone, stopTone, beep, click };
})();
