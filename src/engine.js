import {
  assessQuote,
  dayAfter,
  eligibleGuest,
  appliesOn,
  guestTypes,
} from "./data.js";

// Model each person separately. A purchase assigns exactly the advertised
// number of guests. Admission covers consecutive days, express rights apply
// on the first day, and a guest/attraction pair counts only once per trip.
export function calculate(highs, plan, quotes) {
  const guests = Object.entries(plan.guests).flatMap(([type, n]) =>
    Array.from({ length: n }, (_, i) => ({
      type,
      name: guestTypes[type] + (i + 1),
    })),
  );
  const dates = Array.from({ length: plan.days }, (_, i) =>
    dayAfter(plan.date, i),
  );
  if (!guests.length || !dates.length) return [null, null, null];
  const wanted = Object.keys(plan.priorities).filter(
    (id) => plan.priorities[id] > 0,
  );
  const entries = dates.map(() => guests.map(() => []));
  const possible = guests.map(() =>
    Object.fromEntries(wanted.map((id) => [id, []])),
  );
  const variables = [],
    binaries = [],
    integers = [],
    constraints = [],
    purchases = [],
    rewards = [];
  const newVar = (kind) => {
    const v = "x" + variables.length;
    variables.push(v);
    kind.push(v);
    return v;
  };
  const terms = (vs) => vs.join(" + ");
  for (const q of quotes) {
    if (assessQuote(q, plan) !== "可参与计算") continue;
    for (let day = 0; day + q.duration <= dates.length; day++) {
      if (
        !dates.slice(day, day + q.duration).every((date) => appliesOn(q, date))
      )
        continue;
      const eligible = guests
        .map((g, i) => (eligibleGuest(q, g.type) ? i : -1))
        .filter((i) => i >= 0);
      const unit = newVar(integers),
        assignments = [],
        rights = [];
      for (const i of eligible) {
        const assigned = newVar(binaries);
        assignments.push({ i, assigned });
        if (q.entry === "yes")
          for (let offset = 0; offset < q.duration; offset++)
            entries[day + offset][i].push(assigned);
        for (const id of q.fixed)
          if (possible[i][id]) {
            possible[i][id].push(assigned);
            rights.push({ i, id, flag: assigned });
          }
        for (const group of q.groups) {
          const selectors = [];
          for (const id of new Set(group.ids))
            if (possible[i][id]) {
              const selected = newVar(binaries);
              possible[i][id].push(selected);
              selectors.push(selected);
              rights.push({ i, id, flag: selected });
            }
          if (selectors.length)
            constraints.push(
              terms(selectors) + " - " + group.limit + " " + assigned + " <= 0",
            );
        }
      }
      constraints.push(
        terms(assignments.map((a) => a.assigned)) +
          " - " +
          q.people +
          " " +
          unit +
          " = 0",
      );
      if (q.composition) {
        for (const [type, count] of Object.entries(q.composition)) {
          const assignedType = assignments
            .filter((a) => guests[a.i].type === type)
            .map((a) => a.assigned);
          if (count > 0)
            constraints.push(
              terms(assignedType) + " - " + count + " " + unit + " = 0",
            );
        }
      }
      purchases.push({ q, unit, assignments, rights, day });
    }
  }
  for (const day of entries)
    for (const choices of day) {
      if (!choices.length) return [null, null, null];
      constraints.push(terms(choices) + " = 1");
    }
  for (const options of possible)
    for (const [id, flags] of Object.entries(options)) {
      if (!flags.length) continue;
      const covered = newVar(binaries);
      constraints.push(
        covered + " - " + [...new Set(flags)].join(" - ") + " <= 0",
      );
      // One must-play entitlement outweighs all lower-priority entitlements.
      const weight =
        plan.priorities[id] === 2 ? 1 + guests.length * wanted.length : 1;
      rewards.push(weight + " " + covered);
    }
  const costs = purchases
    .map(({ q, unit }) => Math.round(q.price * 100) + " " + unit)
    .join(" + ");
  const score = rewards.join(" + ");
  function solve(direction, objective, extra = []) {
    const lp = [
      direction,
      "obj: " + objective,
      "Subject To",
      ...[...constraints, ...extra].map((s, i) => "c" + i + ": " + s),
      "Generals",
      integers.join(" "),
      "Binaries",
      binaries.join(" "),
      "End",
    ].join("\n");
    const result = highs.solve(lp, {
      output_flag: false,
      time_limit: 8,
      mip_rel_gap: 0,
    });
    if (result.Status === "Infeasible") return null;
    if (result.Status !== "Optimal")
      throw Error(
        "这组报价暂未完成最优性验证，请减少候选报价或拆分同行人后再试。",
      );
    return result;
  }
  function unpack(solution) {
    if (!solution) return null;
    const number = (v) => Math.round(solution.Columns[v]?.Primal || 0);
    const coverage = Object.fromEntries(wanted.map((id) => [id, new Set()]));
    const lines = [];
    for (const { q, unit, assignments, rights, day } of purchases) {
      const qty = number(unit);
      if (!qty) continue;
      const selection = rights.filter((x) => number(x.flag));
      for (const { id, i } of selection) coverage[id].add(i);
      lines.push({
        id: q.id,
        name: q.name,
        channel: q.channel,
        fixed: q.fixed,
        groups: q.groups,
        date: dates[day],
        entry: q.entry === "yes",
        demo: q.demo,
        qty,
        price: q.price,
        guests: assignments
          .filter((a) => number(a.assigned))
          .map((a) => guests[a.i].name),
        selections: guests
          .map((g, i) => ({
            guest: g.name,
            ids: [
              ...new Set(selection.filter((r) => r.i === i).map((r) => r.id)),
            ],
          }))
          .filter((s) => s.ids.length),
        notes: [q.eligibility, q.reservation, q.refund].filter(Boolean),
      });
    }
    return {
      total:
        lines.reduce((a, l) => a + Math.round(l.price * 100) * l.qty, 0) / 100,
      lines,
      coverage: Object.fromEntries(
        Object.entries(coverage).map(([id, set]) => [id, set.size]),
      ),
    };
  }
  const cheap = solve("Minimize", costs);
  if (!cheap) return [null, null, null];
  const minimum = Math.round(cheap.ObjectiveValue);
  const budget = Math.round(plan.budget * 100) * guests.length;
  function bestCoverage(cap) {
    if (cap != null && cap < minimum) return null;
    if (!score) return cheap;
    const extra = cap == null ? [] : [costs + " <= " + cap];
    const best = solve("Maximize", score, extra);
    if (!best) return null;
    return solve("Minimize", costs, [
      ...extra,
      score + " >= " + Math.round(best.ObjectiveValue),
    ]);
  }
  const cheapest = unpack(score ? bestCoverage(minimum) : cheap);
  return [cheapest, unpack(bestCoverage(budget)), unpack(bestCoverage(null))];
}
