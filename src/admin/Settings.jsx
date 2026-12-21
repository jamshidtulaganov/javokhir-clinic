import { useState } from "react";
import { isDemo } from "../api.js";
import { Icon } from "../ui.jsx";

const PALETTE = ["#028038", "#0A78B8", "#C2372B", "#E8943B", "#7A4FBF", "#C2407A", "#0B7A6E", "#4C6663"];

export default function Settings({ data, run }) {
  return (
    <div className="page">
      <div className="stack" style={{ gap: 6 }}>
        <h1 className="a-h1">Sozlamalar</h1>
        <p className="muted" style={{ margin: 0 }}>Yo‘nalishlar, Google Sheets, admin paroli va kiosk.</p>
      </div>
      <div className="grid-cards" style={{ alignItems: "start" }}>
        <Directions data={data} run={run} />
        <div className="stack" style={{ gap: 16 }}>
          <Connection data={data} />
          <Kiosk data={data} run={run} />
          <Password run={run} />
        </div>
      </div>
    </div>
  );
}

function Directions({ data, run }) {
  const [uz, setUz] = useState("");
  const [ru, setRu] = useState("");
  const [color, setColor] = useState(PALETTE[0]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);
  const count = (id) => data.staff.filter((p) => p.dir === id).length;

  const add = async () => {
    if (!uz.trim()) return setErr("Nomini kiriting");
    setBusy(true);
    try {
      await run("saveDirection", { direction: { uz, ru, color } }, uz.trim() + " yo‘nalishi qo‘shildi");
      setUz(""); setRu(""); setErr("");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    try {
      await run("saveDirection", { direction: edit }, "Saqlandi");
      setEdit(null);
    } catch {}
  };

  return (
    <section className="card pad" aria-labelledby="dirsH">
      <div className="stack" style={{ gap: 4 }}>
        <h2 id="dirsH" className="a-h3">Yo‘nalishlar</h2>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>Xodim qo‘shganda shu ro‘yxatdan tanlanadi. Xodimi bor yo‘nalishni o‘chirib bo‘lmaydi.</p>
      </div>
      {data.directions.length === 0 && (
        <p className="hint-box">Hali yo‘nalish yo‘q. Pastdagi formadan birinchisini qo‘shing — xodim qo‘shishdan oldin kerak bo‘ladi.</p>
      )}
      <div className="dir-list" style={data.directions.length ? null : { display: "none" }}>
        {data.directions.map((d) => {
          const n = count(d.id);
          if (edit?.id === d.id)
            return (
              <div key={d.id} className="dir-row editing">
                <input className="in" value={edit.uz} onChange={(e) => setEdit({ ...edit, uz: e.target.value })} aria-label="O‘zbekcha nomi" />
                <input className="in" value={edit.ru} onChange={(e) => setEdit({ ...edit, ru: e.target.value })} aria-label="Ruscha nomi" />
                <button className="btn btn-accent small" onClick={saveEdit}>Saqlash</button>
                <button className="btn btn-soft small" onClick={() => setEdit(null)}>Bekor</button>
              </div>
            );
          return (
            <div key={d.id} className="dir-row">
              <span className="dot" style={{ background: d.color, width: 12, height: 12 }} />
              <span className="stack" style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 15 }}>{d.uz}</b>
                <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{d.ru}</span>
              </span>
              <span className="muted" style={{ fontSize: 13, fontWeight: 700 }}>{n ? n + " xodim" : "Xodim yo‘q"}</span>
              <button className="icon-btn soft small" aria-label={d.uz + ": tahrirlash"} onClick={() => setEdit({ ...d })}><Icon name="edit" size={16} /></button>
              <button className="icon-btn danger small" disabled={n > 0} title={n ? "Avval xodimlarni boshqa yo‘nalishga o‘tkazing" : "O‘chirish"} aria-label={d.uz + ": o‘chirish"}
                onClick={() => run("deleteDirection", { id: d.id }, d.uz + " o‘chirildi").catch(() => {})}>
                <Icon name="trash" size={16} />
              </button>
            </div>
          );
        })}
      </div>
      <div className="sub-box">
        <b style={{ fontSize: 15 }}>Yangi yo‘nalish</b>
        <div className="grid2">
          <label className="field small"><span>O‘zbekcha *</span><input className={"in" + (err ? " bad" : "")} value={uz} onChange={(e) => { setUz(e.target.value); setErr(""); }} placeholder="Masalan: Urologiya" maxLength={60} /></label>
          <label className="field small"><span>Ruscha</span><input className="in" value={ru} onChange={(e) => setRu(e.target.value)} placeholder="Например: Урология" maxLength={60} /></label>
        </div>
        <div className="row wrap" style={{ justifyContent: "space-between", gap: 10 }}>
          <div className="row" style={{ gap: 8 }} role="group" aria-label="Rang">
            {PALETTE.map((c, i) => (
              <button key={c} className="swatch" aria-label={"Rang " + (i + 1)} aria-pressed={color === c} onClick={() => setColor(c)}
                style={{ background: c, boxShadow: `0 0 0 3px #fff, 0 0 0 5px ${color === c ? "#10312F" : "transparent"}` }} />
            ))}
          </div>
          <button className="btn btn-accent small" onClick={add} disabled={busy}><Icon name="plus" size={18} stroke={2.8} />Qo‘shish</button>
        </div>
        {err && <span className="err">{err}</span>}
      </div>
    </section>
  );
}

function Connection({ data }) {
  return (
    <section className="card pad" aria-labelledby="sheetH">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div className="stack" style={{ gap: 4 }}>
          <h2 id="sheetH" className="a-h3">Google Sheets ulanishi</h2>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Xodimlar, yo‘nalishlar va fikrlar jadvalda, rasmlar Google Drive’da saqlanadi.</p>
        </div>
        <span className="tag" style={isDemo ? { background: "#FFF1D6", color: "#8A5A00" } : { background: "#E3F1E8", color: "#015F29" }}>
          <span className="dot" style={{ background: isDemo ? "#E8943B" : "#028038" }} />{isDemo ? "Demo rejim" : "Ulangan"}
        </span>
      </div>
      <div className="grid3">
        <div className="mini-stat"><span>Varaqlar</span><b>Сотрудники, Направления, Отзывы о врачах, Отзывы о медсёстрах, Отзывы о клинике</b></div>
        <div className="mini-stat"><span>Fikrlar</span><b className="num">{data.feedback.length}</b></div>
        <div className="mini-stat"><span>Xodimlar</span><b className="num">{data.staff.length}</b></div>
      </div>
      {isDemo ? (
        <p className="hint-box" style={{ margin: 0 }}>Ulash uchun: Apps Script’ni deploy qiling va Netlify → Site configuration → Environment variables’da <code>VITE_API_URL</code> ga /exec manzilini qo‘yib, qayta deploy qiling.</p>
      ) : (
        data.settings.sheetUrl && <a className="btn btn-dark small" style={{ alignSelf: "flex-start" }} href={data.settings.sheetUrl} target="_blank" rel="noreferrer"><Icon name="external" size={17} />Jadvalni ochish</a>
      )}
    </section>
  );
}

function Kiosk({ data, run }) {
  const [f, setF] = useState({ clinicName: data.settings.clinicName, returnSeconds: data.settings.returnSeconds, idleSeconds: data.settings.idleSeconds });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await run("saveSettings", {
        settings: { clinicName: f.clinicName.trim() || "Klinika", returnSeconds: Math.min(60, Math.max(3, Number(f.returnSeconds) || 8)), idleSeconds: Math.min(600, Math.max(15, Number(f.idleSeconds) || 45)) },
      }, "Kiosk sozlamalari saqlandi");
    } catch {} finally {
      setBusy(false);
    }
  };
  return (
    <section className="card pad" aria-labelledby="kioskH">
      <h2 id="kioskH" className="a-h3">Kiosk</h2>
      <div className="grid3">
        <label className="field small"><span>Klinika nomi</span><input className="in" value={f.clinicName} onChange={(e) => setF({ ...f, clinicName: e.target.value })} maxLength={60} /></label>
        <label className="field small"><span>Bosh sahifaga qaytish (s)</span><input className="in" type="number" min="3" max="60" value={f.returnSeconds} onChange={(e) => setF({ ...f, returnSeconds: e.target.value })} /></label>
        <label className="field small"><span>Harakatsizlik (s)</span><input className="in" type="number" min="15" max="600" value={f.idleSeconds} onChange={(e) => setF({ ...f, idleSeconds: e.target.value })} /></label>
      </div>
      <button className="btn btn-soft small" style={{ alignSelf: "flex-start" }} onClick={save} disabled={busy}>{busy ? "Saqlanmoqda…" : "Saqlash"}</button>
    </section>
  );
}

function Password({ run }) {
  const [f, setF] = useState({ current: "", next: "", again: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (f.next.length < 8) return setErr("Yangi parol kamida 8 belgi bo‘lsin");
    if (f.next !== f.again) return setErr("Yangi parollar mos emas");
    setBusy(true);
    setErr("");
    try {
      await run("changePassword", { current: f.current, next: f.next }, "Parol yangilandi");
      setF({ current: "", next: "", again: "" });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card pad" aria-labelledby="pwH">
      <h2 id="pwH" className="a-h3">Admin paroli</h2>
      <div className="grid3">
        <label className="field small"><span>Joriy parol</span><input className="in" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></label>
        <label className="field small"><span>Yangi parol</span><input className="in" type="password" autoComplete="new-password" placeholder="Kamida 8 belgi" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></label>
        <label className="field small"><span>Takrorlang</span><input className="in" type="password" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} /></label>
      </div>
      {err && <span className="err">{err}</span>}
      <button className="btn btn-soft small" style={{ alignSelf: "flex-start" }} onClick={save} disabled={busy || !f.current}>Parolni yangilash</button>
    </section>
  );
}
