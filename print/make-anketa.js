// Створює print/anketa.pdf — два однакові бланки анкети на одному аркуші A4 (розрізати посередині).
// Кожен бланк у рамці з відступом 2 см від країв своєї половини аркуша. Запуск: node print/make-anketa.js
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const snippet = html.slice(html.indexOf('  const CATS = ['), html.indexOf('  /* ---------- DOM helpers'));
const { CATS, catSVG } = new Function(snippet + '; return { CATS, catSVG };')();

// Скорочений список, щоб усе вмістилося на половині аркуша
const TAGS = [
  // хобі
  'Книжки', 'Кіно й серіали', 'Музика', 'Готування', 'Спорт', 'Футбол', 'Спортзал', 'Біг', 'Велоспорт', 'Подорожі',
  'Кемпінг і походи', 'Малювання', 'Рукоділля', 'Рослини', 'Фотографія', 'Танці', 'Ігри', 'Настільні ігри', 'Шахи',
  'Майстрування', 'Риболовля', 'Зимова рибалка', 'Гриль і барбекю', 'Кава й чай', 'Догляд бороди', 'Котики, звісно',
  // з одягу
  'Шкарпетки', 'Шапка', 'Футболка', 'Шарф', 'Рукавиці', 'Теплий плед',
  // солодощі
  'Шоколад', 'Цукерки', 'Печиво', 'Вафлі', 'Мармелад', 'Тістечка', 'Мед', 'Горішки', 'Пряники', 'Ялинкові прикраси',
];
const box = '<span class="cb"></span>';
const RED = '#c8102e';
// Рамка-гірлянда з ялинкових голочок: голочки генеруються вздовж периметра бланка (розміри в мм).
const MARGIN = 10; // відступ рамки від країв половини аркуша, мм
const FW = 210 - 2 * MARGIN, FH = 148.5 - 2 * MARGIN, INSET = 1.7;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const CANDY = '#d81b2b';
const candy = (x, y, deg, k) => `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(1)}) scale(${k})">
  <path d="M-1.1 0 L-2.3 -.85 L-2.15 .05 L-2.3 .85 Z M1.1 0 L2.3 -.85 L2.15 .05 L2.3 .85 Z" fill="${CANDY}" stroke="#8e0f1b" stroke-width=".12" stroke-linejoin="round"/>
  <ellipse rx="1.25" ry=".95" fill="${CANDY}" stroke="#8e0f1b" stroke-width=".14"/>
  <path d="M-.55 -.8 Q0 0 -.55 .8 M.25 -.92 Q.8 0 .25 .92" stroke="#fff" stroke-width=".26" fill="none" opacity=".9"/>
  <ellipse cx="-.35" cy="-.42" rx=".35" ry=".14" fill="#fff" opacity=".55"/>
</g>`;
const garland = (() => {
  const greens = ['#1d5a48', '#24704f', '#2f7d5b', '#3d9a6e', '#174a3b'];
  const pts = [];
  const sides = [[INSET, INSET, FW - INSET, INSET, 0, 1], [FW - INSET, INSET, FW - INSET, FH - INSET, -1, 0], [FW - INSET, FH - INSET, INSET, FH - INSET, 0, -1], [INSET, FH - INSET, INSET, INSET, 1, 0]];
  let needles = '', stems = '', berries = '';
  sides.forEach(([x1, y1, x2, y2, nx, ny]) => {
    const len = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / len, dy = (y2 - y1) / len;
    stems += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#3b2a1e" stroke-width=".35"/>`;
    for (let t = 0; t <= len; t += 0.42) {
      const x = x1 + dx * t, y = y1 + dy * t;
      for (let k = 0; k < 3; k++) {
        const side = k % 2 ? 1 : -1;
        const a = Math.atan2(dy, dx) + side * (0.55 + rnd() * 0.9) + (rnd() - 0.5) * 0.3;
        const l = 1.3 + rnd() * 1.1;
        needles += `<line x1="${x.toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x + Math.cos(a) * l).toFixed(2)}" y2="${(y + Math.sin(a) * l).toFixed(2)}" stroke="${greens[Math.floor(rnd() * greens.length)]}"/>`;
      }
    }
    for (let t = 9; t < len - 4; t += 19) berries += candy(x1 + dx * t, y1 + dy * t, Math.atan2(dy, dx) * 180 / Math.PI + 25, 1);
  });
  const cone = (x, y) => candy(x, y, 45, 1.45);
  return `<svg class="garland" viewBox="0 0 ${FW} ${FH}" preserveAspectRatio="none" aria-hidden="true">${stems}<g stroke-width=".3" stroke-linecap="round">${needles}</g>${berries}${cone(INSET, INSET)}${cone(FW - INSET, INSET)}${cone(INSET, FH - INSET)}${cone(FW - INSET, FH - INSET)}</svg>`;
})();
const tree = (h, star = true) => `<svg viewBox="0 0 30 40" style="height:${h}mm;width:auto" aria-hidden="true">
  <rect x="13" y="33" width="4" height="6" fill="#7a4a2a"/>
  <path d="M15 5 L25 18 H20 L28 28 H22 L29 35 H1 L8 28 H2 L10 18 H5 Z" fill="#1d5a48"/>
  <path d="M8 28 Q15 31 22 28 M10 18 Q15 21 20 18" stroke="#fff" stroke-width="1.2" fill="none" opacity=".8"/>
  <circle cx="12" cy="23" r="1.4" fill="${RED}"/><circle cx="18" cy="25" r="1.4" fill="#f2c14e"/><circle cx="10" cy="31" r="1.4" fill="#f2c14e"/><circle cx="20" cy="32" r="1.4" fill="${RED}"/><circle cx="15" cy="14" r="1.2" fill="${RED}"/>
  ${star ? '<path d="M15 0.5 l1.4 2.9 3.2.4-2.3 2.2.6 3.1L15 7.6l-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z" fill="#f2c14e"/>' : ''}
</svg>`;
const lines = (n) => Array.from({ length: n }, () => '<div class="line"></div>').join('');

const blank = (k) => `
<div class="half"><div class="wrap">${garland}<div class="frame">
  <div class="head">${catSVG('ginger', { uid: 'h' + k })}
    <div class="title">Лист Санті-<span>Котику</span></div>
    <div class="htrees">${tree(8)}${tree(6, false)}${tree(9)}</div>
    <div class="cap">ТАЄМНИЙ САНТА 2026</div>
  </div>
  <div class="row2">
    <div><div class="q">Прізвище та ім’я</div>${lines(1)}</div>
    <div><div class="q">Відділ</div>${lines(1)}</div>
  </div>
  <div class="q">Обери свого котика <i>(познач одного)</i></div>
  <div class="cats">${CATS.map((c, i) => `<div class="cat" title="${c.name}">${catSVG(c.id, { uid: 'c' + k + i, hat: false })}${box}</div>`).join('')}</div>
  <div class="q">Хобі та уподобання <i>(познач усе, що тобі близьке)</i></div>
  <div class="tags">${TAGS.map(t => `<div>${box}${t}</div>`).join('')}</div>
  <div class="inline"><span class="q">Ще щось:</span><div class="line"></div></div>
  <div class="cols">
    <div>
      <div class="q">Що б ти хотів(-ла) отримати?</div>${lines(2)}
    </div>
    <div>
      <div class="q">Чого точно не дарувати?</div>${lines(1)}
      <div class="q">Записка для Санти (колір, розмір…)</div>${lines(1)}
    </div>
  </div>
  <div class="foot"><span><b>Бюджет:</b> до 1000 грн · <b>Жеребкування:</b> 2 грудня · <b>Обмін:</b> 18 грудня, на корпоративі</span><span class="org">внесено на сайт ☐</span></div>
</div></div></div>`;

const page = `<!doctype html><html lang="uk"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lobster&family=Nunito:wght@400;600;700;800&family=Caveat:wght@700&display=swap">
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body { width: 210mm; height: 297mm; font-family: 'Nunito', Arial, sans-serif; color: #1c2a44; position: relative; overflow: hidden; }
  .half { height: 148.5mm; padding: ${MARGIN}mm; }
  .wrap { position: relative; height: 100%; }
  .garland { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; }
  .frame { position: relative; height: 100%; padding: 4.6mm 5.4mm 3.8mm; display: flex; flex-direction: column; overflow: hidden; }
  .htrees { display: flex; align-items: flex-end; gap: .6mm; margin-left: auto; }
  .htrees + .cap { margin-left: 3mm; }
  .forest { display: flex; align-items: flex-end; justify-content: flex-end; gap: 1.2mm; margin-top: 1mm; }
  .head { display: flex; align-items: center; gap: 2.5mm; background: #162543; color: #fff; border-radius: 2.2mm; padding: .8mm 3mm; }
  .head svg { width: 11mm; height: 11mm; flex: none; }
  .head .title { font-family: 'Lobster', cursive; font-size: 18pt; line-height: 1; }
  .head .title span { color: #ff3044; }
  .head .cap { color: #f2c14e; font-weight: 800; letter-spacing: .16em; font-size: 7.5pt; }
  .q { font-family: 'Caveat', cursive; font-weight: 700; color: #1d5a48; font-size: 13.5pt; line-height: 1; margin: 1.4mm 0 .1mm; }
  .q i { font-family: 'Nunito', sans-serif; font-style: normal; font-size: 7.4pt; color: #52627f; font-weight: 600; }
  .q.small { margin-top: 1mm; }
  .line { border-bottom: .3mm dotted #8d99b0; height: 7.8mm; }
  .row2 { display: grid; grid-template-columns: 1.4fr 1fr; gap: 5mm; }
  .cb { display: inline-block; width: 3mm; height: 3mm; border: .3mm solid #1d5a48; border-radius: .5mm; margin-right: 1mm; flex: none; }
  .cats { display: grid; grid-template-columns: repeat(15, 1fr); gap: 0; margin-top: .6mm; }
  .cat { display: flex; align-items: center; justify-content: center; min-width: 0; }
  .cat svg { width: 8.4mm; height: 8.4mm; flex: none; margin-right: .3mm; }
  .cols { display: grid; grid-template-columns: 1.05fr 1fr; gap: 5mm; }
  .tags { display: grid; grid-template-columns: repeat(6, 1fr); gap: .6mm 1.2mm; margin-top: .4mm; }
  .tags div { display: flex; align-items: center; font-size: 7.7pt; white-space: nowrap; overflow: hidden; }
  .inline { display: flex; align-items: flex-end; gap: 2mm; }
  .inline .q { margin: 0 0 .6mm; white-space: nowrap; }
  .inline .line { flex: 1; height: 6.4mm; }
  .foot { margin-top: auto; display: flex; justify-content: space-between; gap: 3mm; font-size: 7.6pt; color: #283652; border-top: .3mm solid #e3e8f2; padding-top: 1mm; }
  .foot .org { color: #8d99b0; }
  .cut { position: absolute; left: 0; right: 0; top: 148.5mm; border-top: .3mm dashed #8d99b0; }
  .cut span { position: absolute; left: 8mm; top: -2.4mm; background: #fff; padding: 0 1.5mm; font-size: 6.5pt; color: #8d99b0; }
</style></head><body>
${blank(1)}${blank(2)}
<div class="cut"><span>✂ розріж тут</span></div>
</body></html>`;

(async () => {
  fs.writeFileSync(path.join(__dirname, 'anketa.html'), page);
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(page, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const fit = await p.evaluate(() => [...document.querySelectorAll('.frame')].map(f => ({ need: f.scrollHeight, have: f.clientHeight })));
  console.log('вміщується в рамку:', fit.every(f => f.need <= f.have), JSON.stringify(fit));
  await p.pdf({ path: path.join(__dirname, 'anketa.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log('print/anketa.pdf готово');
})();
