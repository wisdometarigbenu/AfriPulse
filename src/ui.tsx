import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import raw from "./generated.json";
import type { Brief, Database, Source, Series } from "./types";
export const db = raw as unknown as Database;
const companiesById = new Map(db.directory.map(c => [c.id, c]));
export const byId = (id: string) => companiesById.get(id);
export const url = (page: string, id = "") =>
  "#/" + page + (id ? "/" + encodeURIComponent(id) : "");
export const day = (s: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(s.length === 10 ? s + "T00:00:00Z" : s));
export const stamp = (s: string) => day(s) + " · " + s.slice(11, 16) + " UTC";
export function route() {
  const [, p = "overview", i = ""] = location.hash.slice(1).split("/");
  try {
    return [p || "overview", decodeURIComponent(i)];
  } catch {
    return ["missing", ""];
  }
}
export function useRoute() {
  const [r, set] = useState(route);
  useEffect(() => {
    const fn = () => {
      set(route());
      scrollTo(0, 0);
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  return r;
}
export function useStored<T>(
  k: string,
  initial: T,
  valid: (x: unknown) => boolean,
) {
  const read = () => {
    try {
      const v = JSON.parse(localStorage.getItem(k) || "null");
      return valid(v) ? (v as T) : initial;
    } catch {
      return initial;
    }
  };
  const [v, sv] = useState<T>(read),
    [error, se] = useState("");
  useEffect(() => {
    const f = (e: StorageEvent) => {
      if (e.key === k || e.key === null) sv(read());
    };
    window.addEventListener("storage", f);
    return () => window.removeEventListener("storage", f);
  }, [k]);
  return [
    v,
    (next: T) => {
      try {
        localStorage.setItem(k, JSON.stringify(next));
        sv(next);
        se("");
        return true;
      } catch {
        se(
          "Your browser could not save this change. Check its storage settings.",
        );
        return false;
      }
    },
    error,
  ] as const;
}
const icons: Record<string, string> = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  markets:
    "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2c5 5 5 15 0 20-5-5-5-15 0-20",
  signals: "M2 14h5l4-10 4 16 4-10h3",
  companies: "M3 21h18M5 20V7l9-4v17M14 10h5v10M8 9h2M8 13h2M8 17h2",
  risks: "m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM12 8v5M12 16h.01",
  calendar: "M3 6h18v15H3zM7 3v6M17 3v6M3 11h18M7 15h2M13 15h3",
  watchlist: "M6 3h12v18l-6-4-6 4z",
  portfolio: "M3 8h18v12H3zM8 8V5h8v3M3 12c6 3 12 3 18 0",
  search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  alerts: "M4 17h16l-2-4v-3a6 6 0 0 0-12 0v3zM10 20q2 3 4 0",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M19 5 5 19",
  brief:
    "M4 4h6c1 0 2 1 2 2 0-1 1-2 2-2h6v15h-6c-1 0-2 1-2 2 0-1-1-2-2-2H4zM12 7v11",
  trend: "m3 16 6-6 4 4 8-9M15 5h6v6",
  link: "m10 13 4-4M9 15l-2 2a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0M15 9l2-2a3 3 0 0 0-4-4l-3 3",
  next: "m9 5 7 7-7 7",
  coverage:
    "M3 5c0-4 18-4 18 0s-18 4-18 0v13c0 4 18 4 18 0V5M3 11c0 4 18 4 18 0",
  desk: "m13 2 2.5 6.5L22 11l-6.5 2.5L13 20l-2.5-6.5L4 11l6.5-2.5z",
  soren: "m13 2 2.5 6.5L22 11l-6.5 2.5L13 20l-2.5-6.5L4 11l6.5-2.5z",
  lab: "M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7 15h10",
  check: "m4 12 5 5L20 6",
  plus: "M12 4v16M4 12h16",
};
export function Icon({ n, size = 18 }: { n: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[n] || icons.brief} />
    </svg>
  );
}
export function Header({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  );
}
export function Section({
  title,
  to,
  action,
}: {
  title: string;
  to?: string;
  action?: string;
}) {
  return (
    <div className="section">
      <h2>{title}</h2>
      {to && <a href={to}>{action || "View all"}</a>}
    </div>
  );
}
export function Tag({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={"tag " + tone}>{children}</span>;
}
export function SourceLink({ s }: { s: Source }) {
  return (
    <a className="source" href={s.url} target="_blank" rel="noreferrer">
      <Icon n="link" size={15} />
      <span>
        {s.title}
        <small>{s.date ? day(s.date) : "Publication date unavailable"}</small>
      </span>
    </a>
  );
}
export function Select({
  label,
  value,
  set,
  items,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  items: string[];
}) {
  const id = useId(),
    root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    selected = Math.max(0, items.indexOf(value)),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(selected);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);
  function choose(index: number) {
    const option = items[index];
    if (option !== undefined) set(option);
    setOpen(false);
    trigger.current?.focus();
  }
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      if (!open) {
        setActive(selected);
        setOpen(true);
      } else {
        setActive((current) => (current + direction + items.length) % items.length);
      }
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setOpen(true);
      setActive(event.key === "Home" ? 0 : items.length - 1);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) choose(active);
      else {
        setActive(selected);
        setOpen(true);
      }
  }
  }
  return (
    <div className="select-control" ref={root}>
      <span className="select-label">{label}</span>
      <button
        type="button"
        className="select-trigger"
        ref={trigger}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? `${id}-option-${active}` : undefined}
        onClick={() => {
          setActive(selected);
          setOpen((current) => !current);
        }}
        onKeyDown={onKeyDown}
      >
        <span>{value}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="select-menu" id={id} role="listbox" aria-label={label}>
          {items.map((item, index) => (
            <button
              type="button"
              role="option"
              tabIndex={-1}
              id={`${id}-option-${index}`}
              aria-selected={item === value}
              className={[
                "select-option",
                item === value ? "selected" : "",
                index === active ? "highlighted" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              key={item}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(index)}
            >
              <span>{item}</span>
              {item === value && <Icon n="check" size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Empty({ text }: { text: string }) {
  return <p className="empty">{text}</p>;
}
export function BriefRow({ b }: { b: Brief }) {
  return (
    <a className="row" href={url("brief", b.id)}>
      <span className={"tile " + (b.country === "Global" ? "gold" : "")}>
        <Icon
          n={
            b.country === "Global"
              ? "markets"
              : b.topic === "Monetary policy"
                ? "trend"
                : "brief"
          }
        />
      </span>
      <div>
        <small>
          <b>{b.country}</b> · {b.topic}
        </small>
        <h3>{b.title}</h3>
        <small>{day(b.date)}</small>
      </div>
      <Icon n="next" size={15} />
    </a>
  );
}
export function flag(iso: string) {
  return [...iso]
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}
export function Spark({ s }: { s: Series }) {
  const a = s.series,
    lo = Math.min(...a.map((x) => x.value)),
    hi = Math.max(...a.map((x) => x.value)),
    pts = a.map((v, i) => [
      3 + (78 * i) / Math.max(1, a.length - 1),
      28 - (23 * (v.value - lo)) / (hi - lo || 1),
    ]);
  return (
    <svg
      className="spark"
      viewBox="0 0 85 33"
      aria-label={"Trend from " + a[0].year + " to " + a.at(-1)?.year}
    >
      <path d={"M" + pts.join(" L") + " L81 32 L3 32Z"} fill="#e6f1e8" />
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke="#408562"
        strokeWidth="2"
      />
    </svg>
  );
}
export function download(name: string, value: unknown) {
  const a = document.createElement("a"),
    o = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    );
  a.href = o;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(o), 1000);
}
