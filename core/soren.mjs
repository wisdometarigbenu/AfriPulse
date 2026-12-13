import { selectEvidence } from "./agents.mjs";

export const SOREN_ENGINE = "Soren local evidence pilot 1.0";

export function searchSoren(question, db) {
  if (
    typeof question !== "string" ||
    !question.trim() ||
    question.length > 500
  )
    throw Error("Ask a question of up to 500 characters.");
  return {
    engine: SOREN_ENGINE,
    mode: "local evidence retrieval",
    asOf: db.edition.reviewed,
    passageIds: selectEvidence(question.trim(), db).map((brief) => brief.id),
  };
}
