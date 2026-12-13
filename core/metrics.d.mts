import type { Holding } from "../src/types";
export function technicals(
  r: { date: string; close: number; volume: number }[],
): {
  asOf: string | null;
  rsi: number | null;
  relativeVolume: number | null;
  observations: number;
};
export function amounts(h: Holding): {
  value: number | null;
  profit: number | null;
};
export function currencyTotals(
  h: Holding[],
): Record<
  string,
  { value: number; profit: number; unpriced: number; noBasis: number }
>;
