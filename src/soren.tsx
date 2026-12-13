import { useEffect, useState } from "react";
import {
  db,
  Header,
  Empty,
  SourceLink,
  Tag,
  url,
  stamp,
} from "./ui";
import { citations } from "../core/agents.mjs";
import { searchSoren } from "../core/soren.mjs";
import type { Brief } from "./types";

const storageKey = "afripulse.soren.v1";
const maxHistory = 20;
type SorenTurn = {
  id: string;
  question: string;
  passageIds: string[];
  asOf: string;
  createdAt: string;
  mode: "local evidence retrieval" | "constrained local model" | "local AI answer";
  points?: { text: string; sources: string[] }[];
};
type ModelResult = {
  mode: string;
  passageIds: string[];
  points: { text: string; sources: string[] }[];
  reason?: string;
};

function isStoredPoint(
  value: unknown,
  passageIds: string[],
): value is { text: string; sources: string[] } {
  if (!value || typeof value !== "object") return false;
  const point = value as Record<string, unknown>;
  return (
    typeof point.text === "string" &&
    point.text.length <= 500 &&
    Array.isArray(point.sources) &&
    point.sources.length > 0 &&
    point.sources.every(
      (source: unknown) =>
        typeof source === "string" && passageIds.includes(source),
    )
  );
}

function isSorenTurn(value: unknown): value is SorenTurn {
  if (!value || typeof value !== "object") return false;
  const turn = value as Record<string, unknown>;
  const passageIds = turn.passageIds;
  if (
    !Array.isArray(passageIds) ||
    passageIds.length > 3 ||
    !passageIds.every(
      (id: unknown) =>
        typeof id === "string" && db.briefs.some((brief) => brief.id === id),
    )
  )
    return false;
  const points = turn.points;
  if (
    points !== undefined &&
    (!Array.isArray(points) ||
      points.length > 4 ||
      !points.every(
        (point: unknown) => isStoredPoint(point, passageIds),
      ))
  )
    return false;
  return (
    typeof turn.id === "string" &&
    turn.id.length > 0 &&
    typeof turn.question === "string" &&
    turn.question.trim().length > 0 &&
    turn.question.length <= 500 &&
    typeof turn.asOf === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(turn.asOf) &&
    typeof turn.createdAt === "string" &&
    Number.isFinite(Date.parse(turn.createdAt)) &&
    (turn.mode === "local evidence retrieval" ||
      turn.mode === "constrained local model" ||
      turn.mode === "local AI answer") &&
    (points === undefined ||
      points.every((point: unknown) => isStoredPoint(point, passageIds)))
  );
}

function readHistory(): SorenTurn[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(stored) &&
      stored.length <= maxHistory &&
      stored.every(isSorenTurn)
      ? stored
      : [];
  } catch {
    return [];
  }
}

function isModelResult(value: unknown): value is ModelResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.mode === "string" &&
    Array.isArray(result.passageIds) &&
    result.passageIds.every((id) => typeof id === "string") &&
    Array.isArray(result.points) &&
    result.points.every(
      (point) =>
        !!point &&
        typeof point === "object" &&
        typeof (point as Record<string, unknown>).text === "string" &&
        Array.isArray((point as Record<string, unknown>).sources),
    ) &&
    (result.reason === undefined || typeof result.reason === "string")
  );
}

function contextPrompt(id: string) {
  if (id.startsWith("brief-")) {
    const brief = db.briefs.find((item) => item.id === id.slice(6));
    if (brief) return `What does the published evidence say about ${brief.title}?`;
  }
  if (id.startsWith("company-")) {
    const company = db.directory.find((item) => item.id === id.slice(8));
    if (company)
      return `What published evidence is available about ${company.name} (${company.ticker})?`;
  }
  return "";
}

export function Soren({ id = "" }: { id?: string }) {
  const [question, setQuestion] = useState(() => contextPrompt(id));
  const [history, setHistory] = useState(readHistory);
  const [storageError, setStorageError] = useState("");
  const [modelState, setModelState] = useState<
    "checking" | "ready" | "not-configured" | "unavailable"
  >("checking");
  const [refiningId, setRefiningId] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(history));
      setStorageError("");
    } catch {
      setStorageError("Soren could not save this history in browser storage.");
    }
  }, [history]);

  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) {
      setModelState("unavailable");
      return;
    }
    fetch("/api/capabilities")
      .then((response) => {
        if (!response.ok) throw Error("Local capability check failed.");
        return response.json();
      })
      .then((result: { model?: unknown }) =>
        setModelState(result.model === true ? "ready" : "not-configured"),
      )
      .catch(() => setModelState("unavailable"));
  }, []);

  function ask(value: string) {
    const submitted = value.trim();
    if (!submitted || submitted.length > 500) return;
    const result = searchSoren(submitted, db);
    const turn: SorenTurn = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      question: submitted,
      passageIds: result.passageIds,
      asOf: result.asOf,
      createdAt: new Date().toISOString(),
      mode: "local evidence retrieval",
    };
    setHistory((previous) => [...previous, turn].slice(-maxHistory));
    setQuestion("");
    setStatus("");
    if (modelState === "ready" && turn.passageIds.length) void generate(turn);
  }

  async function generate(turn: SorenTurn) {
    setRefiningId(turn.id);
    setStatus("Soren is generating an answer from the retrieved evidence.");
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent: "soren", question: turn.question }),
        signal: AbortSignal.timeout(130000),
      });
      if (!response.ok) throw Error("The local research service returned an error.");
      const value: unknown = await response.json();
      if (!isModelResult(value))
        throw Error("Soren received an invalid response from the local model.");
      const ids = value.passageIds;
      if (
        ids.length > 3 ||
        new Set(ids).size !== ids.length ||
        ids.some((passageId) => !turn.passageIds.includes(passageId))
      )
        throw Error("Soren received evidence outside the retrieved results.");
      if (
        value.points.some(
          (point) =>
            point.text.length > 500 ||
            point.sources.length === 0 ||
            point.sources.some((source) => !ids.includes(source)),
        )
      )
        throw Error("Soren received an answer without valid AfriPulse citations.");
      if (value.mode !== "local AI synthesis" || !value.points.length) {
        setStatus(
          value.reason ||
            "The local model could not generate a supported answer. The retrieved evidence is unchanged.",
        );
        return;
      }
      setHistory((previous) =>
        previous.map((item) =>
          item.id === turn.id
            ? {
                ...item,
                passageIds: ids,
                mode: "local AI answer",
                points: value.points,
              }
            : item,
        ),
      );
      setStatus("Soren generated an answer with citations to AfriPulse research.");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "The local research service is unavailable. Existing evidence is unchanged.",
      );
    } finally {
      setRefiningId("");
    }
  }

  const suggestions = [
    "What evidence links Nigerian tariffs to listed companies?",
    "What do the published signals say about energy costs?",
    "Which reviewed records discuss digital payments in Ethiopia?",
  ];

  return (
    <>
      <Header
        title="Soren"
        sub="An AI research agent using AfriPulse's existing local evidence pipeline."
        action={
          history.length ? (
            <button onClick={() => setHistory([])}>Clear local history</button>
          ) : undefined
        }
      />
      <section className="panel prose soren-intro">
        <Tag tone="gold">Evidence-first AI agent</Tag>
        <p>
        Soren retrieves up to three relevant published records, then uses the
        configured local Ollama model to generate a cited answer. It does not
        access live prices, publish research or give investment
        recommendations. History is saved in this browser, and each question
        is searched independently.
        </p>
        <small>
          Evidence edition: {db.edition.reviewed} ·{" "}
          {modelState === "ready"
            ? "Local AI agent active · Ollama"
            : modelState === "checking"
              ? "Checking local AI agent"
              : modelState === "not-configured"
                ? "Local AI model not configured; evidence search remains available"
                : "Local AI agent unavailable here; evidence search remains available"}
        </small>
      </section>

      <form
        className="query soren-query"
        onSubmit={(event) => {
          event.preventDefault();
          ask(question);
        }}
      >
        <label className="soren-question-label" htmlFor="soren-question">
          Ask Soren
        </label>
        <input
          id="soren-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about an African market, company or signal"
          maxLength={500}
          required
        />
        <button className="primary" disabled={!!refiningId}>
          {refiningId ? "Soren is researching…" : "Ask Soren"}
        </button>
      </form>

      {!history.length && (
        <div className="pills soren-suggestions" aria-label="Suggested questions">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={!!refiningId}
              onClick={() => ask(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {storageError && <p role="alert">{storageError}</p>}
      {status && <p className="soren-status" role="status">{status}</p>}
      <div className="soren-thread" aria-live="polite">
        {history.map((turn) => {
          const passages = turn.passageIds.flatMap((passageId) => {
            const brief = db.briefs.find((item) => item.id === passageId);
            return brief ? [brief] : [];
          });
          return (
            <section className="soren-turn" key={turn.id}>
              <div className="soren-user">
                <small>{stamp(turn.createdAt)}</small>
                <h2>{turn.question}</h2>
              </div>
              <div className="soren-answer">
                <div className="soren-answer-heading">
                  <Tag>
                    {turn.mode === "local AI answer"
                      ? "Soren AI · local model"
                      : "Local evidence retrieval"}
                  </Tag>
                  <small>Evidence edition · {turn.asOf}</small>
                </div>
                {turn.points?.length ? (
                  <article className="panel prose soren-evidence">
                    <h3>Soren's answer</h3>
                    <ul>
                      {turn.points.map((point, index) => (
                        <li key={index}>
                          {point.text}{" "}
                          {point.sources.map((sourceId) => {
                            const sourceBrief = db.briefs.find(
                              (brief) => brief.id === sourceId,
                            );
                            return sourceBrief ? (
                              <a
                                className="soren-citation"
                                href={url("brief", sourceId)}
                                key={sourceId}
                                title={sourceBrief.title}
                              >
                                [{sourceBrief.title}]
                              </a>
                            ) : null;
                          })}
                        </li>
                      ))}
                    </ul>
                    <small>
                      AI-generated from retrieved AfriPulse records. Verify
                      important details against the linked sources.
                    </small>
                  </article>
                ) : !passages.length ? (
                  <Empty text="Soren found no relevant published source for this question. It has not inferred an answer." />
                ) : (
                  passages.map((brief: Brief) => (
                    <article className="panel prose soren-evidence" key={brief.id}>
                      <h3>
                        <a href={url("brief", brief.id)}>{brief.title}</a>
                      </h3>
                      <p>
                        <b>Reported fact</b>
                        <br />
                        {brief.fact}
                      </p>
                      <p>
                        <b>Published interpretation</b>
                        <br />
                        {brief.analysis}
                      </p>
                      <p>
                        <b>Limitation</b>
                        <br />
                        {brief.uncertainty}
                      </p>
                      <p>
                        <b>What to watch</b>
                        <br />
                        {brief.watch}
                      </p>
                      {citations(brief).map((source) => (
                        <SourceLink key={source.url} s={source} />
                      ))}
                    </article>
                  ))
                )}
                {modelState === "ready" &&
                  passages.length > 0 &&
                  turn.mode !== "local AI answer" && (
                    <button
                      className="btn"
                      disabled={refiningId === turn.id}
                      onClick={() => generate(turn)}
                    >
                      {refiningId === turn.id
                        ? "Generating answer…"
                        : "Generate AI answer"}
                    </button>
                  )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
