import test from "node:test";
import assert from "node:assert/strict";
import loadHighs from "highs";
import { calculate } from "../src/engine.js";
import { diagnose } from "../src/diagnosis.js";
import { recognizeTicket, parseTicket, priceCandidates } from "../src/ocr.js";
import {
  defaultPlan,
  blankQuote,
  applyTemplate,
  assessQuote,
  ruleProblem,
  tripReviewKey,
  contextKey,
  needsApproval,
} from "../src/data.js";
import { sampleTrip, samples, sampleImage } from "../src/sampleTrip.js";
import { useWindows, visitLabel } from "../src/ticketDates.js";
import {
  atlas,
  recommendations,
  visibleAttractions,
  planInterestReason,
} from "../src/interests.js";
const solver = await loadHighs();
const trip = {
  ...defaultPlan(),
  date: "2027-12-06",
  guests: { adult: 1 },
  days: 2,
};
trip.confirmedTrip = contextKey(trip);
const quote = {
  ...applyTemplate(blankQuote(), "day"),
  name: "个人标准票",
  price: 480,
  people: 1,
  audience: "adult",
  dateRule: "any",
  confirmed: true,
};
const multi = {
  ...quote,
  id: "two",
  name: "两日联票",
  template: "multi",
  duration: 2,
  firstVisit: trip.date,
  dateRule: "first",
  usePattern: "consecutive",
  price: 640,
};
test("日票词典、成人与儿童票种，以及明确的否定权益", () => {
  for (const name of ["儿童一日门票", "儿童单日票", "儿童指定日门票"]) {
    for (const clause of ["优速通权益：无", "不含优速通", "无优速通权益"]) {
      const q = parseTicket(name + "\n" + clause);
      assert.deepEqual(
        [
          q.entry,
          q.template,
          q.audience,
          q.expressMentioned,
          q.fixed.length,
          q.groups.length,
        ],
        ["yes", "day", "child", false, 0, 0],
      );
    }
  }
  assert.equal(parseTicket("标准成人票").audience, "adult");
  assert.equal(parseTicket("普通一日门票").audience, "unknown");
});
test("多日票识别保留使用方式的不确定性", () => {
  for (const name of ["两日票", "2 日联票", "二日联票"]) {
    const q = parseTicket(name);
    assert.deepEqual(
      [q.template, q.duration, q.entry, q.usePattern],
      ["multi", 2, "yes", "unknown"],
    );
  }
  assert.equal(parseTicket("多日票").duration, "");
  assert.equal(
    parseTicket("两日票\n首次入园日期：2027年12月6日，连续使用两天").usePattern,
    "consecutive",
  );
});
test("三、五、十四项模板识别与独立优速通的入园边界", () => {
  for (const [name, key, n] of [
    ["门票＋三项优速通", "bundle3", 1],
    ["五项套装\n包含入园门票", "bundle5", 3],
  ]) {
    const q = parseTicket(name);
    assert.deepEqual([q.template, q.entry, q.groups[1].limit], [key, "yes", n]);
  }
  for (const name of [
    "单项优速通\n不含入园门票",
    "只含三项优速通，另购入园门票",
    "5项优速通",
    "十四项优速通",
  ]) {
    const q = parseTicket(name);
    assert.notEqual(q.entry, "yes", name);
    assert.equal(q.groups.length, 0, name);
  }
  const all = parseTicket("十四项优速通");
  assert.equal(all.template, "full14");
  assert.equal(all.fixed.length, 14);
  assert.equal(all.confirmed, false);
  const conflict = recognizeTicket("门票＋三项优速通\n优速通权益：无");
  assert.ok(conflict.conflicts);
  assert.equal(conflict.draft.groups.length, 0);
});
test("日期证据区分销售、预约、指定首日和无年份候选", () => {
  const result = recognizeTicket(
    "两日联票\n首日入园日期：12月6日\n可预约入园日期：2027年12月6日至2027年12月10日\n销售截止日期：2027年11月30日",
    trip,
  );
  assert.equal(result.draft.firstVisit, "");
  assert.equal(result.draft.dateRule, "unknown");
  assert.deepEqual(result.suggestions[0].patch, { firstVisit: "2027-12-06" });
  assert.deepEqual(
    [result.draft.reserveFrom, result.draft.reserveTo, result.draft.saleTo],
    ["2027-12-06", "2027-12-10", "2027-11-30"],
  );
  assert.equal(
    parseTicket("单日票\n销售有效期：2027年10月1日至2027年11月30日").dateRule,
    "unknown",
  );
  assert.equal(
    parseTicket("单日票\n适用日期：2027年2月30日").dateRule,
    "unknown",
  );
});
test("直播价、人均、优惠券和定金均须区分于每份实际支付", () => {
  for (const raw of [
    "直播间专享价399元",
    "直播价\n¥399",
    "双人票总价¥598，人均¥299，券额20元",
    "定金¥80 直播价¥499 实付¥479",
  ])
    assert.equal(parseTicket(raw).price, "", raw);
  assert.equal(priceCandidates("直播价399")[0].label, "直播价，需核实");
  assert.equal(priceCandidates("双人票总价¥598")[0].label, "双人票总价");
});
test("先确认商品再确认行程，基本资格自动匹配，特殊资格独立确认", () => {
  assert.equal(assessQuote(quote, trip), "可参与计算");
  const newcomer = { ...quote, eligibility: "仅限新客" };
  assert.equal(assessQuote(newcomer, trip), needsApproval);
  const approved = { ...newcomer, tripApproval: tripReviewKey(trip) };
  assert.equal(assessQuote(approved, trip), "可参与计算");
  assert.equal(assessQuote(approved, { ...trip, budget: 120 }), "可参与计算");
  assert.equal(
    assessQuote(approved, { ...trip, date: "2027-12-09" }),
    needsApproval,
  );
  assert.equal(
    assessQuote(approved, { ...trip, tripId: "another" }),
    needsApproval,
  );
  assert.equal(approved.confirmed, true);
  assert.equal(approved.price, 480);
  assert.equal(
    assessQuote({ ...approved, audience: "child" }, trip),
    "人数或票种不符",
  );
  assert.equal(
    assessQuote({ ...quote, audience: "unknown" }, trip),
    "适用票种待确认",
  );
  assert.equal(
    assessQuote({ ...quote, reservation: "需预约" }, trip),
    needsApproval,
  );
});
test("指定首日覆盖连续两天，商品区间与销售截止各自判断", () => {
  assert.deepEqual(useWindows(multi, ["2027-12-06", "2027-12-07"]), [[0, 1]]);
  const result = calculate(solver, trip, [multi])[0];
  assert.equal(result.total, 640);
  assert.deepEqual(result.lines[0].visitDates, ["2027-12-06", "2027-12-07"]);
  assert.deepEqual(diagnose(trip, [multi], true).missing, []);
  assert.equal(
    assessQuote(multi, { ...trip, date: "2027-12-07" }),
    "首次入园日期不符",
  );
  assert.equal(
    assessQuote({ ...multi, saleTo: "2027-11-30" }, trip, "2027-11-23"),
    "可参与计算",
  );
  assert.match(
    assessQuote({ ...multi, saleTo: "2027-11-30" }, trip, "2027-12-01"),
    /销售/,
  );
  assert.equal(
    calculate(solver, trip, [{ ...multi, to: "2027-12-06" }])[0],
    null,
  );
  assert.match(visitLabel(multi), /首日/);
});
test("第二次预约窗口可覆盖第三天，两张票按实际使用日逐人组合", () => {
  const p = { ...trip, days: 3 };
  const q = {
    ...multi,
    usePattern: "twoInSeven",
    reserveScope: "next",
    reserveFrom: "2027-12-08",
    reserveTo: "2027-12-08",
    tripApproval: tripReviewKey(p),
  };
  const middle = {
    ...quote,
    from: "2027-12-07",
    to: "2027-12-07",
    dateRule: "single",
  };
  assert.deepEqual(useWindows(q, ["2027-12-06", "2027-12-07", "2027-12-08"]), [
    [0, 2],
  ]);
  assert.deepEqual(diagnose(p, [q], true).missing, [
    { date: "2027-12-07", guests: "成人 1 人" },
  ]);
  const r = calculate(solver, p, [q, middle])[0];
  assert.equal(r.total, 1120);
  assert.deepEqual(r.lines.find((l) => l.id === q.id).visitDates, [
    "2027-12-06",
    "2027-12-08",
  ]);
  assert.match(ruleProblem({ ...q, reserveScope: "unknown" }), /预约/);
});
test("推荐依据来自已核实项目属性，亲子标记限制，纯拍照不引入刺激骑乘", () => {
  assert.equal(atlas.length, 15);
  assert.ok(
    atlas.every(
      (r) =>
        r.fact && r.source.startsWith("https://www.universalbeijingresort.com"),
    ),
  );
  const picks = recommendations(["cinema", "fantasy"], { adult: 1, child: 1 });
  assert.ok(picks.length > 0 && picks.length <= 6);
  assert.ok(picks.every((r) => r.reason && r.checkRestrictions));
  assert.ok(
    picks.some((r) => r.tier === "优先推荐") &&
      picks.some((r) => r.tier === "可以考虑"),
  );
  assert.ok(
    recommendations(["photo"]).every(
      (r) => !r.ride.features.includes("thrill"),
    ),
  );
  assert.ok(
    !recommendations(["fantasy"], {}, { potter: 0 }).some(
      (r) => r.ride.id === "potter",
    ),
  );
  assert.deepEqual(
    visibleAttractions("wishes", "", { potter: 2 }, picks).map((r) => r.id),
    ["potter"],
  );
  assert.ok(
    !visibleAttractions("indoor", "", {}, picks).some(
      (r) => r.venue === "mixed",
    ),
  );
});
test("调整推荐心愿即时改变权益组合，跳过或只选兴趣不会要求加价", () => {
  const p = {
    ...trip,
    days: 1,
    budget: 800,
    interests: ["fantasy"],
    priorities: { potter: 2, panda: 1 },
  };
  const extras = ["potter", "panda"].map((id) => ({
    ...quote,
    id,
    price: 150,
    fixed: [id],
    entry: "no",
  }));
  const quotes = [quote, ...extras];
  p.budget = 630;
  let r = calculate(solver, p, quotes)[1];
  assert.deepEqual(r.coverage, { potter: 1, panda: 0 });
  assert.ok(planInterestReason(p, r).includes("其中 1 项"));
  r = calculate(
    solver,
    { ...p, priorities: { potter: 1, panda: 2 } },
    quotes,
  )[1];
  assert.equal(r.coverage.panda, 1);
  r = calculate(solver, { ...p, priorities: {} }, quotes)[1];
  assert.equal(r.total, 480);
  assert.equal(planInterestReason({ ...p, wishSkipped: true }, r), "");
  assert.notEqual(sampleTrip().priorities, sampleTrip().priorities);
});

test("另售或互相冲突的优速通不自动成为门票附赠权益", () => {
  for (const raw of [
    "普通一日门票\n三项优速通可另购",
    "一日门票+3项优速通或5项优速通",
    "普通一日门票\n另售5项优速通",
  ]) {
    const r = recognizeTicket(raw);
    assert.equal(r.draft.groups.length, 0, raw);
    assert.equal(r.draft.fixed.length, 0);
  }
  assert.deepEqual(
    remember("单日票\n指定入园日期：2027年12月6日、2027年12月8日"),
    ["unknown", ""],
  );
  assert.deepEqual(remember("两日联票\n从2027年12月6日起连续使用两天"), [
    "first",
    "2027-12-06",
  ]);
  function remember(text) {
    const { draft } = recognizeTicket(text, trip);
    return [draft.dateRule, draft.firstVisit];
  }
});
test("没有已确认行程时只展示缺少年份的原文线索", () => {
  const parsed = recognizeTicket("儿童一日门票\n适用日期：12月6日");
  assert.equal(parsed.draft.dateRule, "unknown");
  assert.equal(parsed.draft.from, "");
  assert.equal(parsed.suggestions[0].patch, null);
  assert.match(parsed.suggestions[0].label, /12月6日/);
});

test("旧版浏览器缓存与新版演示截图使用不同资源键", () => {
  for (const s of samples) {
    const url = new URL(sampleImage(s), "https://example.test/parkwise/");
    assert.equal(url.pathname, "/parkwise/examples/" + s.file);
    assert.equal(url.searchParams.get("rev"), s.hash.slice(0, 12));
  }
});
