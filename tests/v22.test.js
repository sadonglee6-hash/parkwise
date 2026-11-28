import test from "node:test";
import assert from "node:assert/strict";
import loadHighs from "highs";
import { calculate, prepareDecision } from "../src/engine.js";
import { defaultPlan, demoQuotes, assessQuote } from "../src/data.js";
import { groupResults } from "../src/diagnosis.js";
import {
  compareRights,
  metrics,
  recommendedIndex,
  neededPerPerson,
} from "../src/decision.js";
import {
  itinerary,
  makeSnapshot,
  purchaseTotals,
  setTaskProgress,
  safeProductUrl,
  recordTime,
  readAdoptedItinerary,
  purchaseStorageKey,
} from "../src/purchase.js";
const highs = await loadHighs();
const base = { ...demoQuotes()[0], name: "门票", id: "entry", price: 400 };
const p = (extra = {}) => ({
  ...defaultPlan(),
  guests: { adult: 3 },
  date: "2098-12-06",
  budget: 460,
  priorities: { potter: 2, eagle: 1 },
  ...extra,
});
const pass = (id, price, fixed) => ({
  ...base,
  id,
  name: id,
  entry: "no",
  price,
  fixed,
});
const offers = [
  base,
  pass("core", 90, ["potter"]),
  pass("ordinary", 40, ["eagle"]),
];
const run = (plan = p(), qs = offers) => calculate(highs, plan, qs);
test("三档对比保留部分同行人权益，预算是上限", () => {
  const plan = p(),
    res = run(plan);
  assert.deepEqual(
    res.map((r) => r.total),
    [1200, 1380, 1590],
  );
  assert.deepEqual(
    res.map((r) => r.coverage.potter),
    [0, 2, 3],
  );
  assert.equal(metrics(plan, res[1]).core, 2);
  assert.equal(metrics(plan, res[1]).projects, 1);
  assert.equal(recommendedIndex({ ...plan, preference: 2 }, res), 1);
  assert.equal(recommendedIndex({ ...plan, budget: 390 }, res), null);
  assert.equal(
    recommendedIndex(
      { ...plan, preference: 0, budget: 800 },
      run({ ...plan, budget: 800 }),
    ),
    0,
  );
});
test("完整离散临界点与逐分钱预算的最优解一致，重复查询复用同一结果", () => {
  const plan = p({
      guests: { adult: 1 },
      priorities: { potter: 2, eagle: 1 },
      budget: 1,
    }),
    qs = [
      { ...base, price: 1.02 },
      pass("c", 0.05, ["potter"]),
      pass("o", 0.03, ["eagle"]),
    ];
  const model = prepareDecision(highs, plan, qs);
  while (model.advanceFrontier()) {}
  const pts = model.points();
  assert.ok(pts.complete);
  assert.deepEqual(
    pts.points.map((x) => x.total),
    [1.02, 1.05, 1.07, 1.1],
  );
  assert.deepEqual(
    pts.points.map((x) => [x.core, x.ordinary]),
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
  );
  for (let cap = 0; cap <= 130; cap++) {
    const [, r] = model.atBudget(cap);
    const threshold = pts.points
      .filter((x) => Math.round(x.total * 100) <= cap)
      .at(-1);
    assert.equal(r?.total, threshold?.total);
    assert.deepEqual(
      r ? Object.values(r.coverage) : [],
      threshold ? [threshold.core, threshold.ordinary] : [],
    );
  }
  assert.equal(model.atBudget(108)[1], model.atBudget(108)[1]);
  assert.equal(neededPerPerson(100, 3), 33.34);
});
test("三档完全一致时合并，加预算没有新增权益", () => {
  const plan = p(),
    results = run(plan, [base]);
  assert.equal(groupResults(results).length, 1);
  assert.deepEqual(compareRights(plan, results[0], results[2]), {
    extra: 0,
    changes: [],
  });
  const model = prepareDecision(highs, plan, [base]);
  assert.equal(model.points().complete, true);
  assert.equal(model.advanceFrontier(), false);
  assert.equal(model.atBudget(119999)[1], null);
  assert.equal(model.atBudget(120000)[1].total, 1200);
});
test("同价的不同权益、替换与不同日期均可见", () => {
  const plan = p({ guests: { adult: 1 } }),
    [a] = run(plan, [{ ...base, fixed: ["potter"] }]),
    [b] = run(plan, [{ ...base, fixed: ["eagle"] }]);
  assert.equal(groupResults([a, b, b]).length, 2);
  const diff = compareRights(plan, a, b);
  assert.equal(diff.extra, 0);
  assert.deepEqual(
    diff.changes.map((c) => [c.id, c.gained.length, c.lost.length]),
    [
      ["potter", 0, 1],
      ["eagle", 1, 0],
    ],
  );
  const later = structuredClone(b);
  later.lines[0].date = "2098-12-07";
  assert.equal(compareRights(plan, b, later).changes[0].moved.length, 1);
  const dearer = { ...a, total: a.total + 5 };
  assert.deepEqual(compareRights(plan, a, dearer), { extra: 5, changes: [] });
});
test("同一项目同价且人数相同的改派仍保留实际游客差异", () => {
  const plan = p(),
    [, a] = run(plan),
    b = structuredClone(a),
    line = b.lines.find((l) => l.id === "core"),
    names = line.expressGuests;
  const absent = ["成人1", "成人2", "成人3"].find((x) => !names.includes(x)),
    source = names[0];
  names[0] = absent;
  line.selections = line.selections.map((s) =>
    s.guest === source ? { ...s, guest: absent } : s,
  );
  const d = compareRights(plan, a, b).changes[0];
  assert.deepEqual(
    [d.from, d.to, d.gained, d.lost],
    [2, 2, [absent], [source]],
  );
});
test("多人套票可仅为部分使用人授予固定及分组选项，数量未知的报价待核实", () => {
  const plan = p({
    guests: { adult: 4 },
    priorities: { potter: 2, eagle: 1, water: 1 },
  });
  const q = {
    ...base,
    id: "two",
    people: 2,
    price: 600,
    fixed: ["potter", "extra"],
    groups: [{ ids: ["eagle", "water"], limit: 1 }],
  };
  assert.match(assessQuote(q, plan), /优速通适用人数/);
  const [r] = run(plan, [{ ...q, expressPeople: 1 }]);
  assert.equal(r.total, 1200);
  assert.equal(r.coverage.potter, 2);
  assert.equal(r.coverage.eagle + r.coverage.water, 2);
  const l = r.lines[0];
  assert.equal(l.guests.length, 4);
  assert.equal(l.expressGuests.length, 2);
  assert.ok(l.selections.every((s) => l.expressGuests.includes(s.guest)));
  const route = itinerary(plan, r, "省钱优先", "personal");
  assert.equal(
    route.entitlements.find((x) => x.attractionId === "extra").count,
    2,
  );
  assert.equal(route.adoptedPlan.admissions[0].guestIds.length, 4);
});
test("地图接口保留跨日入园与首日优速通、偏好和已选分组", () => {
  const plan = p({
    guests: { adult: 1 },
    days: 2,
    interests: ["film"],
    priorities: { potter: 2 },
  });
  const [r] = run(plan, [
    {
      ...base,
      duration: 2,
      usePattern: "consecutive",
      fixed: ["eagle"],
      groups: [{ ids: ["potter", "water"], limit: 1 }],
    },
  ]);
  const route = itinerary(plan, r, "平衡推荐", "personal");
  assert.deepEqual(route.dates, ["2098-12-06", "2098-12-07"]);
  assert.deepEqual(route.interests, ["film"]);
  assert.deepEqual(route.wishes, [{ attractionId: "potter", priority: 2 }]);
  assert.deepEqual(route.entitlements.map((x) => x.attractionId).sort(), [
    "eagle",
    "potter",
  ]);
  assert.ok(
    route.entitlements.every(
      (x) => x.date === plan.date && x.guestIds[0] === "adult-1",
    ),
  );
  assert.deepEqual(route.adoptedPlan.admissions[0].dates, route.dates);
});
test("报价编辑和销售到期触发新的临界点，待核实低价排除", () => {
  const plan = p(),
    entry = {
      ...base,
      collected: "2098-02-05T09:04",
      productUrl: "https://example.org/offer",
      saleTo: "2098-12-08",
    };
  const q = [entry, { ...base, id: "unchecked", price: 1, confirmed: false }];
  const before = prepareDecision(highs, plan, q, "2098-12-08");
  assert.equal(before.atBudget(200000)[0].total, 1200);
  assert.equal(
    before.atBudget(200000)[0].lines[0].productUrl,
    entry.productUrl,
  );
  assert.equal(
    recordTime(before.atBudget(200000)[0].lines[0]),
    "2098-02-05 09:04",
  );
  assert.equal(prepareDecision(highs, plan, q, "2098-12-09"), null);
  assert.equal(
    prepareDecision(
      highs,
      plan,
      [{ ...entry, price: 399.99 }],
      "2098-12-08",
    ).points().points[0].total,
    1199.97,
  );
});
test("独立清单不随预算报价修改；实付、未付、放弃与结余按分相加", () => {
  const plan = p(),
    [, r] = run(plan),
    s = makeSnapshot(plan, r, "平衡推荐", "personal");
  plan.budget = 0;
  r.lines[0].name = "改价后的名称";
  assert.equal(s.budget, 1380);
  assert.equal(s.lines[0].name, "门票");
  const line = s.lines.find((l) => l.id === "entry"),
    other = s.lines.find((l) => l.id === "core");
  const paid = setTaskProgress(s, line.taskId, "purchased", 1160.11);
  const waived = setTaskProgress(paid, other.taskId, "abandoned", "");
  assert.deepEqual(purchaseTotals(waived), {
    paid: 1160.11,
    unpaid: 0,
    abandoned: 180,
    remaining: 219.89,
  });
  assert.equal(s.progress[line.taskId], undefined);
  assert.throws(() => setTaskProgress(s, line.taskId, "purchased", ""));
  assert.equal(
    setTaskProgress(s, line.taskId, "purchased", 0).progress[line.taskId]
      .actual,
    0,
  );
  assert.equal(
    purchaseTotals(setTaskProgress(paid, line.taskId, "checked", "")).unpaid,
    1380,
  );
});
test("历史快照和演示来源有独立证据，链接只允许网页协议", () => {
  for (const bad of [
    "javascript:alert(1)",
    "data:text/html,x",
    "/folder",
    "https://a:b@example.org",
  ])
    assert.equal(safeProductUrl(bad), "");
  assert.equal(
    safeProductUrl("https://example.org/x"),
    "https://example.org/x",
  );
  const plan = p(),
    [r] = run(plan),
    a = makeSnapshot(plan, r, "省钱优先", "example", offers),
    b = makeSnapshot(plan, r, "省钱优先", "personal", offers);
  assert.equal(a.demo, true);
  assert.equal(b.demo, false);
  assert.equal(b.sampleQuotes, undefined);
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.sampleQuotes, offers);
  assert.equal(a.itinerary.source, "example");
  const old = { budget: 150, lines: [{ price: 99, qty: 1 }] };
  assert.equal(purchaseTotals(old).unpaid, 99);
  assert.match(recordTime(old.lines[0]), /未记录/);
});
test("地图只读已经采用的快照，演示须显式选择，分组未选项不进入路线", () => {
  const plan = p(),
    [r] = run(plan);
  const saved = makeSnapshot(plan, r, "省钱优先", "personal"),
    personal = makeSnapshot(plan, r, "省钱优先", "personal", [], true),
    example = makeSnapshot(plan, r, "省钱优先", "demo", [], true);
  const map = new Map(
    [saved, personal, example].map((s) => [
      purchaseStorageKey(s.id),
      JSON.stringify(s),
    ]),
  );
  const storage = { getItem: (key) => map.get(key) };
  assert.equal(readAdoptedItinerary(saved.id, { storage }), null);
  assert.equal(saved.itinerary.adoptedPlan, null);
  assert.equal(readAdoptedItinerary(example.id, { storage }), null);
  assert.equal(readAdoptedItinerary("missing", { storage }), null);
  assert.equal(
    readAdoptedItinerary(personal.id, { storage }).adoptedPlan.estimatedTotal,
    1200,
  );
  assert.equal(
    readAdoptedItinerary(example.id, { storage, allowDemo: true }).source,
    "demo",
  );
});
test("已支付的定金在放弃购买后仍计入实际支出", () => {
  const plan = p(),
    [, r] = run(plan);
  const s = makeSnapshot(plan, r, "平衡推荐", "personal", [], true),
    line = s.lines.find((l) => l.id === "entry");
  const deposit = setTaskProgress(s, line.taskId, "checked", 100);
  assert.deepEqual(
    [purchaseTotals(deposit).paid, purchaseTotals(deposit).unpaid],
    [100, 1280],
  );
  const abandoned = setTaskProgress(deposit, line.taskId, "abandoned");
  assert.deepEqual(purchaseTotals(abandoned), {
    paid: 100,
    unpaid: 180,
    abandoned: 1100,
    remaining: 1100,
  });
});
