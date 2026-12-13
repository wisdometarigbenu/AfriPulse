import { useState, useEffect } from "react";
import {
  db,
  day,
  stamp,
  Icon,
  Header,
  SourceLink,
  Tag,
  BriefRow,
  Select,
  Empty,
  Section,
  url,
  download,
  byId,
} from "./ui";
import { families, labels, familyOf } from "../core/drivers.mjs";
import {
  runAgents,
  selectEvidence,
  citations,
  goodUrl,
  validDate,
} from "../core/agents.mjs";
import { technicals } from "../core/metrics.mjs";
import type { Brief } from "./types";
import { CompanyMark } from "./company-directory";
function useLocalModel() {
  const [available, set] = useState(false);
  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) return;
    fetch("/api/capabilities")
      .then((r) =>
        r.headers.get("content-type")?.includes("application/json")
          ? r.json()
          : null,
      )
      .then((v) => set(v?.model === true))
      .catch(() => {});
  }, []);
  return available;
}
export function Signals() {
  const [family, setF] = useState("All drivers"),
    [market, setM] = useState("All markets"),
    [exchange, setE] = useState("All exchanges");
  const rows = db.briefs.filter(
    (b) =>
      (family === "All drivers" ||
        b.drivers.some((d) => familyOf(d)?.short === family)) &&
      (market === "All markets" ||
        market === b.country ||
        b.companies.some((id) => byId(id)?.country === market)) &&
      (exchange === "All exchanges" ||
        b.companies.some((id) => byId(id)?.exchange === exchange)),
  );
  return (
    <>
      <Header
        title="Signal desk"
        sub="Trace global and local developments through economic channels to listed companies."
        action={
          <a className="btn primary" href={url("lab")}>
            <Icon n="lab" />
            Analyse an event
          </a>
        }
      />
      <div className="filters">
        <Select
          label="Driver family"
          value={family}
          set={setF}
          items={["All drivers", ...families.map((f) => f.short)]}
        />
        <Select
          label="Market"
          value={market}
          set={setM}
          items={["All markets", ...new Set(db.briefs.map((b) => b.country))]}
        />
        <Select
          label="Company exchange"
          value={exchange}
          set={setE}
          items={[
            "All exchanges",
            ...new Set(db.companies.map((c) => c.exchange)),
          ]}
        />
      </div>
      <section className="panel">
        <Section title={rows.length + " source-linked signals"} />
        {rows.map((b) => (
          <BriefRow key={b.id} b={b} />
        ))}
        {!rows.length && (
          <Empty text="No published event matches this selection. Try another driver or market." />
        )}
      </section>
      <details className="panel prose space">
        <summary>Supported drivers and coverage</summary>
        <div className="drivers">
          {families.map((f) => (
            <div key={f.id}>
              <h3>{f.name}</h3>
              <p>
                {Object.values(f.drivers)
                  .map((a) => a[0])
                  .join(" · ")}
              </p>
            </div>
          ))}
        </div>
        <small>
          Coverage depends on available evidence. Calendar entries can be
          investigated without assigning a company exposure.
        </small>
      </details>
    </>
  );
}
export function BriefPage({ b }: { b: Brief }) {
  const [copied, set] = useState("Copy link");
  const sources = citations(b);
  return (
    <>
      <a href={url("signals")}>Signal desk</a>
      <Header
        title={b.title}
        sub={b.summary}
        action={
          <a className="btn" href={url("soren", "brief-" + b.id)}>
            Ask Soren about this
          </a>
        }
      />
      <div className="pills">
        {b.drivers.map((d) => (
          <Tag key={d}>{labels[d][0]}</Tag>
        ))}
        <span>
          {b.country} · Event {day(b.eventDate)}
        </span>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href);
              set("Link copied");
            } catch {
              set("Copy the address in your browser");
            }
          }}
        >
          {copied}
        </button>
      </div>
      <div className="detail">
        <article className="panel prose">
          <h2>Reported facts</h2>
          <p>{b.fact}</p>
          {sources.map((s) => (
            <SourceLink key={s.url} s={s} />
          ))}
          <h2>Transmission paths</h2>
          {b.paths.map((p) => (
            <section className="callout" key={p.company}>
              <Tag tone="gold">{p.basis}</Tag>
              <h3>{p.channel}</h3>
              <a href={url("company", p.company)}>
                {byId(p.company)?.name} · {byId(p.company)?.exchange}
              </a>
              <p>{p.mechanism}</p>
              <SourceLink s={p.evidence} />
            </section>
          ))}
          {!b.paths.length && (
            <p>
              No issuer filing in this record establishes company-level
              exposure.
            </p>
          )}
          <h2>Evidence-backed takeaway</h2>
          <p>{b.analysis}</p>
          <h2>What remains uncertain</h2>
          <p>{b.uncertainty}</p>
          <h2>What to watch next</h2>
          <p>{b.watch}</p>
        </article>
        <aside className="panel prose">
          <h2>Research record</h2>
          <dl>
            <dt>Event date</dt>
            <dd>{day(b.eventDate)}</dd>
            <dt>Latest development in this brief</dt>
            <dd>{day(b.date)}</dd>
            <dt>Published</dt>
            <dd>{day(b.published)}</dd>
            <dt>Record checked</dt>
            <dd>{stamp(b.reviewedAt)}</dd>
          </dl>
          <a className="btn" href={url("lab", b.id)}>
            <Icon n="lab" />
            Inspect agent trace
          </a>
        </aside>
      </div>
    </>
  );
}
export function Lab({ id }: { id: string }) {
  const first =
    db.briefs.find((b) => b.id === (id || db.edition.featured)) || db.briefs[0];
  const available = useLocalModel(),
    [busy, sb] = useState(false),
    [modelNote, note] = useState("");
  const [text, st] = useState(first.fact),
    [date, sd] = useState(first.eventDate),
    [source, su] = useState(first.source.url),
    [choice, sc] = useState(first.id),
    [result, sr] = useState<ReturnType<typeof runAgents> | null>(() =>
      id
        ? runAgents(
            { text: first.fact, date: first.eventDate, url: first.source.url },
            db,
          )
        : null,
    ),
    [error, se] = useState("");
  function change(i: string) {
    note("");
    sc(i);
    const b = db.briefs.find((x) => x.id === i);
    st(b?.fact || "");
    sd(b?.eventDate || db.edition.reviewed);
    su(b?.source.url || "");
    sr(null);
    se("");
  }
  function dirty() {
    note("");
    sr(null);
    se("");
    sc("custom");
  }
  async function refine() {
    sb(true);
    note("");
    try {
      const r = await fetch("/api/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, date, url: source }),
        signal: AbortSignal.timeout(50000),
      });
      if (!r.ok) throw Error();
      const j = await r.json();
      sr(j);
      note(
        j.modelLimitation ||
          (j.excerpt
            ? "Model-selected excerpt: “" + j.excerpt + "”"
            : "Used the reviewed research record."),
      );
    } catch {
      note("Local model unavailable. The source review remains pending.");
    } finally {
      sb(false);
    }
  }
  return (
    <>
      <Header
        title="Event workbench"
        sub="Structure a source excerpt, identify drivers and inspect the evidence behind each company link."
      />
      <form
        className="panel prose"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            sr(runAgents({ text, date, url: source }, db));
            se("");
          } catch (err) {
            se((err as Error).message);
          }
        }}
      >
        <label>
          Event input
          <select
            disabled={busy}
            value={choice}
            onChange={(e) => change(e.target.value)}
          >
            <option value="custom">New event for review</option>
            {db.briefs.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Event text
          <textarea
            disabled={busy}
            required
            maxLength={7000}
            value={text}
            onChange={(e) => {
              dirty();
              st(e.target.value);
            }}
            rows={4}
          />
        </label>
        <div className="formgrid">
          <label>
            Source URL
            <input
              disabled={busy}
              required
              type="url"
              value={source}
              onChange={(e) => {
                dirty();
                su(e.target.value);
              }}
            />
          </label>
          <label>
            Event date
            <input
              disabled={busy}
              required
              type="date"
              value={date}
              onChange={(e) => {
                dirty();
                sd(e.target.value);
              }}
            />
          </label>
        </div>
        <button className="btn primary">
          <Icon n="signals" />
          Run evidence agents
        </button>
        {available && result && !result.eventId && (
          <button type="button" disabled={busy} onClick={refine}>
            {busy ? "Extracting evidence…" : "Refine draft with local model"}
          </button>
        )}
        {modelNote && <p role="status">{modelNote}</p>}
        {error && <p role="alert">{error}</p>}
      </form>
      {result && (
        <section className="panel prose space" aria-live="polite">
          <div className="spread">
            <h2>Structured signal</h2>
            <Tag tone={result.eventId ? "" : "gold"}>{result.status}</Tag>
          </div>
          <p>
            {result.drivers.map((d) => labels[d][0]).join(" · ") ||
              "Driver unresolved"}
          </p>
          <small>
            {result.version} · Processed {stamp(result.processedAt)}
          </small>
          <ol className="trace">
            {result.steps.map((s) => (
              <li key={s.name}>
                <b>{s.name}</b>
                <p>{s.result}</p>
              </li>
            ))}
          </ol>
          {result.interpretation && (
            <>
              <h3>Takeaway</h3>
              <p>{result.interpretation}</p>
            </>
          )}
          {result.paths.map((p) => (
            <div className="callout" key={p.company}>
              <a href={url("company", p.company)}>
                {p.companyName} · {p.exchange}
              </a>
              <h3>{p.channel}</h3>
              <p>{p.mechanism}</p>
              <SourceLink s={p.evidence} />
            </div>
          ))}
          {result.candidates.map((p) => (
            <div className="callout" key={p.id}>
              <Tag tone="gold">Research lead · unconfirmed</Tag>
              <h3>
                {p.ticker} · {p.exchange} · {p.channel}
              </h3>
              <p>{p.reason}</p>
              <SourceLink s={p.evidence} />
              <a href={url("brief", p.priorBrief)}>Read prior evidence</a>
            </div>
          ))}
          <h3>Limitations</h3>
          <p>{result.limitation}</p>
          <h3>Next evidence to check</h3>
          <p>{result.watch}</p>
          {result.sources.map((s) => (
            <SourceLink key={s.url} s={s} />
          ))}
          <button onClick={() => download("AfriPulse-signal.json", result)}>
            Export signal and audit trace
          </button>
        </section>
      )}
    </>
  );
}
export function Desk() {
  const [q, sq] = useState(""),
    [asked, sa] = useState("");
  const matches = asked ? selectEvidence(asked, db) : [];
  const available = useLocalModel();
  const [selected, rank] = useState<string[] | null>(null),
    [message, note] = useState(""),
    [busy, sb] = useState(false);
  function ask(s: string) {
    sa(s);
    rank(null);
    note("");
  }
  async function model() {
    sb(true);
    note("");
    try {
      const r = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: asked }),
        signal: AbortSignal.timeout(50000),
      });
      if (!r.ok) throw Error();
      const j = await r.json();
      rank(j.passages.map((p: { id: string }) => p.id));
      note(
        j.reason || "Local model selected the following published evidence.",
      );
    } catch {
      note(
        "The local model is unavailable. The original sourced passages remain below.",
      );
    } finally {
      sb(false);
    }
  }
  return (
    <>
      <Header
        title="Research desk"
        sub="Ask a research question and compare cited passages from the evidence collection."
      />
      <form
        className="query"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q.trim());
        }}
      >
        <Icon n="search" />
        <input
          value={q}
          onChange={(e) => sq(e.target.value)}
          placeholder="How do tariffs affect MTN Nigeria?"
          aria-label="Research question"
          maxLength={500}
          required
        />
        <button disabled={busy} className="primary">
          Find evidence
        </button>
      </form>
      <div className="pills">
        {[
          "NGX tariff exposure",
          "Digital payments in Ethiopia",
          "Energy costs",
          "Ghana rates",
        ].map((s) => (
          <button
            key={s}
            disabled={busy}
            onClick={() => {
              sq(s);
              ask(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {asked && (
        <>
          <Section title={"Evidence for “" + asked + "”"} />
          {!matches.length && (
            <Empty text="Insufficient evidence in the published collection." />
          )}
          {available && matches.length > 0 && (
            <button className="btn" onClick={model} disabled={busy}>
              {busy ? "Selecting evidence…" : "Synthesize with local model"}
            </button>
          )}
          {message && <p role="status">{message}</p>}
          {(selected === null
            ? matches
            : selected.flatMap((id) => matches.filter((b) => b.id === id))
          ).map((b) => (
            <article className="panel prose space" key={b.id}>
              <Tag>{b.country}</Tag>
              {!!b.companies.length && (
                <div
                  className="research-issuers"
                  aria-label="Companies connected to this research"
                >
                  {b.companies.map((id) => {
                    const company = byId(id);
                    return company ? (
                      <a
                        className="research-issuer"
                        href={url("company", id)}
                        key={id}
                      >
                        <CompanyMark c={company} />
                        <span>
                          {company.name}
                          <small>
                            {company.ticker} · {company.exchange}
                          </small>
                        </span>
                      </a>
                    ) : null;
                  })}
                </div>
              )}
              <h2>
                <a href={url("brief", b.id)}>{b.title}</a>
              </h2>
              <p>{b.fact}</p>
              <b>Interpretation</b>
              <p>{b.analysis}</p>
              <b>Limitation</b>
              <p>{b.uncertainty}</p>
              <small>
                Event {day(b.eventDate)} · Record checked {stamp(b.reviewedAt)}
              </small>
              {citations(b).map((s) => (
                <SourceLink key={s.url} s={s} />
              ))}
            </article>
          ))}
        </>
      )}
    </>
  );
}
export function Technical() {
  const [csv, set] = useState(""),
    [origin, so] = useState(""),
    [ticker, st] = useState(""),
    [msg, sm] = useState(""),
    [r, sr] = useState<ReturnType<typeof technicals> | null>(null);
  return (
    <>
      <Header
        title="Market indicators"
        sub="Calculate Wilder’s 14-period RSI and relative trading volume from a dated daily series."
      />
      <form
        className="panel prose"
        onChange={() => {
          sr(null);
          sm("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          try {
            if (!goodUrl(origin)) throw Error("Use an HTTPS source URL.");
            const lines = csv.trim().split(/\r?\n/);
            if (lines[0].trim() !== "date,close,volume")
              throw Error("Use the header date,close,volume.");
            const bars = lines.slice(1).map((line) => {
              const f = line.split(",").map((v) => v.trim());
              if (f.length !== 3 || !validDate(f[0]) || f.some((s) => !s))
                throw Error(
                  "Each row requires a valid date, close and volume.",
                );
              return { date: f[0], close: Number(f[1]), volume: Number(f[2]) };
            });
            if (!bars.length) throw Error("Add at least one observation.");
            sr(technicals(bars));
            sm("");
          } catch (err) {
            sr(null);
            sm((err as Error).message);
          }
        }}
      >
        <div className="formgrid">
          <label>
            Security and exchange
            <input
              value={ticker}
              onChange={(e) => st(e.target.value)}
              placeholder="Ticker · Exchange"
              required
            />
          </label>
          <label>
            Source URL
            <input
              value={origin}
              onChange={(e) => so(e.target.value)}
              required
              type="url"
              placeholder="https://…"
            />
          </label>
        </div>
        <label>
          Daily observations (CSV)
          <textarea
            rows={6}
            value={csv}
            onChange={(e) => set(e.target.value)}
            placeholder="date,close,volume"
            required
            maxLength={250000}
          />
        </label>
        <p>
          Use consecutive trading sessions for one instrument, consistent price
          adjustments and the same volume units. The browser cannot verify the
          supplied prices or trading calendar.
        </p>
        <button className="primary">Calculate indicators</button>
        {msg && <p role="alert">{msg}</p>}
      </form>
      {r && (
        <section className="panel prose space">
          <Tag>User-supplied series</Tag>
          <h2>{ticker}</h2>
          <p>
            {r.observations} observations · Through {r.asOf}
          </p>
          <p>
            <b>RSI (14)</b> ·{" "}
            {r.rsi === null
              ? "Unavailable (requires 15 closes with price movement)"
              : r.rsi.toFixed(2)}
          </p>
          <p>
            <b>Relative volume</b> ·{" "}
            {r.relativeVolume === null
              ? "Unavailable (requires 20 prior sessions with positive average volume)"
              : r.relativeVolume.toFixed(2) + "× prior 20-session average"}
          </p>
          <SourceLink
            s={{ title: "User-provided provenance", url: origin, date: r.asOf }}
          />
          <small>
            Volume alone cannot identify institutional buyers. These
            calculations do not establish a trade signal.
          </small>
        </section>
      )}
    </>
  );
}
