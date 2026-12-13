# AfriPulse

AfriPulse connects global and African economic developments to listed companies through original sources, dated research and explicit uncertainty. Its local-first Soren AI agent generates citation-linked answers from published AfriPulse records. The 7 December 2026 edition includes 13 source-linked signals, company research profiles, 52 country GDP histories and dated IPO, election, monetary-policy and earnings records.

## Run the finished app

Extract the ZIP. With Node.js 22.12 or newer, run the following in the extracted project folder:

```sh
node scripts/serve.mjs
```

Open **http://localhost:4173**. The included production build runs without installing packages, downloading a model or supplying credentials. Windows users can double-click **Start-AfriPulse.cmd** and open the displayed address.

## Search the African company directory

Open **Company research** or **Watchlist → Discover companies**. Search by name, trading name, exchange, home market or ticker. Search **Access Bank** to see Nigeria’s listed parent Access Holdings (ACCESSCORP), Access Bank Ghana (GSE:ACCESS) and Access Bank Botswana (BSE:ACCESS). Exchange and coverage filters apply across the entire directory before pagination. Global search uses the same company index.

**Data coverage** shows listing and reviewed-profile counts per exchange. A directory entry identifies an issuer from public records. Financial statements, risk notes and opinions have separate evidence requirements. Blank tickers and missing logos remain visible as such. Cross-listings and distinct share classes can each have a record. Listings may change after the linked source date. A company can be followed even without a reviewed profile. Portfolio entry remains limited to profiles with a known quotation currency.

Snapshots in `content/directory/` include source URLs, dates where available, and a retrieval date. `scripts/refresh-directory.py` refreshes the African Exponent snapshot; consult its script header for dependencies. Supplementary venue snapshots require review and a rebuild. Logos in `content/logos.json` identify their source and local asset. Issuers retain their marks. The app uses initials when a verified asset is unavailable.

## Explore the evidence agents

1. Open **Signal desk** and select **NGX** under **Company exchange**. Open the historical MTN Nigeria tariff brief. The NCC’s decision, MTN’s exchange notice and their distinct dates appear alongside the proposed pricing channel.
2. Choose **Inspect agent trace**. The workbench matches the fact text, event date and canonical source to the evidence register. The intake, classification, company mapping and synthesis steps are visible. Export the structured result as JSON.
3. Use **New event for review** to enter your own text, date and source URL. The on-device multinomial text classifier proposes driver labels. The mapper searches only reviewed disclosure channels with matching terms and information available by the submitted date. An unconfirmed lead links to the earlier disclosure and remains distinct from a verified link. An unmatched event produces no issuer conclusion.
4. Open **Soren** to ask a research question. It retrieves up to three published records and, when Ollama is running with the configured model, generates a concise answer whose factual points link to the retrieved records. Unsupported answers are rejected and Soren falls back to the original source cards. Without a local model, deterministic retrieval remains available. Conversation history is stored only in this browser and can be cleared. It does not generate investment advice or use a hosted model. **Research desk** remains available separately and is unchanged.
5. **Market indicators** accepts a sourced series for one security. Supply ascending daily CSV rows, with header `date,close,volume`. Numerical code computes Wilder RSI(14) and current volume divided by the preceding 20 sessions’ average. Flat or insufficient series are labelled unavailable. The user must verify trading-calendar continuity, consistent price adjustments and units. These inputs do not produce published company opinions.

Driver families cover macroeconomics and monetary policy; politics, law and regulation; demographic, labour and consumer changes; technology, innovation and operations; environment, energy and governance; capital flows, earnings and market activity. A supported driver need not have a published event. Rankings are vocabulary-based suggestions and are not calibrated probabilities.

## Optional local generative agents

Ollama is configured to use the local `qwen3:1.7b` model by default. Install Ollama and run `ollama pull qwen3:1.7b`; then restart `node scripts/serve.mjs`. To use another installed model, set `OLLAMA_MODEL` to its exact name before starting the server. On Windows PowerShell use `$env:OLLAMA_MODEL="your-installed-model"`. On macOS/Linux use `export OLLAMA_MODEL=your-installed-model`. The Soren endpoint sends only the current question and retrieved published evidence to the local model; browser conversation history and holdings are not sent.

The local workbench enables **Refine draft with local model** after the normal pipeline handles a new event. The model can select an exact excerpt, whitelisted driver IDs and candidate disclosure IDs. Every proposed quote must occur in the original user input, and every candidate must pass deterministic checks. Soren generates citation-linked points from retrieved evidence. Citation IDs must match retrieved brief IDs; generated URLs and out-of-scope citations are rejected. Only a local Ollama instance at 127.0.0.1:11434 is contacted. The hosted static build does not send user questions or holdings to a model.

The same agents work from the terminal:

```sh
npm run agents -- ask "Which NGX companies have evidence of tariff exposure?"
npm run agents -- event event.json
```

An event input is an object with `text`, `url` and `date` (YYYY-MM-DD). Outputs identify the agent version, processing time, review time where available, candidate/confirmed paths and citations. Model-adapter regression tests use controlled responses. Running inference requires your installed model.

## Maintain and deploy

Install development dependencies with `npm ci`. Run `npm run dev` for the Vite dev server. Run `npm run build` for content validation, TypeScript checks, tests and a production build. Deploy the resulting `dist/` folder to a static host such as Netlify. Hash-based routes work on refresh and direct links. Keep source files and editorial drafts outside the published directory.

Run `npm test` for content validation, TypeScript checks and the automated Node test suite. See [TESTING.md](./TESTING.md) for the complete validation and manual smoke-test checklist.

Copy `content/brief-template.json` to `content/briefs/unique-id.json` for a new record. Start with `draft: true`. Fill the event and reporting dates, summary, attributed fact, interpretation, uncertainty, next check, and at least one dated source. Choose driver IDs from `core/drivers.mjs`. For an issuer path include its company ID, channel, mechanism, basis and filing source. Include that source in the brief’s citations. Use an empty company list and no paths when exposure is unknown. Preview with `npm run draft -- unique-id`. Independently check the primary documents, record the actual UTC review time in `reviewedAt`, set the publication date, remove the draft flag and rebuild. Add a new dated record for a new opinion or material change. The workbench has no publication capability.

Edit market timetables in `content/calendar.json`. Confirm subscription opening, deadline, listing, election and policy dates with the relevant authorities or issuer sources. Update the edition review date only after reviewing the snapshot. `npm run refresh:macro -- 2025` retrieves the three World Bank series for the six years ending in the selected year. Missing or incomplete provider responses leave the prior snapshot intact. Review changes before publishing.

Company opinions can be added in `content/ratings.json` after qualified review. Each record requires a supported company, dated price, currency, valuation, liquidity, horizon, thesis, counterargument, invalidation condition and sources. The initial release has no verified price-based ratings. Watchlists, private holdings, in-app alerts and read state are stored on the device. Browser data clearing removes those records. Portfolio valuations use manual marks, preserve currencies and exclude fees, dividends and FX effects.

See **SCOPE.md** for the original project modules and their implementation status. **SOURCES.md** lists access methods, update rules and rights considerations.
