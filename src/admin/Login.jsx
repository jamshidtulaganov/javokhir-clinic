import { useState } from "react";
import { call, isDemo } from "../api.js";
import { Icon, Logo } from "../ui.jsx";

export default function Login({ onLogin }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!pw) return setErr("Parolni kiriting");
    setBusy(true);
    setErr("");
    try {
      const { token } = await call("login", { password: pw });
      onLogin(token);
    } catch (e2) {
      setErr(e2.message || "Parol noto‘g‘ri");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="blob b1" aria-hidden="true" />
      <div className="blob b2" aria-hidden="true" />
      <form className="login-card" onSubmit={submit}>
        <div className="stack" style={{ alignItems: "center", gap: 14, textAlign: "center" }}>
          <Logo size={72} />
          <div className="stack" style={{ gap: 6 }}>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>Admin panelga kirish</h1>
            <p className="muted" style={{ margin: 0 }}>Fikr-mulohaza tizimi</p>
          </div>
        </div>
        <label className="field">
          <span>Parol</span>
          <span style={{ position: "relative", display: "block" }}>
            <input className={"in big" + (err ? " bad" : "")} type={show ? "text" : "password"} value={pw} autoFocus autoComplete="current-password"
              onChange={(e) => { setPw(e.target.value); setErr(""); }} placeholder="Admin parolini kiriting" style={{ paddingRight: 56 }} />
            <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? "Parolni yashirish" : "Parolni ko‘rsatish"} aria-pressed={show}
              style={{ position: "absolute", right: 5, top: 5 }}>
              <Icon name="eye" size={22} />
            </button>
          </span>
          {err && <span role="alert" className="err">{err}</span>}
        </label>
        <button className="btn btn-accent big" type="submit" disabled={busy} style={{ justifyContent: "center" }}>
          {busy ? "Tekshirilmoqda…" : "Kirish"} <Icon name="arrow" size={20} stroke={2.6} />
        </button>
        <p className="hint-box">
          Parolni unutdingizmi? Apps Script → <b>Project Settings</b> → <b>Script properties</b> bo‘limida <b>adminPassword</b> qiymatini o‘zgartiring.
          {isDemo && <> Demo parol: <b>admin123</b></>}
        </p>
      </form>
    </div>
  );
}
