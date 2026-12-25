import { useCallback, useEffect, useState } from "react";
import { call, getToken, setToken, isDemo } from "../api.js";
import { navigate } from "../App.jsx";
import { Icon, Logo } from "../ui.jsx";
import Login from "./Login.jsx";
import { useReveal } from "../motion.js";
import Staff from "./Staff.jsx";
import Feedback from "./Feedback.jsx";
import Stats from "./Stats.jsx";
import Settings from "./Settings.jsx";

const NAV = [
  ["/admin", "users", "Xodimlar"],
  ["/admin/feedback", "chat", "Fikrlar"],
  ["/admin/stats", "chart", "Statistika"],
  ["/admin/settings", "gear", "Sozlamalar"],
];

export default function Admin({ path }) {
  const [token, setTok] = useState(getToken());
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [toast, setToast] = useState(null);

  const logout = useCallback(() => {
    setToken("");
    setTok("");
    setData(null);
  }, []);

  const load = useCallback(async () => {
    try {
      const d = await call("getAdmin");
      // a review edited by hand in the sheet may have an empty or invalid rating: keep it, but as 0 (= no rating)
      d.feedback = (d.feedback || []).map((f) => {
        const r = Math.round(Number(f.rating));
        return { ...f, rating: r >= 1 && r <= 5 ? r : 0, reasons: Array.isArray(f.reasons) ? f.reasons : String(f.reasons || "").split(" | ").filter(Boolean) };
      });
      setData(d);
      setErr("");
    } catch (e) {
      if (e.code === "AUTH") logout();
      else setErr(e.message);
    }
  }, [logout]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const flash = useCallback((text, action) => {
    setToast({ text, action, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.action ? 7000 : 3500);
    return () => clearTimeout(id);
  }, [toast]);

  /** Runs an admin action, reloads data, shows errors as a toast. */
  const run = useCallback(
    async (action, payload, okText) => {
      try {
        const res = await call(action, payload);
        await load();
        if (okText) flash(okText);
        return res;
      } catch (e) {
        if (e.code === "AUTH") logout();
        flash(e.message || "Xatolik");
        throw e;
      }
    },
    [load, flash, logout]
  );

  // scroll animations: cards and table rows rise in as they scroll into view
  useReveal(".content .card:not(.table-wrap), .content .t tbody tr, .content .fb-tab, .content .kpi", [path, data, token]);

  if (!token)
    return (
      <Login
        onLogin={(t) => {
          setToken(t);
          setTok(t);
        }}
      />
    );

  const page = path.replace(/\/+$/, "") || "/admin";
  const ctx = { data, run, flash, reload: load };

  return (
    <div className="admin">
      <nav className="side" aria-label="Asosiy menyu">
        <div className="row side-brand" style={{ gap: 12, padding: "0 8px" }}>
          <Logo size={44} />
          <div className="stack" style={{ gap: 2 }}>
            {data ? <b style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{data.settings.clinicName}</b> : <span className="sk" style={{ width: 140, height: 18 }} />}
            <span className="muted" style={{ fontSize: 13, fontWeight: 700 }}>Admin panel</span>
          </div>
        </div>
        <div className="stack side-nav" style={{ gap: 4 }}>
          {NAV.map(([href, icon, label]) => (
            <a key={href} href={href} className={"nav-item tap" + (page === href ? " on" : "")} aria-current={page === href ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); navigate(href); }}>
              <Icon name={icon} />
              <span>{label}</span>
            </a>
          ))}
        </div>
        <div className="stack side-foot" style={{ gap: 8, marginTop: "auto" }}>
          <a href="/" target="_blank" rel="noreferrer" className="nav-item outline tap" aria-label="Kioskni ochish"><Icon name="monitor" /><span>Kioskni ochish</span></a>
          <button className="nav-item tap muted" onClick={logout} aria-label="Chiqish"><Icon name="logout" /><span>Chiqish</span></button>
        </div>
      </nav>

      <main className="content">
        {isDemo && (
          <div className="banner">
            <b>Demo rejim.</b> Ma’lumotlar faqat shu brauzerda saqlanadi. Google Sheets’ga ulash uchun Netlify’da <code>VITE_API_URL</code> ni qo‘ying (README’ga qarang).
          </div>
        )}
        {err && (
          <div className="banner err-banner">
            {err} <button className="link" onClick={load}>Qayta urinish</button>
          </div>
        )}
        {!data && <AdminSkeleton />}
        {data && page === "/admin" && <Staff {...ctx} />}
        {data && page === "/admin/feedback" && <Feedback {...ctx} />}
        {data && page === "/admin/stats" && <Stats {...ctx} />}
        {data && page === "/admin/settings" && <Settings {...ctx} />}
      </main>

      {toast && (
        <div role="status" className="toast up" key={toast.id}>
          <span>{toast.text}</span>
          {toast.action && (
            <button className="toast-btn" onClick={() => { toast.action.fn(); setToast(null); }}>{toast.action.label}</button>
          )}
        </div>
      )}
    </div>
  );
}

function AdminSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Yuklanmoqda">
      <div className="page-head">
        <div className="stack" style={{ gap: 10, flex: 1 }}>
          <span className="sk" style={{ width: 220, height: 36 }} />
          <span className="sk" style={{ width: "min(520px, 80%)", height: 18 }} />
        </div>
        <span className="sk sk-btn" style={{ width: 170, height: 50, borderRadius: 16 }} />
      </div>
      <div className="kpis sk-kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card kpi">
            <span className="sk" style={{ width: "55%", height: 14 }} />
            <span className="sk" style={{ width: 64, height: 32, marginTop: 6 }} />
          </div>
        ))}
      </div>
      <div className="card sk-list" style={{ padding: "8px 20px" }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="row sk-row" style={{ gap: 14, padding: "14px 0", borderBottom: i < 5 ? "1px solid #EEF3F2" : 0 }}>
            <span className="sk" style={{ width: 44, height: 44, borderRadius: 14, flex: "none" }} />
            <span className="stack" style={{ gap: 8, flex: 1 }}>
              <span className="sk sk-l1" style={{ width: "30%", height: 16 }} />
              <span className="sk sk-l2" style={{ width: "20%", height: 12 }} />
            </span>
            <span className="sk sk-col" style={{ width: "14%", height: 16 }} />
            <span className="sk sk-col" style={{ width: "12%", height: 16 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
