// A candidate is a research lead based on a published disclosure. Matching the vocabulary cannot establish causation.
const channelIndex = [
  {
    brief: "nigeria-telecom-tariff-review",
    company: "mtn-nigeria",
    groups: [
      ["tariff", "tariffs", "pricing"],
      ["telecom", "operator", "mobile", "telecommunications"],
      ["nigeria", "nigerian", "ncc", "mtnn"],
    ],
  },
  {
    brief: "nigeria-bank-capital-zenith",
    company: "zenith-bank",
    groups: [
      ["capital", "recapitalisation", "recapitalization"],
      ["bank", "banks", "banking"],
      ["nigeria", "nigerian", "cbn", "zenith"],
    ],
  },
  {
    brief: "energy-costs-across-africa",
    company: "dangote-cement",
    groups: [
      ["energy", "fuel", "diesel", "power", "gas", "oil"],
      ["cost", "costs", "price", "prices", "shortage", "supply"],
      ["global", "world", "international", "nigeria", "nigerian", "dangote"],
    ],
  },
  {
    brief: "south-africa-jobs-grocery-demand",
    company: "shoprite",
    groups: [
      ["employment", "unemployment", "jobs", "labour", "household"],
      ["south africa", "south african", "shoprite"],
    ],
  },
  {
    brief: "ethiopia-mpesa-licence-revenue",
    company: "safaricom",
    groups: [
      ["wallet", "payments", "payment", "m-pesa", "mobile money"],
      ["ethiopia", "ethiopian", "safaricom"],
    ],
  },
];
export function candidatePaths(text, db, asOf) {
  const norm = " " + text.toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, " ") + " ";
  return channelIndex.flatMap((s) => {
    if (!s.groups.every((g) => g.some((t) => norm.includes(" " + t + " "))))
      return [];
    const b = db.briefs.find((b) => b.id === s.brief),
      p = b?.paths.find((p) => p.company === s.company),
      c = db.companies.find((c) => c.id === s.company);
    if (!p || !c || !p.evidence.date || p.evidence.date > asOf) return [];
    return [
      {
        id: b.id + "/" + c.id,
        company: c.id,
        ticker: c.ticker,
        exchange: c.exchange,
        channel: p.channel,
        priorBrief: b.id,
        evidence: p.evidence,
        reason:
          "The company disclosure documents this channel. Verify whether the submitted event changes the exposure.",
        watch: b.watch,
      },
    ];
  });
}
