import { useEffect, useMemo, useRef, useState } from "react";
import { resizePhoto } from "../api.js";
import { Avatar, Icon, Star } from "../ui.jsx";

const TYPE = {
  doctor: { label: "Shifokor", bg: "var(--tint)", fg: "#015F29" },
  nurse: { label: "Hamshira", bg: "#FCE8DA", fg: "#8A3A12" },
};
const blank = { type: "doctor", dir: "", uz: "", ru: "", roleUz: "", roleRu: "", visible: true, photo: "", photoUrl: "" };

export default function Staff({ data, run }) {
  const [tab, setTab] = useState("all");
  const [dir, setDir] = useState("");
  const [q, setQ] = useState("");
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState("");

  // order shown right away after a drop, until the reloaded data arrives
  const [order, setOrder] = useState(null);
  useEffect(() => setOrder(null), [data]);
  const staff = useMemo(() => {
    if (!order) return data.staff;
    const byId = Object.fromEntries(data.staff.map((p) => [p.id, p]));
    return order.map((id) => byId[id]).filter(Boolean);
  }, [data, order]);
  const position = useMemo(() => Object.fromEntries(staff.map((p, i) => [p.id, i + 1])), [staff]);

  const dirs = useMemo(() => Object.fromEntries(data.directions.map((d) => [d.id, d])), [data]);
  const doctors = data.staff.filter((p) => p.type === "doctor").length;
  const query = q.trim().toLowerCase();
  const rows = staff.filter(
    (p) => (tab === "all" || p.type === tab) && (!dir || p.dir === dir) &&
      (!query || [p.uz, p.ru, p.roleUz, p.roleRu].join(" ").toLowerCase().includes(query))
  );

  /** Move `id` before/after `targetId` in the full list (works with filters on, too). */
  const move = async (id, targetId, after) => {
    if (id === targetId) return;
    const ids = staff.map((p) => p.id).filter((x) => x !== id);
    let i = ids.indexOf(targetId);
    if (i < 0) return;
    if (after) i += 1;
    ids.splice(i, 0, id);
    if (ids.join() === staff.map((p) => p.id).join()) return;
    setOrder(ids);
    const p = staff.find((x) => x.id === id);
    try {
      await run("reorderStaff", { ids }, p ? p.uz + ": tartib saqlandi" : "Tartib saqlandi");
    } catch {
      setOrder(null);
    }
  };
  const drag = useRowDrag(move);

  const toggle = async (p) => {
    setBusyId(p.id);
    try {
      await run("setVisible", { id: p.id, visible: !p.visible }, p.uz + (p.visible ? " kioskdan yashirildi" : " kioskda ko‘rinadi"));
    } catch {} finally {
      setBusyId("");
    }
  };

  const del = async () => {
    const p = confirm;
    setConfirm(null);
    try {
      await run("deleteStaff", { id: p.id }, p.uz + " o‘chirildi");
    } catch {}
  };

  return (
    <div className="page">
      <div className="page-head">
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="a-h1">Xodimlar</h1>
          <p className="muted" style={{ margin: 0 }}>Kioskda xodimlar shu tartibda ko‘rinadi. Tartibni o‘zgartirish uchun <Icon name="grip" size={16} stroke={3.2} style={{ verticalAlign: "-3px" }} /> belgisini sudrang.</p>
        </div>
        <button className="btn btn-accent" onClick={() => setForm({ ...blank })}><Icon name="plus" stroke={2.8} />Xodim qo‘shish</button>
      </div>

      <div className="toolbar">
        <div className="seg small" role="group" aria-label="Turi bo‘yicha">
          {[["all", "Barchasi", data.staff.length], ["doctor", "Shifokorlar", doctors], ["nurse", "Hamshiralar", data.staff.length - doctors]].map(([id, label, n]) => (
            <button key={id} className={tab === id ? "on" : ""} aria-pressed={tab === id} onClick={() => setTab(id)}>
              {label} <span className="count">{n}</span>
            </button>
          ))}
        </div>
        <div className="row wrap" style={{ gap: 10, flex: "0 1 560px", justifyContent: "flex-end" }}>
          <select className="in" style={{ flex: "0 1 220px", minWidth: 180 }} value={dir} onChange={(e) => setDir(e.target.value)} aria-label="Yo‘nalish bo‘yicha">
            <option value="">Barcha yo‘nalishlar</option>
            {data.directions.map((d) => <option key={d.id} value={d.id}>{d.uz}</option>)}
          </select>
          <label className="search">
            <Icon name="search" />
            <input className="in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism bo‘yicha qidirish" aria-label="Xodimni qidirish" />
          </label>
        </div>
      </div>

      <div className="card table-wrap">
        <table className="t t-staff">
          <thead>
            <tr>
              <th className="t-grip-col" aria-label="Tartib">#</th>
              <th style={{ width: "28%" }}>Xodim</th>
              <th style={{ width: "17%" }}>Yo‘nalish</th>
              <th style={{ width: "11%" }}>Turi</th>
              <th style={{ width: "16%" }}>Reyting</th>
              <th style={{ width: "15%" }}>Kioskda</th>
              <th style={{ width: "13%", textAlign: "right" }}>Amallar</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const d = dirs[p.dir];
              const ty = TYPE[p.type] || TYPE.doctor;
              return (
                <tr key={p.id} data-id={p.id} className={drag.cls(p.id)}>
                  <td className="t-grip-col c-grip">
                    <button className="grip" aria-label={p.uz + ": tartibni o‘zgartirish (sudrang yoki ↑ ↓ tugmalari)"} title="Sudrab tartibni o‘zgartiring"
                      onPointerDown={(e) => drag.start(e, p.id)}
                      onKeyDown={(e) => {
                        const i = rows.findIndex((x) => x.id === p.id);
                        if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); move(p.id, rows[i - 1].id, false); }
                        if (e.key === "ArrowDown" && i < rows.length - 1) { e.preventDefault(); move(p.id, rows[i + 1].id, true); }
                      }}>
                      <Icon name="grip" size={18} stroke={3.4} />
                      <span className="grip-n num">{position[p.id]}</span>
                    </button>
                  </td>
                  <th scope="row" className="c-who">
                    <div className="row" style={{ gap: 14 }}>
                      <Avatar person={p} bg={ty.bg} fg={ty.fg} />
                      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                        <b style={{ fontSize: 16 }}>{p.uz}</b>
                        <span className="muted" style={{ fontSize: 14, fontWeight: 600 }}>{p.roleUz || d?.uz || "—"}</span>
                      </div>
                    </div>
                  </th>
                  <td className="c-dir"><span className="row" style={{ gap: 8, fontWeight: 700 }}><span className="dot" style={{ background: d?.color || "#B9CBC8" }} />{d?.uz || "—"}</span></td>
                  <td className="c-type"><span className="tag" style={{ background: ty.bg, color: ty.fg }}>{ty.label}</span></td>
                  <td className="c-rate">
                    <span className="row num" style={{ gap: 8 }}>
                      <Star size={18} /><b style={{ fontSize: 16 }}>{p.n ? p.avg.toFixed(1) : "—"}</b>
                      <span className="muted" style={{ fontSize: 14 }}>{p.n ? p.n + " ta fikr" : "Hali fikr yo‘q"}</span>
                    </span>
                  </td>
                  <td className="c-vis">
                    <span className="row" style={{ gap: 10 }}>
                      <Switch on={p.visible} disabled={busyId === p.id} onClick={() => toggle(p)} label={p.uz + ": kioskda ko‘rsatish"} />
                      <span style={{ fontSize: 14, fontWeight: 700, color: p.visible ? "var(--ink)" : "var(--muted)" }}>{p.visible ? "Ko‘rinadi" : "Yashirin"}</span>
                    </span>
                  </td>
                  <td className="c-act">
                    <span className="row" style={{ gap: 8, justifyContent: "flex-end" }}>
                      <button className="icon-btn soft" aria-label={p.uz + ": tahrirlash"} onClick={() => setForm({ ...blank, ...p, photo: "" })}><Icon name="edit" size={18} /></button>
                      <button className="icon-btn danger" aria-label={p.uz + ": o‘chirish"} onClick={() => setConfirm(p)}><Icon name="trash" size={18} /></button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="empty">
            <span className="empty-icon"><Icon name="users" size={30} /></span>
            <b>{data.staff.length ? "Bu filtr bo‘yicha xodim topilmadi" : "Hali xodim qo‘shilmagan"}</b>
            <span className="muted">{data.staff.length ? "Qidiruv yoki filtrni o‘zgartiring." : "Xodim qo‘shilgach, u kioskda bemorlarga ko‘rinadi."}</span>
            {data.staff.length ? (
              <button className="btn btn-soft small" onClick={() => { setTab("all"); setDir(""); setQ(""); }}>Filtrlarni tozalash</button>
            ) : (
              <button className="btn btn-accent small" onClick={() => setForm({ ...blank })}><Icon name="plus" size={18} stroke={2.8} />Birinchi xodimni qo‘shish</button>
            )}
          </div>
        )}
      </div>

      {form && <StaffForm initial={form} directions={data.directions} run={run} onClose={() => setForm(null)} />}

      {confirm && (
        <Modal onClose={() => setConfirm(null)} label="delTitle" alert narrow>
          <div className="danger-icon"><Icon name="trash" size={26} /></div>
          <div className="stack" style={{ gap: 8 }}>
            <h2 id="delTitle" className="a-h2">Xodimni o‘chirasizmi?</h2>
            <p className="muted" style={{ margin: 0, lineHeight: 1.45 }}>
              {confirm.uz} kiosk ro‘yxatidan va jadvaldan olib tashlanadi.
              {confirm.n ? ` Unga qoldirilgan ${confirm.n} ta fikr Feedback varag‘ida saqlanib qoladi.` : ""} Vaqtincha yashirish uchun “Kioskda” tugmasidan foydalaning.
            </p>
          </div>
          <div className="row" style={{ gap: 10, justifyContent: "flex-end" }}>
            <button className="btn btn-soft" onClick={() => setConfirm(null)}>Bekor qilish</button>
            <button className="btn btn-danger" onClick={del}>Ha, o‘chirish</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StaffForm({ initial, directions, run, onClose }) {
  const [f, setF] = useState(initial);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState("");
  const set = (patch) => { setF((x) => ({ ...x, ...patch })); setErrs({}); };
  const isEdit = !!initial.id;
  const preview = f.photo || f.photoUrl;
  const isDoctor = f.type === "doctor";

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoErr("");
    try {
      set({ photo: await resizePhoto(file) });
    } catch (er) {
      setPhotoErr(er.message);
    }
  };

  const save = async () => {
    const e = { name: !f.uz.trim(), photo: !preview, dir: !f.dir };
    if (e.name || e.photo || e.dir) return setErrs(e);
    setBusy(true);
    try {
      await run("saveStaff", {
        staff: { id: f.id, type: f.type, dir: f.dir, uz: f.uz, ru: f.ru, roleUz: f.roleUz, roleRu: f.roleRu, visible: f.visible, photo: f.photo || undefined },
      }, f.uz.trim() + (isEdit ? " ma’lumotlari saqlandi" : " qo‘shildi"));
      onClose();
    } catch {
      setBusy(false);
    }
  };

  return (
    <Modal onClose={busy ? undefined : onClose} label="formTitle">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
        <div className="stack" style={{ gap: 4 }}>
          <h2 id="formTitle" className="a-h2">{isEdit ? "Xodimni tahrirlash" : "Yangi xodim qo‘shish"}</h2>
          <p className="muted" style={{ margin: 0, fontSize: 15 }}>Rasm, ism va yo‘nalish kioskda ko‘rsatiladi. * — majburiy.</p>
        </div>
        <button className="icon-btn soft" aria-label="Yopish" onClick={onClose} disabled={busy}><Icon name="x" size={18} stroke={2.6} /></button>
      </div>

      <div className="row" style={{ gap: 20 }}>
        <div className="photo-box" style={{ boxShadow: errs.photo ? "0 0 0 2px var(--red)" : "none", background: TYPE[f.type].bg, color: TYPE[f.type].fg }}>
          {preview ? <img src={preview} alt="Tanlangan rasm" referrerPolicy="no-referrer" /> : <Icon name="person" size={40} stroke={1.8} />}
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <b style={{ fontSize: 14 }}>Xodim rasmi *</b>
          <div className="row wrap" style={{ gap: 8 }}>
            <input id="photo" className="vh" type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} />
            <label htmlFor="photo" className="btn btn-dark small"><Icon name="upload" size={18} />{preview ? "Rasmni almashtirish" : "Rasm tanlash"}</label>
            {f.photo && <button className="btn btn-danger-soft small" onClick={() => set({ photo: "" })}>Bekor qilish</button>}
          </div>
          <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>JPG, PNG yoki WEBP · tik (portret) rasm yaxshi ko‘rinadi</span>
          {(errs.photo || photoErr) && <span className="err">{photoErr || "Xodim rasmini yuklang"}</span>}
        </div>
      </div>

      <div className="grid2">
        <div className="field">
          <span id="typeLbl">Turi *</span>
          <div className="grid2 tight" role="group" aria-labelledby="typeLbl">
            <button className={"choice" + (isDoctor ? " on" : "")} aria-pressed={isDoctor} onClick={() => set({ type: "doctor" })}>Shifokor</button>
            <button className={"choice nurse" + (!isDoctor ? " on" : "")} aria-pressed={!isDoctor} onClick={() => set({ type: "nurse" })}>Hamshira</button>
          </div>
        </div>
        <label className="field">
          <span>Yo‘nalish *</span>
          <select className={"in" + (errs.dir ? " bad" : "")} value={f.dir} onChange={(e) => set({ dir: e.target.value })}>
            <option value="">Yo‘nalishni tanlang</option>
            {directions.map((d) => <option key={d.id} value={d.id}>{d.uz}</option>)}
          </select>
          {errs.dir && <span className="err">Yo‘nalishni tanlang</span>}
        </label>
        <label className="field">
          <span>Ism familiya (O‘zbekcha) *</span>
          <input className={"in" + (errs.name ? " bad" : "")} value={f.uz} onChange={(e) => set({ uz: e.target.value })} placeholder="Masalan: Aziz Karimov" maxLength={80} />
          {errs.name && <span className="err">Ism familiyani kiriting</span>}
        </label>
        <label className="field">
          <span>Имя фамилия (Ruscha)</span>
          <input className="in" value={f.ru} onChange={(e) => set({ ru: e.target.value })} placeholder="Например: Азиз Каримов" maxLength={80} />
        </label>
        <label className="field">
          <span>Lavozim (O‘zbekcha)</span>
          <input className="in" value={f.roleUz} onChange={(e) => set({ roleUz: e.target.value })} placeholder={isDoctor ? "Masalan: Bosh shifokor" : "Masalan: Katta hamshira"} maxLength={80} />
        </label>
        <label className="field">
          <span>Должность (Ruscha)</span>
          <input className="in" value={f.roleRu} onChange={(e) => set({ roleRu: e.target.value })} placeholder={isDoctor ? "Например: Главный врач" : "Например: Старшая медсестра"} maxLength={80} />
        </label>
      </div>

      <div className="switch-row">
        <div className="stack" style={{ gap: 2 }}>
          <b id="visLbl" style={{ fontSize: 15 }}>Kioskda ko‘rsatish</b>
          <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>O‘chirilsa, bemorlar bu xodimni tanlay olmaydi</span>
        </div>
        <Switch on={f.visible} onClick={() => set({ visible: !f.visible })} labelledBy="visLbl" />
      </div>

      <div className="row" style={{ gap: 10, justifyContent: "flex-end" }}>
        <button className="btn btn-soft" onClick={onClose} disabled={busy}>Bekor qilish</button>
        <button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? "Saqlanmoqda…" : isEdit ? "Saqlash" : "Qo‘shish"}</button>
      </div>
    </Modal>
  );
}

export function Switch({ on, onClick, label, labelledBy, disabled }) {
  return (
    <button className={"switch" + (on ? " on" : "")} onClick={onClick} aria-pressed={on} aria-label={label} aria-labelledby={labelledBy} disabled={disabled}>
      <span />
    </button>
  );
}

export function Kpi({ label, value, delta, color }) {
  return (
    <div className="card kpi">
      <span className="muted" style={{ fontSize: 14, fontWeight: 700 }}>{label}</span>
      <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
        <span className="kpi-num" style={color ? { color } : null}>{value}</span>
        {delta && <span style={{ fontSize: 14, fontWeight: 800, color: "#027A35" }}>{delta}</span>}
      </span>
    </div>
  );
}

export function Modal({ children, onClose, label, alert, narrow }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="overlay fadein" onMouseDown={(e) => e.target === e.currentTarget && onClose && onClose()}>
      <div role={alert ? "alertdialog" : "dialog"} aria-modal="true" aria-labelledby={label} className="modal up" style={narrow ? { maxWidth: 460, marginTop: 120 } : null}>
        {children}
      </div>
    </div>
  );
}

/**
 * Drag rows by their handle with mouse, pen or finger (pointer events).
 * Shows a line where the row will land; drops call onMove(id, targetId, after).
 */
function useRowDrag(onMove) {
  const [st, setSt] = useState(null); // { id, over, after }
  const ref = useRef(null);
  ref.current = st;

  const start = (e, id) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture?.(e.pointerId);
    setSt({ id, over: null, after: false });
    let scroll = 0, raf = 0;
    const tick = () => { if (scroll) window.scrollBy(0, scroll); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);

    const onMoveEv = (ev) => {
      const y = ev.clientY;
      scroll = y < 90 ? -14 : y > window.innerHeight - 90 ? 14 : 0;
      const el = document.elementFromPoint(ev.clientX, y);
      const tr = el && el.closest && el.closest("tr[data-id]");
      if (!tr) return;
      const r = tr.getBoundingClientRect();
      const over = tr.dataset.id, after = y > r.top + r.height / 2;
      const cur = ref.current;
      if (!cur || cur.over !== over || cur.after !== after) setSt({ id, over, after });
    };
    const end = (ev) => {
      cancelAnimationFrame(raf);
      handle.removeEventListener("pointermove", onMoveEv);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      const cur = ref.current;
      setSt(null);
      if (ev.type === "pointerup" && cur && cur.over && cur.over !== id) onMove(id, cur.over, cur.after);
    };
    handle.addEventListener("pointermove", onMoveEv);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };

  const cls = (id) => {
    if (!st) return undefined;
    if (st.id === id) return "dragging";
    if (st.over === id) return st.after ? "drop-after" : "drop-before";
    return undefined;
  };
  return { start, cls, active: !!st };
}
