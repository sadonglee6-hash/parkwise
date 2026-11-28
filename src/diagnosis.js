import {
  assessQuote,
  eligibleGuest,
  appliesOn,
  dayAfter,
  guestTypes,
} from "./data.js";

// Find a largest purchasable subset on one day. More than one guest mix may
// attain the same maximum. Cross-day feasibility belongs to the main solver.
function dayShortfall(guests, tickets) {
  const types = Object.keys(guests).filter((type) => guests[type] > 0);
  const limits = types.map((type) => guests[type]);
  const units = new Map();
  for (const q of tickets) {
    function assign(i, left, values) {
      if (i === types.length) {
        if (left === 0) units.set(values.join(","), values);
        return;
      }
      const type = types[i];
      const max = eligibleGuest(q, type) ? Math.min(limits[i], left) : 0;
      if (q.composition) {
        const count = q.composition[type] || 0;
        if (count <= max) assign(i + 1, left - count, [...values, count]);
      } else {
        for (let n = 0; n <= max; n++) assign(i + 1, left - n, [...values, n]);
      }
    }
    assign(0, +q.people, []);
  }
  const zero = limits.map(() => 0);
  const queue = [zero],
    seen = new Set([zero.join(",")]);
  let best = zero,
    most = 0;
  for (let i = 0; i < queue.length; i++) {
    for (const unit of units.values()) {
      const next = unit.map((n, j) => n + queue[i][j]);
      if (next.some((n, j) => n > limits[j])) continue;
      const key = next.join(",");
      if (seen.has(key)) continue;
      if (next.every((n, j) => n === limits[j])) return "";
      seen.add(key);
      queue.push(next);
      const covered = next.reduce((sum, n) => sum + n, 0);
      if (covered > most) {
        most = covered;
        best = next;
      }
    }
  }
  return types
    .flatMap((type, i) =>
      limits[i] > best[i]
        ? [guestTypes[type] + " " + (limits[i] - best[i]) + " 人"]
        : [],
    )
    .join("、");
}
export function diagnose(plan, quotes, confirmedTrip) {
  const checked = quotes.map((q) => ({
    q,
    status: confirmedTrip
      ? assessQuote(q, plan)
      : q.confirmed
        ? "待确认行程"
        : "报价尚待核实",
  }));
  const usable = checked
    .filter((x) => x.status === "可参与计算")
    .map((x) => x.q);
  const entries = usable.filter((q) => q.entry === "yes");
  const missing = [];
  if (confirmedTrip) {
    const days = Array.from({ length: plan.days }, (_, i) =>
      dayAfter(plan.date, i),
    );
    for (const [i, date] of days.entries()) {
      const tickets = entries.filter((q) =>
        days.some(
          (_, start) =>
            start <= i &&
            start + q.duration > i &&
            start + q.duration <= days.length &&
            days.slice(start, start + q.duration).every((d) => appliesOn(q, d)),
        ),
      );
      const guests = dayShortfall(plan.guests, tickets);
      if (guests) missing.push({ date, guests });
    }
  }
  function count(q) {
    return q.fixed.length + q.groups.reduce((s, g) => s + g.limit, 0);
  }
  const types = [
    ["入园门票（含组合票）", (q) => q.entry === "yes"],
    ["3 项优速通套餐", (q) => count(q) === 3],
    ["5 项优速通套餐", (q) => count(q) === 5],
    ["单项优速通", (q) => count(q) === 1],
  ];
  const status = types.map(([name, test], i) => ({
    name,
    required: i === 0,
    added: checked.filter((x) => test(x.q)).length,
    usable: usable.filter(test).length,
  }));
  return {
    status,
    missing,
    excluded: checked.filter(
      (x) => x.status !== "可参与计算" && x.status !== "待确认行程",
    ),
    onlyExpress: quotes.length > 0 && quotes.every((q) => q.entry === "no"),
    entryCount: entries.length,
  };
}
function signature(r) {
  if (!r) return "infeasible";
  const lines = r.lines
    .map((l) =>
      JSON.stringify([
        l.id,
        l.date,
        l.qty,
        l.price,
        [...l.guests].sort(),
        [...l.fixed].sort(),
        l.groups.map((g) => [g.limit, [...g.ids].sort()]),
        l.selections.map((s) => [s.guest, [...s.ids].sort()]).sort(),
      ]),
    )
    .sort();
  return JSON.stringify([r.total, lines, Object.entries(r.coverage).sort()]);
}
export function groupResults(results) {
  const groups = new Map();
  results.forEach((r, i) => {
    const key = signature(r);
    if (!groups.has(key)) groups.set(key, { result: r, indices: [] });
    groups.get(key).indices.push(i);
  });
  return [...groups.values()];
}
