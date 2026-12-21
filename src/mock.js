// Demo backend kept in localStorage. Mirrors apps-script/Code.gs actions.
const KEY = "cf-demo-db-v2";

const seedDirections = [
  ["terapiya", "Terapiya", "Терапия", "#028038"],
  ["kardiologiya", "Kardiologiya", "Кардиология", "#C2372B"],
  ["stomatologiya", "Stomatologiya", "Стоматология", "#0A78B8"],
  ["pediatriya", "Pediatriya", "Педиатрия", "#E8943B"],
  ["nevrologiya", "Nevrologiya", "Неврология", "#7A4FBF"],
  ["laboratoriya", "Laboratoriya", "Лаборатория", "#0B7A6E"],
  ["muolaja", "Muolaja va emlash", "Процедуры и прививки", "#A8481B"],
  ["statsionar", "Statsionar", "Стационар", "#4C6663"],
].map(([id, uz, ru, color]) => ({ id, uz, ru, color }));

const seedStaff = [
  ["s1", "doctor", "terapiya", "Aziz Karimov", "Азиз Каримов", "Bosh shifokor", "Главный врач"],
  ["s2", "doctor", "kardiologiya", "Dilnoza Yusupova", "Дилноза Юсупова", "Kardiolog", "Кардиолог"],
  ["s3", "doctor", "stomatologiya", "Rustam Rahimov", "Рустам Рахимов", "Stomatolog", "Стоматолог"],
  ["s4", "doctor", "pediatriya", "Malika Tursunova", "Малика Турсунова", "Pediatr", "Педиатр"],
  ["s5", "nurse", "muolaja", "Gulnoza Ahmedova", "Гулноза Ахмедова", "Katta hamshira", "Старшая медсестра"],
  ["s6", "nurse", "laboratoriya", "Shahlo Nazarova", "Шахло Назарова", "Laborant", "Лаборант"],
  ["s7", "nurse", "statsionar", "Feruza Saidova", "Феруза Саидова", "Palata hamshirasi", "Палатная медсестра"],
].map(([id, type, dir, uz, ru, roleUz, roleRu]) => ({ id, type, dir, uz, ru, roleUz, roleRu, photoUrl: "", visible: true, createdAt: new Date().toISOString() }));

function seedFeedback() {
  const out = [];
  const now = Date.now();
  const pos = ["E’tiborli muomala", "Tez qabul qilishdi", "Tushunarli maslahat", "Toza va qulay"];
  const neg = ["Uzoq kutdim", "Narx yuqori", "Natija kechikdi"];
  for (let i = 0; i < 60; i++) {
    const p = seedStaff[i % seedStaff.length];
    const rating = [5, 5, 5, 4, 5, 4, 3, 5, 2, 5][i % 10];
    const clinic = i % 7 === 0;
    out.push({
      id: "f" + i,
      createdAt: new Date(now - i * 5.5 * 3600 * 1000).toISOString(),
      lang: i % 3 ? "uz" : "ru",
      category: clinic ? "clinic" : p.type,
      staffId: clinic ? "" : p.id,
      staffName: clinic ? "" : p.uz,
      direction: clinic ? "" : seedDirections.find((d) => d.id === p.dir)?.uz || "",
      topic: clinic ? "Navbat va kutish" : "",
      rating,
      reasons: rating >= 4 ? [pos[i % pos.length]] : [neg[i % neg.length]],
      comment: i % 4 === 0 ? (rating >= 4 ? "Rahmat, hammasi yaxshi!" : "Ancha kutishga to‘g‘ri keldi.") : "",
    });
  }
  return out;
}

function load() {
  try {
    const db = JSON.parse(localStorage.getItem(KEY));
    if (db && db.staff) return db;
  } catch {}
  const db = {
    settings: { adminPassword: "admin123", clinicName: "Javohir Medical Center", returnSeconds: 8, idleSeconds: 45 },
    directions: seedDirections,
    staff: seedStaff,
    feedback: seedFeedback(),
  };
  save(db);
  return db;
}

function save(db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error("Brauzer xotirasi to‘ldi (demo rejim). Kichikroq rasm tanlang.");
  }
}

const round1 = (x) => Math.round(x * 10) / 10;
const uid = (p) => p + Math.random().toString(36).slice(2, 10);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function withStats(db, p) {
  const fs = db.feedback.filter((f) => f.staffId === p.id);
  const sum = fs.reduce((a, f) => a + f.rating, 0);
  return { ...p, avg: fs.length ? round1(sum / fs.length) : 0, n: fs.length };
}

function fail(message, code = "SERVER") {
  const e = new Error(message);
  e.code = code;
  throw e;
}

export async function mockCall({ action, token, ...b }) {
  await wait(250);
  const db = load();
  const admin = ["getAdmin", "saveStaff", "deleteStaff", "setVisible", "reorderStaff", "saveDirection", "deleteDirection", "saveSettings", "changePassword"];
  if (admin.includes(action) && token !== "demo-token") fail("Sessiya tugadi, qayta kiring", "AUTH");

  switch (action) {
    case "getKiosk": {
      const all = db.feedback;
      return {
        settings: { clinicName: db.settings.clinicName, returnSeconds: Number(db.settings.returnSeconds), idleSeconds: Number(db.settings.idleSeconds) },
        directions: db.directions,
        staff: db.staff.filter((p) => p.visible).map((p) => withStats(db, p)),
        clinic: { avg: all.length ? round1(all.reduce((a, f) => a + f.rating, 0) / all.length) : 0, n: all.length },
      };
    }
    case "submitFeedback": {
      const f = b.feedback;
      const p = db.staff.find((x) => x.id === f.staffId);
      db.feedback.push({
        id: uid("f"), createdAt: new Date().toISOString(), lang: f.lang, category: f.category,
        staffId: p ? p.id : "", staffName: p ? p.uz : "", direction: p ? db.directions.find((d) => d.id === p.dir)?.uz || "" : "",
        topic: f.topic || "", rating: Number(f.rating), reasons: f.reasons || [], comment: f.comment || "",
      });
      save(db);
      return { saved: true };
    }
    case "login":
      if (b.password !== db.settings.adminPassword) fail("Parol noto‘g‘ri");
      return { token: "demo-token" };
    case "getAdmin":
      return {
        settings: { clinicName: db.settings.clinicName, returnSeconds: Number(db.settings.returnSeconds), idleSeconds: Number(db.settings.idleSeconds), sheetUrl: "" },
        directions: db.directions,
        staff: db.staff.map((p) => withStats(db, p)),
        feedback: db.feedback.slice().sort((a, b2) => b2.createdAt.localeCompare(a.createdAt)),
      };
    case "saveStaff": {
      const s = b.staff;
      if (!s.uz?.trim()) fail("Ism familiyani kiriting");
      if (!s.dir) fail("Yo‘nalishni tanlang");
      const existing = db.staff.find((x) => x.id === s.id);
      const photoUrl = s.photo || existing?.photoUrl || "";
      if (!photoUrl) fail("Xodim rasmini yuklang");
      const rec = {
        id: existing ? existing.id : uid("s"), type: s.type === "nurse" ? "nurse" : "doctor", dir: s.dir,
        uz: s.uz.trim(), ru: (s.ru || s.uz).trim(), roleUz: (s.roleUz || "").trim(), roleRu: (s.roleRu || s.roleUz || "").trim(),
        photoUrl, visible: s.visible !== false, createdAt: existing?.createdAt || new Date().toISOString(),
      };
      db.staff = existing ? db.staff.map((x) => (x.id === rec.id ? rec : x)) : [rec, ...db.staff];
      save(db);
      return { id: rec.id };
    }
    case "deleteStaff":
      db.staff = db.staff.filter((x) => x.id !== b.id);
      save(db);
      return { deleted: true };
    case "setVisible":
      db.staff = db.staff.map((x) => (x.id === b.id ? { ...x, visible: !!b.visible } : x));
      save(db);
      return { id: b.id, visible: !!b.visible };
    case "reorderStaff": {
      const pos = new Map((b.ids || []).map((id, i) => [id, i]));
      const rank = (x, i) => (pos.has(x.id) ? pos.get(x.id) : 1e6 + i);
      db.staff = db.staff.map((x, i) => [x, rank(x, i)]).sort((a, c) => a[1] - c[1]).map(([x]) => x);
      save(db);
      return { count: db.staff.length };
    }
    case "saveDirection": {
      const d = b.direction;
      const uz = (d.uz || "").trim();
      if (!uz) fail("Yo‘nalish nomini kiriting");
      if (db.directions.some((x) => x.uz.toLowerCase() === uz.toLowerCase() && x.id !== d.id)) fail("Bu yo‘nalish allaqachon bor");
      const rec = { id: d.id || uid("d"), uz, ru: (d.ru || uz).trim(), color: d.color || "#028038" };
      db.directions = d.id ? db.directions.map((x) => (x.id === d.id ? rec : x)) : [...db.directions, rec];
      save(db);
      return { id: rec.id };
    }
    case "deleteDirection":
      if (db.staff.some((p) => p.dir === b.id)) fail("Bu yo‘nalishda xodimlar bor. Avval ularni boshqa yo‘nalishga o‘tkazing.");
      db.directions = db.directions.filter((x) => x.id !== b.id);
      save(db);
      return { deleted: true };
    case "saveSettings":
      ["clinicName", "returnSeconds", "idleSeconds"].forEach((k) => {
        if (b.settings[k] !== undefined) db.settings[k] = b.settings[k];
      });
      save(db);
      return { saved: true };
    case "changePassword":
      if (b.current !== db.settings.adminPassword) fail("Joriy parol noto‘g‘ri");
      if (!b.next || b.next.length < 8) fail("Yangi parol kamida 8 belgi bo‘lsin");
      db.settings.adminPassword = b.next;
      save(db);
      return { saved: true };
    default:
      fail("UNKNOWN_ACTION");
  }
}
