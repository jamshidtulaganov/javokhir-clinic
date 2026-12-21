import { useMemo, useState } from "react";
import { Avatar, Icon, Star } from "../ui.jsx";
import { Kpi } from "./Staff.jsx";

const FACES = ["Juda yomon", "Yomon", "O‘rtacha", "Yaxshi", "A’lo"];
const DAY = 86400000;

export function inPeriod(iso, period) {
  if (period === "all") return true;
  const d = new Date(iso);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const from = period === "0" ? start.getTime() : start.getTime() - (Number(period) - 1) * DAY;
  return d.getTime() >= from;
}

function fmt(iso) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - DAY);
  const same = (a, b) => a.toDateString() === b.toDateString();
  const months = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
  const day = same(d, today) ? "Bugun" : same(d, y) ? "Kecha" : d.getDate() + "-" + months[d.getMonth()];
  const time = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  return { day, time };
}

export default function Feedback({ data }) {
  const [period, setPeriod] = useState("7");
  const [stars, setStars] = useState(0);
  const [cat, setCat] = useState("");
  const [staffId, setStaffId] = useState("");
  const [limit, setLimit] = useState(50);

  const byId = useMemo(() => Object.fromEntries(data.staff.map((p) => [p.id, p])), [data]);
  const list = data.feedback.filter(
    (f) => inPeriod(f.createdAt, period) && (!stars || f.rating === stars) && (!cat || f.category === cat) && (!staffId || f.staffId === staffId)
  );
  const avg = list.length ? (list.reduce((a, f) => a + f.rating, 0) / list.length).toFixed(1) : "—";

  const csv = () => {
    const head = ["Sana", "Til", "Bo‘lim", "Xodim", "Yo‘nalish", "Mavzu", "Baho", "Sabablar", "Izoh"];
    const esc = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const lines = list.map((f) => [new Date(f.createdAt).toLocaleString("uz-UZ"), f.lang, f.category, f.staffName, f.direction, f.topic, f.rating, f.reasons.join(" | "), f.comment].map(esc).join(","));
    const blob = new Blob(["\ufeff" + [head.map(esc).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fikrlar.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const look = (r) => (r >= 4 ? ["#E3F1E8", "#015F29", "#EEF6F1"] : r === 3 ? ["#FFF1D6", "#8A5A00", "#FBF5E8"] : ["#FDECEA", "#B42318", "#FBEFEE"]);

  return (
    <div className="page">
      <div className="page-head">
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="a-h1">Fikrlar</h1>
          <p className="muted" style={{ margin: 0 }}>Kioskdan kelgan barcha baholar. Har bir fikr Google Sheets’ning Feedback varag‘iga yoziladi.</p>
        </div>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-white" onClick={csv} disabled={!list.length}><Icon name="download" size={18} />CSV yuklab olish</button>
          {data.settings.sheetUrl && (
            <a className="btn btn-dark" href={data.settings.sheetUrl} target="_blank" rel="noreferrer"><Icon name="external" size={18} />Google Sheets’da ochish</a>
          )}
        </div>
      </div>

      <div className="row wrap" style={{ gap: 12 }}>
        <div className="seg small" role="group" aria-label="Davr">
          {[["0", "Bugun"], ["7", "7 kun"], ["30", "30 kun"], ["all", "Hammasi"]].map(([id, l]) => (
            <button key={id} className={period === id ? "on" : ""} aria-pressed={period === id} onClick={() => setPeriod(id)}>{l}</button>
          ))}
        </div>
        <div className="row" style={{ gap: 6 }} role="group" aria-label="Baho bo‘yicha">
          {[0, 5, 4, 3, 2, 1].map((n) => (
            <button key={n} className={"chip tap" + (stars === n ? " dark" : "")} aria-pressed={stars === n} onClick={() => setStars(n)}>
              {n ? n : "Barcha baholar"}{n > 0 && <Star size={15} />}
            </button>
          ))}
        </div>
        <select className="in" style={{ width: 170 }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Bo‘lim">
          <option value="">Barcha bo‘limlar</option>
          <option value="doctor">Shifokorlar</option>
          <option value="nurse">Hamshiralar</option>
          <option value="clinic">Klinika</option>
        </select>
        <select className="in" style={{ width: 220 }} value={staffId} onChange={(e) => setStaffId(e.target.value)} aria-label="Xodim">
          <option value="">Barcha xodimlar</option>
          {data.staff.map((p) => <option key={p.id} value={p.id}>{p.uz}</option>)}
        </select>
      </div>

      <div className="kpis">
        <Kpi label="Topilgan fikrlar" value={list.length} />
        <Kpi label="O‘rtacha baho" value={avg} />
        <Kpi label="Past baholar (1–2)" value={list.filter((f) => f.rating <= 2).length} color="var(--red)" />
        <Kpi label="Izoh qoldirilgan" value={list.filter((f) => f.comment).length} />
      </div>

      <div className="card table-wrap">
        <table className="t" style={{ minWidth: 980 }}>
          <thead>
            <tr>
              <th style={{ width: "12%" }}>Sana</th>
              <th style={{ width: "23%" }}>Kim / nima haqida</th>
              <th style={{ width: "14%" }}>Baho</th>
              <th style={{ width: "25%" }}>Sabablar</th>
              <th style={{ width: "26%" }}>Izoh</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map((f) => {
              const p = byId[f.staffId];
              const { day, time } = fmt(f.createdAt);
              const l = look(f.rating);
              const who = f.staffName || f.topic || "Klinika";
              const sub = f.category === "clinic" ? "Klinika" : (f.category === "doctor" ? "Shifokor" : "Hamshira") + (f.direction ? " · " + f.direction : "");
              return (
                <tr key={f.id} className="top">
                  <td><div className="stack num" style={{ gap: 2 }}><b>{day}</b><span className="muted" style={{ fontSize: 13 }}>{time} · {f.lang === "ru" ? "РУ" : "O‘Z"}</span></div></td>
                  <th scope="row">
                    <div className="row" style={{ gap: 12 }}>
                      {f.category === "clinic" ? (
                        <span className="mini-icon" style={{ background: "#DCEBFA", color: "#0A78B8" }}><Icon name="building" size={20} stroke={2} /></span>
                      ) : (
                        <Avatar person={p || { uz: f.staffName }} size={38} radius={12} />
                      )}
                      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                        <b style={{ fontSize: 15 }}>{who}</b>
                        <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{sub}{f.staffId && !p ? " · o‘chirilgan" : ""}</span>
                      </div>
                    </div>
                  </th>
                  <td><span className="tag" style={{ background: l[0], color: l[1], fontSize: 14 }}><Star size={14} color="currentColor" />{f.rating} · {FACES[f.rating - 1]}</span></td>
                  <td><span className="row wrap" style={{ gap: 6 }}>{f.reasons.filter(Boolean).map((r, i) => <span key={i} className="reason-chip" style={{ background: l[2] }}>{r}</span>)}</span></td>
                  <td style={{ fontSize: 14, lineHeight: 1.45, color: f.comment ? "var(--ink)" : "#6F8A86" }}>{f.comment || "Izoh yo‘q"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 && (
          <div className="empty">
            <span className="empty-icon"><Icon name="chat" size={30} /></span>
            <b>{data.feedback.length ? "Bu filtrlar bo‘yicha fikr topilmadi" : "Hali fikr yo‘q"}</b>
            <span className="muted">{data.feedback.length ? "Davrni “Hammasi” qiling yoki filtrlarni tozalang." : "Bemorlar kioskda fikr qoldirgach, ular shu yerda ko‘rinadi."}</span>
            {data.feedback.length > 0 && (
              <button className="btn btn-soft small" onClick={() => { setPeriod("all"); setStars(0); setCat(""); setStaffId(""); }}>Filtrlarni tozalash</button>
            )}
          </div>
        )}
        {list.length > limit && (
          <div className="empty" style={{ padding: 20 }}>
            <button className="btn btn-soft" onClick={() => setLimit(limit + 100)}>Yana ko‘rsatish ({list.length - limit})</button>
          </div>
        )}
      </div>
    </div>
  );
}
