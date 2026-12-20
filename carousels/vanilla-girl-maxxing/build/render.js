// Renders the "vanilla girl maxxing" carousel to 2160x2880 PNGs (1080x1440 at 2x).
// Usage: node build/render.js [slideNumber]   (run from the carousel folder)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'slides');
const HTML_DIR = path.join(__dirname, 'html');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(HTML_DIR, { recursive: true });

const HANDLE = '@becoming.ryan_';
const PINK = '#FF1F5A';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const br = (s) => esc(s).replace(/\n/g, '<br>');

// ---------- building blocks ----------
// image box: object-fit contain inside (x,y,w,h); pos = object-position
function img(src, x, y, w, h, o = {}) {
  const style = [
    `left:${x}px`, `top:${y}px`, `width:${w}px`, `height:${h}px`,
    `object-position:${o.pos || 'center bottom'}`,
    o.rot ? `transform:rotate(${o.rot}deg)` : '',
    o.blend ? 'mix-blend-mode:multiply' : '',
    o.z ? `z-index:${o.z}` : '',
  ].join(';');
  let html = `<img class="${o.photo ? 'photo' : 'cut'}" src="${src}" style="${style}">`;
  if (o.cross) html += cross(x + w * 0.5 - 70, y + h * 0.5 - 70, 140);
  return html;
}
function label(text, cx, y, o = {}) {
  const w = o.w || 380;
  return `<div class="label" style="left:${cx - w / 2}px;top:${y}px;width:${w}px;${o.size ? `font-size:${o.size}px;` : ''}">${br(text)}</div>`;
}
function cross(x, y, s) {
  return `<svg class="abs" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;z-index:5" viewBox="0 0 100 100"><path d="M14 14 L86 86 M86 14 L14 86" stroke="#E5202E" stroke-width="13" stroke-linecap="round"/></svg>`;
}
function giant(text, x, y, size) {
  return `<div class="giant" style="left:${x}px;top:${y}px;font-size:${size}px">${esc(text)}</div>`;
}
function title(lines, y, size = 128) {
  return `<div class="title" style="top:${y}px;font-size:${size}px">${lines.map(esc).join('<br>')}</div>` +
    `<div class="handle" style="top:${y + size * 0.86 * lines.length + 26}px">${HANDLE}</div>`;
}
function mist(x, y, w, h) {
  return `<div class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:radial-gradient(ellipse at 40% 60%, rgba(150,150,150,.38), rgba(150,150,150,.12) 45%, rgba(255,255,255,0) 70%);filter:blur(6px)"></div>`;
}
// orange "hours worn" chart in the style of the reference's mileage chart
function lineChart(x, y, w, h, endLabel) {
  const pts = [[0, 62], [22, 55], [44, 64], [66, 40], [88, 18]];
  const P = pts.map(([px, py]) => [px / 100 * (w - 70), py / 100 * h]);
  const d = P.map(([a, b], i) => `${i ? 'L' : 'M'}${a} ${b}`).join(' ');
  const area = d + ` L${P[P.length - 1][0]} ${h} L0 ${h} Z`;
  return `<svg class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:visible" viewBox="0 0 ${w} ${h}">
    <line x1="0" y1="${P[4][1]}" x2="${w - 70}" y2="${P[4][1]}" stroke="#ddd" stroke-width="2"/>
    <path d="${area}" fill="#FDE3D6"/><path d="${d}" fill="none" stroke="#FF5A1F" stroke-width="5"/>
    ${P.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="9" fill="#fff" stroke="#FF5A1F" stroke-width="4"/>`).join('')}
    <text x="${P[4][0] + 14}" y="${P[4][1] + 9}" font-family="Inter Tight" font-size="26" fill="#555">${endLabel}</text></svg>`;
}
// EDP vs EDT: two decay curves, no numbers
function edpChart(x, y, w, h) {
  return `<svg class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:visible" viewBox="0 0 300 200">
    <line x1="10" y1="170" x2="290" y2="170" stroke="#cfcfcf" stroke-width="2"/>
    <path d="M10 30 C 120 34, 200 60, 290 92" fill="none" stroke="#111" stroke-width="6"/>
    <path d="M10 30 C 70 70, 120 150, 220 168" fill="none" stroke="${PINK}" stroke-width="6"/>
    <text x="232" y="80" font-family="Inter Tight" font-weight="700" font-size="22" fill="#111">EDP</text>
    <text x="196" y="150" font-family="Inter Tight" font-weight="700" font-size="22" fill="${PINK}">EDT</text>
    <text x="10" y="196" font-family="Inter Tight" font-size="17" fill="#999">spray</text>
    <text x="244" y="196" font-family="Inter Tight" font-size="17" fill="#999">hours</text></svg>`;
}
function venn(x, y, w, h) {
  return `<svg class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" viewBox="0 0 340 240">
    <circle cx="120" cy="120" r="100" fill="rgba(232,160,60,.32)" stroke="#D98A2B" stroke-width="3"/>
    <circle cx="220" cy="120" r="100" fill="rgba(240,110,150,.28)" stroke="#E0607F" stroke-width="3"/>
    <text x="72" y="128" text-anchor="middle" font-family="Inter Tight" font-weight="600" font-size="24" fill="#7a4a12">amber</text>
    <text x="270" y="128" text-anchor="middle" font-family="Inter Tight" font-weight="600" font-size="24" fill="#8a2a45">rose</text>
    <text x="170" y="128" text-anchor="middle" font-family="Instrument Serif" font-size="34" fill="#111">vanilla</text></svg>`;
}
function notification(x, y, w, rot = 0) {
  return `<div class="notif" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${rot}deg)">
    <div class="nicon"></div><div><div class="nrow"><b>Messages</b><span>now</span></div>
    <div class="nmsg">you smell amazing. what is it??</div></div></div>`;
}
function phone(x, y, w) {
  return `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px">
   <div class="island"></div>
   <div class="ph-head"><span>YOUR SCENT PROFILE</span><span class="pill">✦ 3</span></div>
   <div class="ph-sub"><span>SIGNATURE MATCH</span><span>92%</span></div>
   <div class="card blue"><div class="mono">GOURMAND · AMBER</div><div class="serif">Warm amber vanilla</div>
     <div class="btns"><div class="btn ghost">⇄</div><div class="btn solid">▷ SEE MY PICKS</div></div></div>
   <div class="card"><div class="mono">NOTE FAMILIES</div>
     ${[['Gourmand', 82], ['Woody', 64], ['Floral', 41], ['Fresh', 23]].map(([n, v]) =>
      `<div class="bar"><span>${n}</span><div><i style="width:${v}%"></i></div></div>`).join('')}</div>
   <div class="card"><div class="mono gold">BEST SEASONS</div>
     <div class="seasons">${['Spring', 'Summer', 'Autumn', 'Winter'].map((s, i) => `<span class="${i > 1 ? 'on' : ''}">${s}</span>`).join('')}</div></div>
  </div>`;
}

const css = `
.label .brand{font-size:28px;font-weight:500;color:#9b9b9b;letter-spacing:-.6px;margin-top:6px}
.ph{display:flex;align-items:center;justify-content:center;text-align:center;border:3px dashed #d9c9a8;border-radius:24px;color:#b59a63;font:600 24px 'Inter Tight';background:#fbf7ef}
.chk{display:flex;align-items:center;gap:14px;font-size:24px;font-weight:600;margin:10px 0}
.chk i{flex:0 0 34px;height:34px;border-radius:50%;border:3px solid #0b0b0b;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:20px}
.chk.done{color:#8a8a8a;text-decoration:line-through}.chk.done i{background:#1E5EFF;border-color:#1E5EFF;color:#fff}

@font-face{font-family:'Instrument Serif';src:url(build/fonts/fontsource-instrument-serif-5.3.0/instrument-serif-latin-400-normal.woff2)}
@font-face{font-family:'Inter Tight';font-weight:400;src:url(build/fonts/fontsource-inter-tight-5.3.0/inter-tight-latin-400-normal.woff2)}
@font-face{font-family:'Inter Tight';font-weight:500;src:url(build/fonts/fontsource-inter-tight-5.3.0/inter-tight-latin-500-normal.woff2)}
@font-face{font-family:'Inter Tight';font-weight:600;src:url(build/fonts/fontsource-inter-tight-5.3.0/inter-tight-latin-600-normal.woff2)}
@font-face{font-family:'Inter Tight';font-weight:700;src:url(build/fonts/fontsource-inter-tight-5.3.0/inter-tight-latin-700-normal.woff2)}
@font-face{font-family:'Inter Tight';font-weight:800;src:url(build/fonts/fontsource-inter-tight-5.3.0/inter-tight-latin-800-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1440px;background:#fff;overflow:hidden}
.slide{position:relative;width:1080px;height:1440px;background:#fff;overflow:hidden;font-family:'Inter Tight',sans-serif;color:#0b0b0b}
.abs,.cut,.photo,.label,.giant,.title,.handle,.notif,.phone{position:absolute}
.cut{object-fit:contain}
.photo{object-fit:cover}
.label{text-align:center;font-weight:600;font-size:42px;line-height:.92;letter-spacing:-1.6px;z-index:6}
.giant{font-weight:800;color:${PINK};line-height:.8;letter-spacing:-8px;z-index:4}
.title{left:0;right:0;text-align:center;font-family:'Instrument Serif',serif;line-height:.86;letter-spacing:-4px;z-index:6}
.handle{left:0;right:0;text-align:center;font-size:28px;font-weight:500;color:#9b9b9b;z-index:6}
.notif{display:flex;gap:16px;align-items:center;background:rgba(245,245,247,.97);border-radius:28px;padding:18px 22px;box-shadow:0 8px 30px rgba(0,0,0,.12);z-index:7}
.nicon{flex:0 0 58px;height:58px;border-radius:14px;background:linear-gradient(#5BF675,#0CBD2A)}
.nrow{display:flex;justify-content:space-between;font-size:21px;color:#333;width:100%;gap:40px}.nrow span{color:#888}
.nmsg{font-size:25px;font-weight:500;margin-top:4px}
.phone{height:1000px;border:14px solid #0b0b0b;border-bottom:none;border-radius:72px 72px 0 0;background:#fff;padding:96px 34px 0;z-index:3;box-shadow:0 0 0 3px #3a3a3a}
.island{position:absolute;left:50%;top:22px;width:150px;height:44px;margin-left:-75px;border-radius:24px;background:#0b0b0b}
.ph-head{display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:34px;letter-spacing:-1px}
.pill{background:#0b0b0b;color:#fff;border-radius:24px;padding:6px 16px;font-size:22px}
.ph-sub{display:flex;justify-content:space-between;margin:16px 0 18px;font-family:ui-monospace,monospace;font-size:17px;letter-spacing:3px;color:#888}
.card{border:3px solid #0b0b0b;border-radius:26px;padding:20px 22px;margin-bottom:18px;box-shadow:0 5px 0 #0b0b0b}
.card.blue{background:#F3F7FF;border-color:#1E5EFF;box-shadow:0 5px 0 #1E5EFF}
.mono{font-family:ui-monospace,monospace;font-size:17px;letter-spacing:3px;color:#1E5EFF;margin-bottom:8px}
.mono.gold{color:#C9930C}
.card .mono{color:#1E5EFF}.card:not(.blue) .mono{color:#888}.card .mono.gold{color:#C9930C}
.serif{font-family:'Instrument Serif',serif;font-size:44px;line-height:1;margin-bottom:16px}
.btns{display:flex;gap:12px}.btn{border:3px solid #0b0b0b;border-radius:40px;height:60px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px}
.btn.ghost{width:86px;background:#fff}.btn.solid{flex:1;background:#1E5EFF;color:#fff;border-color:#0b0b0b;box-shadow:0 4px 0 #0b0b0b}
.bar{display:flex;align-items:center;gap:12px;margin:9px 0;font-size:21px;font-weight:600}.bar span{width:110px}
.bar div{flex:1;height:14px;border-radius:8px;background:#eee;overflow:hidden}.bar i{display:block;height:100%;background:#0b0b0b;border-radius:8px}
.seasons{display:flex;gap:10px}.seasons span{flex:1;text-align:center;padding:10px 0;border-radius:14px;background:#f1f1f1;font-size:19px;font-weight:600;color:#999}
.seasons .on{background:#FFF1CC;color:#8a6200;border:2px solid #E2B33C}
.cta1{position:absolute;left:0;right:0;text-align:center;font-weight:600;font-size:66px;letter-spacing:-2.5px;line-height:.95}
.cta2{position:absolute;left:0;right:0;text-align:center;font-family:'Instrument Serif',serif;font-size:210px;line-height:1;letter-spacing:-4px}
.cta2 .q{font-size:150px;vertical-align:top;position:relative;top:-6px}
`;


// two-line label: name in black, brand in grey
function label2(name, brand, cx, y, w = 360) {
  return `<div class="label" style="left:${cx - w / 2}px;top:${y}px;width:${w}px">${br(name)}<div class="brand">${esc(brand)}</div></div>`;
}
// a bottle photo, or a dashed placeholder until it is supplied
function bottle(code, x, y, w, h, o = {}) {
  const p = C + code + '.png';
  if (fs.existsSync(path.join(ROOT, p))) return img(p, x, y, w, h, o);
  return `<div class="abs ph" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${o.rot ? `transform:rotate(${o.rot}deg)` : ''}">${code}<br>bottle photo</div>`;
}
function reminder(x, y, w, rot = 0) {
  return `<div class="notif" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${rot}deg)">
    <div class="nicon" style="background:linear-gradient(#FFB648,#FF8A00)"></div><div style="flex:1"><div class="nrow"><b>Reminders</b><span>8:05 AM</span></div>
    <div class="nmsg">✓ spray before you leave</div></div></div>`;
}
function routinePhone(x, y, w) {
  const row = (t, done) => `<div class="chk ${done ? 'done' : ''}"><i>${done ? '✓' : ''}</i>${esc(t)}</div>`;
  return `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px">
   <div class="island"></div>
   <div class="ph-head"><span>VANILLA ROUTINE</span><span class="pill">☀ 6</span></div>
   <div class="ph-sub"><span>TODAY</span><span>2 / 6 DONE</span></div>
   <div class="card blue"><div class="mono">MORNING · 7:30</div>
     ${row('Vanilla body wash', true)}${row('Oil on damp skin', true)}${row('Vanilla 28 on neck', false)}</div>
   <div class="card"><div class="mono">NIGHT · 22:00</div>
     ${row('Hair mist + brush', false)}${row('Linen spray on sheets', false)}${row('Light the candle', false)}</div>
   <div class="card"><div class="mono gold">THIS WEEK</div>
     <div class="seasons">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => `<span class="${i < 2 ? 'on' : ''}">${d}</span>`).join('')}</div></div>
  </div>`;
}

const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><base href="file://${ROOT}/"><style>${css}</style></head><body><div class="slide">${body}</div></body></html>`;
const C = 'assets/cut/';

const slides = [];
const V = C + 'VAN.png';

// 1 — COVER
slides.push(page([
  img(C + 'P1.png', 0, 20, 340, 410),
  img(V, 350, 90, 200, 150, { pos: 'center' }),
  bottle('V28', 570, 20, 160, 230),
  img(C + 'M6.png', 730, 10, 350, 450),
  img(C + 'B1.png', 20, 480, 200, 190),
  img(C + 'S1.png', 900, 470, 150, 270),
  img(C + 'M1.png', 30, 870, 210, 250),
  reminder(270, 925, 540, -2),
  img(C + 'H4.png', 830, 890, 230, 150),
  img(C + 'B2.png', 60, 1160, 130, 260),
  img(C + 'H3.png', 300, 1040, 470, 400, { pos: 'center top' }),
  img(C + 'P2.png', 790, 1110, 280, 220),
  title(['The art of', 'vanilla girl maxxing'], 630, 96),
].join('')));

// 2 — SHOWER
slides.push(page([
  img(C + 'S4.png', 20, 30, 380, 430), label('Pat dry', 210, 470),
  img(C + 'S2.png', 420, 200, 300, 230), label('Exfoliate\nweekly', 570, 450),
  img(C + 'S1.png', 770, 40, 250, 400), label('Vanilla\nbody wash', 895, 450),
  giant('3', 60, 560, 300), label('Lotion within\n3 minutes', 160, 850),
  img(C + 'S5.png', 830, 580, 200, 220), label('Unscented\ndeodorant', 930, 820),
  img(C + 'S3.png', 560, 960, 460, 420, { pos: 'center top' }), label('Warm, not\nhot, water', 300, 1180),
  title(['Shower', 'maxxing'], 610),
].join('')));

// 3 — BODY
slides.push(page([
  img(C + 'B1.png', 40, 140, 330, 290), label('Vanilla\nbody butter', 205, 450),
  img(C + 'B2.png', 450, 40, 190, 390), label('Oil on\ndamp skin', 545, 450),
  img(C + 'B3.png', 780, 50, 230, 380), label('Body mist\ntop-ups', 895, 450),
  img(C + 'B5.png', 40, 610, 250, 170), label('Matching\nlip balm', 165, 800),
  bottle('V28', 850, 560, 180, 250), label('Perfume\non top', 940, 830),
  img(C + 'B4.png', 560, 960, 470, 480, { blend: true, pos: 'center top' }), label('Shimmer oil\nat night', 290, 1190),
  title(['Body', 'maxxing'], 610),
].join('')));

// 4 — HAIR
slides.push(page([
  img(C + 'H3.png', 10, 20, 400, 450), label('Mist, then\nbrush', 210, 480),
  img(C + 'H1.png', 470, 150, 160, 310), label('Hair mist,\nnot perfume', 550, 480),
  img(C + 'H2.png', 760, 60, 290, 400), label('Vanilla\nhair oil', 905, 480),
  img(C + 'H6.png', 40, 620, 250, 200), label('Spray your\nscrunchie', 165, 840),
  img(C + 'H5.png', 860, 600, 170, 260), label('Vanilla\nshampoo', 940, 880),
  img(C + 'H4.png', 320, 1030, 440, 280), label('Silk pillowcase', 540, 1330, { w: 500 }),
  title(['Hair', 'maxxing'], 610),
].join('')));

// 5 — PERFUME
slides.push(page([
  bottle('V28', 50, 60, 250, 340), label2('Vanilla 28', 'Kayali', 175, 420),
  bottle('TV', 390, 60, 250, 340), label2('Tobacco\nVanille', 'Tom Ford', 515, 420),
  img(C + 'P1.png', 700, 20, 370, 470), label('Spray last', 885, 500),
  img(C + 'P2.png', 30, 620, 270, 200), label('Spray your\nknits', 165, 840),
  bottle('SDV', 850, 560, 190, 280), label2('Spiritueuse\nDouble Vanille', 'Guerlain', 945, 860, 300),
  bottle('BTF', 400, 990, 280, 320), label2('By the Fireplace', 'Maison Margiela', 540, 1325, 520),
  title(['Perfume', 'maxxing'], 610),
].join('')));

// 6 — HOME
slides.push(page([
  img(C + 'M6.png', 10, 20, 400, 450), label('Vanilla latte', 210, 480),
  img(C + 'M1.png', 450, 200, 210, 250), label('Vanilla\ncandle', 555, 480),
  img(C + 'M5.png', 790, 30, 250, 430), label('Warm\nlighting', 915, 480),
  img(C + 'M3.png', 50, 590, 220, 260, { blend: true }), label('Drawer\nsachets', 160, 870),
  img(C + 'M4.png', 870, 600, 160, 290), label('Reed\ndiffuser', 950, 905),
  img(C + 'M2.png', 380, 980, 320, 330), label('Linen spray\non sheets', 540, 1325),
  title(['Home', 'maxxing'], 610),
].join('')));

// 7 — CTA
slides.push(page([
  `<div class="cta1" style="top:190px">Comment</div>`,
  `<div class="cta2" style="top:255px;font-size:176px"><span class="q">“</span>&thinsp;VANILLA&thinsp;<span class="q">”</span></div>`,
  `<div class="cta1" style="top:480px">to get your FREE<br>vanilla routine</div>`,
  routinePhone(300, 690, 480),
  img(C + 'M1.png', 50, 860, 230, 280, { rot: -12, z: 4 }),
  img(V, 810, 920, 240, 200, { rot: 12, z: 4, pos: 'center' }),
].join('')));

(async () => {
  const only = process.argv[2] ? Number(process.argv[2]) : null;
  const browser = await chromium.launch();
  const pg = await browser.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 2 });
  for (let i = 0; i < slides.length; i++) {
    if (only && only !== i + 1) continue;
    const f = path.join(HTML_DIR, `slide_${i + 1}.html`);
    fs.writeFileSync(f, slides[i]);
    await pg.goto('file://' + f);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(200);
    await pg.screenshot({ path: path.join(OUT, `slide_${i + 1}.png`) });
  }
  await browser.close();
  console.log('rendered to', OUT);
})();
