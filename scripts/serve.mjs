import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { modelResearch, modelSoren, modelEvent } from "../core/model.mjs";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const db = JSON.parse(
  await readFile(new URL("../src/generated.json", import.meta.url), "utf8"),
);
const modelName = process.env.OLLAMA_MODEL || "qwen3:1.7b";
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};
let occupied = false;
async function localModelAvailable() {
  try {
    const response = await fetch("http://127.0.0.1:11434/api/tags", {
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return false;
    const data = await response.json();
    return data.models?.some(
      (model) => model.name === modelName || model.model === modelName,
    ) === true;
  } catch {
    return false;
  }
}
http
  .createServer(async (req, res) => {
    const send = (code, body) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(body));
    };
    const u = new URL(req.url, "http://localhost");
    if (u.pathname === "/api/capabilities") {
      const available = await localModelAvailable();
      send(200, {
        model: available,
        modelName: available ? modelName : null,
      });
      return;
    }
    if (["/api/research", "/api/event"].includes(u.pathname)) {
      if (
        req.method !== "POST" ||
        !req.headers["content-type"]?.startsWith("application/json")
      ) {
        send(405, { error: "POST JSON required" });
        return;
      }
      if (
        req.headers.origin &&
        !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.origin)
      ) {
        send(403, { error: "Local origin required" });
        return;
      }
      if (occupied) {
        send(429, { error: "Local model is busy" });
        return;
      }
      occupied = true;
      try {
        let input = "";
        for await (const chunk of req) {
          input += chunk.toString();
          if (input.length > 16000) {
            send(413, { error: "Question too long" });
            return;
          }
        }
        const j = JSON.parse(input);
        const model = (await localModelAvailable()) ? modelName : undefined;
        send(
          200,
          u.pathname === "/api/event"
            ? await modelEvent(j, db, { model })
            : j.agent === "soren"
            ? await modelSoren(j.question, db, { model })
              : await modelResearch(j.question, db, {
                model,
                }),
        );
      } catch {
        send(400, { error: "Invalid request" });
      } finally {
        occupied = false;
      }
      return;
    }
    try {
      const file = path.resolve(
        root,
        "." +
          (u.pathname === "/" ? "/index.html" : decodeURIComponent(u.pathname)),
      );
      if (!file.startsWith(path.resolve(root) + path.sep)) throw Error();
      const b = await readFile(file);
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(b);
    } catch {
      res.writeHead(404);
      res.end("File unavailable");
    }
  })
  .listen(4173, "127.0.0.1", () =>
    console.log(
      "AfriPulse is ready at http://localhost:4173. Stop with Ctrl+C.",
    ),
  );
