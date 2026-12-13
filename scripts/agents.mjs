import fs from "node:fs/promises";
import { modelResearch, modelEvent } from "../core/model.mjs";
const db = JSON.parse(await fs.readFile("src/generated.json", "utf8"));
const [mode, ...args] = process.argv.slice(2);
let output;
if (mode === "event" && args.length === 1) {
  output = await modelEvent(
    JSON.parse(await fs.readFile(args[0], "utf8")),
    db,
    { model: process.env.OLLAMA_MODEL },
  );
} else if (mode === "ask" && args.length) {
  output = await modelResearch(args.join(" "), db, {
    model: process.env.OLLAMA_MODEL,
  });
} else
  throw Error(
    'Use npm run agents -- event event.json or npm run agents -- ask "research question"',
  );
console.log(JSON.stringify(output, null, 2));
