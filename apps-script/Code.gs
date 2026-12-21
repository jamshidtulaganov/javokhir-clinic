/**
 * Clinic feedback — Google Apps Script backend.
 *
 * The Google Sheet this script is bound to is the database (headers in Russian):
 *   Направления          [ID] | Название (на узбекском) | Название (на русском) | [Цвет] | [Порядок]
 *   Сотрудники           [ID] | Врач или медсестра | [ID направления] | Направление | ФИО ×2 | Должность ×2 | Ссылка на фото | [ID фото] | Показывать в киоске (Да/Нет) | Дата добавления
 *                        (row order = order on the kiosk)
 *   Reviews: one sheet per home-page button
 *   Отзывы о врачах      [ID] | Дата и время | Язык пациента | [ID сотрудника] | Врач | Направление | Оценка (1–5) | Звёзды | Что отметил пациент | Комментарий пациента
 *   Отзывы о медсёстрах  same, with "Медсестра"
 *   Отзывы о клинике     [ID] | Дата и время | Язык пациента | Тема | Оценка (1–5) | Звёзды | Что отметил пациент | Комментарий пациента
 *   [..] = hidden technical columns. Don't delete them: the app links rows by these IDs.
 * Settings (admin password, clinic name, timers) live in Script Properties, not in a sheet:
 *   Apps Script → ⚙ Project Settings → Script properties.
 * Staff photos are saved to a Google Drive folder ("Clinic feedback photos").
 *
 * Setup: Extensions → Apps Script → paste this file → run `setup` once →
 * Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone) → copy the /exec URL.
 * Columns are read by POSITION, so you may rename headers, but don't reorder or insert columns.
 */

var SHEETS = {
  directions: {
    name: "Направления", old: "Directions",
    cols: [["id", "ID", 120, "h"], ["uz", "Название (на узбекском)", 220], ["ru", "Название (на русском)", 220], ["color", "Цвет в приложении", 140, "h"], ["order", "Порядок в списке", 130, "h"]]
  },
  staff: {
    name: "Сотрудники", old: "Staff",
    cols: [["id", "ID", 100, "h"], ["type", "Врач или медсестра", 150], ["dir", "ID направления", 120, "h"], ["dirName", "Направление", 180], ["uz", "ФИО (на узбекском)", 220], ["ru", "ФИО (на русском)", 220],
      ["roleUz", "Должность (на узбекском)", 200], ["roleRu", "Должность (на русском)", 200], ["photoUrl", "Ссылка на фото", 230], ["photoId", "ID фото", 120, "h"],
      ["visible", "Показывать в киоске (Да/Нет)", 210], ["createdAt", "Дата добавления", 150]]
  },
  // Reviews: one sheet per home-page button
  fbDoctor: {
    name: "Отзывы о врачах",
    cols: [["id", "ID", 90, "h"], ["createdAt", "Дата и время", 140], ["lang", "Язык пациента", 130], ["staffId", "ID сотрудника", 110, "h"], ["staffName", "Врач", 210],
      ["direction", "Направление", 170], ["rating", "Оценка (1–5)", 110], ["stars", "Звёзды", 110], ["reasons", "Что отметил пациент", 330], ["comment", "Комментарий пациента", 430]]
  },
  fbNurse: {
    name: "Отзывы о медсёстрах",
    cols: [["id", "ID", 90, "h"], ["createdAt", "Дата и время", 140], ["lang", "Язык пациента", 130], ["staffId", "ID сотрудника", 110, "h"], ["staffName", "Медсестра", 210],
      ["direction", "Направление", 170], ["rating", "Оценка (1–5)", 110], ["stars", "Звёзды", 110], ["reasons", "Что отметил пациент", 330], ["comment", "Комментарий пациента", 430]]
  },
  fbClinic: {
    name: "Отзывы о клинике",
    cols: [["id", "ID", 90, "h"], ["createdAt", "Дата и время", 140], ["lang", "Язык пациента", 130], ["topic", "Тема", 200],
      ["rating", "Оценка (1–5)", 110], ["stars", "Звёзды", 110], ["reasons", "Что отметил пациент", 330], ["comment", "Комментарий пациента", 430]]
  }
};

// category code from the kiosk → review sheet
var FB_SHEET = { doctor: "fbDoctor", nurse: "fbNurse", clinic: "fbClinic" };

// Layout of the old single "Отзывы" sheet (read once by setup() to move its rows into the three sheets)
var LEGACY_FEEDBACK = { name: "Отзывы", cols: ["id", "createdAt", "lang", "category", "staffId", "staffName", "direction", "topic", "rating", "stars", "reasons", "comment"] };

// Human-readable values written to the sheet ⇄ codes used by the app
var TYPE_RU = { doctor: "Врач", nurse: "Медсестра" };
var CATEGORY_RU = { doctor: "Врачи", nurse: "Медсёстры", clinic: "Клиника" };
var LANG_RU = { uz: "Узбекский", ru: "Русский" };
var YES = "Да", NO = "Нет";

var DEFAULT_SETTINGS = {
  adminPassword: "admin123",
  clinicName: "Javohir Medical Center",
  returnSeconds: "8",
  idleSeconds: "45"
};

var DEFAULT_DIRECTIONS = [
  ["terapiya", "Terapiya", "Терапия", "#028038"],
  ["kardiologiya", "Kardiologiya", "Кардиология", "#C2372B"],
  ["stomatologiya", "Stomatologiya", "Стоматология", "#0A78B8"],
  ["pediatriya", "Pediatriya", "Педиатрия", "#E8943B"],
  ["nevrologiya", "Nevrologiya", "Неврология", "#7A4FBF"],
  ["ginekologiya", "Ginekologiya", "Гинекология", "#C2407A"],
  ["laboratoriya", "Laboratoriya", "Лаборатория", "#0B7A6E"],
  ["diagnostika", "Diagnostika (UTT)", "Диагностика (УЗИ)", "#3E5BA9"],
  ["fizioterapiya", "Fizioterapiya", "Физиотерапия", "#6F8A2A"],
  ["muolaja", "Muolaja va emlash", "Процедуры и прививки", "#A8481B"],
  ["statsionar", "Statsionar", "Стационар", "#4C6663"]
];

/**
 * Run once from the editor. Safe to run again: it creates missing sheets, writes the Russian
 * headers, moves an old "Settings" sheet into Script Properties and deletes that sheet.
 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();

  // 1) Settings → Script Properties (migrate an old Settings sheet if present)
  var oldSettings = ss.getSheetByName("Settings");
  if (oldSettings) {
    oldSettings.getDataRange().getValues().slice(1).forEach(function (r) {
      if (r[0] && r[1] !== "" && !props.getProperty(String(r[0]))) props.setProperty(String(r[0]), String(r[1]));
    });
  }
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    if (props.getProperty(k) === null) props.setProperty(k, DEFAULT_SETTINGS[k]);
  });

  // 2) Sheets with Russian headers (rename old English sheets, keep their rows).
  //    Directions first, so staff rows can get their readable direction name.
  ["directions", "staff", "fbDoctor", "fbNurse", "fbClinic"].forEach(function (key) {
    var def = SHEETS[key];
    var sh = ss.getSheetByName(def.name);
    var old = def.old ? ss.getSheetByName(def.old) : null;
    if (!sh && old) { old.setName(def.name); sh = old; migrateOldColumns(key, sh); }
    if (!sh) sh = ss.insertSheet(def.name);
    var headers = def.cols.map(function (c) { return c[1]; });
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground("#E3F1E8");
    sh.setFrozenRows(1);
    if (key === "staff") refreshStaffDirectionNames();
    formatSheet(key, sh);
  });

  splitLegacyFeedback();

  if (rows("directions").length === 0) {
    DEFAULT_DIRECTIONS.forEach(function (d, i) { appendRecord("directions", { id: d[0], uz: d[1], ru: d[2], color: d[3], order: i + 1 }); });
  }
  photoFolder();

  // 3) Remove the Settings sheet and any empty default sheet
  if (oldSettings) ss.deleteSheet(oldSettings);
  ["Sheet1", "Лист1", "Varaq1"].forEach(function (n) {
    var s = ss.getSheetByName(n);
    if (s && ss.getSheets().length > 1 && s.getLastRow() === 0) ss.deleteSheet(s);
  });
  ss.setActiveSheet(ss.getSheetByName(SHEETS.fbDoctor.name));
}

/**
 * Before: one "Отзывы" sheet for everything. Now: three sheets.
 * Copies every old row into the matching new sheet, checks the count, then removes the old sheet.
 */
function splitLegacyFeedback() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var old = ss.getSheetByName(LEGACY_FEEDBACK.name);
  if (!old) return;
  var catCode = invert(CATEGORY_RU);
  var values = old.getLastRow() > 1 ? old.getRange(2, 1, old.getLastRow() - 1, LEGACY_FEEDBACK.cols.length).getValues() : [];
  var buckets = { fbDoctor: [], fbNurse: [], fbClinic: [] };
  var moved = 0;
  values.forEach(function (r) {
    if (r.join("") === "") return;
    var o = {};
    LEGACY_FEEDBACK.cols.forEach(function (k, i) { o[k] = r[i]; });
    var cat = catCode[o.category] || (["doctor", "nurse", "clinic"].indexOf(o.category) >= 0 ? o.category : "clinic");
    if (!o.stars) o.stars = starsText(o.rating);
    buckets[FB_SHEET[cat]].push(toRow(FB_SHEET[cat], o));
    moved++;
  });
  var written = 0;
  Object.keys(buckets).forEach(function (key) {
    var list = buckets[key];
    if (!list.length) return;
    var sh = sheet(key);
    sh.getRange(sh.getLastRow() + 1, 1, list.length, list[0].length).setValues(list);
    written += list.length;
  });
  if (written === moved) ss.deleteSheet(old);
  else throw new Error("Old reviews were not all copied (" + written + " of " + moved + "); the old sheet was kept.");
}

/** All reviews from the three sheets, each with its category code. */
function allFeedback() {
  var out = [];
  Object.keys(FB_SHEET).forEach(function (cat) {
    rows(FB_SHEET[cat]).forEach(function (f) { f.category = cat; out.push(f); });
  });
  return out.sort(function (a, b) { return asDate(a.createdAt) - asDate(b.createdAt); });
}

/** v1 sheets had English headers and different columns; rewrite their rows into the new layout. */
function migrateOldColumns(key, sh) {
  var values = sh.getDataRange().getValues();
  sh.clear();
  if (values.length < 2) return;
  var head = values[0].map(String);
  var get = function (r, h) { var i = head.indexOf(h); return i >= 0 ? r[i] : ""; };
  var out = values.slice(1).filter(function (r) { return r.join("") !== ""; }).map(function (r) {
    if (key === "staff") {
      return toRow("staff", { id: get(r, "id"), type: TYPE_RU[get(r, "type")] || get(r, "type"), dir: get(r, "dir"), dirName: "",
        uz: get(r, "uz"), ru: get(r, "ru"), roleUz: get(r, "roleUz"), roleRu: get(r, "roleRu"), photoUrl: get(r, "photoUrl"),
        photoId: get(r, "photoId"), visible: truthy(get(r, "visible")) ? YES : NO, createdAt: asDate(get(r, "createdAt")) });
    }
    return toRow(key, { id: get(r, "id"), uz: get(r, "uz"), ru: get(r, "ru"), color: get(r, "color"), order: get(r, "order") });
  });
  if (out.length) sh.getRange(2, 1, out.length, out[0].length).setValues(out);
}

/* ---------------- HTTP ---------------- */

function doGet() {
  return json({ ok: true, data: { status: "Clinic feedback API is running" } });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    var action = body.action;
    var publicActions = { getKiosk: getKiosk, submitFeedback: submitFeedback, login: login };
    var adminActions = {
      getAdmin: getAdmin, saveStaff: saveStaff, deleteStaff: deleteStaff, setVisible: setVisible, reorderStaff: reorderStaff,
      saveDirection: saveDirection, deleteDirection: deleteDirection,
      saveSettings: saveSettings, changePassword: changePassword
    };
    if (publicActions[action]) return json({ ok: true, data: publicActions[action](body) });
    if (adminActions[action]) {
      if (!checkToken(body.token)) return json({ ok: false, error: "AUTH", message: "Sessiya tugadi, qayta kiring" });
      var lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { return json({ ok: true, data: adminActions[action](body) }); }
      finally { lock.releaseLock(); }
    }
    return json({ ok: false, error: "UNKNOWN_ACTION" });
  } catch (err) {
    return json({ ok: false, error: "SERVER", message: String(err && err.message || err) });
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------------- Public ---------------- */

function getKiosk() {
  var s = readSettings();
  var stats = staffStats();
  var staff = staffList().filter(function (p) { return p.visible; }).map(function (p) { return withStats(p, stats); });
  var sum = 0, n = 0;
  allFeedback().forEach(function (f) { var r = Number(f.rating); if (r) { sum += r; n++; } });
  return {
    settings: { clinicName: s.clinicName, returnSeconds: Number(s.returnSeconds) || 8, idleSeconds: Number(s.idleSeconds) || 45 },
    directions: directionsList(),
    staff: staff,
    clinic: { avg: n ? round1(sum / n) : 0, n: n }
  };
}

function submitFeedback(body) {
  var f = body.feedback || {};
  var rating = Number(f.rating);
  if (!(rating >= 1 && rating <= 5)) throw new Error("Baho 1 dan 5 gacha bo‘lishi kerak");
  var category = ["doctor", "nurse", "clinic"].indexOf(f.category) >= 0 ? f.category : "clinic";
  var person = f.staffId ? staffList().filter(function (p) { return p.id === String(f.staffId); })[0] : null;
  var dirName = person ? dirNameOf(person.dir) : "";
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    appendRecord(FB_SHEET[category], {
      id: Utilities.getUuid(), createdAt: new Date(), lang: LANG_RU[f.lang] || clip(f.lang, 4),
      staffId: person ? person.id : "", staffName: person ? person.uz : "",
      direction: dirName, topic: clip(f.topic, 80), rating: rating, stars: starsText(rating),
      reasons: (Array.isArray(f.reasons) ? f.reasons : []).map(function (r) { return clip(r, 80); }).join(" | "),
      comment: clip(f.comment, 1000)
    });
  } finally { lock.releaseLock(); }
  return { saved: true };
}

function login(body) {
  var s = readSettings();
  if (!body.password || String(body.password) !== String(s.adminPassword)) {
    Utilities.sleep(800);
    throw new Error("Parol noto‘g‘ri");
  }
  var token = Utilities.getUuid();
  CacheService.getScriptCache().put("t_" + token, "1", 21600); // 6 hours
  return { token: token };
}

function checkToken(token) {
  if (!token) return false;
  var cache = CacheService.getScriptCache();
  if (!cache.get("t_" + token)) return false;
  cache.put("t_" + token, "1", 21600);
  return true;
}

/* ---------------- Admin ---------------- */

function getAdmin() {
  var s = readSettings();
  var stats = staffStats();
  var langCode = invert(LANG_RU);
  var feedback = allFeedback().map(function (f) {
    return {
      id: String(f.id), createdAt: asDate(f.createdAt).toISOString(),
      lang: langCode[f.lang] || f.lang, category: f.category,
      staffId: String(f.staffId || ""), staffName: f.staffName || "", direction: f.direction || "",
      topic: f.topic || "", rating: Number(f.rating), reasons: f.reasons ? String(f.reasons).split(" | ") : [], comment: f.comment
    };
  }).reverse();
  return {
    settings: { clinicName: s.clinicName, returnSeconds: Number(s.returnSeconds) || 8, idleSeconds: Number(s.idleSeconds) || 45, sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl() },
    directions: directionsList(),
    staff: staffList().map(function (p) { var x = withStats(p, stats); x.visible = p.visible; return x; }),
    feedback: feedback
  };
}

function saveStaff(body) {
  var p = body.staff || {};
  if (!p.uz || !String(p.uz).trim()) throw new Error("Ism familiyani kiriting");
  if (!p.dir) throw new Error("Yo‘nalishni tanlang");
  var type = p.type === "nurse" ? "nurse" : "doctor";
  var existing = p.id ? rows("staff").filter(function (x) { return String(x.id) === String(p.id); })[0] : null;
  var photoUrl = existing ? existing.photoUrl : "";
  var photoId = existing ? existing.photoId : "";
  if (p.photo && /^data:image\//.test(p.photo)) {
    var saved = savePhoto(p.photo, p.uz);
    if (photoId) { try { DriveApp.getFileById(photoId).setTrashed(true); } catch (e) {} }
    photoUrl = saved.url; photoId = saved.id;
  }
  // A photo is optional here (bulk-added staff may get photos later); the admin form still asks for one.
  var record = {
    id: existing ? String(existing.id) : "s_" + Utilities.getUuid().slice(0, 8),
    type: TYPE_RU[type], dir: p.dir, dirName: dirNameOf(p.dir),
    uz: String(p.uz).trim(), ru: String(p.ru || p.uz).trim(),
    roleUz: String(p.roleUz || "").trim(), roleRu: String(p.roleRu || p.roleUz || "").trim(),
    photoUrl: photoUrl, photoId: photoId,
    visible: p.visible === false ? NO : YES,
    createdAt: existing ? asDate(existing.createdAt) : new Date()
  };
  upsert("staff", record);
  return { id: record.id };
}

function deleteStaff(body) {
  var p = rows("staff").filter(function (x) { return String(x.id) === String(body.id); })[0];
  if (!p) return { deleted: false };
  removeRow("staff", body.id);
  if (p.photoId) { try { DriveApp.getFileById(p.photoId).setTrashed(true); } catch (e) {} }
  return { deleted: true }; // their rows in "Отзывы" stay
}

function setVisible(body) {
  var p = rows("staff").filter(function (x) { return String(x.id) === String(body.id); })[0];
  if (!p) throw new Error("Xodim topilmadi");
  p.visible = body.visible ? YES : NO;
  upsert("staff", p);
  return { id: String(p.id), visible: !!body.visible };
}

/**
 * Staff order = the row order in the "Сотрудники" sheet (the kiosk shows them top to bottom).
 * body.ids is the new order; rows not listed keep their relative order at the end.
 * Admins can also reorder by moving rows in the sheet itself.
 */
function reorderStaff(body) {
  var ids = (body.ids || []).map(String);
  var sh = sheet("staff");
  var n = sh.getLastRow() - 1;
  if (n < 1) return { count: 0 };
  var width = SHEETS.staff.cols.length;
  var range = sh.getRange(2, 1, n, width);
  var values = range.getValues().filter(function (r) { return r.join("") !== ""; });
  var byId = {};
  values.forEach(function (r) { byId[String(r[0])] = r; });
  var out = [], used = {};
  ids.forEach(function (id) { if (byId[id] && !used[id]) { out.push(byId[id]); used[id] = 1; } });
  values.forEach(function (r) { if (!used[String(r[0])]) out.push(r); });
  while (out.length < n) out.push(new Array(width).fill(""));
  range.setValues(out);
  return { count: values.length };
}

function saveDirection(body) {
  var d = body.direction || {};
  var uz = String(d.uz || "").trim();
  if (!uz) throw new Error("Yo‘nalish nomini kiriting");
  var list = rows("directions");
  var dup = list.filter(function (x) { return String(x.uz).toLowerCase() === uz.toLowerCase() && String(x.id) !== String(d.id); })[0];
  if (dup) throw new Error("Bu yo‘nalish allaqachon bor");
  var existing = d.id ? list.filter(function (x) { return String(x.id) === String(d.id); })[0] : null;
  var record = {
    id: existing ? String(existing.id) : "d_" + Utilities.getUuid().slice(0, 8),
    uz: uz, ru: String(d.ru || uz).trim(), color: d.color || (existing && existing.color) || "#028038",
    order: existing ? existing.order : list.length + 1
  };
  upsert("directions", record);
  if (existing) refreshStaffDirectionNames();
  return { id: record.id };
}

function deleteDirection(body) {
  var used = staffList().some(function (p) { return p.dir === String(body.id); });
  if (used) throw new Error("Bu yo‘nalishda xodimlar bor. Avval ularni boshqa yo‘nalishga o‘tkazing.");
  removeRow("directions", body.id);
  return { deleted: true };
}

function saveSettings(body) {
  var s = body.settings || {};
  var props = PropertiesService.getScriptProperties();
  ["clinicName", "returnSeconds", "idleSeconds"].forEach(function (k) { if (s[k] !== undefined) props.setProperty(k, String(s[k])); });
  return { saved: true };
}

function changePassword(body) {
  var s = readSettings();
  if (String(body.current) !== String(s.adminPassword)) throw new Error("Joriy parol noto‘g‘ri");
  if (!body.next || String(body.next).length < 8) throw new Error("Yangi parol kamida 8 belgi bo‘lsin");
  PropertiesService.getScriptProperties().setProperty("adminPassword", String(body.next));
  return { saved: true };
}

/* ---------------- Helpers ---------------- */

function sheet(key) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS[key].name);
  if (!sh) throw new Error("'" + SHEETS[key].name + "' varag‘i yo‘q. Apps Script’da setup funksiyasini ishga tushiring.");
  return sh;
}

/** Rows as objects, read by column position (headers are only labels). */
function rows(key) {
  var sh = sheet(key);
  var cols = SHEETS[key].cols;
  if (sh.getLastRow() < 2) return [];
  var values = sh.getRange(2, 1, sh.getLastRow() - 1, cols.length).getValues();
  return values.filter(function (r) { return r.join("") !== ""; }).map(function (r) {
    var o = {};
    cols.forEach(function (c, i) { o[c[0]] = r[i]; });
    return o;
  });
}

function toRow(key, record) {
  return SHEETS[key].cols.map(function (c) { return record[c[0]] === undefined || record[c[0]] === null ? "" : record[c[0]]; });
}

function appendRecord(key, record) { sheet(key).appendRow(toRow(key, record)); }

function rowIndexOf(key, id) {
  var sh = sheet(key);
  if (sh.getLastRow() < 2) return -1;
  var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); });
  var i = ids.indexOf(String(id));
  return i >= 0 ? i + 2 : -1;
}

function upsert(key, record) {
  var line = toRow(key, record);
  var row = rowIndexOf(key, record.id);
  if (row > 0) sheet(key).getRange(row, 1, 1, line.length).setValues([line]);
  else sheet(key).appendRow(line);
}

function removeRow(key, id) {
  var row = rowIndexOf(key, id);
  if (row > 0) sheet(key).deleteRow(row);
}

function readSettings() {
  var p = PropertiesService.getScriptProperties().getProperties();
  var o = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) { o[k] = p[k] !== undefined ? p[k] : DEFAULT_SETTINGS[k]; });
  o.photoFolderId = p.photoFolderId || "";
  return o;
}

function directionsList() {
  return rows("directions")
    .sort(function (a, b) { return Number(a.order) - Number(b.order); })
    .map(function (d) { return { id: String(d.id), uz: d.uz, ru: d.ru, color: d.color || "#028038" }; });
}

function dirNameOf(id) {
  var d = directionsList().filter(function (x) { return x.id === String(id); })[0];
  return d ? d.ru || d.uz : "";
}

/** Keep the readable "Направление" column in Сотрудники in sync with the directions. */
function refreshStaffDirectionNames() {
  var names = {};
  directionsList().forEach(function (d) { names[d.id] = d.ru || d.uz; });
  var sh = sheet("staff");
  if (sh.getLastRow() < 2) return;
  var n = sh.getLastRow() - 1;
  var ids = sh.getRange(2, 3, n, 1).getValues();
  sh.getRange(2, 4, n, 1).setValues(ids.map(function (r) { return [names[String(r[0])] || ""]; }));
}

function staffList() {
  var typeCode = invert(TYPE_RU);
  return rows("staff").map(function (p) {
    return {
      id: String(p.id), type: typeCode[p.type] || (p.type === "nurse" ? "nurse" : "doctor"), dir: String(p.dir),
      uz: p.uz, ru: p.ru, roleUz: p.roleUz, roleRu: p.roleRu, photoUrl: p.photoUrl, visible: truthy(p.visible)
    };
  });
}

function staffStats() {
  var stats = {};
  allFeedback().forEach(function (f) {
    if (!f.staffId) return;
    var r = Number(f.rating);
    if (!r) return;
    var s = stats[f.staffId] || (stats[f.staffId] = { sum: 0, n: 0 });
    s.sum += r; s.n++;
  });
  return stats;
}

function withStats(p, stats) {
  var s = stats[p.id] || { sum: 0, n: 0 };
  return {
    id: p.id, type: p.type, dir: p.dir, uz: p.uz, ru: p.ru, roleUz: p.roleUz, roleRu: p.roleRu, photoUrl: p.photoUrl,
    avg: s.n ? round1(s.sum / s.n) : 0, n: s.n
  };
}

function photoFolder() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("photoFolderId");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var folder = DriveApp.createFolder("Clinic feedback photos");
  props.setProperty("photoFolderId", folder.getId());
  return folder;
}

function savePhoto(dataUrl, name) {
  var m = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
  if (!m) throw new Error("Rasm formati noto‘g‘ri");
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > 5 * 1024 * 1024) throw new Error("Rasm 5 MB dan katta");
  var ext = m[1].split("/")[1].replace("jpeg", "jpg");
  var blob = Utilities.newBlob(bytes, m[1], String(name || "xodim").replace(/[^\wА-Яа-яЁёʻ‘’ -]/g, "") + "." + ext);
  var file = photoFolder().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { id: file.getId(), url: "https://lh3.googleusercontent.com/d/" + file.getId() + "=w800" };
}

/** "★★★★☆" for a 1–5 rating. */
function starsText(r) { var n = Math.max(0, Math.min(5, Math.round(Number(r) || 0))); return n ? new Array(n + 1).join("★") + new Array(6 - n).join("☆") : ""; }

/** Older Отзывы sheets had no "Звёзды" column: insert it after "Оценка" and fill it in. */

/** Column widths, wrapping and formats so the sheet is easy to read. Runs from setup. */
function formatSheet(key, sh) {
  var cols = SHEETS[key].cols;
  cols.forEach(function (c, i) {
    if (c[2]) sh.setColumnWidth(i + 1, c[2]);
    // technical ID columns: hidden from admins, but don't delete them — the app links rows by ID
    if (c[3] === "h") sh.hideColumns(i + 1); else sh.showColumns(i + 1);
  });
  var rowsN = Math.max(sh.getMaxRows() - 1, 1);
  var all = sh.getRange(2, 1, rowsN, cols.length);
  all.setVerticalAlignment("top").setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  var col = function (k) { for (var i = 0; i < cols.length; i++) if (cols[i][0] === k) return i + 1; return 0; };
  ["reasons", "comment", "topic", "staffName", "uz", "ru", "roleUz", "roleRu", "dirName", "direction"].forEach(function (k) {
    var c = col(k); if (c) sh.getRange(2, c, rowsN, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP);
  });
  if (col("createdAt")) sh.getRange(2, col("createdAt"), rowsN, 1).setNumberFormat(key.indexOf("fb") === 0 ? "dd.MM.yyyy HH:mm" : "dd.MM.yyyy");
  if (col("rating")) sh.getRange(2, col("rating"), rowsN, 1).setHorizontalAlignment("center");
  if (col("stars")) sh.getRange(2, col("stars"), rowsN, 1).setFontColor("#E8A100").setFontSize(12);
  sh.getRange(1, 1, 1, cols.length).setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP).setVerticalAlignment("middle");
  sh.setRowHeight(1, 34);
}

function invert(o) { var r = {}; Object.keys(o).forEach(function (k) { r[o[k]] = k; }); return r; }
function truthy(v) { return v === true || v === YES || String(v).toUpperCase() === "TRUE"; }
function asDate(v) { if (v instanceof Date) return v; var d = new Date(v); return isNaN(d.getTime()) ? new Date() : d; }
function round1(x) { return Math.round(x * 10) / 10; }
function clip(v, n) { return String(v == null ? "" : v).slice(0, n); }
