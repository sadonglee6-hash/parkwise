import { checkV22 } from "./browser-v22.mjs";
import { checkV21 } from "./browser-v21.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import path from "node:path";
import { mkdir } from "node:fs/promises";
const work = path.resolve(process.env.PARKWISE_QA_DIR || ".qa");
await mkdir(path.join(work, "tmp"), { recursive: true });
const origin = process.env.PARKWISE_URL || "http://127.0.0.1:4178";
const ctx = await chromium.launchPersistentContext(
  path.join(work, "qa-profile"),
  {
    executablePath:
      process.env.PARKWISE_CHROME ||
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
    viewport: { width: 1440, height: 980 },
    downloadsPath: work,
    artifactsDir: work,
    env: { ...process.env, TMPDIR: path.join(work, "tmp") },
    args: [
      "--disable-breakpad",
      "--disable-crash-reporter",
      "--disk-cache-dir=" + path.join(work, "chrome-cache"),
    ],
  },
);
const page = ctx.pages()[0];
page.setDefaultTimeout(11000);
const errors = [],
  external = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (
    !r.url().startsWith(origin) &&
    !r.url().startsWith("blob:") &&
    !r.url().startsWith("data:")
  )
    external.push(r.url());
});
const note = (t) => console.log("PASS", t);
const visit = async (route) => {
  await page.goto(origin + "/#" + route);
  await page.waitForLoadState("networkidle");
};
async function fits() {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "页面横向溢出",
  );
}
const btn = (name, scope = page) =>
  scope.getByRole("button", { name, exact: true });
const link = (name, scope = page) =>
  scope.getByRole("link", { name, exact: true });
const dialog = page.getByRole("dialog");
async function reset() {
  await visit("home");
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();
}
async function fixture(name, lines) {
  const f = await ctx.newPage();
  await f.setViewportSize({ width: 1050, height: 580 });
  await f.setContent(
    '<html lang="zh-CN"><body style="margin:36px;font:34px/1.65 Arial,PingFang SC,sans-serif;background:white;color:black">' +
      lines.map((t) => "<div>" + t + "</div>").join("") +
      "</body></html>",
  );
  const file = path.join(work, name + ".png");
  await f.screenshot({ path: file });
  await f.close();
  return file;
}
async function reviewUploaded(file) {
  await page.locator("input[type=file]").setInputFiles(file);
  const review = btn("核对并导入").last();
  await review.waitFor({ timeout: 110000 });
  await review.click();
  assert.equal(
    await dialog.locator(".advanced-fields").evaluate((e) => e.open),
    false,
  );
}
async function verifyQuote(name, type, people, date, project) {
  await dialog.getByLabel("商品名称").fill(name);
  await dialog.getByLabel("套餐类型").selectOption(type);
  if (type === "single")
    await dialog.getByLabel("单项优速通项目").selectOption(project);
  await dialog.getByLabel("每份适用人数").fill(String(people));
  await dialog.getByLabel("适用票种", { exact: true }).selectOption("adult");
  await dialog
    .getByLabel("适用日期", { exact: true })
    .selectOption(date ? "single" : "any");
  if (date) await dialog.getByLabel("指定入园日", { exact: true }).fill(date);
  await dialog.getByLabel(/我已核实实付总价/).check();
}
try {
  await reset();
  await page.screenshot({ path: path.join(work, "desktop.png") });
  await fits();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(work, "mobile.png") });
  await fits();
  await link("帮我制定购票计划").click();
  for (const n of ["普通门票", "优速通", "门票＋优速通套餐", "年卡"])
    await page.getByRole("heading", { name: n, exact: true }).waitFor();
  await btn("跳过介绍").click();
  await page.getByText("人均快捷预算").waitFor();
  await btn("¥900").click();
  await btn("确认行程，选择心愿项目").click();
  assert.equal(
    await page
      .getByRole("button", { name: /哈利·波特与禁忌之旅.*不感兴趣/ })
      .getAttribute("aria-pressed"),
    "false",
  );
  await page.getByRole("button", { name: /暂时跳过心愿选择/ }).click();
  await btn("生成购票方案").click();
  await page.locator(".result-detail").waitFor();
  assert.equal(await page.locator(".result-ticket").count(), 1);
  await page
    .locator(".source-banner.trial")
    .getByText("演示试算 · 非实时售价")
    .waitFor();
  await page.getByText("购买组合、总价和权益相同").waitFor();
  await btn("保存方案").click();
  const download = page.waitForEvent("download");
  await btn("导出分享卡片").click();
  await (await download).saveAs(path.join(work, "demo-plan.png"));
  await page.getByRole("button", { name: /我的方案/ }).click();
  await dialog.getByText(/演示试算 · 非实时售价/).waitFor();
  await btn("关闭", dialog).click();
  await btn("补充心愿项目").click();
  await page
    .getByRole("button", { name: /哈利·波特与禁忌之旅.*非玩不可/ })
    .click();
  await btn("设置消费偏好").click();
  await btn("生成购票方案").click();
  await page.locator(".result-detail").waitFor();
  assert.ok((await page.locator(".result-ticket").count()) > 1);
  note(
    "beginner guide, explicit skip, demo-only pricing, result deduplication, wishes, save and PNG",
  );
  await visit("annual");
  const slider = page.getByRole("slider", { name: "预计入园次数" });
  await slider.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.getByLabel("轻享年卡报价（元）").fill("1000");
  await page.getByLabel("每次预计单日票价（元）").fill("400");
  await page.getByText("第 3 次", { exact: true }).waitFor();
  await page.getByLabel(/已核对工作日计划日期/).check();
  await page.getByText(/预计节省 ¥200/).waitFor();
  await page.getByLabel("通常出行时段").selectOption("weekend");
  assert.equal(await page.getByLabel(/已核对周末计划日期/).isChecked(), false);
  await fits();
  note("annual slider, eligibility, graph");

  await reset();
  await link("上传截图，开始比价").click();
  await link("手动录入报价").waitFor();
  const express = await fixture("express", [
    "单项优速通",
    "实付 ¥139.00",
    "适用人数：1人",
    "不含入园门票",
  ]);
  const entry = await fixture("entry", [
    "双人单日门票",
    "原价 ¥599.00",
    "实付 ¥399.00",
    "适用人数：2人",
    "包含入园门票",
  ]);
  await reviewUploaded(express);
  assert.equal(
    +(await dialog
      .getByLabel("每份实际支付价格（元）", { exact: false })
      .inputValue()),
    139,
  );
  await verifyQuote("实测单项优速通", "single", 1, null, "potter");
  await btn("确认并导入报价", dialog).click();
  await link("查看套餐比价").click();
  await page
    .getByRole("heading", { name: "还差一份有效入园门票报价" })
    .waitFor();
  await link("计算购票组合").click();
  await btn("确认行程并比价").waitFor();
  assert.equal(await page.locator(".result-detail").count(), 0);
  const date = await page.getByLabel("计划入园日期").inputValue();
  await btn("确认行程并比价").click();
  await page
    .getByRole("heading", { name: "还差一份有效入园门票报价" })
    .waitFor();
  assert.match(await page.locator(".gaps").innerText(), /成人 2 人/);
  await link("手动添加门票报价").click();
  await dialog.getByLabel("套餐类型").waitFor();
  assert.equal(await dialog.getByLabel("套餐类型").inputValue(), "day");
  await btn("取消", dialog).click();
  await visit("scan");
  await reviewUploaded(entry);
  assert.equal(
    await dialog
      .getByLabel("每份实际支付价格（元）", { exact: false })
      .inputValue(),
    "",
  );
  await dialog
    .locator(".price-evidence button")
    .filter({ hasText: "399" })
    .click();
  assert.equal(
    await dialog
      .locator(".price-evidence button")
      .filter({ hasText: "599" })
      .isDisabled(),
    true,
  );
  await verifyQuote("实测双人门票", "day", 2, date);
  await btn("确认并导入报价", dialog).click();
  await link("计算购票方案").click();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().textContent(),
    "¥399",
  );
  assert.equal(await page.locator(".result-ticket").count(), 1);
  await page.locator(".source-banner.actual").waitFor();
  await btn("调整行程").click();
  await btn("减少成人").click();
  await btn("确认行程，选择心愿项目").click();
  await page.locator(".steps button").nth(3).click();
  await page
    .getByRole("heading", { name: "还差一份有效入园门票报价" })
    .waitFor();
  assert.match(await page.locator(".exclusions").innerText(), /人数或票种不符/);
  await page.locator(".steps button").first().click();
  await btn("增加成人").click();
  await page.getByLabel("计划入园日期").fill("2098-08-05");
  await btn("确认行程，选择心愿项目").click();
  await page.locator(".steps button").nth(3).click();
  await page.locator(".quote-health").waitFor();
  assert.match(await page.locator(".exclusions").innerText(), /日期不符/);
  note(
    "two personal screenshots, candidate selection, exact admission gaps and trip reconfirmation",
  );
  await visit("scan");
  const beforeDemo = await page.evaluate(() =>
    ["plan", "quotes", "step", "demo"].map((k) =>
      localStorage.getItem("pw.v1." + k),
    ),
  );
  await btn("没有截图？一键体验智能识票。").click();
  const tSample = Date.now();
  await btn("一键体验两种套餐对比").click();
  await page
    .getByRole("button", { name: "确认示例并生成购票方案" })
    .waitFor({ timeout: 110000 });
  assert.equal(await page.locator(".sample-facts").count(), 2);
  const recognized = await page.locator(".sample-facts").allInnerTexts();
  assert.match(recognized[0], /468/);
  assert.match(recognized[1], /798/);
  assert.match(recognized[1], /3选2/);
  await btn("核对并导入").last().click();
  assert.equal(await dialog.getByLabel("套餐类型").inputValue(), "bundle3");
  assert.equal(
    await dialog.getByLabel("适用票种", { exact: true }).inputValue(),
    "adult",
  );
  await dialog.getByText(/热门组 3 选 2/).waitFor();
  await btn("取消", dialog).click();
  await btn("确认示例并生成购票方案").click();
  await page.locator(".result-detail").waitFor();
  await page.locator(".source-banner.trial").waitFor();
  const prices = await page.locator(".result-ticket strong").allTextContents();
  assert.deepEqual(prices, ["¥468", "¥798"]);
  await page.screenshot({ path: path.join(work, "sample-plans.png") });
  note(
    "two-screenshot OCR to demo calculation in " +
      ((Date.now() - tSample) / 1000).toFixed(1) +
      " seconds on this browser",
  );
  await btn("退出示例，返回我的规划").click();
  assert.deepEqual(
    await page.evaluate(() =>
      ["plan", "quotes", "step", "demo"].map((k) =>
        localStorage.getItem("pw.v1." + k),
      ),
    ),
    beforeDemo,
  );
  for (const [example, expected] of [
    ["普通一日门票示例", "¥468"],
    ["门票＋3项优速通示例", "¥798"],
  ]) {
    await visit("scan");
    await btn("没有截图？一键体验智能识票。").click();
    await btn(example).click();
    await btn("确认示例并生成购票方案").click({ timeout: 110000 });
    await page.locator(".result-detail").waitFor();
    assert.equal(await page.locator(".result-ticket").count(), 1);
    assert.equal(
      await page.locator(".result-ticket strong").first().textContent(),
      expected,
    );
    await btn("退出示例，返回我的规划").click();
  }
  await visit("compare");
  assert.equal(await page.locator(".quote-card").count(), 2);
  await page
    .locator(".quote-card")
    .filter({ hasText: "实测双人门票" })
    .getByRole("button", { name: "编辑" })
    .click();
  await dialog
    .getByLabel("每份实际支付价格（元）", { exact: false })
    .fill("380");
  await dialog.getByLabel("适用日期", { exact: true }).selectOption("any");
  await dialog.getByLabel(/我已核实实付总价/).check();
  await btn("保存报价", dialog).click();
  await link("计算购票组合").click();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().textContent(),
    "¥380",
  );
  await page.reload();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().textContent(),
    "¥380",
  );
  note(
    "both samples ran real OCR, templates, separation after switching and reloading, edit and recalculate",
  );
  await visit("compare");
  await page
    .locator(".quote-card")
    .filter({ hasText: "实测单项优速通" })
    .getByRole("button", { name: "删除" })
    .click();
  await btn("删除报价", dialog).click();
  await visit("scan");
  const blank = await fixture("blank", []);
  await reviewUploaded(blank);
  assert.equal(
    await dialog
      .getByLabel("每份实际支付价格（元）", { exact: false })
      .inputValue(),
    "",
  );
  await btn("取消", dialog).click();
  note("delete, blank screenshot and no fabricated price");
  await link("手动录入报价").click();
  await dialog.getByLabel("商品名称").fill("待补日期的渠道票");
  await dialog.getByLabel("每份实际支付价格（元）").fill("99");
  await dialog.getByLabel("套餐类型").selectOption("day");
  await dialog.getByLabel("适用票种", { exact: true }).selectOption("all");
  await btn("保存为待核实报价", dialog).click();
  const card = page
    .locator(".quote-card")
    .filter({ hasText: "待补日期的渠道票" });
  await card.getByText("适用日期待确认", { exact: true }).waitFor();
  await link("计算购票组合").click();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().textContent(),
    "¥380",
  );
  await visit("compare");
  await card.getByRole("button", { name: "编辑" }).click();
  await dialog.getByLabel("适用日期", { exact: true }).selectOption("any");
  await dialog.getByLabel(/我已核实实付总价/).check();
  await btn("保存报价", dialog).click();
  await link("计算购票组合").click();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().textContent(),
    "¥198",
  );
  // Reload the existing V1 storage format. Old quotes and snapshots remain;
  // personal evaluation now requires explicit confirmation of the saved trip.
  await btn("保存方案").click();
  await page.evaluate(() => {
    const read = (k) => JSON.parse(localStorage.getItem("pw.v1." + k));
    const write = (k, v) =>
      localStorage.setItem("pw.v1." + k, JSON.stringify(v));
    const plan = read("plan");
    delete plan.confirmedTrip;
    write("plan", plan);
    write(
      "quotes",
      read("quotes").map(({ dateRule, template, origin, ...legacy }) => legacy),
    );
  });
  await page.reload();
  await btn("确认行程并比价").click();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().textContent(),
    "¥198",
  );
  await page.getByRole("button", { name: /我的方案/ }).click();
  await dialog.getByText(/已确认的个人报价/).waitFor();
  await btn("关闭", dialog).click();
  note(
    "manual price entry, pending quote excluded until confirmed, V1 stored trip, quotes and snapshot",
  );
  await checkV21({
    page,
    work,
    btn,
    link,
    dialog,
    reset,
    visit,
    fixture,
    reviewUploaded,
    fits,
    note,
  });
  await checkV22({ page, work, btn, dialog, reset, visit, fits, note });
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ["home", "smart", "annual", "compare", "scan"]) {
      await visit(route);
      await fits();
    }
  }
  note("five viewport sizes across all pages");
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  note("zero runtime errors and no external requests");
} catch (e) {
  console.error("FAIL", e, "browser errors", errors);
  console.error((await page.locator("body").innerText()).slice(0, 2400));
  await page.screenshot({ path: path.join(work, "failure.png") });
  process.exitCode = 1;
} finally {
  await ctx.close();
}
