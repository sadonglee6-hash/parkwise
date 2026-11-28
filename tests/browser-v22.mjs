import assert from "node:assert/strict";
import path from "node:path";
import { defaultPlan, contextKey, demoQuotes } from "../src/data.js";

export async function checkV22({
  page,
  work,
  btn,
  dialog,
  reset,
  visit,
  fits,
  note,
}) {
  await reset();
  const plan = {
    ...defaultPlan(),
    date: "2098-12-06",
    guests: { adult: 3 },
    budget: 460,
    priorities: { potter: 2, hippogriff: 1 },
    interests: ["magic"],
  };
  plan.confirmedTrip = contextKey(plan);
  const entry = {
    ...demoQuotes()[0],
    id: "qa-entry",
    name: "验收成人门票",
    price: 400,
    channel: "飞猪",
    demo: false,
    eligibility: "",
    reservation: "免预约",
    refund: "入园日前按商品页退改",
    collected: "2098-02-06T12:34",
    productUrl: "https://example.org/parkwise-qa",
    template: "day",
    dateRule: "any",
  };
  const core = {
    ...entry,
    id: "qa-core",
    name: "验收核心单项",
    price: 90,
    entry: "no",
    fixed: ["potter"],
    template: "single",
  };
  const ordinary = {
    ...core,
    id: "qa-ordinary",
    name: "验收普通单项",
    price: 40,
    fixed: ["hippogriff"],
  };
  await page.evaluate(
    ({ plan, quotes }) => {
      const put = (k, v) =>
        localStorage.setItem("pw.v1." + k, JSON.stringify(v));
      put("plan", plan);
      put("quotes", quotes);
      put("demo", false);
      put("step", 4);
    },
    {
      plan,
      quotes: [
        entry,
        core,
        ordinary,
        { ...entry, id: "expired", price: 1, saleTo: "2000-01-01" },
        { ...entry, id: "unconfirmed", price: 2, confirmed: false },
      ],
    },
  );
  await page.reload();
  await visit("smart");
  const prices = () => page.locator(".result-ticket strong").allTextContents();
  const rec = page.locator(".decision-verdict"),
    sim = page.locator(".sim-summary"),
    budget = page.getByLabel("模拟器人均预算金额");
  await rec.getByText(/全队预计支出 ¥1,380/).waitFor();
  assert.deepEqual(await prices(), ["¥1,200", "¥1,380", "¥1,590"]);
  await page.getByText("2/3 人", { exact: true }).first().waitFor();
  await page.getByText(/3 份有效报价/).waitFor();
  await page.locator(".exclusions summary").click();
  await page.getByText(/销售期已结束/).waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator(".decision-verdict").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(work, "v22-decision-desktop.png") });
  await page.locator(".upgrades summary").first().click();
  assert.match(await page.locator(".upgrades").innerText(), /新增给成人/);
  const cutoff = page.getByLabel("查看可行价格点");
  await cutoff.locator("option[value^='1290/']").waitFor({ state: "attached" });
  await cutoff.selectOption({ value: "1290/1/0" });
  await btn("采用此总预算").click();
  await rec.getByText(/全队预计支出 ¥1,290/).waitFor();
  assert.equal(await budget.inputValue(), "430");
  const slider = page.getByRole("slider", { name: "调整模拟人均预算" });
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + box.width * 0.29, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.24, box.y + box.height / 2, {
    steps: 12,
  });
  await page.mouse.up();
  await rec
    .getByRole("heading", { name: "当前预算尚不足以满足全员入园" })
    .waitFor();
  await budget.fill("390");
  await budget.blur();
  await sim.getByText(/还差 ¥30/).waitFor();
  await budget.fill("905");
  await budget.fill("450");
  await budget.blur();
  await rec.getByText(/全队预计支出 ¥1,330/).waitFor();
  assert.deepEqual(await prices(), ["¥1,200", "¥1,330", "¥1,590"]);
  await budget.fill("1000");
  await budget.blur();
  await sim.getByText("¥1,410", { exact: true }).waitFor();
  await budget.fill("450");
  await budget.blur();
  await rec.getByText(/全队预计支出 ¥1,330/).waitFor();
  note(
    "real solver thresholds, slider drag, partial rights, same-cap cache, budget shortfall and unspent balance",
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await fits();
  const matrix = page.locator(".matrix-scroll").last();
  assert.ok(await matrix.evaluate((e) => e.scrollWidth > e.clientWidth));
  await matrix.evaluate((e) => {
    e.scrollLeft = e.scrollWidth;
  });
  assert.ok(await matrix.evaluate((e) => e.scrollLeft > 0));
  assert.ok(
    await page
      .locator(".ride-matrix tbody th")
      .first()
      .evaluate((e) => getComputedStyle(e).position === "sticky"),
  );
  await page.locator(".ride-matrix").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(work, "v22-matrix-mobile.png") });
  await page.locator(".sim-input").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(work, "v22-budget-mobile.png") });
  await btn("采用此方案，生成购票清单").click();
  await dialog.getByRole("heading", { name: "我的购票清单" }).waitFor();
  const task = dialog
    .locator("article.purchase-task")
    .filter({ hasText: "验收成人门票" });
  assert.equal(
    await task.getByRole("link", { name: "核对商品页面" }).getAttribute("href"),
    entry.productUrl,
  );
  await task
    .getByText(/2098-02-06 12:34/)
    .first()
    .waitFor();
  await task.getByLabel(/已核对本项资格/).check();
  const other = await page.context().newPage();
  await other.goto(page.url().split("#")[0] + "#home");
  await other.getByRole("button", { name: /我的方案/ }).click();
  await other
    .getByRole("button", { name: "继续购票清单", exact: true })
    .click();
  const extra = other
    .getByRole("dialog")
    .locator(".purchase-task")
    .filter({ hasText: "验收普通单项" });
  await extra.getByLabel("购买进度").selectOption("abandoned");
  await task.getByLabel("购买进度").selectOption("purchased");
  await task.getByLabel(/实际支付金额/).fill("1190");
  await Promise.all([
    btn("保存进度", task).click(),
    extra.getByRole("button", { name: "保存进度", exact: true }).click(),
  ]);
  await dialog.locator(".ledger").getByText("¥70", { exact: true }).waitFor();
  await other.close();
  assert.deepEqual(await dialog.locator(".ledger b").allTextContents(), [
    "¥1,330",
    "¥1,190",
    "¥90",
    "¥70",
  ]);
  await fits();
  await page.screenshot({ path: path.join(work, "v22-checklist-mobile.png") });
  await page.reload();
  await page.getByRole("button", { name: /我的方案/ }).click();
  await btn("继续购票清单", dialog).click();
  await task.getByText("已购买", { exact: true }).first().waitFor();
  assert.equal(await task.getByLabel(/已核对本项资格/).isChecked(), true);
  await btn("关闭", dialog).click();
  await visit("compare");
  await page
    .locator(".quote-card")
    .filter({ hasText: "验收核心单项" })
    .getByRole("button", { name: "编辑" })
    .click();
  await dialog.getByLabel(/每份实际支付价格/).fill("50");
  const advanced = dialog.locator(".advanced-fields");
  await advanced.locator("summary").first().click();
  await dialog
    .getByLabel("商品页面链接（选填）")
    .fill("https://example.org/edited-quote");
  await dialog.getByLabel(/我已核实实付总价/).check();
  await btn("保存报价", dialog).click();
  await page.getByRole("link", { name: "计算购票组合", exact: true }).click();
  await rec.getByText(/全队预计支出 ¥1,350/).waitFor();
  await page.getByRole("button", { name: /我的方案/ }).click();
  await btn("继续购票清单", dialog).click();
  assert.deepEqual(await dialog.locator(".ledger b").allTextContents(), [
    "¥1,330",
    "¥1,190",
    "¥90",
    "¥70",
  ]);
  await btn("从这份清单生成新方案", dialog).click();
  await btn("进入新规划", dialog).click();
  await rec.getByText(/全队预计支出 ¥1,350/).waitFor();
  await page.getByRole("button", { name: /快速试算.*演示试算/ }).click();
  await page.locator(".source-banner.trial").waitFor();
  await page.locator(".result-ticket strong").first().waitFor();
  assert.notEqual((await prices())[0], "¥1,200");
  await page.getByRole("button", { name: /精准比价.*个人报价/ }).click();
  await rec.getByText(/全队预计支出 ¥1,350/).waitFor();
  note(
    "mobile matrices and chart, payment records across refresh and replan, quote links and source isolation",
  );
  await page.getByRole("button", { name: /我的方案/ }).click();
  await btn("继续购票清单", dialog).click();
  await btn("删除记录", dialog).click();
  await btn("确认删除", dialog).click();
  await dialog.getByRole("heading", { name: "还没有保存的购票方案" }).waitFor();
  await btn("关闭", dialog).click();
  // Exercise genuinely older snapshots with no guest allocations, timestamp or wishlist fields.
  await page.evaluate(() =>
    localStorage.setItem(
      "pw.v1.saved",
      JSON.stringify([
        {
          id: "legacy",
          date: "2098-12-06",
          days: 1,
          count: 1,
          total: 310,
          budget: 400,
          title: "旧版方案",
          lines: [
            {
              name: "历史票价",
              price: 310,
              qty: 1,
              date: "2098-12-06",
              entry: true,
            },
          ],
        },
      ]),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: /我的方案/ }).click();
  await btn("查看历史方案", dialog).click();
  await dialog.getByText(/原始总价为 ¥310/).waitFor();
  const download = page.waitForEvent("download");
  await btn("导出分享卡片", dialog).click();
  assert.match((await download).suggestedFilename(), /png$/);
  await btn("关闭", dialog).click();
  note(
    "independent purchase record deletion and genuine old snapshot PNG export",
  );
}
