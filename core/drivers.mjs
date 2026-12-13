// Labelled phrase examples used to fit the small, local multinomial classifier.
export const families = [
  {
    id: "macro",
    name: "Macroeconomic & monetary",
    short: "Macro & monetary",
    drivers: {
      rates: [
        "Interest rates",
        "policy rate interest rate monetary policy",
        "benchmark rate central bank cuts borrowing costs",
      ],
      inflation: [
        "Inflation",
        "consumer price inflation price index CPI",
        "headline inflation food basket prices accelerate",
      ],
      fx: [
        "Foreign exchange",
        "currency exchange rate naira depreciates FX",
        "foreign exchange translation birr devaluation",
      ],
      gdp: [
        "GDP",
        "gross domestic product GDP growth",
        "economic output contracts quarterly national accounts",
      ],
    },
  },
  {
    id: "policy",
    name: "Policy, legal & political",
    short: "Policy & politics",
    drivers: {
      tax: [
        "Tax law",
        "tax levy VAT corporate tax law",
        "finance act tax rate changes",
      ],
      tariff: [
        "Tariffs",
        "tariff import duties customs tariff",
        "telecom tariff ceiling regulated prices",
      ],
      directive: [
        "Regulatory directives",
        "central bank directive capital requirements",
        "regulator minimum capital recapitalisation circular",
      ],
      election: [
        "Elections",
        "election poll ballot presidential vote",
        "electoral commission general elections timetable",
      ],
    },
  },
  {
    id: "people",
    name: "Demographic, labour & consumer",
    short: "People & consumption",
    drivers: {
      population: [
        "Population",
        "population growth demographics census",
        "urbanisation age distribution migration population",
      ],
      demand: [
        "Consumer demand",
        "consumer shopping household spending retail",
        "shopper behaviour grocery sales basket consumption",
      ],
      wages: [
        "Labour costs",
        "minimum wage labour costs staffing",
        "payroll wages salary increase employment strike",
      ],
    },
  },
  {
    id: "tech",
    name: "Technology, innovation & operations",
    short: "Technology & operations",
    drivers: {
      ai: [
        "AI adoption",
        "artificial intelligence AI adoption automation",
        "machine learning deployment inference workloads",
      ],
      digital: [
        "Digital payments",
        "digital payment mobile money M-PESA",
        "merchant transactions wallet transfers payments fintech",
      ],
      innovation: [
        "Research & development",
        "R&D breakthrough patent commercialisation",
        "research and development innovation product trial",
      ],
      operations: [
        "Operations",
        "operational outage supply disruption capacity",
        "network expansion downtime production capacity",
      ],
    },
  },
  {
    id: "environment",
    name: "Environment, energy & governance",
    short: "Energy & governance",
    drivers: {
      weather: [
        "Weather disruption",
        "flood drought rainfall crop disruption",
        "storm heatwave hydropower weather losses",
      ],
      energy: [
        "Energy & policy",
        "fuel energy oil electricity power costs",
        "energy outlook petroleum subsidy reform gas supply",
      ],
      governance: [
        "Board governance",
        "board appointment resignation governance",
        "audit committee director governance succession",
      ],
    },
  },
  {
    id: "capital",
    name: "Markets, flows & earnings",
    short: "Markets & earnings",
    drivers: {
      flows: [
        "Institutional flows",
        "institutional investor inflows outflows pension funds",
        "foreign portfolio flows net purchases allocations",
      ],
      earnings: [
        "Earnings & surprises",
        "earnings net income profit results",
        "earnings surprise consensus expectation estimate revenue",
      ],
      volume: [
        "Trading volume",
        "trading volume turnover shares traded",
        "relative volume unusually high share volume",
      ],
      rsi: [
        "RSI",
        "relative strength index RSI momentum",
        "Wilder RSI closing price lookback",
      ],
      ipo: [
        "IPOs & listings",
        "initial public offering IPO prospectus",
        "subscription opening listing allotment equity offer",
      ],
    },
  },
];
export const labels = Object.assign({}, ...families.map((f) => f.drivers));
export const familyOf = (id) => families.find((f) => id in f.drivers);
