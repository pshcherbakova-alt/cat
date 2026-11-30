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
  'Книжки', 'Кіно й серіали', 'Музика', 'Готування', 'Спорт', 'Подорожі', 'Настільні ігри',
  'Рукоділля', 'Рослини', 'Фотографія', 'Риболовля', 'Кава й чай', 'Котики, звісно', 'Шкарпетки',
  'Шапка', 'Футболка', 'Шарф', 'Шоколад', 'Цукерки', 'Печиво', 'Мармелад',
];
const box = '<span class="cb"></span>';
const RED = '#c8102e';
const cane = (cls) => `<svg class="cane ${cls}" viewBox="0 0 20 26" aria-hidden="true">
  <path d="M7 24 V9 a5 5 0 0 1 10 0 v2" fill="none" stroke="#c9ced8" stroke-width="5.2" stroke-linecap="round"/>
  <path d="M7 24 V9 a5 5 0 0 1 10 0 v2" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/>
  <path d="M7 24 V9 a5 5 0 0 1 10 0 v2" fill="none" stroke="${RED}" stroke-width="4.2" stroke-dasharray="2.2 2.2"/>
</svg>`;
const tree = (h, star = true) => `<svg viewBox="0 0 30 40" style="height:${h}mm;width:auto" aria-hidden="true">
  <rect x="13" y="33" width="4" height="6" fill="#7a4a2a"/>
  <path d="M15 5 L25 18 H20 L28 28 H22 L29 35 H1 L8 28 H2 L10 18 H5 Z" fill="#1d5a48"/>
  <path d="M8 28 Q15 31 22 28 M10 18 Q15 21 20 18" stroke="#fff" stroke-width="1.2" fill="none" opacity=".8"/>
  <circle cx="12" cy="23" r="1.4" fill="${RED}"/><circle cx="18" cy="25" r="1.4" fill="#f2c14e"/><circle cx="10" cy="31" r="1.4" fill="#f2c14e"/><circle cx="20" cy="32" r="1.4" fill="${RED}"/><circle cx="15" cy="14" r="1.2" fill="${RED}"/>
  ${star ? '<path d="M15 0.5 l1.4 2.9 3.2.4-2.3 2.2.6 3.1L15 7.6l-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z" fill="#f2c14e"/>' : ''}
</svg>`;
const lines = (n) => Array.from({ length: n }, () => '<div class="line"></div>').join('');

const blank = (k) => `
<div class="half"><div class="wrap">${cane('tl')}${cane('tr')}${cane('bl')}${cane('br')}<div class="frame">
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
  <div class="cols">
    <div>
      <div class="q">Хобі та уподобання <i>(познач)</i></div>
      <div class="tags">${TAGS.map(t => `<div>${box}${t}</div>`).join('')}</div>
      <div class="q small">Ще щось, що тобі подобається</div>${lines(2)}
    </div>
    <div>
      <div class="q">Що б ти хотів(-ла) отримати?</div>${lines(2)}
      <div class="q">Чого точно не дарувати?</div>${lines(1)}
      <div class="q">Записка для Санти (колір, розмір…)</div>${lines(1)}
      <div class="forest">${tree(6)}${tree(8.5)}${tree(7, false)}${tree(10)}${tree(6, false)}${tree(8)}</div>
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
  .half { height: 148.5mm; padding: 20mm; }
  .wrap { position: relative; height: 100%; }
  .frame { height: 100%; border: 2.6mm solid transparent; border-image: repeating-linear-gradient(45deg, ${RED} 0 2.4mm, #fff 2.4mm 4.8mm) 3; box-shadow: 0 0 0 .3mm ${RED}, inset 0 0 0 .3mm ${RED}; padding: 2.6mm 4mm 2.2mm; display: flex; flex-direction: column; overflow: hidden; background: #fff; }
  .cane { position: absolute; width: 8mm; height: 10.4mm; z-index: 2; }
  .cane.tl { left: -3.4mm; top: -4.4mm; transform: rotate(-35deg); }
  .cane.tr { right: -3.4mm; top: -4.4mm; transform: rotate(35deg) scaleX(-1); }
  .cane.bl { left: -3.4mm; bottom: -4.4mm; transform: rotate(-145deg) scaleX(-1); }
  .cane.br { right: -3.4mm; bottom: -4.4mm; transform: rotate(145deg); }
  .htrees { display: flex; align-items: flex-end; gap: .6mm; margin-left: auto; }
  .htrees + .cap { margin-left: 3mm; }
  .forest { display: flex; align-items: flex-end; justify-content: flex-end; gap: 1.2mm; margin-top: 1mm; }
  .head { display: flex; align-items: center; gap: 2.5mm; background: #162543; color: #fff; border-radius: 2.2mm; padding: .8mm 3mm; }
  .head svg { width: 9.5mm; height: 9.5mm; flex: none; }
  .head .title { font-family: 'Lobster', cursive; font-size: 15pt; line-height: 1; }
  .head .title span { color: #f2c14e; }
  .head .cap { color: #f2c14e; font-weight: 800; letter-spacing: .16em; font-size: 6.5pt; }
  .q { font-family: 'Caveat', cursive; font-weight: 700; color: #1d5a48; font-size: 11.5pt; line-height: 1; margin: 1.6mm 0 .2mm; }
  .q i { font-family: 'Nunito', sans-serif; font-style: normal; font-size: 6.3pt; color: #52627f; font-weight: 600; }
  .q.small { margin-top: 1mm; }
  .line { border-bottom: .3mm dotted #8d99b0; height: 6.6mm; }
  .row2 { display: grid; grid-template-columns: 1.4fr 1fr; gap: 5mm; }
  .cb { display: inline-block; width: 2.6mm; height: 2.6mm; border: .3mm solid #1d5a48; border-radius: .5mm; margin-right: 1mm; flex: none; }
  .cats { display: grid; grid-template-columns: repeat(15, 1fr); gap: 0; margin-top: .6mm; }
  .cat { display: flex; align-items: center; justify-content: center; min-width: 0; }
  .cat svg { width: 7.2mm; height: 7.2mm; flex: none; margin-right: .3mm; }
  .cols { display: grid; grid-template-columns: 1.05fr 1fr; gap: 5mm; }
  .tags { display: grid; grid-template-columns: repeat(3, 1fr); gap: .75mm 1.5mm; margin-top: .6mm; }
  .tags div { display: flex; align-items: center; font-size: 6.9pt; white-space: nowrap; }
  .foot { margin-top: auto; display: flex; justify-content: space-between; gap: 3mm; font-size: 6.4pt; color: #283652; border-top: .3mm solid #e3e8f2; padding-top: 1mm; }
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
