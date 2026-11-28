import { rides } from "./catalog.js";
import { attractionFacts } from "./attractionFacts.js";
export const interests = [
  {
    id: "adventure",
    label: "刺激冒险",
    description: "过山车、高速骑乘和心跳加速的瞬间",
    art: "speed",
  },
  {
    id: "cinema",
    label: "经典电影",
    description: "走进熟悉的电影场景和故事",
    art: "studio",
  },
  {
    id: "fantasy",
    label: "奇幻探索",
    description: "魔法、幻想和沉浸式场景",
    art: "magic",
  },
  {
    id: "photo",
    label: "拍照打卡",
    description: "留意主题布景，欣赏演出与氛围",
    art: "harbor",
  },
  {
    id: "family",
    label: "亲子休闲",
    description: "和家人一起看演出、赏灯景、挑选体验",
    art: "lantern",
  },
  {
    id: "first",
    label: "初次体验",
    description: "从不同类型中认识几种园区体验",
    art: "island",
  },
];
const artByRide = {
  potter: "magic",
  hippogriff: "magic",
  decepticoaster: "speed",
  jurassic: "island",
  flyers: "island",
  allspark: "machine",
  bumblebee: "machine",
  panda: "lantern",
  carousel: "lantern",
  lanterns: "lantern",
  minions: "carnival",
  loop: "speed",
  swirly: "carnival",
  lights: "studio",
  waterworld: "harbor",
};
export const atlas = rides.map((r) => ({
  ...r,
  ...attractionFacts[r.id],
  art: artByRide[r.id],
}));
export const venueLabels = {
  indoor: "室内",
  outdoor: "室外",
  mixed: "室内外",
  unknown: "场地待核实",
};
export const filters = [
  ["all", "全部项目"],
  ["recommended", "为我推荐"],
  ["coaster", "过山车"],
  ["immersive", "沉浸式体验"],
  ["scenes", "演出与拍照"],
  ["indoor", "室内项目"],
  ["outdoor", "室外项目"],
  ["wishes", "已加入心愿"],
];
// Interest weights are editorial matching rules over sourced experience facts.
// Prices, queues, ticket coverage and a guest's assumed height play no role.
function score(r, id) {
  const has = (f) => r.features.includes(f);
  switch (id) {
    case "adventure":
      return (has("coaster") ? 3 : 0) + (has("thrill") ? 3 : 0);
    case "cinema":
      return (has("film") ? 3 : 0) + (has("film") && has("show") ? 2 : 0);
    case "fantasy":
      return (
        (has("fantasy") ? 3 : 0) + (has("fantasy") && has("immersive") ? 2 : 0)
      );
    case "photo":
      return has("show")
        ? 5
        : ["lanterns", "carousel"].includes(r.id) && has("scenic")
          ? 3
          : 0;
    case "family":
      return has("show")
        ? 3
        : ["carousel", "lanterns", "panda"].includes(r.id)
          ? 3
          : 0;
    case "first":
      return [
        "lights",
        "potter",
        "jurassic",
        "panda",
        "decepticoaster",
        "waterworld",
      ].includes(r.id)
        ? 2
        : 0;
    default:
      return 0;
  }
}
export function recommendations(selected = [], guests = {}, priorities = {}) {
  const ranked = atlas
    .filter((r) => priorities[r.id] !== 0)
    .map((ride) => {
      const matches = interests.filter(
        (i) => selected.includes(i.id) && score(ride, i.id) > 0,
      );
      const weight = matches.reduce((sum, i) => sum + score(ride, i.id), 0);
      const reasons = matches.map((i) => i.label).join("、");
      return {
        ride,
        matches,
        score: weight,
        reason: reasons ? "符合「" + reasons + "」 · " + ride.fact : "",
        checkRestrictions: !!(guests.child || selected.includes("family")),
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  // Take a variety of landscapes when several equally good matches are available.
  const picked = [],
    zones = new Set();
  while (picked.length < 6 && ranked.length) {
    const top = ranked[0].score;
    const i = ranked.findIndex(
      (x) => x.score === top && !zones.has(x.ride.zone),
    );
    const item = ranked.splice(Math.max(0, i), 1)[0];
    zones.add(item.ride.zone);
    picked.push({ ...item, tier: picked.length < 3 ? "优先推荐" : "可以考虑" });
  }
  return picked;
}
export function visibleAttractions(filter, zone, wishes, recs) {
  const base = filter === "recommended" ? recs.map((x) => x.ride) : atlas;
  return base.filter(
    (r) =>
      (!zone || r.zone === zone) &&
      (filter === "all" ||
        filter === "recommended" ||
        (filter === "wishes"
          ? wishes[r.id] > 0
          : filter === "indoor" || filter === "outdoor"
            ? r.venue === filter
            : filter === "scenes"
              ? score(r, "photo") > 0
              : r.features.includes(filter))),
  );
}
export function planInterestReason(plan, result) {
  if (plan.wishSkipped || !result || !plan.interests?.length) return "";
  const chosen = atlas.filter((r) => plan.priorities[r.id] > 0);
  const matched = chosen.filter((r) =>
    plan.interests.some((id) => score(r, id) > 0),
  );
  if (!matched.length) return "";
  const labels = interests
    .filter(
      (i) =>
        plan.interests.includes(i.id) && matched.some((r) => score(r, i.id)),
    )
    .map((i) => i.label);
  const covered = matched.filter(
    (r) => (result.coverage[r.id] || 0) > 0,
  ).length;
  return (
    "你的「" +
    labels.join("、") +
    "」兴趣与 " +
    matched.length +
    " 项心愿相符，包括" +
    matched
      .slice(0, 2)
      .map((r) => "「" + r.name.replace("™", "") + "」")
      .join("、") +
    "。这套买法" +
    (covered
      ? "为其中 " + covered + " 项提供至少一位同行人的优速通权益。"
      : "未购买这些项目的优速通，可按现场安排排队。")
  );
}
