import { useState } from "react";
import {
  db,
  day,
  url,
  Header,
  Section,
  Tag,
  SourceLink,
  BriefRow,
  Icon,
  flag,
  Spark,
  Select,
  Empty,
  byId,
} from "./ui";
import type { Economy, Company, EventRow, Series } from "./types";
import { CompanyDirectory, CompanyMark, exchangeCodes } from "./company-directory";
const renderValue = (v: number, unit: string) =>
  new Intl.NumberFormat("en-GB", {
    maximumFractionDigits: unit === "%" ? 1 : 3,
    minimumFractionDigits: unit === "%" ? 1 : 0,
  }).format(v) + (unit === "%" ? "%" : "");
function milestones() {
  return db.calendar
    .flatMap((e) =>
      (e.type === "IPO"
        ? [
            ["Offer opens", e.date],
            ["Subscription close", e.endDate],
            ["Indicative listing", e.listingDate],
          ]
        : [["Event date", e.date]]
      )
        .filter(([, d]) => d && d >= db.edition.reviewed)
        .map(([label, date]) => ({ label, date: date!, e })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}
function DateTile({ date }: { date: string }) {
  return (
    <span className="dateTile">
      <small>{day(date).split(" ")[1]}</small>
      <b>{Number(date.slice(8))}</b>
    </span>
  );
}
export function Dashboard() {
  const b = db.briefs.find((b) => b.id === db.edition.featured)!;
  const today = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
  return (
    <>
      <Header
        title="Market overview"
        sub="Economic signals, company research and events across Africa."
        action={
          <span className="datepill">
            <Icon n="calendar" size={15} />
            Today · {today}
          </span>
        }
      />
      <section className="hero">
        <img
          src="/africa.svg"
          alt="Map of Africa with Lagos, Nairobi and Johannesburg highlighted"
        />
        <div>
          <small>Featured intelligence</small>
          <h2>{b.title}</h2>
          <p>{b.summary}</p>
          <a className="btn light" href={url("brief", b.id)}>
            <Icon n="brief" />
            Read the brief
          </a>
        </div>
      </section>
      <Section
        title="Economic snapshot"
        to={url("markets")}
        action="Explore markets"
      />
      <div className="metrics">
        {["Nigeria", "Kenya", "South Africa", "Ghana"].map((country) => {
          const m = db.economies.find((m) => m.country === country)!;
          return (
            <a className="metric" key={country} href={url("markets", country)}>
              <strong>
                {flag(m.iso2)} <span>{country}</span>
              </strong>
              <div>
                <b>
                  {m.value.toFixed(1)}
                  <em>%</em>
                </b>
                <Spark s={m} />
              </div>
              <small>Real GDP growth · {m.year}</small>
            </a>
          );
        })}
      </div>
      <div className="detail">
        <section className="panel">
          <Section
            title="Latest intelligence"
            to={url("signals")}
            action="Signal desk"
          />
          {db.briefs.slice(0, 4).map((b) => (
            <BriefRow key={b.id} b={b} />
          ))}
        </section>
        <section className="panel">
          <Section
            title="On the calendar"
            to={url("calendar")}
            action="Calendar"
          />
          {milestones()
            .slice(0, 3)
            .map(({ e, date, label }) => (
              <a key={e.id + label} className="row" href={url("event", e.id)}>
                <DateTile date={date} />
                <div>
                  <Tag tone="gold">{e.type}</Tag>
                  <h3>{e.title}</h3>
                  <small>
                    {e.country} · {label}
                  </small>
                </div>
              </a>
            ))}
        </section>
      </div>
    </>
  );
}
export function Markets({ country }: { country: string }) {
  const [q, sq] = useState(""),
    [region, sr] = useState("All regions"),
    [metric, sm] = useState("GDP growth"),
    [compare, sc] = useState("Ghana");
  const m = db.economies.find((x) => x.country === country),
    key = (m: Economy): Series | undefined =>
      metric === "Inflation" ? m.cpi : metric === "Official FX rate" ? m.fx : m;
  const opts = ["GDP growth", "Inflation", "Official FX rate"];
  if (country && !m)
    return (
      <Empty text="This country is outside the current observation set." />
    );
  if (m) {
    const chosen = key(m),
      other = db.economies.find(
        (v) =>
          v.country ===
          (m.country === compare
            ? m.country === "Kenya"
              ? "Ghana"
              : "Kenya"
            : compare),
      )!,
      second = key(other);
    const bs = db.briefs.filter(
      (b) =>
        b.country === country ||
        b.companies.some((id) => byId(id)?.country === country),
    );
    return (
      <>
        <a href={url("markets")}>African markets</a>
        <Header title={country} sub={m.region + " · Country research"} />
        <div className="filters">
          <Select label="Indicator" value={metric} set={sm} items={opts} />
          <Select
            label="Compare with"
            value={other.country}
            set={sc}
            items={db.economies
              .map((x) => x.country)
              .filter((s) => s !== country)}
          />
        </div>
        <section className="panel prose">
          <h2>{chosen?.indicator || metric}</h2>
          <p>
            {metric === "Official FX rate"
              ? "Annual average in each country’s local currency per US dollar. Currency units differ by country."
              : "Annual percentage change."}
          </p>
          <table>
            <thead>
              <tr>
                <th>Period</th>
                <th>{country}</th>
                <th>{other.country}</th>
              </tr>
            </thead>
            <tbody>
              {[
                ...new Set(
                  [...(chosen?.series || []), ...(second?.series || [])].map(
                    (v) => v.year,
                  ),
                ),
              ]
                .sort((a, b) => b - a)
                .map((y) => (
                  <tr key={y}>
                    <td>{y}</td>
                    {[chosen, second].map((s, i) => {
                      const pt = s?.series.find((v) => v.year === y);
                      return (
                        <td key={i}>
                          {pt && s
                            ? renderValue(pt.value, s.unit)
                            : "Unavailable"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
          {[chosen, second].map(
            (s, i) =>
              s && (
                <SourceLink
                  key={i}
                  s={{
                    ...s.source,
                    title: [m, other][i].country + " · " + s.source.title,
                  }}
                />
              ),
          )}
        </section>
        <section className="panel space">
          <Section title="Related research" />
          {bs.map((b) => (
            <BriefRow b={b} key={b.id} />
          ))}
          {!bs.length && (
            <Empty text="Country indicators are available. No company or event brief has been published for this market." />
          )}
        </section>
      </>
    );
  }
  const list = db.economies.filter(
    (m) =>
      m.country.toLowerCase().includes(q.toLowerCase()) &&
      (region === "All regions" || region === m.region),
  );
  return (
    <>
      <Header
        title="African markets"
        sub={
          db.economies.length +
          " countries · Compare annual growth, inflation and exchange-rate histories."
        }
      />
      <div className="filters">
        <label>
          Country
          <input
            value={q}
            onChange={(e) => sq(e.target.value)}
            placeholder="Find a country"
          />
        </label>
        <Select
          label="Region"
          value={region}
          set={sr}
          items={["All regions", ...new Set(db.economies.map((m) => m.region))]}
        />
        <Select label="Indicator" value={metric} set={sm} items={opts} />
      </div>
      <div className="panel scroll">
        <table>
          <thead>
            <tr>
              <th>Country</th>
              <th>Region</th>
              <th>{metric}</th>
              <th>Year</th>
              <th>History</th>
            </tr>
          </thead>
          <tbody>
            {list.map((m) => {
              const s = key(m);
              return (
                <tr key={m.country}>
                  <td>
                    <a href={url("markets", m.country)}>
                      {flag(m.iso2)} {m.country}
                    </a>
                  </td>
                  <td>{m.region}</td>
                  <td>{s ? renderValue(s.value, s.unit) : "Unavailable"}</td>
                  <td>{s?.year}</td>
                  <td>{s && <Spark s={s} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && <Empty text="No matching economies." />}
      </div>
    </>
  );
}
export function Companies({
  c,
  follow,
  toggle,
}: {
  c?: Company;
  follow: string[];
  toggle: (id: string) => void;
}) {
  if (!c) return <>
    <Header title="Company research" sub={db.directory.length.toLocaleString() + " listings across " + exchangeCodes.length + " African exchanges. Search by name, ticker or trading name."} />
    <CompanyDirectory following={follow} toggle={toggle} />
  </>;
  const bs = db.briefs.filter((b) => b.companies.includes(c.id)),
    ratings = db.ratings
      .filter((r) => r.company === c.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <a href={url("companies")}>Company research</a>
      <Header
        title={c.name}
        sub={
          [c.ticker,c.exchangeName || c.exchange,c.country,c.sector].filter(Boolean).join(" · ")
        }
        action={
          <button className="primary" onClick={() => toggle(c.id)}>
            {follow.includes(c.id) ? "Following" : "Follow company"}
          </button>
        }
      />
      <div className="detail">
        <article className="panel prose">
          <div className="directory-identity"><CompanyMark c={c} /><Tag>{c.listingOnly ? "Directory listing" : "Reviewed profile"}</Tag>{c.logo ? <span className="mark-status verified">Verified company mark</span> : <span className="mark-status">Initial mark · no verified asset</span>}</div>
          <h2>{c.listingOnly ? "Listing details" : "Business profile"}</h2>
          {c.profile && <p>{c.profile}</p>}
          {c.listingOnly && <p>The public directory identifies this listing. A financial review is pending.</p>}
          {c.domicile && <p>Country of incorporation · {c.domicile}</p>}
          {!c.ticker && <p>Ticker unavailable in the source directory.</p>}
          {!c.listingOnly && <SourceLink s={c.source} />}
          {c.listingSources?.map(s => <SourceLink key={s.url} s={s} />)}
          {c.checked && <p><small>Listing sources checked {day(c.checked)}. Source dates vary by exchange.</small></p>}
          {c.logoSource && <a href={c.logoSource} target="_blank" rel="noreferrer">Company logo source</a>}
          <p>
            <a className="btn" href={url("soren", "company-" + c.id)}>
              Ask Soren about this company
            </a>
          </p>
          <h2>Research opinion</h2>
          {ratings.length ? (
            ratings.map((r) => (
              <section key={r.date}>
                <Tag>{r.label}</Tag>
                <p>
                  {day(r.date)} · {r.horizon}
                </p>
                <p>{r.thesis}</p>
                <p>{r.counter}</p>
                <p>{r.invalidation}</p>
                <p>
                  {r.valuation} · {r.liquidity}
                </p>
                <p>
                  {r.currency} {r.price} · {day(r.priceDate)}
                </p>
                {r.sources.map((s) => (
                  <SourceLink key={s.url} s={s} />
                ))}
              </section>
            ))
          ) : (
            <>
              <Tag tone="gold">Insufficient evidence to rate</Tag>
              <p>
                A dated price, a valuation and a liquidity review are required
                before publishing a buy, hold or sell assessment.
              </p>
            </>
          )}
          {c.risks.length > 0 && <h2>What to monitor</h2>}
          {c.risks.map((r) => (
            <div className="callout" key={r.title}>
              <h3>{r.title}</h3>
              <p>{r.evidence}</p>
              <p>{r.watch}</p>
              <SourceLink s={r.source} />
            </div>
          ))}
        </article>
        <section className="panel">
          <Section title="Linked signals" />
          {!bs.length && <Empty text="No reviewed signals are linked to this listing yet." />}
          {bs.map((b) => (
            <BriefRow key={b.id} b={b} />
          ))}
        </section>
      </div>
    </>
  );
}
export function Calendar({ entry }: { entry?: EventRow }) {
  const [type, st] = useState("All events"),
    [country, sc] = useState("All markets"),
    [period, sp] = useState("Upcoming and open");
  const types = ["All events", ...new Set(db.calendar.map((e) => e.type))];
  const countries = [
    "All markets",
    ...new Set(db.calendar.map((e) => e.country)),
  ];
  if (entry)
    return (
      <>
        <a href={url("calendar")}>Event calendar</a>
        <Header title={entry.title} sub={entry.country + " · " + entry.type} />
        <article className="panel prose">
          <Tag>{entry.status} at review</Tag>
          <p>{entry.description}</p>
          <dl>
            {[
              [
                entry.type === "IPO"
                  ? "Subscription opens"
                  : entry.type === "Election"
                    ? "Election day"
                    : "Event date",
                entry.date,
              ],
              ["Subscription deadline", entry.endDate],
              ["Listing date", entry.listingDate],
            ]
              .filter(([, v]) => v)
              .map(([l, v]) => (
                <div key={l}>
                  <dt>{l}</dt>
                  <dd>{day(v!)}</dd>
                </div>
              ))}
          </dl>
          <SourceLink s={entry.source} />
          <small>
            Schedule checked {day(db.edition.reviewed)}. Future dates can
            change.
          </small>
        </article>
      </>
    );
  const rows = db.calendar
    .filter(
      (e) =>
        (type === "All events" || e.type === type) &&
        (country === "All markets" || e.country === country) &&
        (period === "All dates" ||
          ((e.listingDate || e.endDate || e.date) >= db.edition.reviewed) ===
            (period === "Upcoming and open")),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <Header
        title="Event calendar"
        sub={
          "IPOs, elections, monetary policy and earnings · Reviewed " +
          day(db.edition.reviewed)
        }
      />
      <div className="filters">
        <div
          className="filter-group event-types"
          role="group"
          aria-label="Event type"
        >
          {types.map((item) => (
            <button
              type="button"
              key={item}
              className={type === item ? "filter-chip active" : "filter-chip"}
              aria-pressed={type === item}
              onClick={() => st(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <Select
          label="Window"
          value={period}
          set={sp}
          items={["Upcoming and open", "Past", "All dates"]}
        />
        <Select
          label="Market"
          value={country}
          set={sc}
          items={countries}
        />
      </div>
      <section className="panel">
        {rows.map((e) => (
          <a className="row" key={e.id} href={url("event", e.id)}>
            <DateTile date={e.date} />
            <div>
              <small>
                {e.country} · {e.type} · {e.date.slice(0, 4)}
              </small>
              <h3>{e.title}</h3>
              <small>
                {e.endDate
                  ? "Subscription closes " + day(e.endDate)
                  : e.type === "Election"
                    ? "Election day " + day(e.date)
                    : e.type === "Monetary policy"
                      ? "Decision date " + day(e.date)
                      : e.type === "Earnings"
                        ? "Published " + day(e.date)
                        : day(e.date)}
              </small>
            </div>
            <Tag>{e.status}</Tag>
          </a>
        ))}
        {!rows.length && (
          <Empty text="No verified calendar items match this selection." />
        )}
      </section>
    </>
  );
}
