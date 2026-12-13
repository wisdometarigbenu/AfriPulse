export function technicals(rows) {
  if (!Array.isArray(rows) || rows.length > 5000)
    throw Error("Use up to 5,000 ordered observations.");
  let previous = "";
  for (const r of rows) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
      !Number.isFinite(Date.parse(r.date)) ||
      new Date(r.date).toISOString().slice(0, 10) !== r.date ||
      r.date <= previous ||
      !Number.isFinite(r.close) ||
      r.close <= 0 ||
      !Number.isFinite(r.volume) ||
      r.volume < 0
    )
      throw Error(
        "Dates must be unique and ascending, closes positive, and volumes nonnegative.",
      );
    previous = r.date;
  }
  let rsi = null;
  const period = 14;
  if (rows.length >= period + 1) {
    let gain = 0,
      loss = 0;
    for (let i = 1; i < rows.length; i++) {
      const delta = rows[i].close - rows[i - 1].close,
        g = Math.max(0, delta),
        l = Math.max(0, -delta);
      if (i <= period) {
        gain += g / period;
        loss += l / period;
      } else {
        gain = (gain * (period - 1) + g) / period;
        loss = (loss * (period - 1) + l) / period;
      }
    }
    rsi = gain + loss === 0 ? null : (100 * gain) / (gain + loss);
  }
  const window = rows.slice(-21, -1);
  const avg =
    window.length === 20
      ? window.reduce((sum, r) => sum + r.volume, 0) / 20
      : null;
  return {
    asOf: rows.at(-1)?.date || null,
    rsi,
    relativeVolume: avg ? rows.at(-1).volume / avg : null,
    observations: rows.length,
  };
}
export function amounts(h) {
  return {
    value: h.mark === null ? null : h.quantity * h.mark,
    profit:
      h.mark === null || h.cost === null
        ? null
        : h.quantity * (h.mark - h.cost),
  };
}
export function currencyTotals(holdings) {
  const totals = {};
  for (const h of holdings) {
    const g = (totals[h.currency] ??= {
      value: 0,
      profit: 0,
      unpriced: 0,
      noBasis: 0,
    });
    const a = amounts(h);
    if (a.value === null) g.unpriced++;
    else g.value += a.value;
    if (a.profit === null) g.noBasis++;
    else g.profit += a.profit;
  }
  return totals;
}
