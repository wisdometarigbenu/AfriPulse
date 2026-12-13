import { assembleDirectory } from "../core/directory.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
import { validDate, goodUrl, citations } from "../core/agents.mjs";
import { labels } from "../core/drivers.mjs";
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const get = (k) => read("content/" + k + ".json");
const unique = (rows, key) =>
  assert.equal(
    new Set(rows.map((x) => x[key])).size,
    rows.length,
    "Duplicate " + key,
  );
const required = (r, keys) =>
  keys.forEach((k) =>
    assert(
      typeof r[k] === "string" && r[k].trim(),
      (r.id || r.title) + " missing " + k,
    ),
  );
const date = (x) => assert(validDate(x), "Invalid calendar date: " + x);
const source = (s) => {
  required(s, ["title", "url"]);
  assert(goodUrl(s.url));
  if (s.date != null) date(s.date);
};
const companies = get("companies"),
  calendar = get("calendar"),
  economies = get("economies"),
  edition = get("edition"),
  ratings = get("ratings");
const briefs = fs
  .readdirSync("content/briefs")
  .filter((p) => p.endsWith(".json"))
  .map((p) => read("content/briefs/" + p))
  .filter((b) => !b.draft)
  .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
[companies, calendar, briefs].forEach((x) => {
  unique(x, "id");
  x.forEach((r) => assert(/^[a-z0-9-]+$/.test(r.id)));
});
for (const c of companies) {
  source(c.source);
  required(c, ["name", "country", "sector", "exchange", "currency"]);
  for (const r of c.risks) {
    source(r.source);
    required(r, ["title", "evidence", "watch"]);
  }
}
for (const b of briefs) {
  required(b, [
    "title",
    "fact",
    "analysis",
    "uncertainty",
    "watch",
    "country",
    "summary",
  ]);
  [b.date, b.eventDate, b.published].forEach(date);
  assert(
    /^\d{4}-\d\d-\d\dT.*Z$/.test(b.reviewedAt) &&
      Number.isFinite(Date.parse(b.reviewedAt)),
  );
  citations(b).forEach(source);
  assert(b.drivers.length && b.drivers.every((x) => x in labels));
  assert.deepEqual(
    [...b.companies].sort(),
    b.paths.map((p) => p.company).sort(),
  );
  for (const p of b.paths) {
    required(p, ["channel", "mechanism", "basis"]);
    assert(companies.some((c) => c.id === p.company));
    assert(citations(b).some((s) => s.url === p.evidence.url));
    assert(
      p.evidence.date == null || p.evidence.date <= b.reviewedAt.slice(0, 10),
    );
  }
}
for (const e of calendar) {
  date(e.date);
  source(e.source);
  [e.endDate, e.listingDate].filter(Boolean).forEach(date);
  assert(!e.endDate || e.date <= e.endDate);
}
unique(economies, "country");
for (const m of economies)
  for (const s of [m, m.cpi, m.fx].filter(Boolean)) {
    source(s.source);
    unique(s.series, "year");
    assert(
      s.series.length &&
        s.series.every(
          (p) => Number.isInteger(p.year) && Number.isFinite(p.value),
        ),
    );
    assert.equal(s.series.at(-1).value, s.value);
  }
for (const r of ratings) {
  assert(companies.some((c) => c.id === r.company));
  date(r.date);
  date(r.priceDate);
  assert(
    [
      "Buy candidate",
      "Strong watch",
      "Hold / thesis intact",
      "Caution",
      "Reassess / sell candidate",
      "Avoid",
    ].includes(r.label),
  );
  required(r, [
    "valuation",
    "liquidity",
    "horizon",
    "thesis",
    "counter",
    "invalidation",
    "currency",
  ]);
  assert(r.price > 0 && r.sources.length);
  r.sources.forEach(source);
}
assert(briefs.some((b) => b.id === edition.featured));
date(edition.reviewed);
const observations = fs.readdirSync("content/directory").filter(p => p.endsWith(".json")).sort()
  .flatMap(p => read("content/directory/" + p));
for (const r of observations) {
  required(r, ["country", "exchange", "sourceUrl", "sourceName"]);
  assert(r.name || r.ticker);
  assert(goodUrl(r.sourceUrl));
  if (r.asOf) date(r.asOf);
  if (r.checked) date(r.checked);
}
const logos = get("logos");
for (const logo of Object.values(logos)) {
  assert(logo.path.startsWith("/logos/") && fs.existsSync("public" + logo.path));
  assert(goodUrl(logo.source));
}
const directory = assembleDirectory(companies, observations, logos);
unique(directory, "id");
fs.mkdirSync("src", { recursive: true });
fs.writeFileSync(
  "src/generated.json",
  JSON.stringify({ briefs, companies, directory, calendar, economies, edition, ratings }),
);
console.log(
  "Valid: " +
    briefs.length +
    " signals, " +
    companies.length +
    " issuers, " +
    economies.length +
    " economies, " +
    calendar.length +
    " events.",
);
