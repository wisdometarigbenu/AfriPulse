const venues = { Nairobi: "NSE", Casablanca: "BVC" };
export const marketCode = exchange => venues[exchange] || exchange;
const normalize = text => String(text || "").normalize("NFKD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const listingKey = c => marketCode(c.exchange) + ":" + (c.ticker || "name-" + normalize(c.name));

export function assembleDirectory(profiles, rows, logos) {
  const records = new Map();
  for (const r of rows) {
    const key = listingKey(r);
    const prior = records.get(key);
    const source = { title: r.sourceName, url: r.sourceUrl, date: r.asOf || null };
    const refs = (prior?.listingSources || []).filter(s => s.url !== source.url);
    const aliases = [...new Set([...(prior?.aliases || []), prior?.name, ...(r.aliases || [])].filter(Boolean))];
    records.set(key, {
      id: "listing-" + key, name: r.name || prior?.name || r.ticker, ticker: r.ticker,
      country: r.country, domicile: r.domicile || prior?.domicile || "", exchange: r.exchange,
      exchangeName: r.exchangeName || prior?.exchangeName || r.exchange,
      listingOnly: true, aliases, listingSources: [...refs, source], checked: r.checked || prior?.checked,
      profile: "", sector: r.sector || prior?.sector || "", source, currency: "", risks: [],
      logo: logos[key]?.path, logoSource: logos[key]?.source
    });
  }
  for (const c of profiles) {
    const key = listingKey(c);
    const prior = records.get(key);
    const logo = logos[key] || logos[c.exchange + ":" + c.ticker];
    records.set(key, { ...prior, ...c, listingOnly: false, logo: logo?.path, logoSource: logo?.source,
      aliases: [...new Set([...(prior?.aliases || []), prior?.name, ...(c.aliases || [])].filter(Boolean))] });
  }
  return [...records.values()].sort((a,b) => a.name.localeCompare(b.name) || a.exchange.localeCompare(b.exchange));
}
export function searchDirectory(companies, query, venue = "", reviewed = false) {
  const term = normalize(query), words = term.split(" ").filter(Boolean);
  const results = [];
  for (const c of companies) {
    if ((venue && marketCode(c.exchange) !== venue) || (reviewed && c.listingOnly)) continue;
    const aliases = [c.name,c.ticker,...(c.aliases || [])].map(normalize);
    const corpus = [...aliases,c.exchange,marketCode(c.exchange),c.exchangeName,c.country,c.domicile,c.sector].map(normalize).join(" ");
    if (words.every(w => corpus.includes(w))) results.push({c, rank: term && aliases.includes(term) ? 0 : c.listingOnly ? 2 : 1});
  }
  return results.sort((a,b) => a.rank-b.rank || a.c.name.localeCompare(b.c.name)).map(r=>r.c);
}
