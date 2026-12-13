import { CompanyLink, exchangeCodes } from "./company-directory";
import { searchDirectory, marketCode } from "../core/directory.mjs";
import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  db,
  Header,
  Section,
  BriefRow,
  Icon,
  Empty,
  url,
  useRoute,
  useStored,
  byId,
  day,
} from "./ui";
import {
  Dashboard,
  Calendar,
  Companies,
  Markets,
} from "./coverage";
import { Signals, BriefPage, Lab, Desk, Technical } from "./signals";
import { Soren } from "./soren";
import { Risks, Portfolio, Watch, validHold, isList } from "./workspace";
import type { Holding } from "./types";
import "./style.css";
const groups = [
  [
    "Intelligence",
    [
      ["overview", "Market overview"],
      ["signals", "Signal desk"],
      ["markets", "African markets"],
      ["companies", "Company research"],
      ["risks", "Risk centre"],
      ["calendar", "Event calendar"],
    ],
  ],
  [
    "Workspace",
    [
      ["lab", "Event workbench"],
      ["desk", "Research desk"],
      ["soren", "Soren"],
      ["watchlist", "Watchlist"],
      ["portfolio", "My portfolio"],
      ["alerts", "Research alerts"],
      ["trend", "Market indicators"],
    ],
  ],
] as [string, string[][]][];
function Lookup() {
  const [q, set] = useState("");
  const s = q.trim().toLowerCase(),
    has = (...a: string[]) => a.join(" ").toLowerCase().includes(s);
  const cs = searchDirectory(db.directory, q),
    bs = db.briefs.filter((b) => has(b.title, b.topic, b.country, b.fact)),
    es = db.calendar.filter((e) => has(e.title, e.country, e.type)),
    ms = db.economies.filter((m) => has(m.country, m.region));
  return (
    <>
      <Header title="Search AfriPulse" />
      <div className="query">
        <Icon n="search" />
        <input
          autoFocus
          value={q}
          onChange={(e) => set(e.target.value)}
          aria-label="Search"
          placeholder="Find a market, company, event or signal"
        />
      </div>
      {!!s && (
        <div className="panel">
          {bs.map((b) => (
            <BriefRow b={b} key={b.id} />
          ))}
          {cs.map((c) => (
            <CompanyLink c={c} key={c.id} />
          ))}
          {es.map((e) => (
            <a className="row" href={url("event", e.id)} key={e.id}>
              {e.title} · {e.country}
            </a>
          ))}
          {ms.map((m) => (
            <a className="row" href={url("markets", m.country)} key={m.country}>
              {m.country} · {m.region}
            </a>
          ))}
          {!bs.length && !cs.length && !es.length && !ms.length && (
            <Empty text="No matching records." />
          )}
        </div>
      )}
    </>
  );
}
function Coverage() {
  return (
    <>
      <Header
        title="Data coverage"
        sub={"Editorial edition · " + day(db.edition.reviewed)}
      />
      <div className="panel prose">
        <h2>What the desk covers</h2>
        <p>
          {db.economies.length} country GDP histories,{" "}
          {db.economies.filter((m) => m.cpi).length} inflation histories and{" "}
          {db.economies.filter((m) => m.fx).length} annual average exchange-rate
          series. The current six-year sample ends in 2025. Each observation
          carries its own period and source.
        </p>
        <p>
          {db.directory.length.toLocaleString()} searchable listings across {exchangeCodes.length} exchanges, {db.companies.length} reviewed issuer profiles, {db.briefs.length} published
          research signals and {db.calendar.length} dated market-event records.
          Filings and official releases are linked from each entry.
          Public-calendar statuses reflect the edition review date.
        </p>
        <h2>Company directory coverage</h2>
        <p>Cross-listed companies can appear on several exchanges. Each listing links to its source. Financial research and logo availability vary by issuer.</p>
        <details><summary>Listings and profiles by exchange</summary><div className="scroll"><table>
          <thead><tr><th>Exchange</th><th>Listings</th><th>Reviewed profiles</th></tr></thead>
          <tbody>{exchangeCodes.map(code => {
            const rows = db.directory.filter(c => marketCode(c.exchange) === code);
            return <tr key={code}><td>{code} · {rows[0].country}</td><td>{rows.length}</td><td>{rows.filter(c => !c.listingOnly).length}</td></tr>;
          })}</tbody></table></div></details>
        <h2>Signal provenance</h2>
        <p>
          The event workbench uses a small, local text classifier to suggest
          driver labels for new text. Reviewed events have a source-checked
          mapping. Analyst interpretations and uncertainties are stored
          separately. A company link requires an explicit disclosure. New
          submissions remain private drafts.
        </p>
        <h2>Market prices</h2>
        <p>
          The economic charts show annual history. Portfolio marks and technical
          input data are supplied by the reader. The app has no licensed live
          exchange feed.
        </p>
        <h2>Privacy</h2>
        <p>
          Watchlists, holdings and read state stay in this browser profile.
          Clearing site data removes them. The hosted app runs the evidence
          agents locally.
        </p>
        <small>Geographic outline: Natural Earth via QGIS.</small>
      </div>
    </>
  );
}
function App() {
  const [p, id] = useRoute(),
    [open, so] = useState(false);
  const [watch, sw, we] = useStored<string[]>(
      "afripulse.watch.v1",
      [],
      (v) => isList(v) && v.every((i) => byId(i)),
    ),
    [h, sh, he] = useStored<Holding[]>("afripulse.hold.v1", [], validHold),
    [read, sr, re] = useStored<string[]>("afripulse.read.v1", [], isList);
  const toggle = (i: string) =>
    sw(watch.includes(i) ? watch.filter((x) => x !== i) : [...watch, i]);
  const alerts = db.briefs.filter((b) =>
    b.companies.some((i) => watch.includes(i) || h.some((x) => x.id === i)),
  );
  const parent =
    (
      {
        brief: "signals",
        company: "companies",
        event: "calendar",
        briefs: "signals",
      } as Record<string, string>
    )[p] || p;
  const label =
    groups.flatMap((g) => g[1]).find(([k]) => k === parent)?.[1] ||
    (p === "search" ? "Search" : "Data coverage");
  const b = db.briefs.find((x) => x.id === id),
    c = byId(id),
    e = db.calendar.find((x) => x.id === id);
  useEffect(() => {
    so(false);
    document.title =
      "AfriPulse · " +
      (p === "brief" && b
        ? b.title
        : p === "company" && c
          ? c.name
          : p === "event" && e
            ? e.title
            : label);
  }, [p, id]);
  useEffect(() => {
    function f(e: KeyboardEvent) {
      if (e.key === "Escape") so(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        location.hash = url("search");
      }
    }
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
  const missing = (
    <Empty text="This address does not match a published record." />
  );
  let page;
  switch (p) {
    case "overview":
      page = <Dashboard />;
      break;
    case "signals":
    case "briefs":
      page = <Signals />;
      break;
    case "brief":
      page = b ? <BriefPage key={id} b={b} /> : missing;
      break;
    case "markets":
      page = <Markets key={id} country={id} />;
      break;
    case "company":
    case "companies":
      page =
        p === "company" && !c ? (
          missing
        ) : (
          <Companies
            c={p === "company" ? c : undefined}
            follow={watch}
            toggle={toggle}
          />
        );
      break;
    case "event":
    case "calendar":
      page =
        p === "event" && !e ? (
          missing
        ) : (
          <Calendar entry={p === "event" ? e : undefined} />
        );
      break;
    case "lab":
      page = <Lab key={id} id={id} />;
      break;
    case "desk":
      page = <Desk />;
      break;
    case "soren":
      page = <Soren key={id} id={id} />;
      break;
    case "trend":
      page = <Technical />;
      break;
    case "risks":
      page = (
        <Risks
          key={id}
          ids={watch}
          held={h.map((x) => x.id)}
          initial={id === "portfolio" ? "My portfolio" : "All companies"}
        />
      );
      break;
    case "watchlist":
      page = <Watch ids={watch} toggle={toggle} />;
      break;
    case "portfolio":
      page = <Portfolio h={h} save={sh} />;
      break;
    case "coverage":
      page = <Coverage />;
      break;
    case "search":
      page = <Lookup />;
      break;
    case "alerts":
      page = (
        <>
          <Header
            title="Research alerts"
            sub="Published updates linked to companies you follow or hold."
          />
          <div className="panel">
            {alerts.map((b) => (
              <div className="inlineRow" key={b.id}>
                <BriefRow b={b} />
                <button
                  onClick={() =>
                    sr(
                      read.includes(b.id)
                        ? read.filter((i) => i !== b.id)
                        : [...read, b.id],
                    )
                  }
                >
                  {read.includes(b.id) ? "Mark unread" : "Mark read"}
                </button>
              </div>
            ))}
            {!alerts.length && (
              <Empty text="Follow a company or add a holding to see its research updates." />
            )}
          </div>
        </>
      );
      break;
    default:
      page = missing;
  }
  return (
    <div className="layout">
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip to content
      </a>
      {open && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => so(false)}
        />
      )}
      <aside className={"side " + (open ? "open" : "")}>
        <a className="brand" href={url("overview")}>
          <img src="/mark.svg" alt="" />
          Afri<span>Pulse</span>
        </a>
        <button
          className="close"
          aria-label="Close menu"
          onClick={() => so(false)}
        >
          <Icon n="close" />
        </button>
        <nav>
          {groups.map(([title, items]) => (
            <div key={title}>
              <h2>{title}</h2>
              {items.map(([k, t]) => (
                <a
                  key={k}
                  href={url(k)}
                  onClick={() => so(false)}
                  className={parent === k ? "active" : ""}
                  aria-current={parent === k ? "page" : undefined}
                >
                  <Icon n={k} />
                  {t}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <a className="coverage" href={url("coverage")}>
          <Icon n="coverage" />
          Data coverage
        </a>
      </aside>
      <div className="body">
        <header>
          <button
            className="mobile"
            aria-label="Open navigation"
            aria-expanded={open}
            onClick={() => so(true)}
          >
            <Icon n="menu" />
          </button>
          <div className="crumb">
            <Icon n="overview" size={15} />
            <span>Workspace</span>
            <i>/</i>
            <b>{label}</b>
          </div>
          <a
            className="topsearch"
            href={url("search")}
            aria-label="Search AfriPulse"
          >
            <Icon n="search" size={15} />
            <span>Search AfriPulse</span>
            <kbd>Ctrl K</kbd>
          </a>
          <a
            className="bell"
            aria-label="Open research alerts"
            href={url("alerts")}
          >
            <Icon n="alerts" />
            {alerts.some((b) => !read.includes(b.id)) && <i />}
          </a>
        </header>
        <main id="content" tabIndex={-1}>
          {(we || he || re) && <p role="alert">{we || he || re}</p>}
          {page}
        </main>
        <footer>
          <span>AfriPulse Research</span>
          <a href={url("coverage")}>Sources and coverage</a>
        </footer>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
