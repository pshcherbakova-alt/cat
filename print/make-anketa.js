// Створює print/anketa.pdf — порожню анкету для друку з тими самими питаннями, котиками й тегами, що на сторінці.
// Запуск: node print/make-anketa.js (потрібен Playwright).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const snippet = html.slice(html.indexOf('  const CATS = ['), html.indexOf('  /* ---------- DOM helpers'));
const { CATS, catSVG, HOBBIES } = new Function(snippet + '; return { CATS, catSVG, HOBBIES };')();

const box = '<span class="cb"></span>';
const lines = (n) => Array.from({ length: n }, () => '<div class="line"></div>').join('');
const groups = [
  ['Хобі', HOBBIES.slice(0, HOBBIES.indexOf('Шкарпетки'))],
  ['З одягу', HOBBIES.slice(HOBBIES.indexOf('Шкарпетки'), HOBBIES.indexOf('Шоколад'))],
  ['Солодощі', HOBBIES.slice(HOBBIES.indexOf('Шоколад'))],
];
const stripe = '<div class="stripe"></div>';
const page = `<!doctype html><html lang="uk"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lobster&family=Nunito:wght@400;600;700;800&family=Caveat:wght@600;700&display=swap">
<style>
  @page { size: A4; margin: 11mm 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Nunito', Arial, sans-serif; color: #1c2a44; font-size: 10.5pt; }
  .head { display: flex; align-items: center; gap: 5mm; background: #162543; color: #fff; border-radius: 5mm; padding: 4mm 6mm; }
  .head svg { width: 26mm; height: 26mm; flex: none; }
  .head .cap { color: #f2c14e; font-weight: 800; letter-spacing: .18em; font-size: 8.5pt; }
  .head h1 { font-family: 'Lobster', cursive; font-weight: 400; font-size: 27pt; margin: 1mm 0 0; line-height: 1.05; }
  .head h1 span { color: #ff6b80; }
  .head p { margin: 1.5mm 0 0; color: #c3cee2; font-size: 9.5pt; }
  .stripe { height: 2.6mm; margin: 3mm 0; border-radius: 2mm; background: repeating-linear-gradient(-45deg, #e0485f 0 4mm, #fff 4mm 8mm, #1d5a48 8mm 12mm, #fff 12mm 16mm); border: .3mm solid #e3e8f2; }
  h2 { font-family: 'Caveat', cursive; font-size: 17pt; color: #b3304a; margin: 3.2mm 0 1mm; font-weight: 700; line-height: 1.05; }
  .hint { color: #52627f; font-size: 8.8pt; margin: 0 0 1.2mm; }
  .line { border-bottom: .35mm dotted #8d99b0; height: 8.2mm; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
  .cb { display: inline-block; width: 3.6mm; height: 3.6mm; border: .4mm solid #1d5a48; border-radius: .8mm; vertical-align: -0.6mm; margin-right: 1.6mm; flex: none; }
  .cats { display: grid; grid-template-columns: repeat(8, 1fr); gap: 1.5mm 1mm; }
  .cat { display: flex; flex-direction: column; align-items: center; font-size: 7.6pt; font-weight: 700; text-align: center; }
  .cat svg { width: 15mm; height: 15mm; }
  .cat div { display: flex; align-items: center; }
  .tags-title { font-weight: 800; font-size: 8.5pt; color: #1d5a48; letter-spacing: .08em; text-transform: uppercase; margin: 1.6mm 0 .8mm; }
  .tags { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.2mm 3mm; }
  .tags div { display: flex; align-items: center; font-size: 9pt; }
  .page2 { break-before: page; }
  .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; margin-top: 4mm; }
  .fact { border: .4mm solid #f2c14e; border-radius: 3mm; padding: 2.4mm 3.4mm; background: #fffaf0; }
  .fact b { display: block; font-size: 7.8pt; color: #b3304a; letter-spacing: .12em; }
  .fact span { font-weight: 800; font-size: 10.5pt; }
  .foot { margin-top: 4mm; padding: 3mm 4mm; border-radius: 3mm; background: #eef3fa; font-size: 9pt; color: #283652; display: flex; gap: 4mm; align-items: center; }
  .foot svg { width: 16mm; height: 16mm; flex: none; }
  .who { margin-top: 3mm; border: .4mm dashed #8d99b0; border-radius: 3mm; padding: 2mm 4mm; font-size: 8.5pt; color: #52627f; }
</style></head><body>
  <div class="head">${catSVG('ginger', { uid: 'h' })}
    <div><div class="cap">ТАЄМНИЙ САНТА 2026</div><h1>Лист Санті-<span>Котику</span></h1>
    <p>Заповни анкету друкованими літерами, щоб твій Таємний Санта точно влучив із подарунком.</p></div></div>
  ${stripe}
  <div class="row">
    <div><h2>Прізвище та ім’я</h2>${lines(1)}</div>
    <div><h2>Твій відділ</h2>${lines(1)}</div>
  </div>
  <h2>Твоя пошта</h2>
  <p class="hint">Після жеребкування на неї прийде PDF з анкетою твого підопічного. Пиши розбірливо.</p>
  ${lines(1)}
  <h2>Обери свого котика</h2>
  <p class="hint">Познач одного.</p>
  <div class="cats">${CATS.map((c, i) => `<div class="cat">${catSVG(c.id, { uid: 'c' + i })}<div>${box}${c.name}</div></div>`).join('')}</div>
  <h2>Хобі та уподобання</h2>
  <p class="hint">Познач усе, що тобі близьке.</p>
  ${groups.map(([t, list]) => `<div class="tags-title">${t}</div><div class="tags">${list.map(h => `<div>${box}${h}</div>`).join('')}</div>`).join('')}
  <h2 style="margin-top:2.5mm">Ще щось, що тобі подобається</h2>${lines(1)}

  <div class="page2">
    <div class="head" style="padding:3mm 6mm">${catSVG('tuxedo', { uid: 'h2' })}
      <div><div class="cap">ТАЄМНИЙ САНТА 2026</div><h1 style="font-size:22pt">Побажання для Санти</h1></div></div>
    ${stripe}
    <h2>Що б ти хотів(-ла) отримати?</h2>
    <p class="hint">Кілька ідей на вибір: так Санті буде легше.</p>${lines(5)}
    <h2>Чого точно не дарувати?</h2>
    <p class="hint">Алергії, те, чого вже забагато, те, що не любиш.</p>${lines(3)}
    <h2>Хтось із твоєї родини теж грає?</h2>
    <p class="hint">Напиши, хто саме. Ви не випадете одне одному.</p>${lines(1)}
    <h2>Записка для Санти</h2>
    <p class="hint">Улюблений колір, розмір одягу, будь-які підказки. Необов’язково.</p>${lines(3)}
    <div class="facts">
      <div class="fact"><b>БЮДЖЕТ</b><span>до 1000 грн</span></div>
      <div class="fact"><b>ЖЕРЕБКУВАННЯ</b><span>2 грудня</span></div>
      <div class="fact"><b>ОБМІН ПОДАРУНКАМИ</b><span>18 грудня, на корпоративі</span></div>
    </div>
    <div class="foot">${catSVG('calico', { uid: 'f' })}
      <div><b>Здай заповнену анкету організатору до жеребкування.</b> Подарунок упакуй святково й підпиши, кому він (ім’я та відділ), а від кого не пиши. Тс-с-с, це таємниця!</div></div>
    <div class="who">Для організатора: анкету внесено на сайт ☐ &nbsp;&nbsp; дата ______________</div>
  </div>
</body></html>`;
(async () => {
  fs.writeFileSync(path.join(__dirname, 'anketa.html'), page);
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(page, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: path.join(__dirname, 'anketa.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log('print/anketa.pdf готово');
})();
