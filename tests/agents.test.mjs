import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import {
  runAgents,
  validateSelection,
  classify,
  selectEvidence,
} from "../core/agents.mjs";
import { families } from "../core/drivers.mjs";
import { technicals, amounts, currencyTotals } from "../core/metrics.mjs";
import { modelResearch, modelSoren } from "../core/model.mjs";
import { searchSoren, SOREN_ENGINE } from "../core/soren.mjs";
const db = JSON.parse(fs.readFileSync("src/generated.json")),
  b = db.briefs.find((x) => x.id === "nigeria-telecom-tariff-review");
const input = { text: b.fact, date: b.eventDate, url: b.source.url };
test("reviewed event links company and keeps two sources and both timestamps", () => {
  const r = runAgents(input, db);
  assert.equal(r.paths[0].exchange, "NGX");
  assert.equal(r.paths[0].ticker, "MTNN");
  assert(r.sources.length >= 2);
  assert(r.reviewedAt && r.processedAt);
  assert.equal(r.limitation, b.uncertainty);
});
test("unknown or altered facts, dates and sources cannot publish an issuer link", () => {
  for (const d of [
    { text: b.fact + " Buy shares now." },
    { date: "2020-02-02" },
    { url: "https://example.org/notice" },
  ]) {
    const r = runAgents({ ...input, ...d }, db);
    assert.equal(r.status, "Needs review");
    assert.equal(r.paths.length, 0);
    assert.equal(r.interpretation, null);
    assert.equal(r.sources.length, 0);
  }
});
test("invalid sources and dates rejected, unknown text abstains", () => {
  for (const d of [{ url: "javascript:test" }, { date: "2026-02-30" }])
    assert.throws(() => runAgents({ ...input, ...d }, db));
  assert.deepEqual(classify("xyzq"), []);
});
test("classifier matches drivers across every family", () => {
  for (const [word, id] of [
    ["inflation", "inflation"],
    ["tariff", "tariff"],
    ["minimum wage", "wages"],
    ["digital payments", "digital"],
    ["board governance", "governance"],
    ["institutional flows", "flows"],
  ])
    assert(classify(word).some((x) => x.id === id));
  assert.equal(families.length, 6);
});
test("injected ids, duplicate ids and model-generated prose rejected", () => {
  for (const response of [
    { passages: ["missing"] },
    { passages: ["ok", "ok"] },
    { passages: ["ok"], advice: "buy" },
  ])
    assert.throws(() => validateSelection(response, ["ok"]));
  assert.deepEqual(validateSelection({ passages: [] }, ["ok"]), []);
});
test("model cannot add a price, URL or uncited claim to a synthesis", async () => {
  const q = "MTN Nigeria tariffs",
    ids = selectEvidence(q, db).map((v) => v.id);
  const fake = (answer) => async () => ({
    ok: true,
    json: async () => ({ message: { content: JSON.stringify(answer) } }),
  });
  const good = await modelResearch(q, db, {
    model: "test",
    fetch: fake({ passages: [ids[0]] }),
  });
  assert.equal(
    good.passages[0].fact,
    db.briefs.find((b) => b.id === ids[0]).fact,
  );
  const bad = await modelResearch(q, db, {
    model: "test",
    fetch: fake({ passages: ["unknown"] }),
  });
  assert.equal(bad.mode, "abstained");
  assert.equal(bad.passages.length, 0);
});
test("Soren retrieves published records and abstains without evidence", () => {
  const result = searchSoren(
    "What evidence links Nigerian tariffs to listed companies?",
    db,
  );
  assert.equal(result.engine, SOREN_ENGINE);
  assert.equal(result.mode, "local evidence retrieval");
  assert.equal(result.asOf, db.edition.reviewed);
  assert(result.passageIds.includes(b.id));
  assert(result.passageIds.length <= 3);
  assert(
    result.passageIds.every((id) => db.briefs.some((brief) => brief.id === id)),
  );
  assert.deepEqual(searchSoren("zzqv glorp flarm", db).passageIds, []);
  assert.throws(() => searchSoren("  ", db));
  assert.throws(() => searchSoren("x".repeat(501), db));
});
test("Soren AI generates only citation-linked points from retrieved records", async () => {
  const question = "What did the NCC decide about MTN Nigeria tariffs?",
    passageIds = selectEvidence(question, db).map((brief) => brief.id),
    mock = (content) => async () => ({
      ok: true,
      json: async () => ({ message: { content: JSON.stringify(content) } }),
    }),
    answer = await modelSoren(question, db, {
      model: "test",
      fetch: mock({
        points: [
          {
            text: "The NCC said tariff requests would be reviewed individually, with adjustments capped at 50% of existing tariffs.",
            sources: [b.id],
          },
        ],
      }),
    });
  assert.equal(answer.mode, "local AI synthesis");
  assert.equal(answer.points.length, 1);
  assert.deepEqual(answer.points[0].sources, [b.id]);
  assert.deepEqual(answer.passageIds, passageIds);

  const unsupported = await modelSoren(question, db, {
    model: "test",
    fetch: mock({
      points: [{ text: "MTN will double its profits next year.", sources: ["invented"] }],
    }),
  });
  assert.equal(unsupported.mode, "local retrieval");
  assert.deepEqual(unsupported.points, []);
  const unavailable = await modelSoren(question, db);
  assert.equal(unavailable.mode, "local retrieval");
  assert.deepEqual(unavailable.points, []);
  const noEvidence = await modelSoren("zzqv glorp flarm", db, {
    model: "test",
  });
  assert.equal(noEvidence.mode, "abstained");
  assert.deepEqual(noEvidence.passageIds, []);
});
test("RSI, matched periods, volume baseline, sorted inputs and flat markets", () => {
  const rows = Array.from({ length: 21 }, (_, i) => ({
    date: "2026-01-" + String(i + 1).padStart(2, "0"),
    close: i + 1,
    volume: i === 20 ? 30 : 10,
  }));
  assert.equal(technicals(rows).rsi, 100);
  assert.equal(technicals(rows).relativeVolume, 3);
  assert.equal(technicals(rows.slice(0, 14)).rsi, null);
  assert.equal(technicals(rows.map((x) => ({ ...x, close: 2 }))).rsi, null);
  assert.throws(() => technicals(rows.reverse()));
});
test("cross-currency totals and missing prices", () => {
  const h = [
    { currency: "KES", quantity: 10, cost: 8, mark: 10 },
    { currency: "NGN", quantity: 3, cost: 1, mark: null },
  ];
  assert.equal(amounts(h[0]).profit, 20);
  assert.equal(currencyTotals(h).NGN.unpriced, 1);
});
test("new events can surface separate dated NGX research leads without confirming a link", () => {
  const r = runAgents(
    {
      ...input,
      text: "Nigerian telecom operators seek changes to mobile tariffs.",
      date: "2026-12-07",
    },
    db,
  );
  assert.equal(r.paths.length, 0);
  assert(
    r.candidates.some(
      (c) => c.ticker === "MTNN" && c.evidence.url.startsWith("https://"),
    ),
  );
  assert.equal(r.status, "Needs review");
  const past = runAgents(
    {
      ...input,
      text: "Nigerian telecom operators seek changes to mobile tariffs.",
      date: "2020-01-01",
    },
    db,
  );
  assert.equal(past.candidates.length, 0);
});
test("local event model may select an exact excerpt and existing path but cannot invent an issuer", async () => {
  const { modelEvent } = await import("../core/model.mjs");
  const sample = {
    text: "Nigerian mobile operators seek a telecom tariff review.",
    url: "https://example.org/event",
    date: "2026-12-07",
  };
  const initial = runAgents(sample, db),
    ok = {
      excerpt: sample.text,
      drivers: initial.drivers.slice(0, 1),
      paths: initial.candidates.map((p) => p.id),
    };
  const invoke = (o) =>
    modelEvent(sample, db, {
      model: "test",
      fetch: async () => ({
        ok: true,
        json: async () => ({ message: { content: JSON.stringify(o) } }),
      }),
    });
  assert.equal((await invoke(ok)).mode, "constrained local model");
  assert.equal(
    (await invoke({ ...ok, excerpt: "A new tax of 95%" })).mode,
    "abstained",
  );
  assert.equal(
    (await invoke({ ...ok, paths: ["unknown"] })).candidates.length,
    0,
  );
});
