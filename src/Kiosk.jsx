import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { call, isDemo } from "./api.js";
import { copy, toUz } from "./i18n.js";
import { Avatar, Icon, Logo, Star, StarMeter, STAR } from "./ui.jsx";

const START = { step: "home", cat: null, person: null, topic: null, rating: 0, picked: [], comment: "", dir: "" };

export default function Kiosk() {
  const [lang, setLang] = useState("uz");
  const [data, setData] = useState(null);
  const [loadErr, setLoadErr] = useState(false);
  const [s, setS] = useState(START);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState(false);
  const [left, setLeft] = useState(0);
  const [spot, setSpot] = useState(0);
  const lastTouch = useRef(Date.now());
  const advance = useRef(null);
  const t = copy[lang];

  const load = useCallback(async () => {
    try {
      setData(await call("getKiosk"));
      setLoadErr(false);
    } catch {
      setLoadErr(true);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [load]);

  // while the data can't be loaded, try again every 20 s
  useEffect(() => {
    if (!loadErr) return;
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [loadErr, load]);

  const go = useCallback((patch) => {
    lastTouch.current = Date.now();
    setS((prev) => ({ ...prev, ...patch }));
  }, []);

  const home = useCallback(() => {
    clearTimeout(advance.current);
    setSendErr(false);
    setS(START);
  }, []);

  // idle → home, thanks countdown, top-staff carousel
  useEffect(() => {
    const id = setInterval(() => {
      const idle = (data?.settings.idleSeconds || 45) * 1000;
      setS((cur) => {
        if (cur.step !== "home" && cur.step !== "thanks" && Date.now() - lastTouch.current > idle) return START;
        return cur;
      });
      setLeft((l) => (l > 0 ? l - 1 : 0));
      setSpot((x) => x + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [data]);

  useEffect(() => {
    if (s.step === "thanks" && left === 0) home();
  }, [left, s.step, home]);

  useEffect(() => () => clearTimeout(advance.current), []);

  const dirs = useMemo(() => Object.fromEntries((data?.directions || []).map((d) => [d.id, d])), [data]);
  const name = (p) => (lang === "ru" ? p.ru || p.uz : p.uz);
  const dirName = (p) => {
    const d = dirs[p.dir];
    return d ? (lang === "ru" ? d.ru || d.uz : d.uz) : "";
  };
  const role = (p) => (lang === "ru" ? p.roleRu || p.roleUz : p.roleUz) || dirName(p);
  const dirLine = (p) => {
    const r = lang === "ru" ? p.roleRu || p.roleUz : p.roleUz;
    const d = dirName(p);
    return r && d && r !== d ? d : "";
  };

  const top = useMemo(() => {
    if (!data) return [];
    return data.staff.filter((p) => p.n >= 3).sort((a, b) => b.avg - a.avg || b.n - a.n).slice(0, 3);
  }, [data]);
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const spotIdx = top.length ? (reduced ? 0 : Math.floor(spot / 4) % top.length) : 0;

  const pickCat = (cat) => go({ step: "who", cat, person: null, topic: null, dir: "" });
  const rate = (n) => {
    clearTimeout(advance.current);
    go({ rating: n, picked: [] });
    advance.current = setTimeout(() => go({ step: "reasons" }), 700);
  };
  const back = () => {
    clearTimeout(advance.current);
    go({ step: { who: "home", rate: "who", reasons: "rate" }[s.step] || "home" });
  };

  const send = async () => {
    setSending(true);
    setSendErr(false);
    const good = s.rating >= 4;
    try {
      await call("submitFeedback", {
        feedback: {
          lang,
          category: s.cat,
          staffId: s.person?.id || "",
          topic: s.cat === "clinic" && s.topic !== null ? toUz("topics", s.topic) : "",
          rating: s.rating,
          reasons: s.picked.map((i) => toUz(good ? "pos" : "neg", i)),
          comment: s.comment.trim(),
        },
      });
      go({ step: "thanks" });
      setLeft(data?.settings.returnSeconds || 8);
      load();
    } catch {
      setSendErr(true);
    } finally {
      setSending(false);
    }
  };

  // On tablets: go full screen on the first tap (browsers only allow it after a tap).
  const touch = (e) => {
    lastTouch.current = Date.now();
    const d = document;
    const standalone = matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
    if (e.pointerType === "touch" && !standalone && !d.fullscreenElement && d.documentElement.requestFullscreen) {
      d.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    }
  };

  const steps = { who: 1, rate: 2, reasons: 3 }[s.step] || 0;
  const catName = s.cat ? t.names[s.cat] : "";
  const tail = s.person ? name(s.person) : s.cat === "clinic" && s.topic !== null ? t.topics[s.topic] : "";
  const crumb = s.step === "who" || !tail ? catName : t.one[s.cat] + ": " + tail;

  if (!data && loadErr)
    return (
      <div className="kiosk center">
        <div className="k-state" role="alert">
          <Logo size={88} />
          <h1 className="k-h2">{t.loadError}</h1>
          <p className="k-sub">{t.loadHint}</p>
          <button className="btn btn-accent big" onClick={load}>{t.retry}</button>
        </div>
      </div>
    );
  if (!data) return <KioskSkeleton label={t.loading} />;

  const people = s.cat && s.cat !== "clinic" ? data.staff.filter((p) => p.type === s.cat) : [];
  const dirChips = [...new Set(people.map((p) => p.dir))].map((id) => dirs[id]).filter(Boolean);
  const shownPeople = s.dir ? people.filter((p) => p.dir === s.dir) : people;
  const reasons = s.rating >= 4 ? t.pos : t.neg;

  return (
    <div className="kiosk" onPointerDown={touch} onContextMenu={(e) => e.preventDefault()}>
      <div className="blob b1" aria-hidden="true" />
      <div className="blob b2" aria-hidden="true" />

      <header className="k-top">
        <div className="row" style={{ gap: 14 }}>
          <Logo size={52} />
          <div className="k-brand">{data.settings.clinicName}</div>
        </div>
        {steps > 0 && (
          <div className="k-dots" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} style={{ width: n === steps ? 44 : 20, background: n <= steps ? "var(--accent)" : "#B9CBC8" }} />
            ))}
          </div>
        )}
        <div className="row" style={{ gap: 12 }}>
          <div className="seg">
            {["uz", "ru"].map((l) => (
              <button key={l} className={lang === l ? "on" : ""} aria-pressed={lang === l} onClick={() => { setLang(l); lastTouch.current = Date.now(); }}>
                {l === "uz" ? "O‘Z" : "РУ"}
              </button>
            ))}
          </div>
          {steps > 0 && (
            <button className="icon-btn white" onClick={home} aria-label={t.cancel}>
              <Icon name="x" size={22} stroke={2.6} />
            </button>
          )}
        </div>
      </header>

      <main className="k-main">
        {s.step === "home" && (
          <div className="k-home">
            <div className="stack" style={{ gap: 30, flex: 1, minWidth: 0 }}>
              <div className="stack" style={{ gap: 14, alignItems: "flex-start" }}>
                <h1 className="k-h1">{t.homeTitle}</h1>
                <p className="k-sub">{t.homeSub}</p>
              </div>
              <div className="stack" style={{ gap: 14 }}>
                <CatButton icon="stetho" tint="var(--tint)" fg="var(--accent)" title={t.cat1} desc={t.cat1d} onClick={() => pickCat("doctor")} />
                <CatButton icon="heart" tint="#FCE8DA" fg="#A8481B" title={t.cat2} desc={t.cat2d} onClick={() => pickCat("nurse")} />
                <CatButton icon="building" tint="#DCEBFA" fg="#0A78B8" title={t.cat3} desc={t.cat3d} onClick={() => pickCat("clinic")} />
              </div>
            </div>
            <aside className="k-showcase">
              <div className="k-photo">
                {top.map((p, i) => (
                  <div key={p.id} className="fade" style={{ opacity: i === spotIdx ? 1 : 0, transform: `scale(${i === spotIdx ? 1 : 1.06})` }}>
                    <Avatar person={p} size={432} radius={0} bg="#CFE8D6" fg="#0B3A2C" />
                  </div>
                ))}
                {!top.length && <div className="k-photo-empty"><Logo size={120} /></div>}
                <div className="k-photo-fade" />
              </div>
              <div className="k-show-body">
                <div className="k-top-label"><Icon name="award" size={18} stroke={2.2} />{t.topTitle}</div>
                <div style={{ position: "relative", height: 92 }}>
                  {!top.length && (
                    <div className="k-spot">
                      <div className="k-spot-name">{t.noTop}</div>
                      <div className="k-spot-role" style={{ whiteSpace: "normal" }}>{t.noTopHint}</div>
                    </div>
                  )}
                  {top.map((p, i) => (
                    <div key={p.id} className="fade k-spot" style={{ opacity: i === spotIdx ? 1 : 0, transform: `translateY(${i === spotIdx ? 0 : 10}px)` }}>
                      <div className="k-spot-name">{name(p)}</div>
                      <div className="k-spot-role">{role(p)}</div>
                      <div className="row" style={{ gap: 10, marginTop: 10 }}>
                        <StarMeter value={p.avg} size={20} gap={3} off="rgba(255,255,255,.22)" on="#F6B445" />
                        <b style={{ fontSize: 20 }}>{p.avg.toFixed(1)}</b>
                        <span className="k-spot-role">{t.reviews(p.n)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                {data.clinic.n > 0 ? (
                  <div className="k-score">
                    <div className="k-score-num">{data.clinic.avg.toFixed(1)}</div>
                    <div className="stack" style={{ gap: 7 }}>
                      <b style={{ fontSize: 16 }}>{t.clinicScore}</b>
                      <div className="row" style={{ gap: 10 }}>
                        <StarMeter value={data.clinic.avg} size={18} gap={3} off="rgba(255,255,255,.22)" on="#F6B445" />
                        <span className="k-spot-role">{t.reviews(data.clinic.n)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="k-score">
                    <div className="stack" style={{ gap: 4 }}>
                      <b style={{ fontSize: 16 }}>{t.clinicScore}</b>
                      <span className="k-spot-role">{t.noScore}</span>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}

        {s.step === "who" && s.cat !== "clinic" && (
          <div className="k-step">
            <StepHead crumb={crumb} title={t.who[s.cat]} />
            {dirChips.length > 1 && (
              <div className="row wrap" style={{ gap: 8 }}>
                <Chip on={!s.dir} onClick={() => go({ dir: "" })}>{t.allDirs}</Chip>
                {dirChips.map((d) => (
                  <Chip key={d.id} on={s.dir === d.id} onClick={() => go({ dir: d.id })} dot={d.color}>{lang === "ru" ? d.ru || d.uz : d.uz}</Chip>
                ))}
              </div>
            )}
            {shownPeople.length === 0 && (
              <div className="k-state k-state-inline">
                <span className="k-state-icon"><Icon name={s.cat === "nurse" ? "heart" : "stetho"} size={40} stroke={1.8} /></span>
                <h2 className="k-h3">{people.length ? t.emptyFilter : t.empty}</h2>
                <p className="k-sub">{t.emptyCatHint}</p>
                <button className="btn btn-accent big" onClick={() => go({ step: "rate", person: null, rating: 0, picked: [] })}>{t.rateAnyway}</button>
              </div>
            )}
            <div className="k-people">
              {shownPeople.map((p, i) => (
                <button key={p.id} className="k-person tap" onClick={() => go({ step: "rate", person: p, rating: 0, picked: [] })}>
                  <Avatar person={p} size={104} radius={20} />
                  <span className="stack" style={{ gap: 6, minWidth: 0, alignItems: "flex-start" }}>
                    <span className="k-person-name">{name(p)}</span>
                    <span className="k-person-role">{role(p)}</span>
                    {dirLine(p) && <span className="k-person-dir">{dirLine(p)}</span>}
                    <span className="row" style={{ gap: 8 }}>
                      {p.n ? (<><StarMeter value={p.avg} /><b>{p.avg.toFixed(1)}</b><span className="muted" style={{ fontSize: 14 }}>({p.n})</span></>) : <span className="muted" style={{ fontSize: 14 }}>{t.noReviews}</span>}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {s.step === "who" && s.cat === "clinic" && (
          <div className="k-step">
            <StepHead crumb={crumb} title={t.who.clinic} />
            <div className="k-topics">
              {t.topics.map((label, i) => (
                <button key={i} className="k-topic tap" onClick={() => go({ step: "rate", topic: i, person: null, rating: 0, picked: [] })}>
                  <span>{label}</span>
                  <span className="k-topic-go"><Icon name="chevron" size={18} stroke={3} /></span>
                </button>
              ))}
            </div>
          </div>
        )}

        {s.step === "rate" && (
          <div className="k-rate">
            {s.person && (
              <div className="k-person-card">
                <Avatar person={s.person} size={260} radius={22} />
                <div className="stack" style={{ gap: 6, padding: "0 6px 6px" }}>
                  <div className="k-person-name" style={{ fontSize: 24 }}>{name(s.person)}</div>
                  <div className="k-person-role">{role(s.person)}</div>
                </div>
              </div>
            )}
            <div className="stack" style={{ gap: 22, alignItems: s.person ? "flex-start" : "center" }}>
              <span className="k-context">{crumb}</span>
              <h1 className="k-h2">{t.rateTitle}</h1>
              <div className="row" style={{ gap: 10 }}>
                {[1, 2, 3, 4, 5].map((n) => {
                  const on = n <= s.rating;
                  return (
                    <button key={n} className="k-star tap" aria-label={t.faces[n - 1]} aria-pressed={on} onClick={() => rate(n)} style={{ background: on ? "#FFF3DC" : "#fff" }}>
                      <svg className={on ? "pop" : ""} aria-hidden="true" width="58" height="58" viewBox="0 0 24 24" fill={on ? "#EE9B1F" : "none"} stroke={on ? "#EE9B1F" : "#6F8A86"} strokeWidth="1.5" strokeLinejoin="round" style={{ animationDelay: on ? (n - 1) * 0.05 + "s" : 0 }}>
                        <path d={STAR} />
                      </svg>
                    </button>
                  );
                })}
              </div>
              <div className="k-rate-label" style={{ color: s.rating ? "var(--ink)" : "var(--muted)" }}>{s.rating ? t.faces[s.rating - 1] : t.rateHint}</div>
            </div>
          </div>
        )}

        {s.step === "reasons" && (
          <div className="k-step">
            <div className="row" style={{ gap: 20 }}>
              {s.person && <Avatar person={s.person} size={84} radius={42} />}
              <div className="stack" style={{ gap: 8, alignItems: "flex-start" }}>
                <span className="k-context">{crumb}</span>
                <div className="row wrap" style={{ gap: 18, alignItems: "baseline" }}>
                  <h1 className="k-h3">{s.rating >= 4 ? t.posTitle : t.negTitle}</h1>
                  <p className="muted" style={{ margin: 0, fontSize: 18 }}>{t.multi}</p>
                </div>
              </div>
            </div>
            <div className="k-reasons">
              {reasons.map((label, i) => {
                const on = s.picked.includes(i);
                return (
                  <button key={i} className={"k-reason tap" + (on ? " on" : "")} aria-pressed={on}
                    onClick={() => go({ picked: on ? s.picked.filter((x) => x !== i) : [...s.picked, i] })}>
                    <span className="k-check"><Icon name="check" size={14} stroke={3.6} style={{ opacity: on ? 1 : 0 }} /></span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <label className="stack" style={{ gap: 8 }}>
              <span className="muted" style={{ fontSize: 16, fontWeight: 700 }}>{t.commentLabel}</span>
              <textarea className="k-comment" rows={2} maxLength={1000} value={s.comment} placeholder={t.commentPh} onChange={(e) => go({ comment: e.target.value })} />
            </label>
            {sendErr && <p role="alert" className="err" style={{ margin: 0, fontSize: 17 }}>{t.sendError}</p>}
          </div>
        )}

        {s.step === "thanks" && (
          <div className="k-thanks">
            <div className="k-done pop"><svg aria-hidden="true" width="68" height="68" viewBox="0 0 48 48" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"><path className="draw" d="M12 25l9 9 16-18" /></svg></div>
            <h1 className="k-h1" style={{ fontSize: 60, marginTop: 16 }}>{t.thanks}</h1>
            <p className="k-sub" style={{ maxWidth: 580, textAlign: "center" }}>{t.thanksSub}</p>
            <div className="row" style={{ gap: 24, marginTop: 16 }}>
              <span className="row muted" style={{ gap: 12, fontSize: 18, fontWeight: 600 }} aria-live="polite">
                {t.returning(left)}
              </span>
              <button className="btn btn-white" onClick={home}>{t.again}</button>
            </div>
          </div>
        )}
      </main>

      {steps > 0 && (
        <footer className="k-foot">
          <button className="btn btn-white big" onClick={back}><Icon name="back" size={22} stroke={2.6} />{t.back}</button>
          {s.step === "who" && s.cat !== "clinic" && people.length > 0 && (
            <button className="btn btn-white big" onClick={() => go({ step: "rate", person: null, rating: 0, picked: [] })}>{t.unknown}</button>
          )}
          {s.step === "reasons" && (
            <button className="btn btn-accent big" onClick={send} disabled={sending}>
              {sending ? t.sending : t.send}
            </button>
          )}
        </footer>
      )}
    </div>
  );
}

function CatButton({ icon, tint, fg, title, desc, onClick }) {
  return (
    <button className="k-cat tap" onClick={onClick}>
      <span className="k-cat-icon" style={{ background: tint, color: fg }}><Icon name={icon} size={34} stroke={1.9} /></span>
      <span className="stack" style={{ gap: 4, flex: 1, minWidth: 0 }}>
        <span className="k-cat-title">{title}</span>
        <span className="k-cat-desc">{desc}</span>
      </span>
      <span className="k-cat-go" style={{ background: tint, color: fg }}><Icon name="chevron" size={24} stroke={2.8} /></span>
    </button>
  );
}

function StepHead({ crumb, title }) {
  return (
    <div className="stack" style={{ gap: 10, alignItems: "flex-start" }}>
      <span className="k-context">{crumb}</span>
      <h1 className="k-h3">{title}</h1>
    </div>
  );
}

function Chip({ on, onClick, children, dot }) {
  return (
    <button className={"chip tap" + (on ? " on" : "")} aria-pressed={on} onClick={onClick}>
      {dot && <span className="dot" style={{ background: dot }} />}
      {children}
    </button>
  );
}

function KioskSkeleton({ label }) {
  return (
    <div className="kiosk" aria-busy="true" aria-label={label}>
      <header className="k-top">
        <div className="row" style={{ gap: 14 }}>
          <span className="sk" style={{ width: 52, height: 52, borderRadius: "50%" }} />
          <span className="sk" style={{ width: 220, height: 24 }} />
        </div>
        <span className="sk" style={{ width: 132, height: 52, borderRadius: 16 }} />
      </header>
      <main className="k-main">
        <div className="k-home">
          <div className="stack" style={{ gap: 30, flex: 1, minWidth: 0 }}>
            <div className="stack" style={{ gap: 14 }}>
              <span className="sk" style={{ width: "80%", height: 52 }} />
              <span className="sk" style={{ width: "55%", height: 52 }} />
              <span className="sk" style={{ width: "45%", height: 22, marginTop: 6 }} />
            </div>
            <div className="stack" style={{ gap: 14 }}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="k-cat sk-card">
                  <span className="sk" style={{ width: 64, height: 64, borderRadius: 20, flex: "none" }} />
                  <span className="stack" style={{ gap: 10, flex: 1 }}>
                    <span className="sk" style={{ width: "40%", height: 24 }} />
                    <span className="sk" style={{ width: "65%", height: 16 }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="k-showcase sk" />
        </div>
      </main>
    </div>
  );
}
