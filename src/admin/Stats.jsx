import { useMemo, useState } from "react";
import { Avatar, Icon, Star } from "../ui.jsx";
import { Kpi } from "./Staff.jsx";
import { inPeriod } from "./Feedback.jsx";

const FACES = ["Juda yomon", "Yomon", "O‘rtacha", "Yaxshi", "A’lo"];
const DIST_COLORS = ["#C2372B", "#E07A52", "#E8B04A", "#5FAE7B", "#028038"];
const DAY = 86400000;

export default function Stats({ data }) {
  const [period, setPeriod] = useState("30");
  const s = useMemo(() => {
    // statistics use rated reviews only
    const list = data.feedback.filter((f) => f.rating > 0 && inPeriod(f.createdAt, period));
    const n = list.length;
    const avg = n ? list.reduce((a, f) => a + f.rating, 0) / n : 0;
    const happy = n ? list.filter((f) => f.rating >= 4).length / n : 0;
    const low = n ? list.filter((f) => f.rating <= 2).length / n : 0;

    const days = period === "0" ? 1 : period === "7" ? 7 : 14;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const daily = Array.from({ length: days }, (_, i) => {
      const from = start.getTime() - (days - 1 - i) * DAY;
      const items = data.feedback.filter((f) => {
        const t = new Date(f.createdAt).getTime();
        return t >= from && t < from + DAY;
      });
      const a = items.length ? items.reduce((x, f) => x + f.rating, 0) / items.length : 0;
      const d = new Date(from);
      return { label: String(d.getDate()).padStart(2, "0"), n: items.length, avg: a, date: d };
    });
    const maxDay = Math.max(1, ...daily.map((d) => d.n));

    const dist = [5, 4, 3, 2, 1].map((r) => ({ r, n: list.filter((f) => f.rating === r).length }));
    const maxDist = Math.max(1, ...dist.map((d) => d.n));

    const dirMap = {};
    list.forEach((f) => {
      if (!f.direction) return;
      const x = dirMap[f.direction] || (dirMap[f.direction] = { sum: 0, n: 0 });
      x.sum += f.rating;
      x.n++;
    });
    const colorOf = Object.fromEntries(data.directions.map((d) => [d.uz, d.color]));
    const dirs = Object.entries(dirMap).map(([name, x]) => ({ name, avg: x.sum / x.n, n: x.n, color: colorOf[name] || "#4C6663" })).sort((a, b) => b.avg - a.avg);

    const comp = {};
    list.filter((f) => f.rating <= 3).forEach((f) => f.reasons.forEach((r) => r && r !== "Boshqa" && (comp[r] = (comp[r] || 0) + 1)));
    const complaints = Object.entries(comp).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const maxComp = Math.max(1, ...complaints.map((c) => c[1]));

    const per = {};
    list.forEach((f) => {
      if (!f.staffId) return;
      const x = per[f.staffId] || (per[f.staffId] = { sum: 0, n: 0 });
      x.sum += f.rating;
      x.n++;
    });
    const top = data.staff
      .filter((p) => per[p.id])
      .map((p) => ({ p, avg: per[p.id].sum / per[p.id].n, n: per[p.id].n }))
      .sort((a, b) => b.avg - a.avg || b.n - a.n)
      .slice(0, 9);

    return { n, avg, happy, low, daily, maxDay, dist, maxDist, dirs, complaints, maxComp, top };
  }, [data, period]);

  const dirName = (p) => data.directions.find((d) => d.id === p.dir)?.uz || "";
  const pct = (x) => Math.round(x * 100) + "%";

  return (
    <div className="page">
      <div className="page-head">
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="a-h1">Statistika</h1>
          <p className="muted" style={{ margin: 0 }}>Klinika, yo‘nalishlar va xodimlar bo‘yicha baholar.</p>
        </div>
        <div className="seg small" role="group" aria-label="Davr">
          {[["7", "7 kun"], ["30", "30 kun"], ["all", "Hammasi"]].map(([id, l]) => (
            <button key={id} className={period === id ? "on" : ""} aria-pressed={period === id} onClick={() => setPeriod(id)}>{l}</button>
          ))}
        </div>
      </div>

      <div className="kpis">
        <Kpi label="Jami fikrlar" value={s.n} />
        <Kpi label="O‘rtacha baho" value={s.n ? s.avg.toFixed(1) : "—"} />
        <Kpi label="Mamnun bemorlar (4–5)" value={s.n ? pct(s.happy) : "—"} />
        <Kpi label="Past baholar (1–2)" value={s.n ? pct(s.low) : "—"} color="var(--red)" />
      </div>

      {s.n === 0 ? (
        <div className="card empty" style={{ padding: "56px 20px" }}>
          <span className="empty-icon"><Icon name="chart" size={30} /></span>
          <b>{data.feedback.length ? "Bu davrda fikr yo‘q" : "Statistika uchun hali fikr yo‘q"}</b>
          <span className="muted">{data.feedback.length ? "Boshqa davrni tanlang." : "Bemorlar kioskda baho qoldirgach, grafiklar shu yerda paydo bo‘ladi."}</span>
          {data.feedback.length > 0 && period !== "all" && <button className="btn btn-soft small" onClick={() => setPeriod("all")}>Hammasini ko‘rsatish</button>}
        </div>
      ) : (<>
      <div className="grid-cards">
        <section className="card pad">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
            <h2 className="a-h3">Kunlik fikrlar soni</h2>
            <span className="muted" style={{ fontSize: 14 }}>oxirgi {s.daily.length} kun</span>
          </div>
          <div className="bars">
            {s.daily.map((d, i) => (
              <div key={i} className="bar-col" title={`${d.date.toLocaleDateString("uz-UZ")}: ${d.n} ta fikr${d.n ? ", o‘rtacha " + d.avg.toFixed(1) : ""}`}>
                <span className="muted num" style={{ fontSize: 12, fontWeight: 800 }}>{d.n || ""}</span>
                <span className="bar" style={{ height: Math.round((d.n / s.maxDay) * 150) + "px", background: d.n && d.avg < 4 ? "#E8B04A" : "var(--accent)" }} />
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 6 }}>
            {s.daily.map((d, i) => <span key={i} className="muted" style={{ flex: 1, textAlign: "center", fontSize: 12, fontWeight: 700 }}>{d.label}</span>)}
          </div>
        </section>

        <section className="card pad">
          <h2 className="a-h3">Baholar taqsimoti</h2>
          <div className="stack" style={{ gap: 12 }}>
            {s.dist.map((d) => (
              <div key={d.r} className="row" style={{ gap: 12 }}>
                <span className="row" style={{ width: 128, flex: "none", gap: 6, fontWeight: 600 }}><Star />{d.r} {FACES[d.r - 1].toLowerCase()}</span>
                <span className="track"><span style={{ width: (d.n / s.maxDist) * 100 + "%", background: DIST_COLORS[d.r - 1] }} /></span>
                <span className="muted num" style={{ width: 76, flex: "none", textAlign: "right", fontSize: 14, fontWeight: 700 }}>{d.n} ({s.n ? pct(d.n / s.n) : "0%"})</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card pad">
          <h2 className="a-h3">Yo‘nalishlar bo‘yicha o‘rtacha baho</h2>
          {s.dirs.length === 0 && <p className="muted">Hali ma’lumot yo‘q.</p>}
          <div className="stack" style={{ gap: 11 }}>
            {s.dirs.map((d) => (
              <div key={d.name} className="row" style={{ gap: 12 }}>
                <span className="ellipsis" style={{ width: 160, flex: "none", fontWeight: 700 }}>{d.name}</span>
                <span className="track thin"><span style={{ width: Math.max(4, ((d.avg - 1) / 4) * 100) + "%", background: d.color }} /></span>
                <span className="num" style={{ width: 92, flex: "none", textAlign: "right", fontSize: 14, fontWeight: 800 }}>{d.avg.toFixed(1)} <span className="muted">({d.n})</span></span>
              </div>
            ))}
          </div>
        </section>

        <section className="card pad">
          <h2 className="a-h3">Eng ko‘p shikoyat sabablari</h2>
          {s.complaints.length === 0 && <p className="muted">Shikoyat yo‘q — ajoyib!</p>}
          <div className="stack" style={{ gap: 11 }}>
            {s.complaints.map(([label, n]) => (
              <div key={label} className="row" style={{ gap: 12 }}>
                <span style={{ width: 200, flex: "none", fontWeight: 700 }}>{label}</span>
                <span className="track thin red"><span style={{ width: (n / s.maxComp) * 100 + "%" }} /></span>
                <span className="num" style={{ width: 40, flex: "none", textAlign: "right", fontSize: 14, fontWeight: 800 }}>{n}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card pad">
        <h2 className="a-h3">Xodimlar reytingi</h2>
        {s.top.length === 0 && <p className="muted">Bu davrda xodimlarga fikr qoldirilmagan.</p>}
        <div className="top-grid">
          {s.top.map(({ p, avg, n }, i) => (
            <div key={p.id} className="top-item">
              <span style={{ width: 28, textAlign: "center", fontWeight: 800, color: i < 3 ? "#A86A00" : "var(--muted)" }}>{i + 1}</span>
              <Avatar person={p} size={48} />
              <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                <b className="ellipsis">{p.uz}</b>
                <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{dirName(p)}</span>
              </div>
              <div className="stack num" style={{ alignItems: "flex-end", gap: 2 }}>
                <span className="row" style={{ gap: 4, fontWeight: 800 }}><Star size={15} />{avg.toFixed(1)}</span>
                <span className="muted" style={{ fontSize: 12 }}>{n} ta fikr</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      </>)}
    </div>
  );
}
