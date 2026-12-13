import { readFile } from "node:fs/promises";
import http from "node:http";
const id = process.argv[2];
if (!id || !/^[a-z0-9-]+$/.test(id))
  throw Error("Supply the filename without .json.");
const b = JSON.parse(await readFile("content/briefs/" + id + ".json", "utf8"));
const escape = (v) =>
  String(v || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const sections = [
  ["Reported facts", b.fact],
  ["Interpretation", b.analysis],
  ["Limitations", b.uncertainty],
  ["Monitor", b.watch],
  ["Source", b.source?.url],
  ...(b.paths || []).map((p) => [p.channel, p.mechanism]),
];
const page =
  '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>AfriPulse draft</title><main style="max-width:46rem;margin:3rem auto;padding:1rem;font:17px/1.6 system-ui"><small>AfriPulse · Unpublished local preview</small><h1>' +
  escape(b.title) +
  "</h1>" +
  sections
    .map(([h, p]) => "<h2>" + escape(h) + "</h2><p>" + escape(p) + "</p>")
    .join("") +
  "</main></html>";
http
  .createServer((req, res) => {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(page);
  })
  .listen(4175, "127.0.0.1", () =>
    console.log("Local draft preview: http://localhost:4175"),
  );
