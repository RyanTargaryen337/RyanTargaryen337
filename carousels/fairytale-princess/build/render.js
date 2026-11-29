// Renders the carousel slides to 1500x2000 PNGs.
// Usage: node build/render.js   (run from the carousel folder)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'slides.json'), 'utf8'));
const OUT = path.join(ROOT, 'slides');
const HTML_DIR = path.join(__dirname, 'html');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(HTML_DIR, { recursive: true });

const exists = (p) => fs.existsSync(path.join(ROOT, p));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function img(src, cls, label) {
  if (src && exists(src)) return `<img class="${cls}" src="${src}">`;
  return `<div class="${cls} ph">${esc(label || src || 'image')}</div>`;
}

function iconFor(note) {
  const base = data.icon_alias[note] || note;
  for (const ext of ['png', 'jpg', 'webp']) {
    const p = `assets/icons/${slug(base)}.${ext}`;
    if (exists(p)) return p;
  }
  return null;
}

const css = `
@font-face{font-family:'Cormorant Garamond';font-weight:600;src:url(build/fonts/fontsource-cormorant-garamond-5.3.0/files/cormorant-garamond-latin-600-normal.woff2)}
@font-face{font-family:'Cormorant Garamond';font-weight:600;font-style:italic;src:url(build/fonts/fontsource-cormorant-garamond-5.3.0/files/cormorant-garamond-latin-600-italic.woff2)}
@font-face{font-family:'Inter';font-weight:400;src:url(build/fonts/fontsource-inter-5.3.0/files/inter-latin-400-normal.woff2)}
@font-face{font-family:'Inter';font-weight:500;src:url(build/fonts/fontsource-inter-5.3.0/files/inter-latin-500-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1500px;height:2000px;background:#fdfdfd;overflow:hidden}
.slide{position:relative;width:1500px;height:2000px;background:#fdfdfd;color:#0b0b0b;font-family:'Inter',sans-serif}
.ph{display:flex;align-items:center;justify-content:center;background:#ececec;color:#999;font:500 26px Inter;text-align:center;padding:20px}
.mood{position:absolute;left:303px;top:130px;width:895px;height:678px;object-fit:cover}
.name{position:absolute;left:80px;right:80px;top:880px;text-align:center;font:600 86px/1.0 'Cormorant Garamond',serif;letter-spacing:-0.5px}
.brand{position:absolute;left:0;right:0;top:995px;text-align:center;font:500 38px 'Inter';color:#8c8c8c}
.bottlebox{position:absolute;left:180px;top:1210px;width:440px;height:600px;display:flex;align-items:flex-end;justify-content:center}
.bottle{width:100%;height:100%;object-fit:contain;object-position:center bottom}
.bottlebox .ph{width:100%;height:100%}
.notes{position:absolute;left:700px;top:1180px;width:680px;height:660px;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:26px 6px}
.note{width:130px;display:flex;flex-direction:column;align-items:center}
.icon{width:108px;height:108px;object-fit:cover;border-radius:14px;box-shadow:0 2px 6px rgba(0,0,0,.10)}
.note .ph{width:108px;height:108px;border-radius:14px;font-size:14px;padding:6px}
.label{margin-top:10px;font:400 23px 'Inter';color:#5f5f5f;text-align:center;line-height:1.15}
.hookimg{position:absolute;left:470px;top:480px;width:560px;height:620px;object-fit:contain}
.hookimg.ph{width:560px;height:620px}
.hooktext{position:absolute;left:0;right:0;top:1160px;text-align:center;font:600 112px/1.02 'Cormorant Garamond',serif;letter-spacing:-0.5px}
.cta{top:1180px}
.cta em{font-style:italic}
.wm{position:absolute;left:0;right:0;bottom:56px;text-align:center;font:500 26px 'Inter';color:#b4b4b4;letter-spacing:.5px}
`;

function page(body) {
  return `<!doctype html><html><head><meta charset="utf-8"><base href="file://${ROOT}/"><style>${css}</style></head><body><div class="slide">${body}<div class="wm">${esc(data.watermark)}</div></div></body></html>`;
}

const slides = [];
slides.push(page(
  img(data.hook.image, 'hookimg', 'Hook image: grainy B&W bitten apple') +
  `<div class="hooktext">${data.hook.lines.map(esc).join('<br>')}</div>`
));
for (const p of data.picks) {
  const notes = p.notes.map((n) => {
    const ic = iconFor(n);
    return `<div class="note">${ic ? `<img class="icon" src="${ic}">` : `<div class="ph">${esc(n)}</div>`}<div class="label">${esc(n)}</div></div>`;
  }).join('');
  slides.push(page(
    img(p.mood, 'mood', `Mood photo: ${p.name}`) +
    `<div class="name">${esc(p.name)}</div><div class="brand">${esc(p.brand)}</div>` +
    `<div class="bottlebox">${img(p.bottle, 'bottle', p.name)}</div>` +
    `<div class="notes">${notes}</div>`
  ));
}
const [l1, l2] = data.cta.lines;
slides.push(page(
  img(data.cta.image, 'hookimg', 'CTA image: grainy B&W glass slipper') +
  `<div class="hooktext cta">${esc(l1).replace('PRINCESS', '<em>PRINCESS</em>')}<br>${esc(l2)}</div>`
));

(async () => {
  const browser = await chromium.launch();
  const pg = await browser.newPage({ viewport: { width: 1500, height: 2000 }, deviceScaleFactor: 1 });
  for (let i = 0; i < slides.length; i++) {
    const f = path.join(HTML_DIR, `slide_${i + 1}.html`);
    fs.writeFileSync(f, slides[i]);
    await pg.goto('file://' + f);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(150);
    await pg.screenshot({ path: path.join(OUT, `slide_${i + 1}.png`) });
  }
  await browser.close();
  console.log(`rendered ${slides.length} slides to ${OUT}`);
})();
