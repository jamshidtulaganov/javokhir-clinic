import { useMemo, useState } from "react";
import { Avatar, Icon, Star } from "../ui.jsx";

const FACES = ["Juda yomon", "Yomon", "O‘rtacha", "Yaxshi", "A’lo"];

// average of rated reviews only (a review without a rating doesn't pull the average down)
const average = (l) => {
  const rated = l.filter((f) => f.rating > 0);
  return rated.length ? (rated.reduce((a, f) => a + f.rating, 0) / rated.length).toFixed(1) : "—";
};

// The same three sections as the kiosk home buttons (and the three review sheets)
const SECTIONS = [
  { id: "doctor", label: "Shifokorlar haqida", who: "Shifokor", icon: "stetho", tint: "var(--tint)", fg: "var(--accent)", sheet: "Отзывы о врачах" },
  { id: "nurse", label: "Hamshiralar haqida", who: "Hamshira", icon: "heart", tint: "#FCE8DA", fg: "#A8481B", sheet: "Отзывы о медсёстрах" },
  { id: "clinic", label: "Klinika haqida", who: "Mavzu", icon: "building", tint: "#DCEBFA", fg: "#0A78B8", sheet: "Отзывы о клинике" },
];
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
  const [cat, setCat] = useState("doctor");
  const [staffId, setStaffId] = useState("");
  const [limit, setLimit] = useState(50);

  const byId = useMemo(() => Object.fromEntries(data.staff.map((p) => [p.id, p])), [data]);
  const sec = SECTIONS.find((x) => x.id === cat);
  const inTime = data.feedback.filter((f) => inPeriod(f.createdAt, period));
  const tabStat = (id) => {
    const l = inTime.filter((f) => f.category === id);
    return { n: l.length, avg: average(l) };
  };
  const people = data.staff.filter((p) => p.type === cat);
  const list = inTime.filter((f) => f.category === cat && (!stars || f.rating === stars) && (!staffId || f.staffId === staffId));
  const pick = (id) => { setCat(id); setStaffId(""); setStars(0); setLimit(50); };
  const avg = average(list);

  const csv = () => {
    const clinic = cat === "clinic";
    const head = clinic ? ["Sana", "Til", "Mavzu", "Baho", "Sabablar", "Izoh"] : ["Sana", "Til", sec.who, "Yo‘nalish", "Baho", "Sabablar", "Izoh"];
    const esc = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const lines = list.map((f) => {
      const d = new Date(f.createdAt).toLocaleString("uz-UZ");
      const cells = clinic ? [d, f.lang, f.topic, f.rating, f.reasons.join(" | "), f.comment] : [d, f.lang, f.staffName, f.direction, f.rating, f.reasons.join(" | "), f.comment];
      return cells.map(esc).join(",");
    });
    const blob = new Blob(["\ufeff" + [head.map(esc).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fikrlar-" + { doctor: "shifokorlar", nurse: "hamshiralar", clinic: "klinika" }[cat] + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const look = (r) => (!r ? ["#EEF2F1", "#4C6663", "#F3F6F5"] : r >= 4 ? ["#E3F1E8", "#015F29", "#EEF6F1"] : r === 3 ? ["#FFF1D6", "#8A5A00", "#FBF5E8"] : ["#FDECEA", "#B42318", "#FBEFEE"]);

  return (
    <div className="page">
      <div className="page-head">
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="a-h1">Fikrlar</h1>
          <p className="muted" style={{ margin: 0 }}>Bemorlar kioskda qoldirgan baholar, kiosk tugmalari kabi uch bo‘limga ajratilgan.</p>
        </div>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-white" onClick={csv} disabled={!list.length}><Icon name="download" size={18} />CSV yuklab olish</button>
          {data.settings.sheetUrl && (
            <a className="btn btn-dark" href={data.settings.sheetUrl} target="_blank" rel="noreferrer"><Icon name="external" size={18} />Google Sheets’da ochish</a>
          )}
        </div>
      </div>

      <div className="fb-tabs" role="tablist" aria-label="Fikrlar bo‘limi">
        {SECTIONS.map((x) => {
          const st = tabStat(x.id);
          return (
            <button key={x.id} role="tab" aria-selected={cat === x.id} className={"fb-tab tap" + (cat === x.id ? " on" : "")} style={{ "--tab-fg": x.fg }} onClick={() => pick(x.id)}>
              <span className="fb-tab-icon" style={{ background: x.tint, color: x.fg }}><Icon name={x.icon} size={24} stroke={2} /></span>
              <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                <b className="fb-tab-title">{x.label}</b>
                <span className="muted num" style={{ fontSize: 14, fontWeight: 600 }}>
                  {st.n ? <>{st.n} ta fikr, <Star size={13} /> {st.avg}</> : "Fikr yo‘q"}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="row wrap" style={{ gap: 12 }}>
        <div className="seg small" role="group" aria-label="Davr">
          {[["0", "Bugun"], ["7", "7 kun"], ["30", "30 kun"], ["all", "Hammasi"]].map(([id, l]) => (
            <button key={id} className={period === id ? "on" : ""} aria-pressed={period === id} onClick={() => setPeriod(id)}>{l}</button>
          ))}
        </div>
        <div className="row star-chips" style={{ gap: 6 }} role="group" aria-label="Baho bo‘yicha">
          {[0, 5, 4, 3, 2, 1].map((n) => (
            <button key={n} className={"chip tap" + (stars === n ? " dark" : "")} aria-pressed={stars === n} onClick={() => setStars(n)}>
              {n ? n : "Barcha baholar"}{n > 0 && <Star size={15} />}
            </button>
          ))}
        </div>
        {cat !== "clinic" && (
          <select className="in" style={{ width: 240 }} value={staffId} onChange={(e) => setStaffId(e.target.value)} aria-label={sec.who}>
            <option value="">{cat === "doctor" ? "Barcha shifokorlar" : "Barcha hamshiralar"}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.uz}</option>)}
          </select>
        )}
        <span className="muted" style={{ marginLeft: "auto", fontSize: 14, fontWeight: 600 }}>{list.length} ta fikr, o‘rtacha {avg}</span>
      </div>

      <div className="card table-wrap">
        <table className="t t-fb" style={{ minWidth: 980 }}>
          <thead>
            <tr>
              <th style={{ width: "12%" }}>Sana</th>
              <th style={{ width: "23%" }}>{sec.who}</th>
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
              const who = f.category === "clinic" ? f.topic || "Umumiy" : f.staffName || "—";
              const sub = f.category === "clinic" ? "Klinika haqida" : p?.roleUz || f.direction || "";
              return (
                <tr key={f.id} className="top">
                  <td className="c-date"><div className="stack num" style={{ gap: 2 }}><b>{day}</b><span className="muted" style={{ fontSize: 13 }}>{time}, {f.lang === "ru" ? "ruscha" : "o‘zbekcha"}</span></div></td>
                  <th scope="row" className="c-who">
                    <div className="row" style={{ gap: 12 }}>
                      {f.category === "clinic" ? (
                        <span className="mini-icon" style={{ background: "#DCEBFA", color: "#0A78B8" }}><Icon name="building" size={20} stroke={2} /></span>
                      ) : (
                        <Avatar person={p || { uz: f.staffName }} size={38} radius={12} />
                      )}
                      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                        <b style={{ fontSize: 15 }}>{who}</b>
                        <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{sub}{f.staffId && !p ? " (o‘chirilgan)" : ""}</span>
                      </div>
                    </div>
                  </th>
                  <td className="c-rate"><span className="tag" style={{ background: l[0], color: l[1], fontSize: 14 }}>{f.rating ? <><Star size={14} color="currentColor" />{f.rating} {FACES[f.rating - 1].toLowerCase()}</> : "Baho yo‘q"}</span></td>
                  <td className="c-reasons"><span className="row wrap" style={{ gap: 6 }}>{f.reasons.filter(Boolean).map((r, i) => <span key={i} className="reason-chip" style={{ background: l[2] }}>{r}</span>)}</span></td>
                  <td className="c-comment" style={{ fontSize: 14, lineHeight: 1.45, color: f.comment ? "var(--ink)" : "#6F8A86" }}>{f.comment || "Izoh yo‘q"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 && (
          <div className="empty">
            <span className="empty-icon"><Icon name="chat" size={30} /></span>
            <b>{data.feedback.some((f) => f.category === cat) ? "Bu filtrlar bo‘yicha fikr topilmadi" : "“" + sec.label + "” bo‘limida hali fikr yo‘q"}</b>
            <span className="muted">{data.feedback.some((f) => f.category === cat) ? "Davrni “Hammasi” qiling yoki filtrlarni tozalang." : "Bemorlar kioskda shu tugmani bosib fikr qoldirgach, ular shu yerda ko‘rinadi."}</span>
            {data.feedback.some((f) => f.category === cat) && (
              <button className="btn btn-soft small" onClick={() => { setPeriod("all"); setStars(0); setStaffId(""); }}>Filtrlarni tozalash</button>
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
