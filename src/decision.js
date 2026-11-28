import { countGuests } from "./data.js";

export const cents = (value) => Math.round(Number(value) * 100);
export const wishEntries = (plan) =>
  Object.entries(plan.wishSkipped ? {} : plan.priorities || {})
    .filter(([, p]) => p > 0)
    .sort((a, b) => b[1] - a[1]);
export const groupBudget = (plan) =>
  (cents(plan.budget) * countGuests(plan)) / 100;
export const neededPerPerson = (total, n) => Math.ceil(cents(total) / n) / 100;

export function metrics(plan, result) {
  let core = 0,
    ordinary = 0,
    projects = 0,
    coreProjects = 0,
    must = 0;
  for (const [id, priority] of wishEntries(plan)) {
    const people = result.coverage[id] || 0;
    if (people) projects++;
    if (priority === 2) {
      must++;
      core += people;
      if (people) coreProjects++;
    } else ordinary += people;
  }
  return { core, ordinary, projects, coreProjects, must };
}

export function recommendedIndex(plan, results) {
  if (!results[0] || cents(results[0].total) > cents(groupBudget(plan)))
    return null;
  if (!wishEntries(plan).length || plan.preference === 0) return 0;
  return plan.preference === 2 &&
    results[2] &&
    cents(results[2].total) <= cents(groupBudget(plan))
    ? 2
    : 1;
}

// Fixed ticket rights include non-wishlist rides. A selectable group's full menu
// is never treated as an assigned entitlement. A dated right is counted only once.
export function datedRights(result) {
  const unique = new Map();
  function add(rideId, guest, date) {
    const item = { rideId, guest, date };
    unique.set(JSON.stringify([rideId, guest, date]), item);
  }
  for (const line of result?.lines || []) {
    for (const guest of line.expressGuests || line.guests || [])
      for (const id of line.fixed || []) add(id, guest, line.date);
    for (const selection of line.selections || [])
      for (const id of selection.ids) add(id, selection.guest, line.date);
  }
  return [...unique.values()];
}
export function compareRights(plan, before, after) {
  const old = datedRights(before),
    next = datedRights(after);
  const changes = [];
  for (const [id, priority] of wishEntries(plan)) {
    const guestsFor = (rows) => {
      const byGuest = new Map();
      for (const r of rows.filter((x) => x.rideId === id)) {
        if (!byGuest.has(r.guest)) byGuest.set(r.guest, []);
        byGuest.get(r.guest).push(r.date);
      }
      return byGuest;
    };
    const a = guestsFor(old),
      b = guestsFor(next);
    const gained = [...b.keys()].filter((n) => !a.has(n));
    const lost = [...a.keys()].filter((n) => !b.has(n));
    const moved = [...b.keys()]
      .filter(
        (n) =>
          a.has(n) &&
          [...a.get(n)].sort().join() !== [...b.get(n)].sort().join(),
      )
      .map((guest) => ({ guest, from: a.get(guest), to: b.get(guest) }));
    if (gained.length || lost.length || moved.length)
      changes.push({
        id,
        priority,
        gained,
        lost,
        moved,
        from: a.size,
        to: b.size,
      });
  }
  return { extra: (cents(after.total) - cents(before.total)) / 100, changes };
}
