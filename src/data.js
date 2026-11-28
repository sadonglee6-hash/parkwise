import { bundleGroups, fullExpressIds } from "./catalog.js";

export const guestTypes = {
  adult: "成人",
  child: "儿童",
  senior: "长者",
  accessible: "残障游客",
  student: "大学生",
};
export const channels = [
  "北京环球官方小程序",
  "抖音官方旗舰店",
  "飞猪",
  "京东",
  "天猫",
  "其他渠道",
];
export const modes = ["省钱优先", "平衡推荐", "体验优先"];
export const preferences = ["省钱派", "平衡派", "体验派"];
export const money = (n) =>
  "¥" + Number(n).toLocaleString("zh-CN", { maximumFractionDigits: 2 });
export const countGuests = (p) =>
  Object.values(p.guests).reduce((a, b) => a + Number(b), 0);
export function dayAfter(date, offset) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export function localDay() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(
    new Date(),
  );
}
export function defaultPlan() {
  return {
    date: dayAfter(localDay(), 7),
    days: 1,
    guests: { adult: 2, child: 0, senior: 0, accessible: 0, student: 0 },
    resident: false,
    visits: 1,
    budget: 900,
    preference: 1,
    priorities: {},
  };
}
export function blankQuote() {
  return {
    id: crypto.randomUUID(),
    name: "",
    price: "",
    channel: "其他渠道",
    entry: "unknown",
    audience: "all",
    people: 1,
    duration: 1,
    composition: null,
    from: "",
    to: "",
    calendar: "any",
    resident: false,
    fixed: [],
    groups: [],
    eligibility: "",
    reservation: "",
    refund: "",
    collected: new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(new Date())
      .replace(" ", "T"),
    confirmed: false,
    demo: false,
  };
}
const fixture = {
  channel: "演示报价",
  from: "",
  to: "",
  calendar: "any",
  people: 1,
  duration: 1,
  audience: "all",
  entry: "yes",
  resident: false,
  fixed: [],
  groups: [],
  eligibility: "演算示例",
  reservation: "购票前核对预约要求",
  refund: "购票前核对商品规则",
  collected: "",
  confirmed: true,
  demo: true,
};
const group = (ids, limit) => ({ ids, limit });
export function demoQuotes() {
  const { popular, classic } = bundleGroups;
  const displayOrder = [
    "standard",
    "bundle3",
    "full",
    "bundle5",
    "single",
    "child",
    "senior",
    "accessible",
  ];
  return [
    { id: "standard", name: "标准单日门票", price: 480 },
    ...[
      ["child", "儿童"],
      ["senior", "长者"],
      ["accessible", "残障游客"],
    ].map(([audience, label]) => ({
      id: audience,
      name: label + "单日门票",
      audience,
      price: 360,
    })),
    {
      id: "single",
      name: "禁忌之旅单项优速通",
      price: 165,
      entry: "no",
      fixed: ["potter"],
    },
    {
      id: "bundle3",
      name: "单日门票＋3项优速通",
      price: 825,
      groups: [group(popular, 2), group(classic, 1)],
    },
    {
      id: "bundle5",
      name: "单日门票＋5项优速通",
      price: 995,
      groups: [group(popular, 2), group(classic, 3)],
    },
    {
      id: "full",
      name: "14项优速通",
      price: 765,
      entry: "no",
      fixed: fullExpressIds,
    },
  ]
    .map((q) => ({ ...fixture, ...q }))
    .sort((a, b) => displayOrder.indexOf(a.id) - displayOrder.indexOf(b.id));
}
// A future authorized provider can supply the same normalized quote objects.
export function activeQuotes(owned, includeDemo) {
  return [...owned, ...(includeDemo ? demoQuotes() : [])];
}
export function eligibleGuest(q, type) {
  return (
    q.audience === "all" ||
    q.audience === type ||
    (type === "student" && q.audience === "adult")
  );
}
export function appliesOn(q, date) {
  if ((q.from && date < q.from) || (q.to && date > q.to)) return false;
  const day = new Date(date + "T12:00:00Z").getUTCDay();
  return (
    q.calendar === "any" ||
    (q.calendar === "weekday" ? day > 0 && day < 6 : day === 0 || day === 6)
  );
}
export function contextKey(plan) {
  return JSON.stringify([
    plan.date,
    plan.days,
    Object.entries(plan.guests)
      .filter(([, v]) => v > 0)
      .sort(),
    plan.resident,
  ]);
}
export function assessQuote(q, plan) {
  if (!plan.date || !Number.isFinite(Date.parse(plan.date)))
    return "请填写出行日期";
  if (q.contextKey && q.contextKey !== contextKey(plan)) return "需要核实";
  if (
    q.composition &&
    Object.entries(q.composition).some(
      ([type, n]) => (plan.guests[type] || 0) < n,
    )
  )
    return "同行构成不符";
  if (
    !q.confirmed ||
    q.entry === "unknown" ||
    q.price === "" ||
    !Number.isFinite(+q.price) ||
    +q.price < 0
  )
    return "需要核实";
  if (q.resident && !plan.resident) return "居住资格不符";
  if (
    Object.entries(plan.guests).reduce(
      (sum, [type, n]) => sum + (eligibleGuest(q, type) ? n : 0),
      0,
    ) < q.people
  )
    return "人数或票种不符";
  const dates = Array.from({ length: plan.days }, (_, i) =>
    dayAfter(plan.date, i),
  );
  if (
    !dates.some(
      (_, i) =>
        i + q.duration <= dates.length &&
        dates.slice(i, i + q.duration).every((d) => appliesOn(q, d)),
    )
  )
    return "日期不符";
  return "可参与计算";
}
export function annualCost(visits, ticket, price) {
  if (
    !Number.isInteger(visits) ||
    visits < 1 ||
    ![ticket, price].every((v) => Number.isFinite(v) && Math.round(v * 100) > 0)
  )
    return null;
  return {
    total: visits * ticket,
    average: price / visits,
    breakEven: Math.ceil(Math.round(price * 100) / Math.round(ticket * 100)),
    saving: visits * ticket - price,
  };
}
