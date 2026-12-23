import { useState } from "react";
import { Drawer } from "vaul";
import { Icon } from "./ui.jsx";

/**
 * Phone direction filter: a button that opens a bottom sheet (vaul drawer).
 * Swipe down, tap outside or pick an option to close it.
 * options: [{ id, label, color, count }]; id "" = all directions.
 */
export default function DirPicker({ value, options, title, onChange }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.id === value) || options[0];

  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger asChild>
        <button className="k-dir-select tap" aria-label={title + ": " + current.label}>
          <span className="k-dir-dot" style={dot(current)} aria-hidden="true" />
          <span className="k-dir-text">{current.label}</span>
          <span className="k-dir-count num">{current.count}</span>
          <Icon name="chevron" size={20} stroke={2.6} className="k-dir-chev" />
        </button>
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="k-sheet-overlay" />
        <Drawer.Content className="k-sheet" aria-describedby={undefined}>
          <div className="k-sheet-handle" aria-hidden="true" />
          <Drawer.Title className="k-sheet-title">{title}</Drawer.Title>
          <div className="k-sheet-list" role="listbox" aria-label={title}>
            {options.map((o) => {
              const on = o.id === value;
              return (
                <button key={o.id || "all"} role="option" aria-selected={on} className={"k-sheet-opt tap" + (on ? " on" : "")}
                  onClick={() => { onChange(o.id); setOpen(false); }}>
                  <span className="k-dir-dot" style={dot(o)} aria-hidden="true" />
                  <span className="k-sheet-label">{o.label}</span>
                  <span className="k-sheet-count num">{o.count}</span>
                  <span className="k-sheet-check" aria-hidden="true">{on && <Icon name="check" size={18} stroke={3} />}</span>
                </button>
              );
            })}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

const dot = (o) => (o.id ? { background: o.color, borderColor: "transparent" } : { background: "transparent", borderColor: "#9AB0AC" });
