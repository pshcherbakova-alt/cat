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
const lines = (n) => Array.from({ length: n }, () => '<div class="line"></div>').join('');

const blank = (k) => `
<div class="half"><div class="frame">
  <div class="head">${catSVG('ginger', { uid: 'h' + k })}
    <div class="title">Лист Санті-<span>Котику</span></div>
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
      <div class="q">Хтось із родини теж грає? Хто?</div>${lines(1)}
      <div class="q">Записка для Санти (колір, розмір…)</div>${lines(1)}
    </div>
  </div>
  <div class="foot"><span><b>Бюджет:</b> до 1000 грн · <b>Жеребкування:</b> 2 грудня · <b>Обмін:</b> 18 грудня, на корпоративі</span><span class="org">внесено на сайт ☐</span></div>
</div></div>`;

const page = `<!doctype html><html lang="uk"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lobster&family=Nunito:wght@400;600;700;800&family=Caveat:wght@700&display=swap">
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body { width: 210mm; height: 297mm; font-family: 'Nunito', Arial, sans-serif; color: #1c2a44; position: relative; overflow: hidden; }
  .half { height: 148.5mm; padding: 20mm; }
  .frame { height: 100%; border: 2.4mm solid transparent; border-image: repeating-linear-gradient(45deg, #1d5a48 0 2.6mm, #fff 2.6mm 5.2mm, #d9a520 5.2mm 7.8mm, #fff 7.8mm 10.4mm) 3; padding: 2.4mm 3.4mm 2mm; display: flex; flex-direction: column; overflow: hidden; outline: .25mm solid #c9d4e6; outline-offset: -2.4mm; }
  .head { display: flex; align-items: center; gap: 2.5mm; background: #162543; color: #fff; border-radius: 2.2mm; padding: .8mm 3mm; }
  .head svg { width: 9.5mm; height: 9.5mm; flex: none; }
  .head .title { font-family: 'Lobster', cursive; font-size: 15pt; line-height: 1; }
  .head .title span { color: #f2c14e; }
  .head .cap { margin-left: auto; color: #f2c14e; font-weight: 800; letter-spacing: .16em; font-size: 6.5pt; }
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
