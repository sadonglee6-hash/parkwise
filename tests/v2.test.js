import test from "node:test";
import assert from "node:assert/strict";
import {
  activeQuotes,
  applyTemplate,
  blankQuote,
  defaultPlan,
  demoQuotes,
  contextKey,
  tripConfirmed,
  assessQuote,
  ruleProblem,
} from "../src/data.js";
import { priceCandidates, parseTicket } from "../src/ocr.js";
import { diagnose, groupResults } from "../src/diagnosis.js";
import { calculate } from "../src/engine.js";
import loadHighs from "highs";
const solver = await loadHighs();
const p = {
  ...defaultPlan(),
  date: "2027-01-04",
  guests: { adult: 1, child: 1 },
  days: 2,
  budget: 1200,
};
const real = { ...demoQuotes()[0], id: "real", demo: false, price: 390 };
test("两种模式分别取数；内置价与已导入示例不能参与正式求解", () => {
  const sample = {
    ...real,
    id: "sample",
    demo: true,
    origin: "example",
    price: 1,
  };
  assert.deepEqual(activeQuotes([real, sample], false, [sample]), [real]);
  assert.ok(activeQuotes([real], true, [sample]).every((q) => q.demo));
  assert.equal(
    calculate(solver, p, activeQuotes([real], false, [sample]))[0].total,
    1560,
  );
});
test("沿用 V1 行程需明确确认，人数日期变化后失效", () => {
  const confirmed = { ...p, confirmedTrip: contextKey(p) };
  assert.equal(tripConfirmed(p), false);
  assert.ok(tripConfirmed(confirmed));
  assert.equal(tripConfirmed({ ...confirmed, date: "2027-01-05" }), false);
  assert.equal(
    tripConfirmed({ ...confirmed, guests: { adult: 2, child: 1 } }),
    false,
  );
});
test("模板仅加载已核实分组，不填写价格、日期、可用资格", () => {
  for (const [id, n] of [
    ["bundle3", 1],
    ["bundle5", 3],
  ]) {
    const q = applyTemplate(blankQuote(), id);
    assert.equal(q.price, "");
    assert.equal(q.confirmed, false);
    assert.equal(q.dateRule, "unknown");
    assert.deepEqual(
      q.groups.map((g) => [g.ids.length, g.limit]),
      [
        [3, 2],
        [6, n],
      ],
    );
    assert.equal(q.entry, "yes");
  }
  assert.equal(applyTemplate(blankQuote(), "single").fixed.length, 0);
});
test("按日期和票种定位缺少的入园权益，只买优速通不能入园", () => {
  const q = { ...real, from: p.date, to: p.date, audience: "adult" };
  const d = diagnose(p, [q], true);
  assert.deepEqual(d.missing, [
    { date: "2027-01-04", guests: "儿童 1 人" },
    { date: "2027-01-05", guests: "成人 1 人、儿童 1 人" },
  ]);
  assert.equal(d.status[0].usable, 1);
  const express = { ...real, entry: "no", fixed: ["potter"] };
  assert.ok(diagnose(p, [express], true).onlyExpress);
  assert.deepEqual(calculate(solver, p, [express]), [null, null, null]);
});
test("资格、日期、人数及分组限制逐项排除", () => {
  for (const q of [
    { ...real, resident: true },
    { ...real, people: 5 },
    { ...real, to: "2026-01-01" },
    { ...real, groups: [{ ids: ["a"], limit: 2 }] },
  ])
    assert.notEqual(assessQuote(q, p), "可参与计算");
  assert.equal(ruleProblem({ ...real, dateRule: "unknown" }), "适用日期待确认");
});
test("识别原价、起价、人均、定金、券额和专享价格均不擅自填作总价", () => {
  for (const text of [
    "原价 ¥600 实付 ¥450",
    "¥399起",
    "双人票总价 ¥860 人均 ¥430",
    "优惠券 ¥80",
    "新人专享价 ¥369",
    "定金 ¥100 尾款 ¥300",
  ])
    assert.equal(parseTicket(text).price, "", text);
  assert.deepEqual(
    priceCandidates("原价 ¥600 实付 ¥450").map((x) => [x.label, x.usable]),
    [
      ["原价", false],
      ["实付价", true],
    ],
  );
  assert.ok(priceCandidates("新人专享价 ¥399")[0].conditional);
  assert.equal(parseTicket("双人票 总价 ¥860").people, 2);
});
test("去重按实际购买组合与权益，同价不同商品不合并", () => {
  const answers = calculate(solver, p, [real]);
  assert.deepEqual(groupResults(answers)[0].indices, [0, 1, 2]);
  const other = structuredClone(answers[0]);
  other.lines[0].id = "different";
  assert.equal(groupResults([answers[0], other, null]).length, 3);
});

test("跨行金额标签、订单时间和购买条件不会被误作实付或入园权益", () => {
  for (const raw of [
    "原价\n￥700",
    "新人专享价\n￥388",
    "￥199（定金）",
    "双人票 ￥220/人",
    "￥390（新人专享）",
  ])
    assert.equal(parseTicket(raw).price, "", raw);
  assert.equal(parseTicket("购买日期 2027-01-03").dateRule, "unknown");
  const q = parseTicket("儿童门票\n入园日期：2027-02-03\n下单日期：2027-01-08");
  assert.deepEqual(
    [q.audience, q.from, q.to],
    ["child", "2027-02-03", "2027-02-03"],
  );
  assert.equal(parseTicket("单项优速通 需另购入园门票").entry, "no");
});
test("家庭套票和双人票只能按整份分配，诊断指出剩余一人的入园需要", () => {
  const plan = { ...p, days: 1, guests: { adult: 3, child: 2 } };
  const q = { ...real, people: 2, composition: { adult: 1, child: 1 } };
  assert.deepEqual(diagnose(plan, [q], true).missing, [
    { date: p.date, guests: "成人 1 人" },
  ]);
  assert.deepEqual(
    diagnose(plan, [q, { ...real, audience: "adult" }], true).missing,
    [],
  );
});
