import { useState } from "react";
import {
  db,
  Header,
  Section,
  BriefRow,
  Empty,
  Select,
  url,
  byId,
  Tag,
  SourceLink,
  day,
} from "./ui";
import { CompanyLink, CompanyDirectory } from "./company-directory";
import { amounts, currencyTotals } from "../core/metrics.mjs";
import { validDate } from "../core/agents.mjs";
import type { Holding } from "./types";
const money = (v: number, c: string) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: c,
    currencyDisplay: "code",
    maximumFractionDigits: 2,
  }).format(v);
export const isList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");
export const validHold = (v: unknown): v is Holding[] =>
  Array.isArray(v) &&
  new Set(v.map((h) => h?.id)).size === v.length &&
  v.every(
    (h) =>
      h &&
      byId(h.id)?.currency === h.currency &&
      Number.isFinite(h.quantity) &&
      h.quantity > 0 &&
      [h.mark, h.cost].every(
        (x) => x === null || (Number.isFinite(x) && x >= 0),
      ) &&
      validDate(h.date),
  );
export function Watch({
  ids,
  toggle,
}: {
  ids: string[];
  toggle: (id: string) => void;
}) {
  return (
    <>
      <Header
        title="Watchlist"
        sub="Companies you follow and their latest research, saved on this device."
      />
      <div className="detail">
        <section className="panel">
          <Section title="Following" />
          {db.directory
            .filter((c) => ids.includes(c.id))
            .map((c) => (
              <div className="inlineRow" key={c.id}>
                <CompanyLink c={c} />
                <button onClick={() => toggle(c.id)}>Unfollow</button>
              </div>
            ))}
          {!ids.length && (
            <Empty text="Follow your first company to see its research here." />
          )}
        </section>
        <section className="panel">
          <Section title="Discover companies" />
          <CompanyDirectory following={ids} toggle={toggle} discovery />
        </section>
      </div>
      <section className="panel space">
        <Section title="Watchlist research" />
        {db.briefs
          .filter((b) => b.companies.some((c) => ids.includes(c)))
          .map((b) => (
            <BriefRow key={b.id} b={b} />
          ))}
        {!db.briefs.some(b => b.companies.some(id => ids.includes(id))) && (
          <Empty text="No reviewed signals are linked to your followed companies yet." />
        )}
      </section>
    </>
  );
}
export function Risks({
  ids,
  held,
  initial,
}: {
  ids: string[];
  held: string[];
  initial: string;
}) {
  const [scope, ss] = useState(initial),
    [country, sc] = useState("All markets");
  const cs = db.companies.filter(
    (c) =>
      (scope === "All companies" ||
        (scope === "Watchlist" ? ids : held).includes(c.id)) &&
      (country === "All markets" || c.country === country),
  );
  return (
    <>
      <Header
        title="Risk centre"
        sub="Company disclosures, evidence limits and the next development to monitor."
      />
      <div className="filters">
        <Select
          label="Coverage"
          value={scope}
          set={ss}
          items={["All companies", "Watchlist", "My portfolio"]}
        />
        <Select
          label="Market"
          value={country}
          set={sc}
          items={[
            "All markets",
            ...new Set(db.companies.map((c) => c.country)),
          ]}
        />
      </div>
      <div className="cards">
        {cs.flatMap((c) =>
          c.risks.map((r) => (
            <article key={c.id + r.title} className="panel prose">
              <Tag>
                {c.country} · {c.ticker}
              </Tag>
              <h2>{r.title}</h2>
              <p>{r.evidence}</p>
              <div className="callout">
                <b>What to monitor</b>
                <p>{r.watch}</p>
              </div>
              <SourceLink s={r.source} />
              <a href={url("company", c.id)}>{c.name} research</a>
            </article>
          )),
        )}
      </div>
      {!cs.some(c => c.risks.length) && (
        <Empty text="No reviewed risk disclosures match this selection." />
      )}
    </>
  );
}
export function Portfolio({
  h,
  save,
}: {
  h: Holding[];
  save: (v: Holding[]) => boolean;
}) {
  const [edit, se] = useState<string | null>(null),
    [remove, sr] = useState(""),
    [shock, ss] = useState(-10);
  const total = currencyTotals(h);
  return (
    <>
      <Header
        title="My portfolio"
        sub="Holdings, research exposures and hypothetical price scenarios stay in this browser."
        action={
          <button
            className="primary"
            disabled={h.length >= db.companies.length}
            onClick={() => se("new")}
          >
            Add holding
          </button>
        }
      />
      {edit !== null && (
        <HoldingForm
          key={edit}
          row={h.find((v) => v.id === edit)}
          ids={db.companies
            .filter((c) => c.id === edit || !h.some((x) => x.id === c.id))
            .map((c) => c.id)}
          close={() => se(null)}
          save={(v) => save([...h.filter((x) => x.id !== v.id), v])}
        />
      )}
      <section className="panel">
        <Section title="Holdings" />
        {h.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Company",
                    "Shares",
                    "Marked value",
                    "Unrealised gain/loss",
                    "Observation",
                    "Manage",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {h.map((row) => {
                  const v = amounts(row);
                  return (
                    <tr key={row.id}>
                      <td>
                        <a href={url("company", row.id)}>
                          {byId(row.id)?.name}
                        </a>
                      </td>
                      <td>{row.quantity}</td>
                      <td>
                        {v.value === null
                          ? "Unpriced"
                          : money(v.value, row.currency)}
                      </td>
                      <td>
                        {v.profit === null
                          ? "Unavailable"
                          : money(v.profit, row.currency)}
                      </td>
                      <td>{row.mark === null ? "—" : day(row.date)}</td>
                      <td>
                        <button onClick={() => se(row.id)}>Edit</button>{" "}
                        <button onClick={() => sr(row.id)}>Remove</button>
                        {remove === row.id && (
                          <div>
                            <button
                              onClick={() => {
                                if (save(h.filter((v) => v.id !== row.id))) {
                                  sr("");
                                  se(null);
                                }
                              }}
                            >
                              Confirm removal
                            </button>
                            <button onClick={() => sr("")}>Cancel</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="Add shares in a covered company to see the risks and events tied to that holding. Prices are optional." />
        )}
      </section>
      {!!h.length && (
        <>
          <Section title="Value by currency" />
          <div className="cards">
            {Object.entries(total).map(([key, t]) => (
              <div className="panel prose" key={key}>
                <Tag>{key}</Tag>
                <h2>{money(t.value, key)}</h2>
                <p>
                  {money(t.profit, key)} unrealised for positions with cost and
                  mark. {t.unpriced} unpriced · {t.noBasis} without a complete
                  cost/price pair.
                </p>
              </div>
            ))}
          </div>
          <section className="panel prose space">
            <h2>Price shock scenario</h2>
            <label>
              Hypothetical price move · {shock}%
              <input
                type="range"
                min="-50"
                max="50"
                value={shock}
                onChange={(e) => ss(Number(e.target.value))}
              />
            </label>
            {Object.entries(total).map(([k, t]) => (
              <p key={k}>
                {money((t.value * shock) / 100, k)} change · {t.unpriced}{" "}
                unpriced positions excluded
              </p>
            ))}
            <small>
              Applies the same change to manually priced holdings, by currency.
              Fees, dividends and FX movements are excluded.
            </small>
          </section>
          <section className="panel space">
            <Section
              title="Developments affecting holdings"
              to={url("risks", "portfolio")}
              action="Portfolio risks"
            />
            {db.briefs
              .filter((b) =>
                b.companies.some((id) => h.some((v) => v.id === id)),
              )
              .map((b) => (
                <BriefRow b={b} key={b.id} />
              ))}
          </section>
        </>
      )}
    </>
  );
}
function HoldingForm({
  row,
  ids,
  save,
  close,
}: {
  row?: Holding;
  ids: string[];
  save: (v: Holding) => boolean;
  close: () => void;
}) {
  const [id, set] = useState(row?.id || ids[0]),
    [err, se] = useState("");
  const c = byId(id)!,
    today = new Date().toISOString().slice(0, 10);
  return (
    <form
      className="panel prose bottom"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          num = (k: string) =>
            String(f.get(k)).trim() === "" ? null : Number(f.get(k)),
          h = {
            id,
            quantity: Number(f.get("quantity")),
            cost: num("cost"),
            mark: num("mark"),
            currency: c.currency,
            date: String(f.get("date")),
          };
        if (!validHold([h]) || h.date > today) {
          se("Check the quantity, values and date.");
          return;
        }
        if (save(h)) close();
      }}
    >
      <h2>{row ? "Edit holding" : "Add holding"}</h2>
      <div className="formgrid">
        <label>
          Company
          <select
            value={id}
            disabled={!!row}
            onChange={(e) => set(e.target.value)}
          >
            {ids.map((i) => (
              <option value={i} key={i}>
                {byId(i)?.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Shares
          <input
            type="number"
            step="any"
            min=".000001"
            name="quantity"
            required
            defaultValue={row?.quantity}
          />
        </label>
        <label>
          Average cost per share ({c.currency})
          <input
            type="number"
            min="0"
            step="any"
            name="cost"
            defaultValue={row?.cost ?? ""}
          />
        </label>
        <label>
          Observed price ({c.currency})
          <input
            type="number"
            min="0"
            step="any"
            name="mark"
            defaultValue={row?.mark ?? ""}
          />
        </label>
        <label>
          Observation date
          <input
            type="date"
            name="date"
            defaultValue={row?.date || today}
            max={today}
            required
          />
        </label>
      </div>
      {err && <p role="alert">{err}</p>}
      <button className="primary">Save holding</button>{" "}
      <button type="button" onClick={close}>
        Cancel
      </button>
    </form>
  );
}
