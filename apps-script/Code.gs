/**
 * Clinic feedback — Google Apps Script backend.
 * The Google Sheet this script is bound to is the database:
 *   Settings   key | value
 *   Directions id | uz | ru | color | order
 *   Staff      id | type | dir | uz | ru | roleUz | roleRu | photoUrl | photoId | visible | createdAt
 *   Feedback   id | createdAt | lang | category | staffId | staffName | direction | topic | rating | reasons | comment
 * Staff photos are saved to a Google Drive folder ("Clinic feedback photos").
 *
 * Setup: Extensions → Apps Script → paste this file → run `setup` once →
 * Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone) → copy the /exec URL.
 */

var SHEETS = {
  Settings: ["key", "value"],
  Directions: ["id", "uz", "ru", "color", "order"],
  Staff: ["id", "type", "dir", "uz", "ru", "roleUz", "roleRu", "photoUrl", "photoId", "visible", "createdAt"],
  Feedback: ["id", "createdAt", "lang", "category", "staffId", "staffName", "direction", "topic", "rating", "reasons", "comment"]
};

var DEFAULT_SETTINGS = {
  adminPassword: "admin123",
  clinicName: "Javohir Medical Center",
  returnSeconds: "8",
  idleSeconds: "45",
  photoFolderId: ""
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

/** Run once from the editor: creates the sheets, headers, default settings and directions. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(SHEETS[name]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight("bold");
    }
  });
  var settings = readSettings();
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    if (settings[k] === undefined) sheet("Settings").appendRow([k, DEFAULT_SETTINGS[k]]);
  });
  if (rows("Directions").length === 0) {
    DEFAULT_DIRECTIONS.forEach(function (d, i) { sheet("Directions").appendRow([d[0], d[1], d[2], d[3], i + 1]); });
  }
  photoFolder();
  var first = ss.getSheetByName("Sheet1") || ss.getSheetByName("Лист1") || ss.getSheetByName("Varaq1");
  if (first && ss.getSheets().length > 1 && first.getLastRow() === 0) ss.deleteSheet(first);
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
      getAdmin: getAdmin, saveStaff: saveStaff, deleteStaff: deleteStaff, setVisible: setVisible,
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
  var staff = rows("Staff").filter(function (p) { return truthy(p.visible); }).map(function (p) { return publicStaff(p, stats); });
  var all = rows("Feedback");
  var sum = 0, n = 0;
  all.forEach(function (f) { var r = Number(f.rating); if (r) { sum += r; n++; } });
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
  var person = null, dirName = "";
  if (f.staffId) {
    person = rows("Staff").filter(function (p) { return p.id === f.staffId; })[0] || null;
    if (person) {
      var d = directionsList().filter(function (x) { return x.id === person.dir; })[0];
      dirName = d ? d.uz : "";
    }
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sheet("Feedback").appendRow([
      Utilities.getUuid(), new Date().toISOString(), clip(f.lang, 4), category,
      person ? person.id : "", person ? person.uz : "", dirName,
      clip(f.topic, 80), rating,
      (Array.isArray(f.reasons) ? f.reasons : []).map(function (r) { return clip(r, 80); }).join(" | "),
      clip(f.comment, 1000)
    ]);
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
  var feedback = rows("Feedback").map(function (f) {
    return {
      id: f.id, createdAt: f.createdAt instanceof Date ? f.createdAt.toISOString() : String(f.createdAt),
      lang: f.lang, category: f.category, staffId: f.staffId, staffName: f.staffName, direction: f.direction,
      topic: f.topic, rating: Number(f.rating), reasons: f.reasons ? String(f.reasons).split(" | ") : [], comment: f.comment
    };
  }).reverse();
  return {
    settings: { clinicName: s.clinicName, returnSeconds: Number(s.returnSeconds) || 8, idleSeconds: Number(s.idleSeconds) || 45, sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl() },
    directions: directionsList(),
    staff: rows("Staff").map(function (p) { var x = publicStaff(p, stats); x.visible = truthy(p.visible); return x; }),
    feedback: feedback
  };
}

function saveStaff(body) {
  var p = body.staff || {};
  if (!p.uz || !String(p.uz).trim()) throw new Error("Ism familiyani kiriting");
  if (!p.dir) throw new Error("Yo‘nalishni tanlang");
  var type = p.type === "nurse" ? "nurse" : "doctor";
  var existing = p.id ? rows("Staff").filter(function (x) { return x.id === p.id; })[0] : null;
  var photoUrl = existing ? existing.photoUrl : "";
  var photoId = existing ? existing.photoId : "";
  if (p.photo && /^data:image\//.test(p.photo)) {
    var saved = savePhoto(p.photo, p.uz);
    if (photoId) { try { DriveApp.getFileById(photoId).setTrashed(true); } catch (e) {} }
    photoUrl = saved.url; photoId = saved.id;
  }
  if (!photoUrl) throw new Error("Xodim rasmini yuklang");
  var record = {
    id: existing ? existing.id : "s_" + Utilities.getUuid().slice(0, 8),
    type: type, dir: p.dir,
    uz: String(p.uz).trim(), ru: String(p.ru || p.uz).trim(),
    roleUz: String(p.roleUz || "").trim(), roleRu: String(p.roleRu || p.roleUz || "").trim(),
    photoUrl: photoUrl, photoId: photoId,
    visible: p.visible === false ? "FALSE" : "TRUE",
    createdAt: existing ? existing.createdAt : new Date().toISOString()
  };
  upsert("Staff", record);
  return { id: record.id };
}

function deleteStaff(body) {
  var p = rows("Staff").filter(function (x) { return x.id === body.id; })[0];
  if (!p) return { deleted: false };
  removeRow("Staff", body.id);
  if (p.photoId) { try { DriveApp.getFileById(p.photoId).setTrashed(true); } catch (e) {} }
  return { deleted: true }; // their feedback rows stay in the Feedback sheet
}

function setVisible(body) {
  var p = rows("Staff").filter(function (x) { return x.id === body.id; })[0];
  if (!p) throw new Error("Xodim topilmadi");
  p.visible = body.visible ? "TRUE" : "FALSE";
  upsert("Staff", p);
  return { id: p.id, visible: !!body.visible };
}

function saveDirection(body) {
  var d = body.direction || {};
  var uz = String(d.uz || "").trim();
  if (!uz) throw new Error("Yo‘nalish nomini kiriting");
  var list = rows("Directions");
  var dup = list.filter(function (x) { return x.uz.toLowerCase() === uz.toLowerCase() && x.id !== d.id; })[0];
  if (dup) throw new Error("Bu yo‘nalish allaqachon bor");
  var existing = d.id ? list.filter(function (x) { return x.id === d.id; })[0] : null;
  var record = {
    id: existing ? existing.id : "d_" + Utilities.getUuid().slice(0, 8),
    uz: uz, ru: String(d.ru || uz).trim(), color: d.color || "#028038",
    order: existing ? existing.order : list.length + 1
  };
  upsert("Directions", record);
  return { id: record.id };
}

function deleteDirection(body) {
  var used = rows("Staff").some(function (p) { return p.dir === body.id; });
  if (used) throw new Error("Bu yo‘nalishda xodimlar bor. Avval ularni boshqa yo‘nalishga o‘tkazing.");
  removeRow("Directions", body.id);
  return { deleted: true };
}

function saveSettings(body) {
  var s = body.settings || {};
  var allowed = ["clinicName", "returnSeconds", "idleSeconds"];
  allowed.forEach(function (k) { if (s[k] !== undefined) writeSetting(k, String(s[k])); });
  return { saved: true };
}

function changePassword(body) {
  var s = readSettings();
  if (String(body.current) !== String(s.adminPassword)) throw new Error("Joriy parol noto‘g‘ri");
  if (!body.next || String(body.next).length < 8) throw new Error("Yangi parol kamida 8 belgi bo‘lsin");
  writeSetting("adminPassword", String(body.next));
  return { saved: true };
}

/* ---------------- Helpers ---------------- */

function sheet(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error("'" + name + "' varag‘i yo‘q. Apps Script’da setup funksiyasini ishga tushiring.");
  return sh;
}

function rows(name) {
  var sh = sheet(name);
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var head = values[0];
  return values.slice(1).filter(function (r) { return r.join("") !== ""; }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
}

function upsert(name, record) {
  var sh = sheet(name);
  var head = SHEETS[name];
  var line = head.map(function (h) { return record[h] === undefined ? "" : record[h]; });
  var ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var i = ids.indexOf(String(record.id));
  if (i >= 0) sh.getRange(i + 2, 1, 1, head.length).setValues([line]);
  else sh.appendRow(line);
}

function removeRow(name, id) {
  var sh = sheet(name);
  if (sh.getLastRow() < 2) return;
  var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); });
  var i = ids.indexOf(String(id));
  if (i >= 0) sh.deleteRow(i + 2);
}

function readSettings() {
  var o = {};
  rows("Settings").forEach(function (r) { o[r.key] = r.value; });
  return o;
}

function writeSetting(key, value) {
  var sh = sheet("Settings");
  var keys = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var i = keys.indexOf(key);
  if (i >= 0) sh.getRange(i + 2, 2).setValue(value);
  else sh.appendRow([key, value]);
}

function directionsList() {
  return rows("Directions")
    .sort(function (a, b) { return Number(a.order) - Number(b.order); })
    .map(function (d) { return { id: String(d.id), uz: d.uz, ru: d.ru, color: d.color || "#028038" }; });
}

function staffStats() {
  var stats = {};
  rows("Feedback").forEach(function (f) {
    if (!f.staffId) return;
    var r = Number(f.rating);
    if (!r) return;
    var s = stats[f.staffId] || (stats[f.staffId] = { sum: 0, n: 0 });
    s.sum += r; s.n++;
  });
  return stats;
}

function publicStaff(p, stats) {
  var s = stats[p.id] || { sum: 0, n: 0 };
  return {
    id: String(p.id), type: p.type, dir: String(p.dir), uz: p.uz, ru: p.ru,
    roleUz: p.roleUz, roleRu: p.roleRu, photoUrl: p.photoUrl,
    avg: s.n ? round1(s.sum / s.n) : 0, n: s.n
  };
}

function photoFolder() {
  var s = readSettings();
  if (s.photoFolderId) {
    try { return DriveApp.getFolderById(s.photoFolderId); } catch (e) {}
  }
  var folder = DriveApp.createFolder("Clinic feedback photos");
  writeSetting("photoFolderId", folder.getId());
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

function truthy(v) { return v === true || String(v).toUpperCase() === "TRUE"; }
function round1(x) { return Math.round(x * 10) / 10; }
function clip(v, n) { return String(v == null ? "" : v).slice(0, n); }
