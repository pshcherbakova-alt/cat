/**
 * Котячий Таємний Санта — серверна частина в Google Таблиці.
 *
 * Сторінка (index.html) надсилає сюди анкети, а скрипт зберігає їх у таблиці,
 * проводить жеребкування і кожному показує тільки його підопічного.
 * Як встановити — дивись apps-script/README.md.
 */

const SHEET_PEOPLE = 'Анкети (сторінка)';
const SHEET_PAIRS = 'Пари (сторінка)';
const SHEET_SETTINGS = 'Налаштування (сторінка)';
const PEOPLE_COLS = ['id', 'token', 'name', 'avatar', 'hobbies', 'hobbyExtra', 'wishes', 'avoid', 'note', 'joinedAt', 'updatedAt'];
const PEOPLE_TITLES = ['ID', 'Особистий код', "Ім'я та відділ", 'Котик', 'Хобі', 'Інші хобі', 'Хоче отримати', 'Не дарувати', 'Записка для Санти', 'Заповнено', 'Оновлено'];
const DEFAULT_SETTINGS = { status: 'open', budget: 'до 1000 грн', date: '18 грудня, на корпоративі', drawnAt: '', count: '' };

/* ---------- Меню в таблиці ---------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🎅 Таємний Санта')
    .addItem('1. Підготувати таблицю', 'setup')
    .addItem('2. Встановити пароль організатора', 'setPassword')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  const people = sheet_(SHEET_PEOPLE);
  if (people.getLastRow() === 0) people.appendRow(PEOPLE_TITLES);
  people.getRange(1, 1, people.getMaxRows(), PEOPLE_COLS.length).setNumberFormat('@');
  people.setFrozenRows(1);
  people.hideColumns(2); // особисті коди учасників

  const pairs = sheet_(SHEET_PAIRS);
  if (pairs.getLastRow() === 0) pairs.appendRow(['Хто дарує (ID)', 'Кому (ID)']);
  pairs.hideSheet();

  const st = sheet_(SHEET_SETTINGS);
  if (st.getLastRow() === 0) {
    st.appendRow(['Параметр', 'Значення']);
    Object.keys(DEFAULT_SETTINGS).forEach(k => st.appendRow([k, DEFAULT_SETTINGS[k]]));
  }
  st.getRange(1, 1, st.getMaxRows(), 2).setNumberFormat('@');

  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Аркуш1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);

  SpreadsheetApp.getUi().alert('Таблицю підготовлено. Тепер встанови пароль організатора (пункт 2 у меню).');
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

/* ---------- Вебзапити від сторінки ---------- */

function doGet() {
  return json_({ ok: true, message: 'Таємний Санта працює' });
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
    if (x && x.code) return json_({ ok: false, error: x.code });
    console.error(x);
    return json_({ ok: false, error: 'server_error' });
  }
}

function state_() {
  const people = readPeople_().map(p => ({ id: p.id, name: p.name, avatar: p.avatar, joinedAt: p.joinedAt }));
  return { ok: true, participants: people, settings: readSettings_() };
}

function me_(token) {
  const me = findByToken_(token);
  if (!me) throw { code: 'unknown_token' };
  let ward = null;
  const pair = readPairs_().find(p => p.giver === me.id);
  if (pair) {
    const r = readPeople_().find(p => p.id === pair.receiver);
    if (r) ward = Object.assign({ id: r.id }, publicProfile_(r));
  }
  return { ok: true, id: me.id, profile: publicProfile_(me), ward: ward };
}

function join_(token, profile) {
  const clean = cleanProfile_(profile || {});
  if (!clean.name || !clean.wishes) throw { code: 'invalid' };
  const sh = sheet_(SHEET_PEOPLE);
  const now = new Date().toISOString();
  const existing = token ? findByToken_(token) : null;
  if (existing) {
    const row = Object.assign({}, existing, clean, { updatedAt: now });
    sh.getRange(existing._row, 1, 1, PEOPLE_COLS.length).setValues([toRow_(row)]);
    return { ok: true, token: existing.token, id: existing.id, profile: publicProfile_(row) };
  }
  if (readSettings_().status === 'drawn') throw { code: 'drawn' };
  const row = Object.assign({ id: Utilities.getUuid().slice(0, 8), token: Utilities.getUuid(), joinedAt: now, updatedAt: now }, clean);
  sh.appendRow(toRow_(row));
  return { ok: true, token: row.token, id: row.id, profile: publicProfile_(row) };
}

function admin_(req) {
  const pw = PropertiesService.getScriptProperties().getProperty('ORG_PASSWORD');
  if (!pw) throw { code: 'no_password' };
  if (String(req.password || '') !== pw) throw { code: 'bad_password' };
  switch (req.op) {
    case 'check': return { ok: true };
    case 'settings': return withLock_(() => {
      writeSettings_({ budget: str_(req.budget, 40), date: str_(req.date, 60) });
      return { ok: true };
    });
    case 'delete': return withLock_(() => {
      const p = readPeople_().find(x => x.id === String(req.id || ''));
      if (p) sheet_(SHEET_PEOPLE).deleteRow(p._row);
      const pairs = readPairs_().filter(x => x.giver === String(req.id || ''));
      pairs.sort((a, b) => b._row - a._row).forEach(x => sheet_(SHEET_PAIRS).deleteRow(x._row));
      return { ok: true };
    });
    case 'draw': return withLock_(() => {
      const ids = readPeople_().map(p => p.id);
      if (ids.length < 3) throw { code: 'too_few' };
      shuffle_(ids);
      const ps = sheet_(SHEET_PAIRS);
      if (ps.getLastRow() > 1) ps.getRange(2, 1, ps.getLastRow() - 1, 2).clearContent();
      // одне коло: кожен дарує наступному, тож ніхто не випадає сам собі
      ps.getRange(2, 1, ids.length, 2).setValues(ids.map((id, i) => [id, ids[(i + 1) % ids.length]]));
      writeSettings_({ status: 'drawn', drawnAt: new Date().toISOString(), count: String(ids.length) });
      return { ok: true };
    });
    case 'reset': return withLock_(() => {
      const ps = sheet_(SHEET_PAIRS);
      if (ps.getLastRow() > 1) ps.getRange(2, 1, ps.getLastRow() - 1, 2).clearContent();
      writeSettings_({ status: 'open', drawnAt: '', count: '' });
      return { ok: true };
    });
    default: throw { code: 'unknown_action' };
  }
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
  return readPeople_().find(p => p.token === token) || null;
}

function publicProfile_(p) {
  return { name: p.name, avatar: p.avatar, hobbies: p.hobbies || [], hobbyExtra: p.hobbyExtra, wishes: p.wishes, avoid: p.avoid, note: p.note, joinedAt: p.joinedAt };
}

function readPairs_() {
  const sh = sheet_(SHEET_PAIRS);
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 2).getValues()
    .map((r, i) => ({ giver: String(r[0]), receiver: String(r[1]), _row: i + 2 }))
    .filter(p => p.giver);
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
  };
}

function str_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // щоб таблиця не сприйняла текст як формулу
  return s;
}

function shuffle_(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
