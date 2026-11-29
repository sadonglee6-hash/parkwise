import { datedRights } from "./decision.js";
import { tripReviewKey } from "./data.js";
import { validDate } from "./ticketDates.js";

export const themes = {
  "哈利·波特的魔法世界": { art: "magic", color: "#51476f", wash: "#e6dfeb" },
  变形金刚基地: { art: "machine", color: "#326179", wash: "#dbe7ed" },
  侏罗纪世界努布拉岛: { art: "jurassic", color: "#486143", wash: "#e4e9d5" },
  功夫熊猫盖世之地: { art: "panda", color: "#97543f", wash: "#f2e2cf" },
  小黄人乐园: { art: "minions", color: "#80611b", wash: "#f4eac5" },
  好莱坞: { art: "hollywood", color: "#795c39", wash: "#f2e6cf" },
  未来水世界: { art: "waterworld", color: "#356e69", wash: "#d9ebe3" },
};
export const precisionText = {
  entrance: "游客入口",
  facility: "设施点位",
  building: "建筑参考点",
  area: "仅定位至景区",
  unknown: "位置待核实",
};
export const mappedPosition = (place) =>
  place?.entrance?.position ||
  (["entrance", "facility", "building"].includes(place?.precision)
    ? place.position
    : null);
export const precisionOf = (place) =>
  place?.entrance?.position ? "entrance" : place?.precision || "unknown";
const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const textList = (value) => Array.isArray(value) && value.every(hasText);

function validMapLine(line, dates) {
  return (
    dates.includes(line?.date) &&
    [line.fixed, line.guests, line.expressGuests].every(
      (value) => value == null || textList(value),
    ) &&
    (line.selections == null ||
      (Array.isArray(line.selections) &&
        line.selections.every(
          (selection) => hasText(selection?.guest) && textList(selection.ids),
        )))
  );
}

export function adoptedRecord(record) {
  const route = record?.itinerary;
  if (
    record?.selectionStatus !== "adopted" ||
    route?.schemaVersion !== 1 ||
    route.destinationId !== "universal-beijing" ||
    !record.plan?.guests
  )
    return false;
  if (
    !["personal", "example", "demo"].includes(record.source) ||
    record.demo !== (record.source !== "personal") ||
    route.source !== record.source
  )
    return false;
  if (
    !Array.isArray(route.adoptedPlan?.admissions) ||
    !Array.isArray(route.adoptedPlan?.purchases)
  )
    return false;
  if (
    !Array.isArray(route.dates) ||
    !route.dates.length ||
    !route.dates.every(validDate)
  )
    return false;
  if (
    !Array.isArray(route.visitors) ||
    !route.visitors.length ||
    !route.visitors.every(
      (visitor) => hasText(visitor?.id) && hasText(visitor.label),
    )
  )
    return false;
  return (
    Array.isArray(record.lines) &&
    record.lines.every((line) => validMapLine(line, route.dates))
  );
}
export const sameTrip = (plan, s) =>
  !!s?.plan && tripReviewKey(plan) === tripReviewKey(s.plan);
export function currentMapRecord(records, plan, training) {
  return (
    records.find(
      (s) =>
        adoptedRecord(s) &&
        (training ? s.source === "example" : !s.demo) &&
        sameTrip(plan, s),
    ) || null
  );
}
export function visibleMapWishes(plan) {
  return {
    ...(!plan?.wishSkipped ? plan?.priorities : {}),
    ...plan?.mapWishes,
  };
}
export function editMapWish(plan, id, priority, guideOnly = false) {
  if (guideOnly) {
    const mapWishes = { ...plan.mapWishes };
    if (priority == null) delete mapWishes[id];
    else mapWishes[id] = priority;
    return { ...plan, mapWishes };
  }
  const priorities = { ...(plan.wishSkipped ? {} : plan.priorities || {}) };
  if (priority == null) delete priorities[id];
  else priorities[id] = priority;
  return { ...plan, wishSkipped: false, priorities };
}
export function mapRights(snapshot, date, person = "") {
  if (!adoptedRecord(snapshot)) return {};
  const visitors = new Map(
    snapshot.itinerary.visitors.map((g) => [g.label, g]),
  );
  const planned = new Map(),
    rank = { abandoned: 1, planned: 2, purchased: 3 };
  for (const [i, line] of snapshot.lines.entries()) {
    if (line.date !== date) continue;
    const status = snapshot.progress?.[line.taskId || "item-" + i]?.status;
    const state =
      status === "purchased"
        ? "purchased"
        : status === "abandoned"
          ? "abandoned"
          : "planned";
    for (const right of datedRights({ lines: [line] })) {
      const guest = visitors.get(right.guest);
      if (!guest || (person && guest.id !== person)) continue;
      if (!planned.has(right.rideId)) planned.set(right.rideId, new Map());
      const byGuest = planned.get(right.rideId);
      if (
        !byGuest.has(guest.id) ||
        rank[state] > rank[byGuest.get(guest.id).state]
      )
        byGuest.set(guest.id, { guest, state });
    }
  }
  return Object.fromEntries(
    [...planned].map(([id, byGuest]) => {
      const result = { purchased: [], planned: [], abandoned: [] };
      for (const { guest, state } of byGuest.values())
        result[state].push(guest.label);
      return [id, result];
    }),
  );
}
export const progressLabel = {
  purchased: "已确认购买",
  planned: "计划购买",
  abandoned: "已放弃购买",
};
export const priorityLabel = (p) =>
  p === 2
    ? "非玩不可"
    : p === 1
      ? "有时间就玩"
      : p === 0
        ? "不感兴趣"
        : "尚未加入心愿";
export function filterMapRides(
  atlas,
  { q = "", zone = "", type = "", onlyWishes = false },
  wishes = {},
) {
  // NFKC expands ™ to the letters TM. Remove the mark before folding fullwidth text.
  const norm = (value) =>
    value
      .replace(/™/gu, "")
      .normalize("NFKC")
      .replace(/[\s\p{P}]/gu, "")
      .toLowerCase();
  const term = norm(q);
  return atlas.filter(
    (r) =>
      (!zone || r.zone === zone) &&
      (!type || r.type === type || type === "category-" + r.officialCategory) &&
      (!onlyWishes || wishes[r.id] > 0) &&
      (!term || norm(r.name).includes(term)),
  );
}
