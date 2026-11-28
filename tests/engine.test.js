import test from "node:test";
import assert from "node:assert/strict";
import loadHighs from "highs";
import { calculate } from "../src/engine.js";
import { annualCost, defaultPlan, demoQuotes, dayAfter } from "../src/data.js";
import { parseTicket } from "../src/ocr.js";
const solver = await loadHighs();
function plan(patch = {}) {
  return {
    ...defaultPlan(),
    date: "2027-01-04",
    guests: { adult: 1, child: 0, senior: 0, accessible: 0 },
    budget: 1000,
    ...patch,
  };
}
const ticket = { ...demoQuotes()[0], price: 400 },
  addon = { ...ticket, id: "express", name: "权益", entry: "no", price: 100 };
const run = (p, qs) => calculate(solver, p, qs);
test("两日成人和儿童按天逐人购买最低有效门票", () => {
  const [r] = run(plan({ days: 2, guests: { adult: 1, child: 1 } }), [
    ticket,
    { ...ticket, id: "child", price: 270, audience: "child" },
  ]);
  assert.equal(r.total, 1340);
  assert.equal(
    r.lines.reduce((s, l) => s + l.qty, 0),
    4,
  );
});
test("含入园的分组套装不叠加门票，热门3项最多选2项，精彩组最多选1项", () => {
  const q = {
    ...ticket,
    price: 600,
    id: "pack",
    groups: [
      { ids: ["a", "b", "c"], limit: 2 },
      { ids: ["d", "e"], limit: 1 },
    ],
  };
  const [cheap, balanced, rich] = run(
    plan({ priorities: { a: 2, b: 2, c: 2, d: 1, e: 1 } }),
    [ticket, q],
  );
  assert.equal(cheap.total, 400);
  assert.equal(rich.total, 600);
  assert.equal(balanced.lines.length, 1);
  assert.equal(rich.coverage.a + rich.coverage.b + rich.coverage.c, 2);
  assert.equal(rich.coverage.d + rich.coverage.e, 1);
});
test("报价修改后立即改变最优购买组合", () => {
  const alt = { ...ticket, id: "alt", price: 460 };
  assert.equal(run(plan(), [ticket, alt])[0].lines[0].id, ticket.id);
  assert.equal(
    run(plan(), [ticket, { ...alt, price: 300 }])[0].lines[0].id,
    "alt",
  );
});
test("待核实、日期不符、资格不符及仅含优速通不能独立入园", () => {
  for (const q of [
    { ...ticket, confirmed: false },
    { ...ticket, from: "2027-01-05" },
    { ...ticket, calendar: "weekend" },
    { ...ticket, resident: true },
    { ...ticket, entry: "unknown" },
    addon,
  ])
    assert.deepEqual(run(plan(), [q]), [null, null, null]);
});
test("预算不足时仍展示最低成本，平衡方案显示不可行", () => {
  const [c, b, r] = run(plan({ budget: 120 }), [ticket]);
  assert.equal(c.total, 400);
  assert.equal(b, null);
  assert.equal(r.total, 400);
});
test("双人票配单人票，权益按实际使用人分配", () => {
  const [c, b] = run(
    plan({ guests: { adult: 3 }, budget: 390, priorities: { a: 2 } }),
    [
      ticket,
      { ...ticket, id: "double", people: 2, price: 650 },
      { ...addon, fixed: ["a"] },
    ],
  );
  assert.equal(c.total, 1050);
  assert.equal(b.total, 1150);
  assert.equal(b.coverage.a, 1);
});
test("两日门票覆盖连续两日，多日重复权益仅计一次", () => {
  const [c, , r] = run(plan({ days: 2, priorities: { a: 2 } }), [
    ticket,
    { ...ticket, id: "twoday", duration: 2, price: 630 },
    { ...addon, fixed: ["a"] },
  ]);
  assert.equal(c.total, 630);
  assert.equal(r.total, 730);
  assert.equal(r.coverage.a, 1);
});
test("适用区间内不足两天的产品被排除", () => {
  assert.equal(
    run(plan({ days: 2 }), [{ ...ticket, duration: 2, to: "2027-01-04" }])[0],
    null,
  );
});
test("优先覆盖非玩不可项目，并在同等覆盖下取低价", () => {
  const [, b] = run(plan({ budget: 500, priorities: { a: 2, b: 1, c: 1 } }), [
    ticket,
    { ...addon, fixed: ["a"] },
    { ...addon, id: "other", fixed: ["b", "c"] },
  ]);
  assert.equal(b.coverage.a, 1);
});
test("单项与5项分组同时叠加时不重复计算同项目权益", () => {
  const [, , r] = run(
    plan({ priorities: { a: 2, b: 2, c: 2, d: 1, e: 1, f: 1, g: 1 } }),
    [
      ticket,
      {
        ...addon,
        id: "five",
        groups: [
          { ids: ["a", "b", "c"], limit: 2 },
          { ids: ["d", "e", "f", "g"], limit: 3 },
        ],
      },
      { ...addon, fixed: ["a"], price: 15 },
    ],
  );
  assert.equal(
    Object.values(r.coverage).reduce((a, b) => a + b, 0),
    6,
  );
  assert.equal(r.total, 515);
});
test("年卡票价回本、同价临界与零输入", () => {
  assert.equal(annualCost(3, 400, 1200).breakEven, 3);
  assert.equal(annualCost(2, 400, 1201).breakEven, 4);
  assert.equal(annualCost(3, 400, 1000).saving, 200);
  assert.equal(annualCost(3, 0, 1200), null);
});
test("识别失败或多个候选价格时保留空值，单一实付标记才预填", () => {
  assert.equal(parseTicket("").price, "");
  assert.equal(parseTicket("价格 ¥399 / ¥559").price, "");
  assert.equal(parseTicket("原价 ¥500 实付 ¥399").price, "");
  assert.equal(parseTicket("实付 ¥399").price, 399);
  assert.equal(parseTicket("仅优速通 不含门票").entry, "no");
  assert.equal(parseTicket("单日门票").confirmed, false);
});
test("亲子套餐必须为每份分配一名成人与一名儿童", () => {
  const family = {
    ...ticket,
    id: "family",
    people: 2,
    composition: { adult: 1, child: 1 },
    price: 560,
  };
  assert.equal(
    run(plan({ guests: { adult: 2 } }), [family, ticket])[0].total,
    800,
  );
  assert.equal(
    run(plan({ guests: { adult: 1, child: 1 } }), [family, ticket])[0].total,
    560,
  );
});
test("自填资格核实绑定当前行程，同行人变化后需重核", async () => {
  const { contextKey } = await import("../src/data.js");
  const p = plan(),
    confirmed = {
      ...ticket,
      eligibility: "当前同行人已核验",
      contextKey: contextKey(p),
    };
  assert.equal(run(p, [confirmed])[0].total, 400);
  assert.equal(run({ ...p, guests: { adult: 2 } }, [confirmed])[0], null);
});
