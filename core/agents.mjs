import { candidatePaths } from "./exposures.mjs";
import { labels } from "./drivers.mjs";
const stop = new Set(
  "a an and at as by for from in is it of on or the this to with".split(" "),
);
const tokens = (s) =>
  (
    s
      .toLowerCase()
      .normalize("NFKC")
      .match(/[\p{L}\p{N}]+/gu) || []
  ).filter((t) => !stop.has(t));
const normalize = (s) => s.trim().replace(/\s+/g, " ").normalize("NFC");
const models = new Map(),
  vocab = new Set();
for (const [id, [name, ...training]] of Object.entries(labels)) {
  const words = tokens([name, ...training].join(" ")),
    counts = new Map();
  for (const w of words) {
    vocab.add(w);
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  models.set(id, { counts, total: words.length });
}
export function classify(text) {
  const observed = tokens(text).filter((w) => vocab.has(w));
  if (!observed.length) return [];
  return [...models]
    .map(([id, { counts, total }]) => {
      const overlap = [...new Set(observed.filter((w) => counts.has(w)))];
      const score = observed.reduce(
        (n, w) =>
          n + Math.log(((counts.get(w) || 0) + 1) / (total + vocab.size)),
        0,
      );
      return { id, overlap, score };
    })
    .filter((x) => x.overlap.length)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 3);
}
export function validDate(s) {
  return (
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function goodUrl(s) {
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}
export function citations(b) {
  return [
    ...new Map(
      [b.source, ...(b.extraSources || [])].map((s) => [s.url, s]),
    ).values(),
  ];
}
export const ENGINE = "AfriPulse signal agents 1.1";
export function runAgents(input, db, now = new Date().toISOString()) {
  if (
    typeof input?.text !== "string" ||
    !input.text.trim() ||
    input.text.length > 7000
  )
    throw Error("Enter event text of 1–7,000 characters.");
  if (!validDate(input.date) || !goodUrl(input.url))
    throw Error("Supply a valid event date and HTTPS source URL.");
  const text = normalize(input.text),
    match = db.briefs.find(
      (b) =>
        normalize(b.fact) === text &&
        b.eventDate === input.date &&
        b.source.url === input.url,
    );
  const predictions = classify(text);
  const drivers = match ? match.drivers : predictions.map((p) => p.id);
  const paths = match
    ? (match.paths || [])
        .map((path) => {
          const c = db.companies.find((x) => x.id === path.company);
          if (
            !c ||
            !c.source ||
            !path.evidence?.url ||
            !citations(match).some((s) => s.url === path.evidence.url)
          )
            return null;
          return {
            ...path,
            companyName: c.name,
            ticker: c.ticker,
            exchange: c.exchange,
          };
        })
        .filter(Boolean)
    : [];
  const candidates = match ? [] : candidatePaths(text, db, input.date);
  const steps = [
    {
      name: "Event intake",
      result: match
        ? "Matched text, event date and URL to a published evidence record."
        : "Captured a reader-submitted event. Its origin and wording need editorial verification.",
    },
    {
      name: "Driver classification",
      result: match
        ? "Applied the reviewed driver labels."
        : drivers.length
          ? "Local text classifier proposed driver labels."
          : "Insufficient vocabulary overlap to assign a driver.",
    },
    {
      name: "Exposure mapping",
      result: paths.length
        ? paths.length + " documented company links passed evidence checks."
        : candidates.length
          ? candidates.length +
            " earlier disclosure(s) surfaced for review. A link to this new event is unconfirmed."
          : "No company link passed the evidence checks.",
    },
    {
      name: "Synthesis",
      result: match
        ? "Assembled reported facts, interpretation and limits from the source record."
        : "Withheld company and investment conclusions pending review.",
    },
  ];
  return {
    version: ENGINE,
    processedAt: now,
    eventDate: input.date,
    reviewedAt: match?.reviewedAt || null,
    status: match ? "Source-linked" : "Needs review",
    eventId: match?.id || null,
    drivers,
    matchedTerms: predictions.map((p) => ({ driver: p.id, terms: p.overlap })),
    reported: text,
    candidates,
    sources: match ? citations(match) : [],
    submittedUrl: input.url,
    paths,
    interpretation: match?.analysis || null,
    limitation:
      match?.uncertainty ||
      "The supplied text has not been verified. A proposed category does not establish an issuer exposure or investment outcome.",
    watch:
      match?.watch ||
      "Obtain the original announcement and a company filing which documents the exposure.",
    steps,
  };
}
export function selectEvidence(question, db) {
  const query = tokens(question),
    rows = db.briefs.map((b) => {
      const companyText = db.companies
        .filter((c) => b.companies.includes(c.id))
        .map((c) => c.name + " " + c.ticker + " " + c.exchange)
        .join(" ");
      const head = new Set(
          tokens(
            [
              b.title,
              b.country,
              b.topic,
              companyText,
              ...b.drivers.map((d) => labels[d][0]),
            ].join(" "),
          ),
        ),
        body = new Set(tokens(b.fact + " " + b.analysis));
      const score = query.reduce(
        (n, t) => n + (head.has(t) ? 4 : body.has(t) ? 1 : 0),
        0,
      );
      return { b, score };
    });
  return rows
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.b.date.localeCompare(a.b.date))
    .slice(0, 3)
    .map((x) => x.b);
}
// The optional model may rank approved passages. Its prose, URLs, prices and tickers never enter published output.
export function validateSelection(proposal, eligible) {
  if (
    !proposal ||
    Object.keys(proposal).length !== 1 ||
    !Array.isArray(proposal.passages) ||
    proposal.passages.length > 3 ||
    new Set(proposal.passages).size !== proposal.passages.length ||
    proposal.passages.some((id) => !eligible.includes(id))
  )
    throw Error("Model response failed the evidence gate.");
  return proposal.passages;
}
