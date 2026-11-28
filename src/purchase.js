import { countGuests, dayAfter, guestTypes } from "./data.js";
import { cents, datedRights, groupBudget, wishEntries } from "./decision.js";

export function safeProductUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
export const sourceText = (demo) =>
  demo ? "演示试算 · 非实时售价" : "根据用户确认的实际报价计算";
export const recordTime = (line) =>
  (typeof line.collected === "string" && line.collected.replace("T", " ")) ||
  (line.demo ? "虚构示例，无实际采集时间" : "未记录");
export const states = {
  pending: "尚未购买",
  checked: "已核对",
  purchased: "已购买",
  abandoned: "暂时放弃",
};

// V2.3 can consume this versioned itinerary directly. Every express assignment
// refers to a model guest and an actual day. Rights describe the adopted plan.
export function itinerary(plan, result, title, source, adopted = true) {
  const visitors = Object.entries(plan.guests).flatMap(([type, n]) =>
    Array.from({ length: n }, (_, i) => ({
      id: type + "-" + (i + 1),
      type,
      label: guestTypes[type] + (i + 1),
    })),
  );
  const idOf = new Map(visitors.map((g) => [g.label, g.id]));
  const dates = Array.from({ length: plan.days }, (_, i) =>
    dayAfter(plan.date, i),
  );
  const rights = new Map();
  for (const r of datedRights(result)) {
    const key = r.rideId + "|" + r.date;
    if (!rights.has(key))
      rights.set(key, { attractionId: r.rideId, date: r.date, guestIds: [] });
    rights.get(key).guestIds.push(idOf.get(r.guest));
  }
  return {
    schemaVersion: 1,
    destinationId: "universal-beijing",
    source,
    dates,
    visitors,
    interests: [...(plan.interests || [])],
    spendingPreference: plan.preference,
    wishes: wishEntries(plan).map(([attractionId, priority]) => ({
      attractionId,
      priority,
    })),
    entitlements: [...rights.values()].map((e) => ({
      ...e,
      count: e.guestIds.length,
    })),
    adoptedPlan: adopted
      ? {
          title,
          estimatedTotal: result.total,
          admissions: result.lines
            .filter((l) => l.entry)
            .map((l) => ({
              quoteId: l.id,
              dates: l.visitDates || [l.date],
              guestIds: l.guests.map((g) => idOf.get(g)),
            })),
          purchases: result.lines.map((l) => ({
            quoteId: l.id,
            date: l.date,
            quantity: l.qty,
          })),
        }
      : null,
  };
}
export function makeSnapshot(
  plan,
  result,
  title,
  source,
  quotes = [],
  adopted = false,
) {
  const lines = result.lines.map((l, i) => ({
    ...l,
    taskId: "item-" + i,
    productUrl: safeProductUrl(l.productUrl),
  }));
  return structuredClone({
    schema: 2,
    id: crypto.randomUUID(),
    created: new Date().toISOString(),
    date: plan.date,
    days: plan.days,
    count: countGuests(plan),
    title,
    selectionStatus: adopted ? "adopted" : "saved",
    total: result.total,
    budget: groupBudget(plan),
    demo: source !== "personal",
    source,
    lines,
    coverage: result.coverage,
    plan,
    sampleQuotes: source === "example" ? quotes : undefined,
    itinerary: itinerary(plan, result, title, source, adopted),
    progress: {},
    checks: {},
  });
}
export const purchaseStorageKey = (id) =>
  "pw.v22.purchase." + encodeURIComponent(id);
export function readAdoptedItinerary(
  id,
  { allowDemo = false, storage = window.localStorage } = {},
) {
  let record;
  try {
    record = JSON.parse(storage.getItem(purchaseStorageKey(id)) || "null");
  } catch {
    return null;
  }
  if (
    !record ||
    record.selectionStatus !== "adopted" ||
    (!allowDemo && record.demo) ||
    record.itinerary?.schemaVersion !== 1
  )
    return null;
  return record.itinerary;
}
export function purchaseTotals(snapshot) {
  let unpaid = 0,
    paid = 0,
    abandoned = 0;
  for (const [i, l] of snapshot.lines.entries()) {
    const progress = snapshot.progress?.[l.taskId || "item-" + i];
    const estimate = cents(l.price) * l.qty;
    const actual = cents(progress?.actual ?? 0);
    paid += actual;
    const outstanding = Math.max(0, estimate - actual);
    if (progress?.status === "abandoned") abandoned += outstanding;
    else if (progress?.status !== "purchased") unpaid += outstanding;
  }
  return {
    paid: paid / 100,
    unpaid: unpaid / 100,
    abandoned: abandoned / 100,
    remaining: (cents(snapshot.budget) - paid - unpaid) / 100,
  };
}
export function setTaskProgress(snapshot, taskId, status, actual) {
  if (!Object.hasOwn(states, status)) throw Error("请选择购买进度");
  if (actual === undefined) actual = snapshot.progress?.[taskId]?.actual;
  const recorded = actual != null && String(actual).trim() !== "";
  if (
    (status === "purchased" && !recorded) ||
    (recorded &&
      (!Number.isFinite(+actual) ||
        +actual < 0 ||
        !Number.isSafeInteger(cents(actual))))
  )
    throw Error("请填写该项实际支付金额，可填 0 元。");
  return {
    ...snapshot,
    progress: {
      ...snapshot.progress,
      [taskId]: {
        status,
        actual: recorded ? cents(actual) / 100 : null,
      },
    },
  };
}
