import type { Brief, Database, Path, Source } from "../src/types";
export const ENGINE: string;
export function classify(
  text: string,
): { id: string; score: number; overlap: string[] }[];
export function validDate(s: unknown): boolean;
export function goodUrl(s: unknown): boolean;
export function citations(b: Brief): Source[];
export function selectEvidence(q: string, db: Database): Brief[];
export function runAgents(
  i: { text: string; date: string; url: string },
  db: Database,
  now?: string,
): {
  version: string;
  processedAt: string;
  eventDate: string;
  reviewedAt: string | null;
  status: string;
  eventId: string | null;
  drivers: string[];
  matchedTerms: { driver: string; terms: string[] }[];
  reported: string;
  candidates: {
    id: string;
    company: string;
    ticker: string;
    exchange: string;
    channel: string;
    priorBrief: string;
    evidence: Source;
    reason: string;
    watch: string;
  }[];
  sources: Source[];
  submittedUrl: string;
  paths: (Path & { companyName: string; ticker: string; exchange: string })[];
  interpretation: string | null;
  limitation: string;
  watch: string;
  steps: { name: string; result: string }[];
};
