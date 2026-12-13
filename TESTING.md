# AfriPulse testing guide

## Prerequisites

- Node.js 22.12 or newer
- Dependencies installed with `npm ci`
- No API keys or hosted model credentials are required for the test suite

## Automated validation

Run the complete local check:

```sh
npm test
```

This runs:

1. Published-content assembly and validation
2. TypeScript checking
3. Node test suites for agents, company-directory behavior and publishing safeguards
4. The production build when used through `npm run build`

Run `npm run check` to validate source and content without rebuilding the `dist/` directory.

For a production build:

```sh
npm run build
```

Use `npm ci` when dependencies need to be restored exactly from `package-lock.json`.

## Test coverage

The automated suites verify:

- Content, dates, URLs and required fields
- Draft exclusion and publishing validation
- Reviewed-event exact matching
- Rejection of altered or unsupported company evidence
- Driver classification across supported families
- Rejection of model-generated IDs, URLs and uncited claims
- Wilder RSI(14) and relative-volume calculations
- Portfolio currency totals and missing-price handling
- Cross-listed company resolution
- Dated NGX research-lead boundaries
- Optional local-model response validation

## Manual smoke test

Start the packaged app:

```sh
node scripts/serve.mjs
```

Open `http://localhost:4173` and confirm:

1. The market overview loads.
2. The sidebar and hash-based navigation open the main routes.
3. Global search finds a country, brief, company and event.
4. Company research searches and exchange filters return the expected listings.
5. A listing clearly identifies whether it has a reviewed profile.
6. A reviewed brief shows dates, fact, transmission paths, uncertainty and sources.
7. The event workbench identifies an exact reviewed event and rejects altered event text.
8. An unknown event remains in “Needs review” and produces no confirmed issuer path.
9. Soren returns cited published passages, abstains on an unmatched question, and can be opened with a prefilled question from a company or brief.
10. Soren conversation history persists after refresh and its clear action removes it from browser storage.
11. Portfolio holdings, watchlists and read state persist after a page refresh.
12. Clearing browser site data removes locally stored Soren, portfolio and watchlist records.
13. The production build opens directly when served from `dist/`.

Test `npm run dev` separately before publishing changes that affect the Vite development server.

## Local-model test

Soren uses the local Ollama model when installed. Deterministic evidence retrieval remains available if Ollama is offline.

If testing the optional local model:

1. Install and run Ollama locally.
2. Install `qwen3:1.7b`, or configure `OLLAMA_MODEL` to an exact installed model name.
3. Start `node scripts/serve.mjs`.
4. Confirm `/api/capabilities` reports `"model":true` and the selected model name.
5. Ask Soren a question with matching published evidence and verify the configured local model returns citation-linked answer points from retrieved passages.
6. Verify unsupported answers fall back to source cards and unmatched questions abstain.

Only `127.0.0.1:11434` is contacted. The hosted static build must not require or provide model access.

## Data review before release

- Independently verify primary sources for changed briefs and company profiles.
- Update `reviewedAt` only after review is complete.
- Add a dated record for material new opinions or changes.
- Confirm IPO, election, monetary-policy and earnings schedules against the latest authority or issuer records.
- Review generated data after running `npm run build`.
- Do not publish draft briefs or unsupported issuer conclusions.
