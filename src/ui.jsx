// Small shared pieces: icons, avatar, star meter.
export const STAR = "M12 4.1 14.26 9.49 20.08 9.97 15.66 13.79 17 19.48 12 16.45 7 19.48 8.34 13.79 3.92 9.97 9.74 9.49z";

const paths = {
  x: "M6 6l12 12M18 6L6 18",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  chevron: "M9 5l7 7-7 7",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  trash: "M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5",
  search: "M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM16 16l4.5 4.5",
  users: "M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6",
  chat: "M4 5h16v11H8l-4 4zM8 9.5h8M8 12.5h5",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1",
  monitor: "M6 3h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 21h6M12 16v5",
  logout: "M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10",
  upload: "M12 16V5M7 10l5-5 5 5M4 16v3h16v-3",
  download: "M12 4v11M7 10l5 5 5-5M4 19h16",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  eye: "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  person: "M12 4.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0",
  stetho: "M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 9.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
  heart: "M12 20.5s-7.5-4.6-7.5-10.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.5c0 5.8-7.5 10.4-7.5 10.4zM12 10.5v4M10 12.5h4",
  award: "M12 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8.6 13.4 7.2 21l4.8-2.6 4.8 2.6-1.4-7.6",
  building: "M4 21V8l8-4.5L20 8v13M2.5 21h19M9.5 21v-5h5v5M12 8.5v4M10 10.5h4",
};

export function Icon({ name, size = 20, stroke = 2.2, className, style }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d={paths[name]} />
    </svg>
  );
}

export function Star({ size = 16, color = "#EE9B1F" }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d={STAR} />
    </svg>
  );
}

/** Five stars filled to `value` out of 5. */
export function StarMeter({ value, size = 16, gap = 2, on = "#EE9B1F", off = "#CCD8D5" }) {
  const w = size * 5 + gap * 4;
  const row = (color) => (
    <span style={{ display: "flex", gap, width: w }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flex: "none" }}>
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "block", flex: "none", width: w, height: size }}>
      <span style={{ position: "absolute", inset: 0 }}>{row(off)}</span>
      <span style={{ position: "absolute", top: 0, left: 0, height: size, overflow: "hidden", width: (Math.max(0, Math.min(5, value)) / 5) * w }}>{row(on)}</span>
    </span>
  );
}

export const initials = (name) =>
  (name || "").trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "?";

export function Avatar({ person, size = 44, radius = 14, bg = "#E3F1E8", fg = "#015F29" }) {
  if (person?.photoUrl)
    return (
      <img src={person.photoUrl} alt="" loading="lazy" referrerPolicy="no-referrer"
        style={{ flex: "none", display: "block", width: size, height: size, borderRadius: radius, objectFit: "cover", objectPosition: "50% 15%", background: "#CFE8D6" }} />
    );
  return (
    <span aria-hidden="true" style={{ flex: "none", width: size, height: size, borderRadius: radius, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: size * 0.34, background: bg, color: fg }}>
      {initials(person?.uz)}
    </span>
  );
}

export function Logo({ size = 44 }) {
  return (
    <img src="/logo.png" alt="" width={size} height={size}
      style={{ flex: "none", display: "block", width: size, height: size, borderRadius: "50%", objectFit: "cover", background: "#fff", boxShadow: "0 1px 3px rgba(16,49,47,0.18)" }} />
  );
}
