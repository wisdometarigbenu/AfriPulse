import { readFile, writeFile, rename } from "node:fs/promises";
const file = "content/economies.json",
  old = JSON.parse(await readFile(file, "utf8")),
  year = Number(process.argv[2] || new Date().getUTCFullYear() - 1);
if (
  !Number.isInteger(year) ||
  year < 2000 ||
  year > new Date().getUTCFullYear()
)
  throw Error("Invalid end year.");
const list = [...old.map((m) => m.iso3), "ERI", "SSD"]
  .filter((x, i, a) => a.indexOf(x) === i)
  .sort()
  .join(";");
const specs = [
  ["NY.GDP.MKTP.KD.ZG", "Real GDP growth", "%"],
  ["FP.CPI.TOTL.ZG", "Consumer price inflation", "%"],
  ["PA.NUS.FCRF", "Official exchange rate", "LCU per US$"],
];
const datasets = await Promise.all(
  specs.map(async ([code]) => {
    const u = new URL(
      "https://api.worldbank.org/v2/country/" + list + "/indicator/" + code,
    );
    u.search = new URLSearchParams({
      format: "json",
      date: year - 5 + ":" + year,
      per_page: "1000",
    });
    const r = await fetch(u, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw Error("Source returned HTTP " + r.status);
    const [meta, rows] = await r.json();
    if (meta.pages !== 1 || !Array.isArray(rows) || !meta.lastupdated)
      throw Error("Incomplete World Bank response.");
    return { meta, rows };
  }),
);
const countries = [
  ...old,
  ...[
    { iso3: "ERI", iso2: "ER", country: "Eritrea", region: "East Africa" },
    { iso3: "SSD", iso2: "SS", country: "South Sudan", region: "East Africa" },
  ].filter((m) => !old.some((x) => x.iso3 === m.iso3)),
];
const next = countries
  .flatMap(({ country, iso2, iso3, region }) => {
    const series = datasets.map(({ meta, rows }, i) => {
      const [code, indicator, unit] = specs[i];
      const series = rows
        .filter(
          (r) =>
            r.countryiso3code === iso3 &&
            r.indicator.id === code &&
            Number.isFinite(r.value),
        )
        .map((r) => ({
          year: Number(r.date),
          value: Number(r.value.toFixed(i === 2 ? 3 : 1)),
        }))
        .sort((a, b) => a.year - b.year);
      const last = series.at(-1);
      return last
        ? {
            ...last,
            indicator,
            unit,
            series,
            source: {
              url:
                "https://data.worldbank.org/indicator/" +
                code +
                "?locations=" +
                iso2,
              title: "World Bank · World Development Indicators",
              date: meta.lastupdated,
            },
          }
        : null;
    });
    return series[0]
      ? [
          {
            country,
            iso2,
            iso3,
            region,
            ...series[0],
            cpi: series[1],
            fx: series[2],
          },
        ]
      : [];
  })
  .sort((a, b) => a.country.localeCompare(b.country));
if (
  next.length < old.length ||
  ["cpi", "fx"].some(
    (k) => next.filter((m) => m[k]).length < old.filter((m) => m[k]).length,
  )
)
  throw Error(
    "Coverage dropped. Retained the previous snapshot for editorial review.",
  );
const tmp = file + "." + process.pid + ".tmp";
await writeFile(tmp, JSON.stringify(next, null, 2) + "\n");
await rename(tmp, file);
console.log(
  "Refreshed " + next.length + " countries. Review changes before rebuilding.",
);
