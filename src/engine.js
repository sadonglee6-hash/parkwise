import {
  assessQuote,
  dayAfter,
  eligibleGuest,
  guestTypes,
  countGuests,
  localDay,
} from "./data.js";

import { useWindows } from "./ticketDates.js";

// Model each person separately. A purchase assigns exactly the advertised
// number of guests. Admission covers the validated use dates, express rights apply
// on the first day, and a guest/attraction pair counts only once per trip.
export function prepareDecision(highs, plan, quotes, asOf = localDay()) {
  const guests = Object.entries(plan.guests).flatMap(([type, n]) =>
    Array.from({ length: n }, (_, i) => ({
      type,
      name: guestTypes[type] + (i + 1),
    })),
  );
  const dates = Array.from({ length: plan.days }, (_, i) =>
    dayAfter(plan.date, i),
  );
  if (!guests.length || !dates.length) return null;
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
    if (assessQuote(q, plan, asOf) !== "可参与计算") continue;
    for (const visits of useWindows(q, dates)) {
      const day = visits[0];
      const eligible = guests
        .map((g, i) => (eligibleGuest(q, g.type) ? i : -1))
        .filter((i) => i >= 0);
      const unit = newVar(integers),
        assignments = [],
        rights = [],
        beneficiaries = [];
      const limited =
        +q.expressPeople > 0 &&
        +q.expressPeople < +q.people &&
        (q.fixed.length || q.groups.length);
      for (const i of eligible) {
        const assigned = newVar(binaries);
        assignments.push({ i, assigned });
        if (q.entry === "yes")
          for (const visit of visits) entries[visit][i].push(assigned);
        const entitled = limited ? newVar(binaries) : assigned;
        if (limited) constraints.push(entitled + " - " + assigned + " <= 0");
        beneficiaries.push({ i, flag: entitled });
        for (const id of q.fixed)
          if (possible[i][id]) {
            possible[i][id].push(entitled);
            rights.push({ i, id, flag: entitled });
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
              terms(selectors) + " - " + group.limit + " " + entitled + " <= 0",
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
      if (limited)
        constraints.push(
          terms(beneficiaries.map((b) => b.flag)) +
            " - " +
            q.expressPeople +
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
      purchases.push({
        q,
        unit,
        assignments,
        beneficiaries,
        rights,
        day,
        visits,
      });
    }
  }
  for (const day of entries)
    for (const choices of day) {
      if (!choices.length) return null;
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
    for (const {
      q,
      unit,
      assignments,
      beneficiaries,
      rights,
      day,
      visits,
    } of purchases) {
      const qty = number(unit);
      if (!qty) continue;
      const selection = rights.filter((x) => number(x.flag));
      for (const { id, i } of selection) coverage[id].add(i);
      lines.push({
        id: q.id,
        name: q.name,
        channel: q.channel,
        collected: q.collected || "",
        productUrl: q.productUrl || "",
        eligibility: q.eligibility || "",
        reservation: q.reservation || "",
        refund: q.refund || "",
        saleFrom: q.saleFrom || "",
        saleTo: q.saleTo || "",
        priceCondition: q.priceCondition || "",
        expressGuests:
          q.fixed.length || q.groups.length
            ? beneficiaries
                .filter((a) => number(a.flag))
                .map((a) => guests[a.i].name)
            : [],
        fixed: q.fixed,
        groups: q.groups,
        date: dates[day],
        visitDates: visits.map((index) => dates[index]),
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
  if (!cheap) return null;
  const minimum = Math.round(cheap.ObjectiveValue);
  const byScore = new Map();
  const byCap = new Map();

  // For a particular attainable score its cheapest price is independent of the cap.
  // Reuse one witness at ties so that changing the slider does not swap equivalent guests.
  function bestCoverage(cap) {
    if (cap != null && cap < minimum) return null;
    if (byCap.has(cap)) return byCap.get(cap);
    const extra = cap == null ? [] : [costs + " <= " + cap];
    const best = score ? solve("Maximize", score, extra) : cheap;
    const value = score ? Math.round(best.ObjectiveValue) : 0;
    if (!byScore.has(value)) {
      const witness = score
        ? solve("Minimize", costs, [score + " >= " + value])
        : cheap;
      byScore.set(value, { value, result: unpack(witness) });
    }
    const point = byScore.get(value);
    byCap.set(cap, point);
    return point;
  }

  const first = bestCoverage(minimum);
  const last = bestCoverage(null);
  const frontier = [first];
  function atBudget(totalCents) {
    return [
      first.result,
      bestCoverage(totalCents)?.result || null,
      last.result,
    ];
  }
  // The least cost with ANY strictly better integer score is the next actual threshold.
  // Optimizing again at that price handles several simultaneous gains and losses.
  function advanceFrontier() {
    const from = frontier.at(-1);
    if (from.value === last.value) return false;
    const nextCost = solve("Minimize", costs, [
      score + " >= " + (from.value + 1),
    ]);
    if (!nextCost) throw Error("未能验证下一处预算临界点。");
    const next = bestCoverage(Math.round(nextCost.ObjectiveValue));
    if (next.value <= from.value) throw Error("下一处预算临界点未通过校验。");
    frontier.push(next);
    return true;
  }
  function points() {
    return {
      points: frontier.map(({ result }) => {
        let core = 0,
          ordinary = 0;
        for (const [id, n] of Object.entries(result.coverage)) {
          if (plan.priorities[id] === 2) core += n;
          else ordinary += n;
        }
        return { total: result.total, core, ordinary };
      }),
      complete: frontier.at(-1).value === last.value,
    };
  }
  return { atBudget, advanceFrontier, points };
}

// Compatibility entry point for V1/V2 callers.
export function calculate(highs, plan, quotes) {
  const model = prepareDecision(highs, plan, quotes);
  return model
    ? model.atBudget(Math.round(plan.budget * 100) * countGuests(plan))
    : [null, null, null];
}
