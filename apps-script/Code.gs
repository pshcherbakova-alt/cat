/**
 * Котячий Таємний Санта — серверна частина в Google Таблиці.
 *
 * Сторінка (index.html) надсилає сюди анкети, а скрипт зберігає їх у таблиці,
 * проводить жеребкування, розсилає PDF-картки на пошту і кожному показує
 * тільки його підопічного. Як встановити — дивись apps-script/README.md.
 */

// Версія скрипта: сторінка за нею дізнається, що в таблиці лишився старий код.
const SCRIPT_VERSION = 11;

const SHEET_PEOPLE = 'Анкети (сторінка)';
const SHEET_PAIRS = 'Пари (сторінка)';
const SHEET_SETTINGS = 'Налаштування (сторінка)';

// Нові стовпчики додаються тільки в кінець, щоб не зламати вже наявні дані.
const PEOPLE_COLS = ['id', 'token', 'name', 'avatar', 'hobbies', 'hobbyExtra', 'wishes', 'avoid', 'note', 'joinedAt', 'updatedAt', 'department', 'email', 'family', 'test', 'aliases'];
const PEOPLE_TITLES = ['ID', 'Особистий код', "Ім'я", 'Котик', 'Хобі', 'Інші хобі', 'Хоче отримати', 'Не дарувати', 'Записка для Санти', 'Заповнено', 'Оновлено', 'Відділ', 'Email', "Сім'я (з анкети)", 'Тестова', 'Старі коди'];
const PAIRS_TITLES = ['Хто дарує (ID)', 'Кому (ID)', 'Лист'];

const DEFAULT_SETTINGS = {
  status: 'open', mode: 'test', budget: 'до 1000 грн', date: '18 грудня, на корпоративі',
  drawDate: '2 грудня', drawnAt: '', count: '', testEmail: '', families: '[]',
};
// Те, що бачать усі відвідувачі сторінки. Пошта для тестів і сім'ї сюди не потрапляють.
const PUBLIC_SETTINGS = ['status', 'mode', 'budget', 'date', 'drawDate', 'drawnAt', 'count'];

/* ---------- Меню в таблиці ---------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🎅 Таємний Санта')
    .addItem('1. Підготувати таблицю', 'setup')
    .addItem('2. Встановити пароль організатора', 'setPassword')
    .addItem('3. Дозволити надсилання пошти', 'authorize')
    .addItem('4. Перевірити PDF (надіслати зразок собі)', 'diagnose')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  const people = sheet_(SHEET_PEOPLE);
  people.getRange(1, 1, 1, PEOPLE_TITLES.length).setValues([PEOPLE_TITLES]);
  people.getRange(1, 1, people.getMaxRows(), PEOPLE_COLS.length).setNumberFormat('@');
  people.setFrozenRows(1);
  people.hideColumns(2); // особисті коди учасників
  people.hideColumns(PEOPLE_COLS.indexOf('aliases') + 1); // коди з прибраних дублікатів

  const pairs = sheet_(SHEET_PAIRS);
  pairs.getRange(1, 1, 1, PAIRS_TITLES.length).setValues([PAIRS_TITLES]);
  pairs.hideSheet();

  const st = sheet_(SHEET_SETTINGS);
  if (st.getLastRow() === 0) st.appendRow(['Параметр', 'Значення']);
  const have = st.getLastRow() >= 2 ? st.getRange(2, 1, st.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
  Object.keys(DEFAULT_SETTINGS).forEach(k => { if (have.indexOf(k) < 0) st.appendRow([k, DEFAULT_SETTINGS[k]]); });
  st.getRange(1, 1, st.getMaxRows(), 2).setNumberFormat('@');

  SpreadsheetApp.getUi().alert('Таблицю підготовлено. Далі: пункт 2 (пароль) і пункт 3 (дозвіл на пошту).');
}

function setPassword() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Пароль організатора', 'Цей пароль відкриває панель організатора на сторінці. Мінімум 6 символів.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pw = r.getResponseText().trim();
  if (pw.length < 6) { ui.alert('Пароль закороткий, потрібно щонайменше 6 символів.'); return; }
  PropertiesService.getScriptProperties().setProperty('ORG_PASSWORD', pw);
  ui.alert('Пароль збережено.');
}

/** Запусти один раз: Google попросить дозвіл на надсилання пошти від твого імені. */
function authorize() {
  // Google дозволяє ставити галочки окремо; якщо якогось дозволу бракує, тут він буде запитаний знову.
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  const left = MailApp.getRemainingDailyQuota();
  Utilities.newBlob('<p>test</p>', 'text/html', 'test.html').getAs('application/pdf'); // перевірка створення PDF
  const cat = 'Щоб перевірити котика й фон у PDF, вибери пункт 4.';
  const tmp = SlidesApp.create('Santa-test'); // перевірка доступу до Презентацій і Диска
  DriveApp.getFileById(tmp.getId()).setTrashed(true);
  SpreadsheetApp.getUi().alert('Дозвіл є, PDF створюється. Сьогодні можна надіслати ще листів: ' + left + '.\n' + cat + '\n\nНе забудь розгорнути нову версію: Розгорнути → Керувати розгортаннями → ✏️ → Нова версія.');
}

/** Пункт меню 4: надсилає зразок собі й показує, що саме вийшло з PDF і картинками. */
function diagnose() {
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  const to = Session.getEffectiveUser().getEmail();
  let text;
  try {
    const made = sendCard_(to, 'Тестовий отримувач', sampleWard_(), readSettings_(), true);
    text = 'Зразок надіслано на ' + to + '.\n\nСпосіб PDF: ' + (made.engine === 'slides' ? 'гарний (слайд)' : 'спрощений') +
      (made.reason ? '\nЧому спрощений: ' + made.reason : '') + '\nКотик у PDF: ' + (made.avatar ? 'так' : 'ні') +
      (made.engine === 'slides' ? '\nФон у PDF: ' + (made.background ? 'так' : 'ні') : '');
    if (made.engine === 'slides' && (!made.avatar || !made.background)) {
      text += '\n\nПеревір, що відкривається картинка: ' + ASSET_ROOTS[0] + 'cats/ginger.png';
    }
  } catch (x) {
    text = 'Не вдалося: ' + (x && x.code ? x.code + ' ' + (x.message || '') : errText_(x));
  }
  SpreadsheetApp.getUi().alert(text);
}

/** Як скрипт бачить файли з репозиторію: код відповіді для кожної адреси. */
function assetReport_() {
  const out = {};
  ['cats/ginger.png', 'card-bg.jpg'].forEach(path => {
    out[path] = ASSET_ROOTS.map(root => {
      const host = root.split('/')[2];
      try {
        const r = UrlFetchApp.fetch(root + path, { muteHttpExceptions: true });
        return host + ': ' + r.getResponseCode() + ' (' + r.getContent().length + ' байт)';
      } catch (x) { return host + ': помилка ' + errText_(x); }
    }).join('; ');
  });
  return out;
}

/** Для перевірки з редактора: надсилає зразок картки на пошту власника таблиці. */
function sendSampleToMe() {
  const to = Session.getEffectiveUser().getEmail();
  sendCard_(to, 'Тестовий отримувач', sampleWard_(), readSettings_(), true);
  SpreadsheetApp.getUi().alert('Зразок надіслано на ' + to);
}

/* ---------- Вебзапити від сторінки ---------- */

function doGet() {
  return json_({ ok: true, message: 'Таємний Санта працює', version: SCRIPT_VERSION });
}

function doPost(e) {
  let req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return json_({ ok: false, error: 'bad_request' }); }
  try {
    switch (req.action) {
      case 'state': return json_(state_());
      case 'me': return json_(me_(req.token));
      case 'join': return json_(withLock_(() => join_(req.token, req.profile)));
      case 'admin': return json_(admin_(req));
      default: return json_({ ok: false, error: 'unknown_action' });
    }
  } catch (x) {
    if (x && x.code) return json_({ ok: false, error: x.code, message: x.message ? errText_(x.message) : undefined });
    console.error(x);
    return json_({ ok: false, error: 'server_error', message: errText_(x) });
  }
}

function state_() {
  const people = readPeople_().map(p => ({ id: p.id, name: p.name, avatar: p.avatar, joinedAt: p.joinedAt }));
  const all = readSettings_();
  const pub = {};
  PUBLIC_SETTINGS.forEach(k => { pub[k] = all[k]; });
  return { ok: true, version: SCRIPT_VERSION, participants: people, settings: pub };
}

function me_(token) {
  const me = findByToken_(token);
  if (!me) throw { code: 'unknown_token' };
  let ward = null;
  const pair = readPairs_().find(p => p.giver === me.id);
  if (pair) {
    const r = readPeople_().find(p => p.id === pair.receiver);
    if (r) ward = Object.assign({ id: r.id }, wardProfile_(r));
  }
  return { ok: true, id: me.id, profile: ownProfile_(me), ward: ward };
}

function join_(token, profile) {
  const clean = cleanProfile_(profile || {});
  if (!clean.name || !clean.wishes) throw { code: 'invalid' };
  if (!validEmail_(clean.email)) throw { code: 'invalid_email' };
  const sh = sheet_(SHEET_PEOPLE);
  const now = new Date().toISOString();
  const existing = token ? findByToken_(token) : null;
  if (existing) {
    const row = Object.assign({}, existing, clean, { updatedAt: now });
    sh.getRange(existing._row, 1, 1, PEOPLE_COLS.length).setValues([toRow_(row)]);
    return { ok: true, token: existing.token, id: existing.id, profile: ownProfile_(row) };
  }
  const st = readSettings_();
  if (st.status === 'drawn') throw { code: 'drawn' };
  const mail = clean.email.toLowerCase();
  if (readPeople_().some(p => String(p.email || '').trim().toLowerCase() === mail)) throw { code: 'duplicate_email' };
  const row = Object.assign({
    id: Utilities.getUuid().slice(0, 8), token: Utilities.getUuid(), joinedAt: now, updatedAt: now,
    test: st.mode === 'live' ? '' : '1',
  }, clean);
  sh.appendRow(toRow_(row));
  return { ok: true, token: row.token, id: row.id, profile: ownProfile_(row) };
}

/* ---------- Дії організатора ---------- */

function admin_(req) {
  const pw = PropertiesService.getScriptProperties().getProperty('ORG_PASSWORD');
  if (!pw) throw { code: 'no_password' };
  if (String(req.password || '') !== pw) throw { code: 'bad_password' };
  switch (req.op) {
    case 'check': return { ok: true };

    case 'info': {
      let deduped = [];
      if (readSettings_().status !== 'drawn') deduped = withLock_(dedupe_);
      const dupNow = duplicateGroups_(readPeople_()).map(g => g.map(p => p.name));
      let quota = null;
      try { quota = MailApp.getRemainingDailyQuota(); } catch (x) { quota = null; }
      const st = readSettings_();
      let families = [];
      try { families = JSON.parse(st.families || '[]'); } catch (x) { families = []; }
      return {
        ok: true, version: SCRIPT_VERSION, quota: quota, settings: st, families: families, deduped: deduped, duplicates: dupNow,
        people: readPeople_().map(p => ({ id: p.id, name: p.name, avatar: p.avatar, department: p.department, email: p.email, family: p.family, test: p.test === '1' })),
        mailStatus: readPairs_().reduce((acc, p) => { acc[p.mail ? (/ok$/.test(p.mail) ? 'ok' : 'bad') : 'none']++; return acc; }, { ok: 0, bad: 0, none: 0 }),
      };
    }

    case 'settings': return withLock_(() => {
      const te = String(req.testEmail || '').trim();
      if (te && !validEmail_(te)) throw { code: 'invalid_email' };
      writeSettings_({ budget: str_(req.budget, 40), date: str_(req.date, 60), drawDate: str_(req.drawDate, 60), testEmail: te });
      return { ok: true };
    });

    case 'setMode': return withLock_(() => {
      const mode = req.mode === 'live' ? 'live' : 'test';
      clearPairs_();
      writeSettings_({ mode: mode, status: 'open', drawnAt: '', count: '' });
      return { ok: true };
    });

    case 'families': return withLock_(() => {
      const ids = readPeople_().map(p => p.id);
      const groups = (Array.isArray(req.groups) ? req.groups : [])
        .map(g => (Array.isArray(g) ? g : []).map(String).filter(id => ids.indexOf(id) >= 0))
        .filter(g => g.length >= 2).slice(0, 100);
      writeSettings_({ families: JSON.stringify(groups) });
      return { ok: true };
    });

    case 'setEmail': return withLock_(() => {
      const email = String(req.email || '').trim();
      if (!validEmail_(email)) throw { code: 'invalid_email' };
      const p = readPeople_().find(x => x.id === String(req.id || ''));
      if (!p) throw { code: 'not_found' };
      sheet_(SHEET_PEOPLE).getRange(p._row, PEOPLE_COLS.indexOf('email') + 1).setValue(email);
      return { ok: true };
    });

    case 'findEmails': return withLock_(() => {
      const found = repairEmails_();
      return { ok: true, found: found, missing: readPeople_().filter(p => !validEmail_(p.email)).map(p => p.name) };
    });

    case 'dedupe': return withLock_(() => ({ ok: true, removed: dedupe_() }));

    case 'seedTest': return withLock_(() => {
      const st = readSettings_();
      if (st.mode === 'live') throw { code: 'live_mode' };
      if (st.status === 'drawn') throw { code: 'already_drawn' };
      const n = Math.min(150, Math.max(1, Number(req.count) || 100));
      const first = ['Мурчик', 'Пушок', 'Барсик', 'Сніжка', 'Мурка', 'Рижик', 'Вуглик', 'Пухнастик', 'Ласка', 'Тигрик'];
      const last = ['Котенко', 'Мурченко', 'Вусатий', 'Хвостенко', 'Лапчук', 'Пухнастенко', 'Мяуренко', 'Кігтенко'];
      const depts = ['IT', 'Бухгалтерія', 'Склад', 'Продажі', 'HR', 'Логістика', 'Маркетинг', 'Юридичний', 'Закупівлі', 'Сервіс'];
      const hobbies = ['Книжки', 'Музика', 'Кава й чай', 'Шоколад', 'Шкарпетки', 'Настільні ігри', 'Готування', 'Подорожі', 'Печиво', 'Шарф'];
      const now = new Date().toISOString();
      const tag = Utilities.getUuid().slice(0, 4);
      const rows = [];
      for (let i = 0; i < n; i++) {
        rows.push(toRow_({
          id: Utilities.getUuid().slice(0, 8), token: Utilities.getUuid(),
          name: first[i % first.length] + ' ' + last[Math.floor(i / first.length) % last.length] + ' (тест ' + (i + 1) + ')',
          avatar: AVATAR_IDS[i % AVATAR_IDS.length], hobbies: [hobbies[i % 10], hobbies[(i + 3) % 10], hobbies[(i + 7) % 10]], hobbyExtra: '',
          wishes: 'Тестове побажання: шоколад, теплі шкарпетки або гарний чай.', avoid: 'Тестова анкета', note: '',
          joinedAt: now, updatedAt: now, department: depts[i % depts.length], email: 'santa-test-' + tag + '-' + (i + 1) + '@example.com',
          family: '', test: '1', aliases: '',
        }));
      }
      const sh = sheet_(SHEET_PEOPLE);
      const start = sh.getLastRow() + 1;
      if (start + n - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), start + n - 1 - sh.getMaxRows());
      sh.getRange(start, 1, n, PEOPLE_COLS.length).setValues(rows);
      return { ok: true, added: n };
    });

    case 'delete': return withLock_(() => {
      removePeople_([String(req.id || '')]);
      return { ok: true };
    });

    case 'deleteTest': return withLock_(() => {
      const ids = readPeople_().filter(p => p.test === '1').map(p => p.id);
      removePeople_(ids);
      clearPairs_();
      writeSettings_({ status: 'open', drawnAt: '', count: '' });
      return { ok: true, removed: ids.length };
    });

    case 'draw': {
      withLock_(() => {
        const st = readSettings_();
        if (st.status === 'drawn') throw { code: 'already_drawn' };
        dedupe_();
        const people = readPeople_();
        if (people.length < 3) throw { code: 'too_few' };
        let groups = [];
        try { groups = JSON.parse(st.families || '[]'); } catch (x) { groups = []; }
        const pairs = buildPairs_(people, groups);
        if (!pairs) throw { code: 'impossible' };
        clearPairs_();
        sheet_(SHEET_PAIRS).getRange(2, 1, pairs.length, 3).setValues(pairs.map(p => [p[0], p[1], '']));
        writeSettings_({ status: 'drawn', drawnAt: new Date().toISOString(), count: String(people.length) });
      });
      return Object.assign({ ok: true }, sendMails_());
    }

    case 'reset': return withLock_(() => {
      clearPairs_();
      writeSettings_({ status: 'open', drawnAt: '', count: '' });
      return { ok: true };
    });

    case 'resend': {
      if (readSettings_().status !== 'drawn') throw { code: 'not_drawn' };
      return Object.assign({ ok: true }, sendMails_());
    }

    case 'testMail': {
      const to = String(req.to || '').trim();
      if (!validEmail_(to)) throw { code: 'invalid_email' };
      const made = sendCard_(to, 'Тестовий отримувач', sampleWard_(), readSettings_(), true);
      return { ok: true, avatar: made.avatar, background: made.background, engine: made.engine, reason: made.reason };
    }

    default: throw { code: 'unknown_action' };
  }
}

/* ---------- Жеребкування ---------- */

/**
 * Повертає масив пар [хто дарує, кому] або null, якщо за правилами пар не скласти.
 * Правила: не собі, не з одного відділу (якщо відділ вказано), не в межах однієї сім'ї.
 * Спочатку шукаємо одне велике коло (тоді немає й взаємних пар), інакше будь-яке допустиме розбиття.
 */
function buildPairs_(people, groups) {
  const n = people.length;
  const famOf = {};
  (groups || []).forEach((g, gi) => g.forEach(id => { (famOf[id] = famOf[id] || []).push(gi); }));
  const dept = people.map(p => normDept_(p.department));
  const ok = (i, j) => {
    if (i === j) return false;
    if (dept[i] && dept[i] === dept[j]) return false;
    const a = famOf[people[i].id], b = famOf[people[j].id];
    if (a && b && a.some(x => b.indexOf(x) >= 0)) return false;
    return true;
  };
  const adj = [];
  for (let i = 0; i < n; i++) { adj.push([]); for (let j = 0; j < n; j++) if (ok(i, j)) adj[i].push(j); }
  if (adj.some(a => a.length === 0)) return null;

  // 1) одне коло: A→B→C→…→A
  for (let attempt = 0; attempt < 6; attempt++) {
    let steps = 0;
    const visited = new Array(n).fill(false);
    const start = Math.floor(Math.random() * n);
    const path = [start]; visited[start] = true;
    const dfs = () => {
      if (path.length === n) return ok(path[n - 1], path[0]);
      if (++steps > 20000) return false;
      const last = path[path.length - 1];
      const cand = adj[last].filter(j => !visited[j]).map(j => ({ j: j, d: adj[j].filter(k => !visited[k]).length + Math.random() * 0.9 }));
      cand.sort((a, b) => a.d - b.d);
      for (let c = 0; c < cand.length; c++) {
        const j = cand[c].j;
        visited[j] = true; path.push(j);
        if (dfs()) return true;
        path.pop(); visited[j] = false;
      }
      return false;
    };
    if (dfs()) return path.map((v, i) => [people[v].id, people[path[(i + 1) % n]].id]);
  }

  // 2) будь-яке допустиме розбиття (метод Куна)
  const order = shuffle_(adj.map((_, i) => i));
  const matchOf = new Array(n).fill(-1); // matchOf[отримувач] = той, хто дарує
  const tryGiver = (g, seen) => {
    const nb = shuffle_(adj[g].slice());
    for (let k = 0; k < nb.length; k++) {
      const r = nb[k];
      if (seen[r]) continue;
      seen[r] = true;
      if (matchOf[r] < 0 || tryGiver(matchOf[r], seen)) { matchOf[r] = g; return true; }
    }
    return false;
  };
  for (let k = 0; k < order.length; k++) if (!tryGiver(order[k], new Array(n).fill(false))) return null;
  return matchOf.map((g, r) => [people[g].id, people[r].id]);
}

function normDept_(s) {
  return String(s || '').toLowerCase().replace(/[.,"'«»]/g, '').replace(/\s+/g, ' ').trim();
}

/* ---------- Листи з PDF ---------- */

/**
 * Надсилає картки підопічних. У тестовому режимі всі листи йдуть тільки на тестову пошту організатора.
 * Тим, кому лист уже дійшов, повторно не надсилає.
 */
function sendMails_() {
  const st = readSettings_();
  const live = st.mode === 'live';
  const t0 = Date.now();
  try { withLock_(repairEmails_); } catch (x) { console.error(x); }
  const out = { mode: st.mode, sent: 0, failed: [], noEmail: [], stopped: '', reason: '', noAvatar: false, fallback: false, fallbackReason: '', left: 0 };
  if (!live && !validEmail_(st.testEmail)) { out.stopped = 'no_test_email'; return out; }
  let quota;
  try { quota = MailApp.getRemainingDailyQuota(); } catch (x) { out.stopped = 'mail_permission'; return out; }

  const byId = {};
  readPeople_().forEach(p => { byId[p.id] = p; });
  const ps = sheet_(SHEET_PAIRS);
  const todo = readPairs_().filter(p => !/ok$/.test(p.mail));
  for (let i = 0; i < todo.length; i++) {
    const p = todo[i];
    if (Date.now() - t0 > 270000) { out.stopped = 'time'; out.left = todo.length - i; break; } // ліміт виконання Google ~6 хвилин
    const giver = byId[p.giver], ward = byId[p.receiver];
    if (!giver || !ward) { ps.getRange(p._row, 3).setValue('error'); out.failed.push(giver ? giver.name : '—'); continue; }
    const to = live ? giver.email : st.testEmail;
    if (!validEmail_(to)) { ps.getRange(p._row, 3).setValue('no_email'); out.noEmail.push(giver.name); continue; }
    if (quota <= 0) { ps.getRange(p._row, 3).setValue('quota'); out.failed.push(giver.name); out.stopped = 'quota'; continue; }
    try {
      const made = sendCard_(to, giver.name, wardProfile_(ward), st, !live);
      if (!made.avatar) out.noAvatar = true;
      if (made.engine !== 'slides') { out.fallback = true; if (!out.fallbackReason) out.fallbackReason = made.reason; }
      ps.getRange(p._row, 3).setValue(live ? 'ok' : 'test-ok');
      out.sent++; quota--;
    } catch (x) {
      console.error(x);
      ps.getRange(p._row, 3).setValue('error');
      out.failed.push(giver.name);
      if (!out.reason) out.reason = errText_(x && x.message ? x.message : x);
    }
  }
  return out;
}

function sampleWard_() {
  return {
    name: 'Мурченко Барсик', avatar: 'ginger', department: 'Відділ ловлі червоної крапки', hobbies: ['Книжки', 'Кава й чай'], hobbyExtra: 'Рибалка на щуку',
    wishes: 'Теплі шкарпетки з котиками, гарний чай', avoid: 'Цитрусові, ще одну чашку', note: 'Люблю зелений колір, розмір M',
  };
}

function errText_(x) {
  return String(x && x.message ? x.message : x).replace(/\s+/g, ' ').slice(0, 240);
}

function sendCard_(to, giverName, ward, st, isTest) {
  const made = makeCardPdf_(ward, st);
  const pdf = made.pdf;
  const e = escapeHtml_;
  const subject = (isTest ? '[ТЕСТ] ' : '') + 'Таємний Санта 2026: твій підопічний';
  const testNote = isTest ? '<p style="background:#fff3cd;padding:8px 12px;border-radius:8px"><b>Тестовий лист.</b> Справжні учасники його не отримують. Призначався для: ' + e(giverName) + '.</p>' : '';
  const html = '<div style="font-family:Arial,sans-serif;color:#1c2a44;max-width:560px">' + testNote +
    '<h2 style="color:#b3304a">Привіт, ' + e(giverName) + '!</h2>' +
    '<p>Жеребкування Таємного Санти відбулося. У вкладенні PDF з анкетою людини, якій ти готуєш подарунок.</p>' +
    '<ul><li>Бюджет: <b>' + e(st.budget) + '</b></li><li>Обмін подарунками: <b>' + e(st.date) + '</b></li></ul>' +
    '<p>Упакуй подарунок святково й підпиши, кому він (ім’я та відділ), а від кого не пиши. Тримай у таємниці, кому ти дариш.</p>' +
    '<p>Гарного настрою! 🎅🐈</p></div>';
  try {
    MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, body: 'Привіт, ' + giverName + '! Анкета твого підопічного у вкладенні (PDF).', attachments: [pdf], name: 'Таємний Санта' });
  } catch (x) { throw { code: 'mail_failed', message: errText_(x) }; }
  return made;
}

// Фон і котики для PDF лежать у репозиторії. Скрипт підтягує їх зі сторінки GitHub Pages (запасний шлях: raw.githubusercontent.com).
const ASSET_ROOTS = [
  'https://raw.githubusercontent.com/pshcherbakova-alt/cat/claude/epic-thompson-s2y31n/',
  'https://pshcherbakova-alt.github.io/cat/',
];

/** Пробує вставити картинку з кожної адреси по черзі. Слайди самі завантажують її за посиланням, окремий дозвіл не потрібен. */
function insertFromRepo_(insert) {
  for (let i = 0; i < ASSET_ROOTS.length; i++) {
    try { insert(ASSET_ROOTS[i]); return true; } catch (x) { console.error(x); }
  }
  return false;
}
const AVATAR_IDS = ['ginger', 'black', 'grey', 'calico', 'choco', 'siamese', 'tabby', 'tuxedo', 'cream', 'blue', 'tortie', 'lilac', 'tangerine', 'bengal', 'smoky'];

/** Байти файлу з репозиторію або null. */
function fetchAsset_(path) {
  for (let i = 0; i < ASSET_ROOTS.length; i++) {
    try {
      const r = UrlFetchApp.fetch(ASSET_ROOTS[i] + path, { muteHttpExceptions: true });
      if (r.getResponseCode() === 200) return r.getContent();
    } catch (x) { console.error(x); }
  }
  return null;
}

/** Картинка котика як base64 (з кешем) або ''. Ніколи не кидає помилку. */
function avatarBase64_(id) {
  try {
    if (AVATAR_IDS.indexOf(id) < 0) id = 'ginger';
    const cache = CacheService.getScriptCache();
    const key = 'cat1-' + id;
    let b64 = cache.get(key);
    if (!b64) {
      const bytes = fetchAsset_('cats/' + id + '.png');
      if (bytes) {
        b64 = Utilities.base64Encode(bytes);
        if (b64.length < 90000) cache.put(key, b64, 21600);
      }
    }
    return b64 || '';
  } catch (x) {
    console.error(x); // немає дозволу чи мережі: PDF створиться без картинки
    return '';
  }
}

function avatarDataUri_(id) {
  const b64 = avatarBase64_(id);
  return b64 ? 'data:image/png;base64,' + b64 : '';
}

let BG_BLOB_ = null;
function backgroundBlob_() {
  if (BG_BLOB_) return BG_BLOB_;
  try {
    const bytes = fetchAsset_('card-bg.jpg');
    if (bytes) BG_BLOB_ = Utilities.newBlob(bytes, 'image/jpeg', 'card-bg.jpg');
  } catch (x) { console.error(x); }
  return BG_BLOB_;
}

/* ---------- PDF-картка через Google Презентації ---------- */

const SLIDE = { GOLD: '#f2c14e', BERRY: '#b3304a', PAPER: '#eef3fa', NIGHT: '#162543', NIGHT3: '#1f3157', INK: '#1c2a44', SOFT: '#52627f', FROST: '#c3cee2', PINE: '#1d7a5a' };

/**
 * Картка 16:9 з фоном сторінки, котиком і шрифтами сайту (Lobster, Nunito).
 * Збирається як слайд і експортується в PDF; тимчасова презентація одразу йде в кошик.
 */
function slidesPdf_(ward, st) {
  const C = SLIDE;
  const pres = SlidesApp.create('Santa-card-' + Utilities.getUuid().slice(0, 6));
  const fileId = pres.getId();
  try {
    const slide = pres.getSlides()[0];
    slide.getPageElements().forEach(el => el.remove());
    const bgOk = insertFromRepo_(root => slide.getBackground().setPictureFill(root + 'card-bg.jpg'));
    if (!bgOk) slide.getBackground().setSolidFill('#243a85');

    const panel = (x, y, w, h, fill, alpha, line) => {
      const sh = slide.insertShape(SlidesApp.ShapeType.ROUND_RECTANGLE, x, y, w, h);
      sh.getFill().setSolidFill(fill, alpha);
      if (line) { sh.getBorder().setWeight(1.2); sh.getBorder().getLineFill().setSolidFill(line); } else sh.getBorder().setTransparent();
      return sh;
    };
    const tbox = (x, y, w, h, valign) => {
      const t = slide.insertTextBox(' ', x, y, w, h);
      t.getText().clear();
      t.setContentAlignment(valign || SlidesApp.ContentAlignment.TOP);
      return t;
    };
    const run = (shape, text, o) => {
      const r = shape.getText().appendText(text);
      const ts = r.getTextStyle();
      ts.setFontFamily(o.font || 'Nunito'); ts.setFontSize(o.size || 12); ts.setBold(!!o.bold); ts.setItalic(!!o.italic); ts.setForegroundColor(o.color || '#ffffff');
      if (o.above) r.getParagraphStyle().setSpaceAbove(o.above);
      return r;
    };
    const center = (shape) => shape.getText().getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);

    // шапка
    const cap = tbox(24, 12, 420, 18); run(cap, 'ТАЄМНИЙ САНТА 2026', { size: 10, bold: true, color: C.GOLD });
    const title = tbox(24, 26, 460, 52); run(title, 'Твій підопічний', { font: 'Lobster', size: 32, color: '#ffffff' });

    // ліва картка: котик, ім'я, відділ
    panel(24, 86, 190, 248, C.PAPER, 1, C.GOLD);
    const catId = AVATAR_IDS.indexOf(ward.avatar) >= 0 ? ward.avatar : 'ginger';
    const av = insertFromRepo_(root => slide.insertImage(root + 'cats/' + catId + '.png', 59, 96, 120, 120));
    const nm = tbox(28, 216, 182, 52, SlidesApp.ContentAlignment.MIDDLE);
    run(nm, ward.name, { font: 'Lobster', size: ward.name.length > 22 ? 15 : 19, color: C.BERRY }); center(nm);
    if (ward.department) {
      const dp = tbox(28, 268, 182, 60);
      run(dp, ward.department, { size: 11, color: C.SOFT }); center(dp);
    }

    // права панель: хобі, побажання
    panel(226, 86, 470, 248, C.NIGHT, 0.9, C.GOLD);
    const hobbies = (ward.hobbies || []).concat(ward.hobbyExtra ? [ward.hobbyExtra] : []).join(' · ');
    const secs = [
      { t: 'ХОБІ ТА УПОДОБАННЯ', b: clip_(hobbies, 400) },
      { t: 'ХОЧЕ ОТРИМАТИ', b: clip_(ward.wishes, 700) },
      { t: 'ЧОГО НЕ ДАРУВАТИ', b: clip_(ward.avoid, 400) },
      { t: 'ЗАПИСКА ДЛЯ САНТИ', b: clip_(ward.note, 400) },
    ].filter(x => x.b);
    const size = fitSize_(secs, 442, 226);
    const body = tbox(234, 90, 454, 240);
    secs.forEach((x, i) => {
      run(body, x.t + '\n', { size: Math.max(7, size - 3), bold: true, color: C.GOLD, above: i ? 7 : 0 });
      run(body, x.b + (i < secs.length - 1 ? '\n' : ''), { size: size, color: '#ffffff' });
    });

    // нижня смуга: бюджет, обмін, нагадування
    panel(24, 344, 672, 44, C.NIGHT, 0.92, null);
    const f1 = tbox(30, 346, 150, 40, SlidesApp.ContentAlignment.MIDDLE);
    run(f1, 'БЮДЖЕТ\n', { size: 8, bold: true, color: C.GOLD }); run(f1, st.budget, { size: 11, bold: true });
    const f2 = tbox(176, 346, 240, 40, SlidesApp.ContentAlignment.MIDDLE);
    run(f2, 'ОБМІН ПОДАРУНКАМИ\n', { size: 8, bold: true, color: C.GOLD }); run(f2, st.date, { size: 10.5, bold: true });
    const f3 = tbox(424, 346, 268, 40, SlidesApp.ContentAlignment.MIDDLE);
    run(f3, 'Упакуй подарунок, підпиши кому він, а від кого не пиши. ', { size: 8.5, color: C.FROST });
    run(f3, 'Тс-с-с, це таємниця!', { size: 8.5, bold: true, color: C.GOLD });

    pres.saveAndClose();
    const pdf = DriveApp.getFileById(fileId).getAs('application/pdf').setName('Santa-card.pdf');
    return { pdf: pdf, avatar: av, background: bgOk };
  } finally {
    try { DriveApp.getFileById(fileId).setTrashed(true); } catch (x) { console.error(x); }
  }
}

function clip_(t, n) {
  t = String(t || '').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
}

/** Підбирає найбільший розмір шрифту, при якому текст поміститься в панель. */
function fitSize_(secs, width, height) {
  const sizes = [14, 13, 12.5, 12, 11.5, 11, 10.5, 10, 9.5, 9, 8.5, 8];
  for (let k = 0; k < sizes.length; k++) {
    const size = sizes[k];
    const perLine = Math.max(10, Math.floor(width / (size * 0.52)));
    let h = 0;
    secs.forEach(sec => {
      h += (size - 3) * 1.3 + 7;
      String(sec.b).split('\n').forEach(line => { h += Math.max(1, Math.ceil(line.length / perLine)) * size * 1.25; });
    });
    if (h <= height) return size;
  }
  return 8;
}

/** PDF: спершу красива картка зі слайдів, а якщо вона не вдалась, проста з HTML. */
function makeCardPdf_(ward, st) {
  let reason = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = slidesPdf_(ward, st);
      return { pdf: r.pdf, engine: 'slides', avatar: r.avatar, background: r.background, reason: '' };
    } catch (x) {
      console.error(x);
      reason = errText_(x);
      if (attempt === 0) Utilities.sleep(2000); // Google іноді просить почекати, коли карток багато
    }
  }
  try {
    const pdf = Utilities.newBlob(cardHtml_(ward, st), 'text/html', 'card.html').getAs('application/pdf').setName('Santa-card.pdf');
    return { pdf: pdf, engine: 'html', avatar: false, reason: reason };
  } catch (x) {
    throw { code: 'pdf_failed', message: reason + ' / ' + errText_(x) };
  }
}

/**
 * Картка підопічного у стилі сторінки. Конвертер Google в PDF розуміє лише просту розмітку
 * (таблиці, кольори, шрифти), тому без flex, заокруглень і SVG.
 */
function cardHtml_(ward, st) {
  const e = escapeHtml_;
  const NIGHT = '#0e1930', NIGHT3 = '#1f3157', GOLD = '#f2c14e', BERRY = '#e0485f', BERRY_D = '#b3304a', PINE = '#1d5a48', PAPER = '#eef3fa', INK = '#1c2a44', SOFT = '#52627f';
  const SANS = 'Arial,Helvetica,sans-serif', SERIF = 'Georgia,Times New Roman,serif';
  const avatar = avatarDataUri_(ward.avatar);

  const stripe = (cells) => {
    const colors = [BERRY, '#f3f6fb', PINE, '#f3f6fb'];
    let tds = '';
    for (let i = 0; i < cells; i++) tds += '<td height="8" bgcolor="' + colors[i % 4] + '" style="background-color:' + colors[i % 4] + ';font-size:2px;line-height:2px">&nbsp;</td>';
    return '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' + tds + '</tr></table>';
  };
  const section = (title, body) => body
    ? '<p style="margin:16px 0 3px 0;font-family:' + SANS + ';font-size:11px;letter-spacing:2px;color:' + PINE + '"><b>' + e(title).toUpperCase() + '</b></p>' +
      '<p style="margin:0;font-family:' + SANS + ';font-size:15px;line-height:1.5;color:' + INK + '">' + body + '</p>'
    : '';
  const chips = (ward.hobbies || []).map(h => '<span style="background-color:' + PINE + ';color:#ffffff;font-family:' + SANS + ';font-size:13px">&nbsp;' + e(h) + '&nbsp;</span>').join(' &nbsp;');
  const hobbyBody = [chips, ward.hobbyExtra ? e(ward.hobbyExtra) : ''].filter(Boolean).join('<br>');

  const fact = (label, value) => '<td width="50%" valign="top" bgcolor="' + NIGHT3 + '" style="background-color:' + NIGHT3 + ';padding:10px 14px">' +
    '<p style="margin:0;font-family:' + SANS + ';font-size:10px;letter-spacing:2px;color:' + GOLD + '"><b>' + label + '</b></p>' +
    '<p style="margin:3px 0 0 0;font-family:' + SANS + ';font-size:15px;color:#ffffff"><b>' + e(value) + '</b></p></td>';

  return '<html><head><meta charset="utf-8"></head><body style="margin:0;padding:0">' +
    '<table width="100%" cellpadding="0" cellspacing="0" border="0">' +
    // шапка
    '<tr><td bgcolor="' + NIGHT + '" style="background-color:' + NIGHT + ';padding:22px 26px 18px 26px">' +
      '<p style="margin:0;font-family:' + SANS + ';font-size:11px;letter-spacing:4px;color:' + GOLD + '"><b>ТАЄМНИЙ САНТА 2026</b></p>' +
      '<p style="margin:6px 0 0 0;font-family:' + SERIF + ';font-size:32px;font-style:italic;color:#ffffff">Твій підопічний</p>' +
    '</td></tr>' +
    '<tr><td>' + stripe(28) + '</td></tr>' +
    // котик, ім'я, відділ
    '<tr><td bgcolor="' + PAPER + '" style="background-color:' + PAPER + ';padding:22px 26px 6px 26px">' +
      '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
        (avatar ? '<td width="150" valign="top"><img src="' + avatar + '" width="130" height="130" alt=""></td>' : '') +
        '<td valign="middle">' +
          '<p style="margin:0;font-family:' + SERIF + ';font-size:30px;font-style:italic;color:' + BERRY_D + '">' + e(ward.name) + '</p>' +
          (ward.department ? '<p style="margin:6px 0 0 0;font-family:' + SANS + ';font-size:15px;color:' + SOFT + '">' + e(ward.department) + '</p>' : '') +
        '</td>' +
      '</tr></table>' +
      section('Хобі та уподобання', hobbyBody) +
      section('Хоче отримати', e(ward.wishes)) +
      section('Чого не дарувати', e(ward.avoid)) +
      section('Записка для Санти', e(ward.note)) +
    '</td></tr>' +
    // умови гри
    '<tr><td bgcolor="' + PAPER + '" style="background-color:' + PAPER + ';padding:18px 26px 0 26px">' +
      '<table width="100%" cellpadding="0" cellspacing="6" border="0"><tr>' + fact('БЮДЖЕТ', st.budget) + fact('ОБМІН ПОДАРУНКАМИ', st.date) + '</tr></table>' +
    '</td></tr>' +
    '<tr><td bgcolor="' + PAPER + '" style="background-color:' + PAPER + ';padding:12px 26px 22px 26px">' +
      '<p style="margin:0;font-family:' + SANS + ';font-size:13px;line-height:1.5;color:' + SOFT + '">Упакуй подарунок святково: папір, стрічка або гарний пакет. Підпиши, кому він (ім’я та відділ), а від кого не пиши. ' +
      '<b style="color:' + BERRY_D + '">Тс-с-с, це таємниця!</b></p>' +
    '</td></tr>' +
    '<tr><td>' + stripe(28) + '</td></tr>' +
    '</table></body></html>';
}

/* ---------- Допоміжне ---------- */

function sheet_(name) {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function readPeople_() {
  const sh = sheet_(SHEET_PEOPLE);
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, PEOPLE_COLS.length).getValues().map((r, i) => {
    const o = { _row: i + 2 };
    PEOPLE_COLS.forEach((k, j) => { o[k] = String(r[j] == null ? '' : r[j]); });
    try { o.hobbies = JSON.parse(o.hobbies || '[]'); } catch (x) { o.hobbies = []; }
    return o;
  }).filter(o => o.id);
}

function toRow_(o) {
  return PEOPLE_COLS.map(k => k === 'hobbies' ? JSON.stringify(o.hobbies || []) : String(o[k] == null ? '' : o[k]));
}

function findByToken_(token) {
  token = String(token || '');
  if (!token) return null;
  return readPeople_().find(p => p.token === token || String(p.aliases || '').split(',').indexOf(token) >= 0) || null;
}

/** Те, що людина бачить про себе. */
function ownProfile_(p) {
  return { name: p.name, avatar: p.avatar, hobbies: p.hobbies || [], hobbyExtra: p.hobbyExtra, wishes: p.wishes, avoid: p.avoid, note: p.note, department: p.department, email: p.email, family: p.family, joinedAt: p.joinedAt };
}

/** Те, що Санта бачить про підопічного: без пошти й без приміток про сім'ю. */
function wardProfile_(p) {
  return { name: p.name, avatar: p.avatar, hobbies: p.hobbies || [], hobbyExtra: p.hobbyExtra, wishes: p.wishes, avoid: p.avoid, note: p.note, department: p.department };
}

function readPairs_() {
  const sh = sheet_(SHEET_PAIRS);
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 3).getValues()
    .map((r, i) => ({ giver: String(r[0]), receiver: String(r[1]), mail: String(r[2] || ''), _row: i + 2 }))
    .filter(p => p.giver);
}

function clearPairs_() {
  const ps = sheet_(SHEET_PAIRS);
  if (ps.getLastRow() > 1) ps.getRange(2, 1, ps.getLastRow() - 1, 3).clearContent();
}

function removePeople_(ids) {
  if (!ids.length) return;
  const set = {};
  ids.forEach(id => { set[id] = true; });
  readPeople_().filter(p => set[p.id]).sort((a, b) => b._row - a._row).forEach(p => sheet_(SHEET_PEOPLE).deleteRow(p._row));
  readPairs_().filter(p => set[p.giver] || set[p.receiver]).sort((a, b) => b._row - a._row).forEach(p => sheet_(SHEET_PAIRS).deleteRow(p._row));
  let groups = [];
  try { groups = JSON.parse(readSettings_().families || '[]'); } catch (x) { groups = []; }
  const cleaned = groups.map(g => g.filter(id => !set[id])).filter(g => g.length >= 2);
  writeSettings_({ families: JSON.stringify(cleaned) });
}

function readSettings_() {
  const out = Object.assign({}, DEFAULT_SETTINGS);
  const sh = sheet_(SHEET_SETTINGS);
  const n = sh.getLastRow();
  if (n >= 2) sh.getRange(2, 1, n - 1, 2).getValues().forEach(r => { if (r[0]) out[String(r[0])] = String(r[1]); });
  if (out.count) out.count = Number(out.count) || out.count;
  return out;
}

function writeSettings_(patch) {
  const sh = sheet_(SHEET_SETTINGS);
  const n = sh.getLastRow();
  const keys = n >= 2 ? sh.getRange(2, 1, n - 1, 1).getValues().map(r => String(r[0])) : [];
  Object.keys(patch).forEach(k => {
    const i = keys.indexOf(k);
    if (i >= 0) sh.getRange(i + 2, 2).setValue(String(patch[k]));
    else { sh.appendRow([k, String(patch[k])]); keys.push(k); }
  });
}

function cleanProfile_(p) {
  const hobbies = Array.isArray(p.hobbies) ? p.hobbies.slice(0, 60).map(h => str_(h, 60)).filter(Boolean) : [];
  const avatar = /^[a-z]{2,20}$/.test(String(p.avatar || '')) ? String(p.avatar) : 'ginger';
  return {
    name: str_(p.name, 90), avatar: avatar, hobbies: hobbies, hobbyExtra: str_(p.hobbyExtra, 200),
    wishes: str_(p.wishes, 800), avoid: str_(p.avoid, 400), note: str_(p.note, 400),
    department: str_(p.department, 90), email: String(p.email || '').trim().slice(0, 120), family: str_(p.family, 200),
  };
}

const EMAIL_RE_ = /[^\s@<>"',;:()\[\]]+@[^\s@<>"',;:()\[\]]+\.[A-Za-z]{2,}/;

function nameKey_(s) {
  return String(s || '').toLowerCase().replace(/[’ʼ`]/g, "'").replace(/[^a-zа-яіїєґё'\s-]/gi, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
}

/**
 * Шукає пошту для учасників, у яких її немає:
 * 1) у їхньому ж рядку (раптом пошта потрапила в інший стовпчик);
 * 2) на інших аркушах цієї таблиці, у рядку з тим самим ім'ям (наприклад, у відповідях старої Google Форми).
 * Пошта підставляється, лише якщо для імені знайдено рівно одну адресу. Повертає кількість знайдених.
 */
function repairEmails_() {
  const sh = sheet_(SHEET_PEOPLE);
  const n = sh.getLastRow();
  if (n < 2) return 0;
  const width = Math.max(sh.getLastColumn(), PEOPLE_COLS.length);
  const rows = sh.getRange(2, 1, n - 1, width).getValues();
  const emailCol = PEOPLE_COLS.indexOf('email'), nameCol = PEOPLE_COLS.indexOf('name');
  const pick = (cells) => cells.map(v => (String(v).match(EMAIL_RE_) || [])[0]).find(Boolean);
  let fixed = 0;
  const left = [];
  rows.forEach((r, i) => {
    if (!r[0] || validEmail_(r[emailCol])) return;
    const m = pick(r.filter((_, j) => j !== 1)); // стовпчик B (особистий код) не чіпаємо
    if (m) { sh.getRange(i + 2, emailCol + 1).setValue(m); fixed++; } else left.push(i);
  });
  if (!left.length) return fixed;

  const ours = [SHEET_PEOPLE, SHEET_PAIRS, SHEET_SETTINGS];
  const byName = {};
  SpreadsheetApp.getActive().getSheets().forEach(other => {
    if (ours.indexOf(other.getName()) >= 0) return;
    const lr = other.getLastRow(), lc = other.getLastColumn();
    if (!lr || !lc || lr * lc > 200000) return;
    other.getRange(1, 1, lr, lc).getValues().forEach(r => {
      const email = pick(r);
      if (!email) return;
      r.forEach(v => {
        const k = nameKey_(v);
        if (!k || k.indexOf('@') >= 0) return;
        (byName[k] = byName[k] || {})[email.toLowerCase()] = email;
      });
    });
  });
  left.forEach(i => {
    const hits = byName[nameKey_(rows[i][nameCol])];
    const list = hits ? Object.keys(hits) : [];
    if (list.length === 1) { sh.getRange(i + 2, emailCol + 1).setValue(hits[list[0]]); fixed++; }
  });
  return fixed;
}

/**
 * Групи анкет однієї людини: однакова пошта; або однакові ім'я й відділ, коли в однієї з анкет пошти немає.
 * Однакові ім'я й відділ з різними поштами вважаються різними людьми.
 */
function duplicateGroups_(people) {
  const gOf = {};
  const byEmail = {};
  people.forEach(p => {
    const e = validEmail_(p.email) ? String(p.email).trim().toLowerCase() : '';
    if (e) (byEmail[e] = byEmail[e] || []).push(p);
  });
  Object.keys(byEmail).forEach(e => { const g = byEmail[e]; g.forEach(p => { gOf[p.id] = g; }); });
  const byName = {};
  people.forEach(p => { const k = nameKey_(p.name) + '|' + normDept_(p.department); (byName[k] = byName[k] || []).push(p); });
  Object.keys(byName).forEach(k => {
    const list = byName[k];
    const noMail = list.filter(p => !gOf[p.id]);
    if (!noMail.length) return;
    const mailGroups = [];
    list.forEach(p => { if (gOf[p.id] && mailGroups.indexOf(gOf[p.id]) < 0) mailGroups.push(gOf[p.id]); });
    if (mailGroups.length === 1) noMail.forEach(p => { mailGroups[0].push(p); gOf[p.id] = mailGroups[0]; });
    else if (!mailGroups.length && noMail.length > 1) { const g = noMail.slice(); noMail.forEach(p => { gOf[p.id] = g; }); }
  });
  const seen = [];
  Object.keys(gOf).forEach(id => { const g = gOf[id]; if (g.length > 1 && seen.indexOf(g) < 0) seen.push(g); });
  return seen;
}

/** Прибирає дублікати: лишає найсвіжішу анкету (з поштою), старі коди продовжують працювати. Повертає імена прибраних. */
function dedupe_() {
  const groups = duplicateGroups_(readPeople_());
  if (!groups.length) return [];
  const sh = sheet_(SHEET_PEOPLE);
  const removeIds = [], removedNames = [];
  groups.forEach(g => {
    const sorted = g.slice().sort((a, b) => (validEmail_(b.email) - validEmail_(a.email)) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
    const keep = sorted[0], rest = sorted.slice(1);
    const aliases = String(keep.aliases || '').split(',').filter(Boolean);
    rest.forEach(p => {
      [p.token].concat(String(p.aliases || '').split(',')).filter(Boolean).forEach(t => { if (t !== keep.token && aliases.indexOf(t) < 0) aliases.push(t); });
      if (!validEmail_(keep.email) && validEmail_(p.email)) keep.email = p.email;
      removeIds.push(p.id); removedNames.push(p.name);
    });
    keep.aliases = aliases.join(',');
    sh.getRange(keep._row, 1, 1, PEOPLE_COLS.length).setValues([toRow_(keep)]);
  });
  removePeople_(removeIds);
  return removedNames;
}

function validEmail_(s) {
  return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(String(s || '').trim());
}

function str_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // щоб таблиця не сприйняла текст як формулу
  return s;
}

function escapeHtml_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function shuffle_(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
