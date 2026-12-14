// מדריכים מונפשים בעברית
'use strict';

const Tutorials = (() => {
  const C = { lime: '#c8f169', onLime: '#16200a', warm: '#f08a5d', ink: '#f4f3f7', mute: '#8e8b98', card: '#1b1a21', card2: '#25242c', bg: '#0e0d12' };

  // ---------- סגנונות האנימציה ----------
  const css = `
  .ts text{font-family:Heebo,'Plus Jakarta Sans',Arial,sans-serif;stroke:none}
  @keyframes tsPulse{0%{r:8;opacity:.9}100%{r:30;opacity:0}}
  .ts .tap{fill:none;stroke:#ffffff;stroke-width:3;animation:tsPulse 1.2s ease-out infinite}
  .ts .tapdot{fill:#ffffff;opacity:.9}
  @keyframes tsVib{0%,100%{transform:translateY(0)}25%{transform:translateY(-3px)}75%{transform:translateY(3px)}}
  .ts .vib{animation:tsVib .09s linear infinite}
  @keyframes tsTune{0%{transform:rotate(-48deg)}55%{transform:rotate(-10deg)}80%,100%{transform:rotate(0deg)}}
  @keyframes tsTuneHi{0%{transform:rotate(45deg)}55%{transform:rotate(12deg)}80%,100%{transform:rotate(0deg)}}
  @keyframes tsWob{0%,100%{transform:rotate(-30deg)}50%{transform:rotate(-24deg)}}
  .ts .ndl{transform-origin:200px 200px}
  .ts .n-tune{animation:tsTune 4s ease-out forwards}
  .ts .n-hi{animation:tsTuneHi 4s ease-out forwards}
  .ts .n-low{animation:tsWob 1s ease-in-out infinite}
  @keyframes tsSpin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
  @keyframes tsSpinR{from{transform:rotate(0)}to{transform:rotate(-360deg)}}
  .ts .spin{transform-box:fill-box;transform-origin:center;animation:tsSpin 2s linear infinite}
  .ts .spinr{transform-box:fill-box;transform-origin:center;animation:tsSpinR 2s linear infinite}
  @keyframes tsGlow{0%,60%{opacity:0}75%,100%{opacity:1}}
  .ts .glow{animation:tsGlow 4s forwards}
  @keyframes tsFade{0%{opacity:0;transform:translateY(8px)}100%{opacity:1;transform:none}}
  .ts .in{animation:tsFade .6s both}
  .ts .d1{animation-delay:.5s}.ts .d2{animation-delay:1.1s}.ts .d3{animation-delay:1.7s}.ts .d4{animation-delay:2.3s}.ts .d5{animation-delay:2.9s}
  @keyframes tsBeat{0%,100%{fill:${C.card2}}10%,30%{fill:${C.lime}}}
  .ts .beat{animation:tsBeat 2.67s infinite}
  @keyframes tsSwing{0%,100%{transform:rotate(-22deg)}50%{transform:rotate(22deg)}}
  .ts .swing{transform-origin:200px 236px;animation:tsSwing 1.33s ease-in-out infinite}
  @keyframes tsSlide{0%,20%{transform:translateX(0)}60%,100%{transform:translateX(70px)}}
  .ts .slide{animation:tsSlide 3s ease-in-out infinite alternate}
  @keyframes tsBlink{0%,49%{opacity:1}50%,100%{opacity:.25}}
  .ts .blink{animation:tsBlink 1s infinite}
  @keyframes tsFill{from{width:0}to{width:var(--w,280px)}}
  .ts .fillbar{animation:tsFill 3s ease-out forwards}
  @keyframes tsSwap{0%,45%{opacity:1}50%,95%{opacity:0}100%{opacity:1}}
  .ts .swapA{animation:tsSwap 3s infinite}
  .ts .swapB{animation:tsSwap 3s infinite;animation-delay:-1.5s}
  @keyframes tsDown{0%{transform:translateY(-40px);opacity:0}30%{opacity:1}100%{transform:translateY(0);opacity:1}}
  .ts .down{animation:tsDown 1.4s ease-out both}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);

  // ---------- רכיבי ציור ----------
  const svg = body => `<svg class="ts" viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const txt = (x, y, s, size = 18, fill = C.ink, w = 500, anchor = 'middle') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${w}" text-anchor="${anchor}">${s}</text>`;
  const tap = (x, y, delay = 0) => `<g style="animation-delay:${delay}s"><circle class="tapdot" cx="${x}" cy="${y}" r="7"/><circle class="tap" cx="${x}" cy="${y}" r="8" style="animation-delay:${delay}s"/></g>`;

  // חוגה עגולה בסגנון האפליקציה: שנתות סביב, סמן שנע, התו באמצע
  function dial(cls, note = 'A', sub = '2', col = C.ink, cx = 200, cy = 140, r = 105) {
    let t = '';
    for (let k = 0; k < 60; k++) {
      const a = k / 60 * Math.PI * 2, r2 = k % 5 ? r - 8 : r - 14;
      t += `<line x1="${cx + r * Math.sin(a)}" y1="${cy - r * Math.cos(a)}" x2="${cx + r2 * Math.sin(a)}" y2="${cy - r2 * Math.cos(a)}" stroke="${k === 0 ? C.lime : '#ffffff2a'}" stroke-width="${k === 0 ? 4 : 2}" stroke-linecap="round"/>`;
    }
    return `<circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="url(#dg)"/>
      <defs><radialGradient id="dg" cx=".5" cy=".4"><stop offset="0" stop-color="#2a2530"/><stop offset="1" stop-color="#141218"/></radialGradient></defs>${t}
      <g class="rot ${cls}" style="transform-origin:${cx}px ${cy}px"><circle cx="${cx}" cy="${cy - r}" r="9" fill="${col === C.lime ? C.lime : C.warm}" stroke="${C.bg}" stroke-width="3"/></g>
      ${txt(cx, cy + 22, note + `<tspan font-size="22" fill="${C.mute}">${sub}</tspan>`, 64, col, 800)}`;
  }
  const glow = (col = C.warm) => `<defs><radialGradient id="gl"><stop offset="0" stop-color="${col}" stop-opacity=".55"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs><ellipse cx="200" cy="130" rx="190" ry="140" fill="url(#gl)"/>`;
  const playBtn = (x, y, icon = 'mic', r = 30) => {
    const p = { mic: `<rect x="${x - 6}" y="${y - 14}" width="12" height="20" rx="6" fill="none" stroke="${C.onLime}" stroke-width="3"/><path d="M${x - 12} ${y}a12 12 0 0 0 24 0M${x} ${y + 12}v6" stroke="${C.onLime}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
      play: `<path d="M${x - 8} ${y - 12}l20 12-20 12z" fill="${C.onLime}"/>`, pause: `<path d="M${x - 6} ${y - 11}v22M${x + 6} ${y - 11}v22" stroke="${C.onLime}" stroke-width="4" stroke-linecap="round"/>` }[icon];
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.lime}"/>${p}`;
  };
  const chip = (x, y, w, label, on = false) => `<rect x="${x}" y="${y}" width="${w}" height="32" rx="16" fill="${on ? C.lime : C.card}"/>${txt(x + w / 2, y + 21, label, 14, on ? C.onLime : '#c9c6d2', on ? 700 : 500)}`;
  const circ = (x, y, label, on = false, done = false, r = 20) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${on ? C.ink : C.card}"/>${txt(x, y + 6, label, 16, on ? C.bg : C.ink, 700)}${done ? `<circle cx="${x + r * .75}" cy="${y - r * .75}" r="6" fill="${C.lime}" stroke="${C.bg}" stroke-width="2"/>` : ''}`;
  const track = (pct, y = 260) => `<rect x="60" y="${y - 2}" width="280" height="4" rx="2" fill="#ffffff26"/><rect x="60" y="${y - 2}" width="${2.8 * pct}" height="4" rx="2" fill="${C.lime}"/><circle cx="${60 + 2.8 * pct}" cy="${y}" r="9" fill="${C.lime}"/>`;
  const STR = ['E', 'A', 'D', 'G', 'B', 'E'];
  const strRow = (y, on = -1, done = [], dx = 50) => STR.map((n, k) => circ(200 + (k - 2.5) * dx, y, n, k === on, done.includes(k))).join('');

  function headstock(hi = -1, dir = 0) {
    let s = `<path d="M170 290 L170 210 Q160 120 175 40 Q200 22 225 40 Q240 120 230 210 L230 290 Z" fill="#6b3f22"/>
      <rect x="170" y="206" width="60" height="8" fill="${C.ink}" opacity=".85"/>`;
    const pegs = [[1, 160], [1, 115], [1, 70], [0, 70], [0, 115], [0, 160]];
    pegs.forEach(([side, y], k) => {
      const x = side ? 172 : 228, px = side ? 128 : 272, on = k === hi;
      s += `<line x1="${x}" y1="${y}" x2="${200 + (k - 2.5) * 8}" y2="210" stroke="${on ? C.lime : '#d8cfc2'}" stroke-width="${on ? 2.4 : 1.2}"/>`;
      s += `<rect x="${Math.min(x, px)}" y="${y - 4}" width="${Math.abs(px - x)}" height="8" fill="#b8b0a4"/>`;
      s += `<g class="${on && dir ? (dir > 0 ? 'spin' : 'spinr') : ''}"><ellipse cx="${px}" cy="${y}" rx="22" ry="14" fill="${on ? C.lime : '#d8cfc2'}"/><line x1="${px - 14}" y1="${y}" x2="${px + 14}" y2="${y}" stroke="${C.bg}" stroke-width="2"/></g>`;
      s += txt(side ? px - 44 : px + 44, y + 6, STR[k], 18, on ? C.lime : C.mute, 700);
    });
    return s;
  }

  function strings(vibIdx = -1) {
    let s = `<rect x="30" y="60" width="340" height="180" rx="16" fill="#6b3f22"/><circle cx="200" cy="150" r="58" fill="${C.bg}"/>`;
    for (let k = 0; k < 6; k++) {
      const y = 90 + k * 24;
      s += `<line class="${k === vibIdx ? 'vib' : ''}" x1="30" y1="${y}" x2="370" y2="${y}" stroke="${k === vibIdx ? C.lime : '#d8cfc2'}" stroke-width="${3.4 - k * .4}"/>`;
    }
    return s;
  }

  // טלפון עם מסך הבית (רשימה)
  const ROWS = [['מכוון', '#f08a5d'], ['מטרונום', '#5d8bf0'], ['אקורדים', '#43c59e'], ['אימון', '#f5c04e'], ['הדרכות', '#8e8b98']];
  function phoneHome(hi = -1) {
    let s = `<rect x="120" y="10" width="160" height="284" rx="26" fill="${C.bg}" stroke="#ffffff22" stroke-width="3"/>${txt(258, 48, 'הסטודיו שלי', 12, C.ink, 700, 'end')}`;
    ROWS.forEach(([n, c], k) => {
      const y = 66 + k * 42;
      s += `<g class="${k === hi ? '' : ''}"><rect x="226" y="${y}" width="32" height="32" rx="9" fill="${c}"/>${txt(218, y + 21, n, 13, k === hi ? C.lime : C.ink, 600, 'end')}<circle cx="146" cy="${y + 16}" r="10" fill="${C.card}"/></g>`;
    });
    return s;
  }
  function phoneScreen(inner, back = true) {
    return `<rect x="120" y="10" width="160" height="284" rx="26" fill="${C.bg}" stroke="#ffffff22" stroke-width="3"/>${back ? `<circle cx="256" cy="40" r="12" fill="${C.card}"/><path d="M253 34l6 6-6 6" stroke="${C.ink}" stroke-width="2" fill="none"/>` : ''}${inner}`;
  }

  function chordGrid(x, y, frets, scale = 1, labels = true) {
    const dx = 22 * scale, dy = 26 * scale;
    let s = '';
    for (let r = 0; r <= 4; r++) s += `<line x1="${x}" y1="${y + r * dy}" x2="${x + 5 * dx}" y2="${y + r * dy}" stroke="#ffffff50" stroke-width="1.3"/>`;
    for (let k = 0; k < 6; k++) s += `<line x1="${x + k * dx}" y1="${y}" x2="${x + k * dx}" y2="${y + 4 * dy}" stroke="#ffffff50" stroke-width="1.3"/>`;
    s += `<line x1="${x - 1}" y1="${y}" x2="${x + 5 * dx + 1}" y2="${y}" stroke="${C.ink}" stroke-width="5"/>`;
    frets.forEach((f, k) => {
      const cx = x + k * dx;
      if (f === null) s += `<path d="M${cx - 5} ${y - 20}l10 10m0-10l-10 10" stroke="${C.warm}" stroke-width="2"/>`;
      else if (f === 0) s += `<circle cx="${cx}" cy="${y - 14}" r="5.5" fill="none" stroke="${C.ink}" stroke-width="1.6"/>`;
      else s += `<circle cx="${cx}" cy="${y + (f - .5) * dy}" r="${9 * scale}" fill="${C.lime}"/>`;
    });
    if (labels) ['E', 'A', 'D', 'G', 'B', 'e'].forEach((n, k) => s += txt(x + k * dx, y + 4 * dy + 20, n, 13, C.mute));
    return s;
  }
  const C_SHAPE = [null, 3, 2, 0, 1, 0];

  // ---------- התוכן ----------
  const list = [
    { id: 'start', title: 'היכרות עם האפליקציה', sub: 'מסך הבית ומה יש בו', steps: [
      [svg(phoneHome() + ROWS.map((_, k) => `<rect class="in d${k + 1}" x="132" y="${62 + k * 42}" width="136" height="40" rx="10" fill="none" stroke="${C.lime}" stroke-width="2" opacity=".0"/>`).join('')),
        'בתחתית מסך הבית יש ארבע לשוניות: היום, ללמוד, להתאמן וכלים. בלשונית "היום" מחכה הצעד הבא שלכם.'],
      [svg(phoneHome(0) + tap(200, 82, .3)),
        'לוחצים על שורה כדי להיכנס לכלי. למשל, "מכוון" פותח את מסך הכיוון.'],
      [svg(phoneScreen(`<g transform="translate(200 120) scale(.45) translate(-200 -140)">${dial('n-tune', 'E', '2')}</g>${playBtn(200, 250, 'mic', 18)}`) + tap(256, 40, .4)),
        'בכל מסך יש חץ בפינה העליונה שמחזיר למסך הבית.'],
      [svg(phoneHome() + `<rect class="down" x="140" y="252" width="120" height="30" rx="15" fill="#3a3842"/>${txt(212, 272, 'מטרונום פועל', 11, C.ink, 600)}<circle cx="156" cy="267" r="10" fill="${C.lime}"/>`),
        'כשהמטרונום פועל ויוצאים ממנו, מופיע למטה פס קטן. לחיצה עליו מחזירה אליו.'],
      [svg(`${glow()}<circle cx="200" cy="130" r="64" fill="${C.card}"/>${txt(200, 152, '?', 70, C.lime, 800)}${tap(200, 130)}${txt(200, 262, 'כפתור העזרה נמצא בפינה העליונה', 18, C.mute)}`),
        'בכל מסך אפשר ללחוץ על סימן השאלה למעלה ולקבל הדרכה מונפשת על אותו מסך.'],
    ]},

    { id: 'tuner', title: 'כיוון גיטרה', sub: 'מצב אוטומטי, צעד אחר צעד', steps: [
      [svg(`${glow()}${dial('', '–', '')}${playBtn(200, 268, 'mic', 26)}${tap(200, 268, .5)}`),
        'לוחצים על הכפתור הירוק עם המיקרופון ומאשרים גישה. המכוון רק מאזין, ושום הקלטה לא נשמרת.'],
      [svg(strings(1) + txt(200, 280, 'פורטים על מיתר אחד בכל פעם', 18, C.mute)),
        'פורטים על מיתר אחד, למשל מיתר A (השני מלמעלה), ונותנים לו להדהד.'],
      [svg(`${glow()}${dial('n-low', 'A', '2')}${txt(200, 286, 'הדק מעט את היתד ⬆', 20, C.ink, 600)}`),
        'האפליקציה מזהה את המיתר לבד. כשהסמן הכתום משמאל לנקודה הירוקה, הצליל נמוך מדי.'],
      [svg(headstock(1, 1) + `<path d="M60 160 a40 40 0 1 1 0 .1" fill="none" stroke="${C.lime}" stroke-width="3" stroke-dasharray="6 6" opacity=".7"/>` + txt(60, 270, 'הדק', 20, C.lime, 700)),
        'כשהצליל נמוך מסובבים את היתד כדי להדק את המיתר, לאט ובקטנה.'],
      [svg(`${glow()}${dial('n-hi', 'A', '2')}${txt(200, 286, 'שחרר מעט את היתד ⬇', 20, C.ink, 600)}`),
        'אם הסמן עבר ימינה, הצליל גבוה מדי. משחררים מעט את המיתר.'],
      [svg(`${glow(C.lime)}${dial('n-tune', 'A', '2', C.lime)}<g class="glow">${txt(200, 286, '✓ מכוון', 24, C.lime, 800)}</g>`),
        'כשהסמן מגיע לנקודה הירוקה למעלה, הכול נצבע ירוק ונשמע צליל קצר: המיתר מכוון.'],
      [svg(`${strRow(130, -1, [])}${STR.map((_, k) => `<circle class="in d${Math.min(5, k + 1)}" cx="${200 + (k - 2.5) * 50 + 15}" cy="115" r="6" fill="${C.lime}" stroke="${C.bg}" stroke-width="2"/>`).join('')}${txt(200, 220, 'נקודה ירוקה = מיתר מכוון', 18, C.mute)}`),
        'עוברים כך על כל המיתרים. ליד כל מיתר מכוון מופיעה נקודה ירוקה. כדאי לעבור על כולם פעם נוספת בסוף.'],
    ]},

    { id: 'manual', title: 'מצב ידני וצליל ייחוס', sub: 'כיוון מיתר מסוים ולפי השמיעה', steps: [
      [svg(`${chip(250, 40, 90, 'גיטרה', true)}${chip(150, 40, 90, 'סטנדרטי')}${chip(60, 40, 80, 'אוטומטי')}${tap(100, 56, .2)}<g class="in d2">${['אוטומטי', 'ידני', 'כרומטי'].map((n, k) => `<rect x="70" y="${110 + k * 50}" width="260" height="40" rx="14" fill="${k === 1 ? C.lime : C.card}"/>${txt(316, 136 + k * 50, n, 16, k === 1 ? C.onLime : C.ink, 600, 'end')}`).join('')}</g>`),
        'הצ\'יפ "אוטומטי" פותח בחירה בין שלושה מצבים. ידני מכוון רק את המיתר שבחרת, וכרומטי מזהה כל תו.'],
      [svg(`${strRow(130, 3)}${tap(225, 130, .2)}${txt(200, 220, 'בוחרים מיתר בלחיצה', 20, C.mute)}`),
        'אפשר גם פשוט ללחוץ על מיתר בשורת המיתרים. המכוון עובר למצב ידני ומתייחס רק אליו.'],
      [svg(`<circle cx="120" cy="150" r="30" fill="${C.card}"/><circle cx="280" cy="150" r="30" fill="${C.card}"/><path d="M126 138l-12 12 12 12M274 138l12 12-12 12" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/>${playBtn(200, 150, 'mic', 40)}${tap(280, 150, .3)}${txt(200, 240, 'חצים: המיתר הקודם והבא', 18, C.mute)}`),
        'החצים שליד הכפתור הירוק עוברים למיתר הקודם או הבא.'],
      [svg(`${glow()}<circle cx="200" cy="140" r="54" fill="${C.lime}"/>${[0, 1, 2].map(k => `<path class="in d${k + 1}" d="M${264 + k * 20} ${112 - k * 8} q16 ${28 + k * 8} 0 ${56 + k * 16}" stroke="${C.lime}" stroke-width="3" fill="none"/>`).join('')}<path d="M176 140h6M188 126v28M200 116v48M212 126v28M224 136v8" stroke="${C.onLime}" stroke-width="4" stroke-linecap="round"/>${txt(200, 250, 'צליל ייחוס', 20, C.ink, 700)}`),
        'כפתור הגלים (שמאלה למטה) משמיע את התו הנכון ברציפות, כדי לכוון גם לפי השמיעה.'],
      [svg(`${strRow(130, 1, [0])}<circle class="slide" cx="${200 - 1.5 * 50}" cy="130" r="25" fill="none" stroke="${C.lime}" stroke-width="3"/>${txt(200, 220, 'מעבר אוטומטי למיתר הבא', 20, C.mute)}`),
        'כשמיתר מתכוונן, המכוון עובר לבד למיתר הבא. אפשר לכבות את זה בהגדרות.'],
    ]},

    { id: 'tunings', title: 'כלים וכיוונים', sub: 'Drop D, Open G, בס, יוקלילי ועוד', steps: [
      [svg(`${chip(250, 30, 90, 'גיטרה', true)}${tap(295, 46, .1)}${['גיטרה', 'בס 4 מיתרים', 'יוקלילי', 'כינור', 'עוד'].map((n, k) => `<g class="in d${k + 1}"><rect x="60" y="${84 + k * 40}" width="280" height="34" rx="12" fill="${k === 0 ? C.lime : C.card}"/>${txt(324, 106 + k * 40, n, 15, k === 0 ? C.onLime : C.ink, 600, 'end')}</g>`).join('')}`),
        'הצ\'יפ הראשון בראש המכוון בוחר כלי: גיטרה, בס, יוקלילי, כינור, עוד, מנדולינה ועוד.'],
      [svg(`${[['סטנדרטי', 'E A D G B E'], ['Drop D', 'D A D G B E'], ['חצי טון למטה', 'Eb Ab Db Gb Bb Eb'], ['Open G', 'D G D G B D'], ['DADGAD', 'D A D G A D']].map(([n, s], k) => `<g class="in d${k + 1}"><rect x="40" y="${30 + k * 48}" width="320" height="40" rx="14" fill="${k === 1 ? C.lime : C.card}"/>${txt(344, 56 + k * 48, n, 16, k === 1 ? C.onLime : C.ink, 700, 'end')}<text x="56" y="${56 + k * 48}" font-size="13" fill="${k === 1 ? C.onLime : C.mute}" direction="ltr">${s}</text></g>`).join('')}${tap(200, 98, 1.5)}`),
        'הצ\'יפ השני פותח רשימת כיוונים חלופיים. בוחרים אחד, והמיתרים מתעדכנים מיד.'],
      [svg(`${txt(200, 50, 'כיוון משלך', 22, C.ink, 700)}<rect x="60" y="70" width="280" height="40" rx="14" fill="${C.card}"/>${txt(326, 96, 'שם הכיוון', 15, C.mute, 400, 'end')}${['C', 'G', 'D', 'G', 'B', 'D'].map((n, k) => `<rect x="${44 + k * 54}" y="130" width="46" height="40" rx="12" fill="${C.card2}"/>${txt(67 + k * 54, 157, n, 17, C.ink, 700)}`).join('')}<rect x="120" y="200" width="160" height="44" rx="22" fill="${C.lime}"/>${txt(200, 228, 'שמור כיוון', 17, C.onLime, 700)}${tap(200, 222, 1)}`),
        'בתחתית רשימת הכיוונים אפשר ליצור כיוון משלך: נותנים שם, בוחרים תו לכל מיתר ושומרים.'],
      [svg(`${txt(200, 100, 'A4 = 440', 46, C.ink, 800)}${track(40, 150)}<circle class="slide" cx="172" cy="150" r="0"/>${txt(200, 220, 'הגדרות ← תדר ייחוס', 20, C.mute)}`),
        'בהגדרות (גלגל השיניים במסך הבית) אפשר לשנות את תדר הייחוס ואת מידת הדיוק הנדרשת.'],
    ]},

    { id: 'metro', title: 'מטרונום', sub: 'קצב, משקל, הקשה', steps: [
      [svg(`<circle cx="200" cy="140" r="100" stroke="${C.card2}" stroke-width="12" fill="none"/><circle cx="200" cy="140" r="100" stroke="${C.lime}" stroke-width="12" fill="none" stroke-dasharray="171 628" transform="rotate(-90 200 140)" stroke-linecap="round"/>${txt(200, 158, '90', 58, C.ink, 800)}${[0, 1, 2, 3].map(k => `<rect class="beat" style="animation-delay:${k * .667}s" x="${116 + k * 44}" y="262" width="36" height="8" rx="4"/>`).join('')}`),
        'המטרונום משמיע קליק קבוע ועוזר לנגן בקצב אחיד. הפסים למטה מהבהבים עם כל פעמה.'],
      [svg(`<circle cx="200" cy="140" r="100" stroke="${C.card2}" stroke-width="12" fill="none"/><g class="rot n-hi" style="transform-origin:200px 140px"><circle cx="200" cy="40" r="13" fill="${C.ink}" stroke="${C.bg}" stroke-width="4"/></g>${txt(200, 158, '90', 58, C.ink, 800)}<circle cx="70" cy="260" r="22" fill="${C.card}"/>${txt(70, 268, '−', 26)}<circle cx="330" cy="260" r="22" fill="${C.card}"/>${txt(330, 268, '+', 26)}`),
        'גוררים את העיגול הלבן סביב הטבעת כדי לשנות קצב. כפתורי הפלוס והמינוס משנים בעדינות.'],
      [svg(`${chip(286, 40, 70, '4/4', true)}${chip(206, 40, 70, '3/4')}${chip(126, 40, 70, '6/8')}${chip(46, 40, 70, '2/4')}${[['חלוקה', '♪♪'], ['הדגשה', '1'], ['טיימר', '5:00']].map(([a, b], k) => `<rect x="${262 - k * 104}" y="120" width="94" height="76" rx="18" fill="${C.card}"/>${txt(309 - k * 104, 146, a, 13, C.mute)}${txt(309 - k * 104, 178, b, 20, C.ink, 700)}`).join('')}${tap(205, 158, .8)}`),
        'בוחרים משקל בשורה העליונה. בכרטיסים: חלוקה לשמיניות או טריולות, הדגשת הפעמה הראשונה וטיימר לתרגול.'],
      [svg(`<circle cx="200" cy="140" r="40" fill="${C.card}"/><path d="M193 145v-18a5 5 0 0 1 10 0v12l10 3a5 5 0 0 1 4 6l-3 14h-18l-10-12 3-3a5 5 0 0 1 6 0" stroke="${C.ink}" stroke-width="2.5" fill="none"/>${tap(200, 140)}${tap(200, 140, .6)}${txt(200, 240, 'הקש לפחות פעמיים', 18, C.mute)}`),
        'מכירים את הקצב אבל לא את המספר? מקישים כמה פעמים על כפתור ההקשה, והמטרונום מחשב לבד.'],
    ]},

    { id: 'chords', title: 'ספריית אקורדים', sub: 'איך קוראים תרשים אקורד', steps: [
      [svg(`${chip(290, 24, 70, 'מז׳ור', true)}${chip(212, 24, 70, 'מינור')}${chip(134, 24, 70, '7')}${chip(56, 24, 70, 'maj7')}${['C', 'D', 'E', 'F', 'G', 'A'].map((n, k) => `<rect x="${270 - (k % 3) * 100}" y="${80 + Math.floor(k / 3) * 100}" width="90" height="90" rx="18" fill="${k === 4 ? C.lime : C.card}"/>${txt(315 - (k % 3) * 100, 132 + Math.floor(k / 3) * 100, n, 30, k === 4 ? C.onLime : C.ink, 800)}`).join('')}${tap(325, 40, .2)}${tap(215, 225, 1.2)}`),
        'בוחרים סוג אקורד בשורה העליונה, ואז לוחצים על האקורד ברשת. אפשר גם לחפש, למשל Am7.'],
      [svg(chordGrid(130, 70, C_SHAPE, 1.2) + txt(200, 40, 'C', 26, C.ink, 800) + `<g class="in d2">${txt(355, 140, 'סרגים', 15, C.mute, 400, 'end')}</g><g class="in d3">${txt(45, 140, 'מיתרים', 15, C.mute, 400, 'start')}</g>`),
        'הקווים העומדים הם המיתרים: המיתר העבה משמאל. הקווים השוכבים הם הסרגים.'],
      [svg(chordGrid(130, 70, C_SHAPE, 1.2) + txt(200, 40, 'C', 26, C.ink, 800) + `<g class="in d1"><circle cx="130" cy="55" r="15" fill="none" stroke="${C.warm}" stroke-width="2"/></g><g class="in d2"><circle cx="209" cy="56" r="13" fill="none" stroke="${C.lime}" stroke-width="2"/></g>${txt(200, 290, 'X = לא מנגנים · עיגול ריק = מיתר פתוח', 16, C.mute)}`),
        'X מעל מיתר אומר שלא מנגנים אותו. עיגול ריק אומר שמנגנים אותו פתוח, בלי ללחוץ.'],
      [svg(chordGrid(130, 70, C_SHAPE, 1.2) + txt(200, 40, 'C', 26, C.ink, 800) + `${[[156, 3, '3'], [182, 2, '2'], [236, 1, '1']].map(([x, f, n], k) => `<g class="in d${k + 1}"><circle cx="${x}" cy="${70 + (f - .5) * 31}" r="14" fill="${C.lime}"/>${txt(x, 76 + (f - .5) * 31, n, 14, C.onLime, 700)}</g>`).join('')}`),
        'עיגול מלא מראה איפה לוחצים. המספר בתוכו אומר באיזו אצבע: 1 אצבע מורה, 2 אמה, 3 קמיצה, 4 זרת.'],
      [svg(`<rect x="130" y="112" width="140" height="48" rx="24" fill="${C.lime}"/>${txt(200, 143, 'השמע ▶', 20, C.onLime, 700)}${tap(200, 136, .2)}${[0, 1, 2].map(k => `<path class="in d${k + 1}" d="M${290 + k * 20} ${112 - k * 8} q16 ${23 + k * 8} 0 ${46 + k * 16}" stroke="${C.lime}" stroke-width="3" fill="none"/>`).join('')}${txt(200, 240, 'החצים מחליפים צורת נגינה', 18, C.mute)}`),
        'הכפתור "השמע" מנגן את האקורד. לכל אקורד יש כמה צורות נגינה, ועוברים ביניהן בחצים.'],
    ]},

    { id: 'train', title: 'אימון', sub: 'נגינת אקורדים, מעברים, שמיעה', steps: [
      [svg(`<rect x="40" y="30" width="320" height="170" rx="26" fill="${C.card}"/>${txt(290, 140, 'G', 100, C.ink, 800)}${chordGrid(80, 70, [3, 2, 0, 0, 0, 3], .9, false)}${track(0, 236)}<rect class="fillbar" x="60" y="234" height="4" rx="2" fill="${C.lime}"/>${playBtn(200, 276, 'mic', 18)}`),
        'ב"נגן את האקורד" מופיע אקורד. לוחצים על המיקרופון, מנגנים ומחזיקים, והפס מתמלא כשהאקורד נשמע נכון.'],
      [svg(`<g class="swapA">${txt(200, 150, 'G', 120, C.ink, 800)}</g><g class="swapB">${txt(200, 150, 'C', 120, C.lime, 800)}</g>${txt(120, 240, 'מעברים: 12', 20, C.mute)}${txt(290, 240, 'זמן: 41', 20, C.mute)}`),
        'ב"מעברים" בוחרים שני אקורדים ומחליפים ביניהם במשך דקה. האפליקציה סופרת כל מעבר נקי ושומרת את השיא.'],
      [svg(`${['C', 'D', 'E', 'F', 'G', 'A'].map((n, k) => `<rect x="${40 + k * 54}" y="70" width="48" height="48" rx="14" fill="${k === 4 ? C.lime : C.card}"/>${txt(64 + k * 54, 101, n, 18, k === 4 ? C.onLime : C.ink, 700)}`).join('')}${tap(280, 94, 1)}${playBtn(200, 200, 'play', 30)}${txt(200, 272, 'זיהוי תו · מז׳ור או מינור · מרווח', 17, C.mute)}`),
        'ב"אוזן" לוחצים על הכפתור הירוק, שומעים צליל ומנחשים מהו: תו, מז\'ור או מינור, או מרווח.'],
    ]},

    { id: 'install', title: 'התקנה ועדכונים', sub: 'התקנת ה-APK ועדכון גרסה', steps: [
      [svg(`<rect x="140" y="20" width="120" height="220" rx="22" fill="${C.bg}" stroke="#ffffff22" stroke-width="3"/><g class="down"><rect x="170" y="70" width="60" height="60" rx="16" fill="${C.card}"/><circle cx="200" cy="100" r="18" fill="none" stroke="${C.lime}" stroke-width="3"/><circle cx="200" cy="82" r="4" fill="${C.warm}"/></g>${txt(200, 160, 'APK', 18, C.ink, 700)}${txt(200, 280, 'מתקינים את קובץ ה-APK', 17, C.mute)}`),
        'מורידים את קובץ ה-APK ופותחים אותו. אם הטלפון שואל, מאשרים התקנה ממקור זה.'],
      [svg(`<rect x="140" y="20" width="120" height="220" rx="22" fill="${C.bg}" stroke="#ffffff22" stroke-width="3"/><rect x="152" y="188" width="96" height="36" rx="18" fill="${C.lime}"/>${txt(200, 211, 'אישור', 14, C.onLime, 700)}${tap(200, 206, .3)}${txt(200, 280, 'מאשרים התקנה ממקור זה', 17, C.mute)}`),
        'בפעם הראשונה הטלפון עשוי לבקש אישור להתקנה מהדפדפן או ממנהל הקבצים. מאשרים וחוזרים להתקנה.'],
      [svg(`<circle cx="200" cy="130" r="70" fill="none" stroke="${C.card2}" stroke-width="14"/><path class="spin" d="M200 60 a70 70 0 0 1 70 70" stroke="${C.lime}" stroke-width="14" fill="none" stroke-linecap="round"/>${txt(200, 140, 'עדכון', 22, C.ink, 700)}${txt(200, 260, 'גרסה חדשה מותקנת מעל הישנה', 20, C.mute)}`),
        'כשיש גרסה חדשה מתקינים את קובץ ה-APK החדש מעל הקיים. ההגדרות והכיוונים שלך נשמרים.'],
    ]},
  ];

  // ---------- נגן ----------
  let cur = null, step = 0, timer = null, playing = true;
  const rec = /[?&]rec=([\w-]+)/.exec(location.search);
  const DUR = rec ? 5200 : 5500;
  const $ = s => document.querySelector(s);

  function render() {
    const t = cur, [scene, cap] = t.steps[step];
    $('#tutTitle').textContent = t.title;
    $('#tutStage').innerHTML = scene;
    $('#tutCap').textContent = cap;
    $('#tutDots').innerHTML = t.steps.map((_, k) => `<i class="${k === step ? 'on' : ''}"></i>`).join('');
    $('#tutPrev').disabled = step === 0;
    $('#tutNext').setAttribute('aria-label', step === t.steps.length - 1 ? 'סיום' : 'הבא');
    $('#tutPlay use').setAttribute('href', playing ? '#i-pause' : '#i-play');
    $('#tutPlay').setAttribute('aria-label', playing ? 'השהה' : 'הפעל');
    clearTimeout(timer);
    const key = t.id + '-' + step, len = (window.NARR || {})[key];
    if (rec) (window.__steps = window.__steps || []).push({ key, at: Date.now(), len: len || 0 });
    if (speak) say(key, len);
    speak = true;
    if (playing) timer = setTimeout(next, len ? Math.max(DUR, len * 1000 + 1000) : DUR);
  }
  // קריינות
  let voice = null, voiceOn = true, speak = true;
  try { voiceOn = localStorage.getItem('gt.narr') !== 'false'; } catch (e) {}
  function hush() { if (voice) { voice.pause(); voice = null; } }
  function say(key, len) {
    hush();
    if (!voiceOn || rec || !len) return;
    voice = document.createElement('audio'); voice.src = 'audio/' + key + '.mp3';
    voice.play().catch(() => {});
  }
  function voiceUI() {
    $('#tutVoice use').setAttribute('href', voiceOn ? '#i-vol' : '#i-mute');
    $('#tutVoice').setAttribute('aria-label', voiceOn ? 'השתק קריינות' : 'הפעל קריינות');
  }
  function next() {
    if (step < cur.steps.length - 1) { step++; render(); }
    else if (rec) { window.__tutDone = true; }
    else { window.dispatchEvent(new CustomEvent('tutdone', { detail: cur.id })); close(); }
  }
  function open(id) {
    cur = list.find(t => t.id === id) || list[0]; step = 0; playing = true;
    $('#tut').hidden = false; render();
  }
  function close() { clearTimeout(timer); hush(); $('#tut').hidden = true; cur = null; }

  $('#tutClose').onclick = close;
  $('#tutNext').onclick = () => { playing = false; next(); };
  $('#tutPrev').onclick = () => { if (step > 0) { step--; playing = false; render(); } };
  $('#tutPlay').onclick = () => {
    playing = !playing;
    if (!playing) { hush(); speak = false; }
    render();
  };
  $('#tutVoice').onclick = () => {
    voiceOn = !voiceOn; try { localStorage.setItem('gt.narr', voiceOn); } catch (e) {}
    voiceUI(); if (voiceOn && cur) say(cur.id + '-' + step, (window.NARR || {})[cur.id + '-' + step]); else hush();
  };
  voiceUI();
  $('#tut').addEventListener('click', e => { if (e.target.id === 'tut') close(); });
  document.addEventListener('keydown', e => {
    if (!cur) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') $('#tutNext').click();
    if (e.key === 'ArrowRight') $('#tutPrev').click();
  });

  if (rec) {
    document.body.classList.add('rec');
    document.addEventListener('DOMContentLoaded', () => setTimeout(() => open(rec[1]), 300));
  }
  return { list, open, close };
})();
