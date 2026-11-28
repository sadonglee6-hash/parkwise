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
try {
  await visit("home");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.screenshot({
    path: path.join(work, "desktop.png"),
    fullPage: true,
  });
  await fits();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: path.join(work, "mobile.png"),
    fullPage: true,
  });
  await fits();
  note("desktop/mobile home");
  await page.getByRole("link", { name: "开始智能计算", exact: true }).click();
  await page.getByRole("button", { name: "增加儿童" }).click();
  await page.getByRole("button", { name: "选择心愿项目" }).click();
  await page
    .getByRole("button", { name: /哈利·波特与禁忌之旅.*非玩不可/ })
    .click();
  await page.getByRole("button", { name: /侏罗纪世界大冒险 非玩不可/ }).click();
  await page.getByRole("button", { name: "好莱坞", exact: true }).click();
  await page
    .getByRole("button", { name: /灯光，摄像，开拍！ 有时间就玩/ })
    .click();
  await fits();
  await page.getByRole("button", { name: "设置消费偏好" }).click();
  await page.getByRole("slider", { name: "每人购票预算" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "生成购票方案" }).click();
  await page.getByText("平衡推荐 · 购买清单", { exact: true }).waitFor();
  await fits();
  await page.getByRole("button", { name: /体验优先/ }).click();
  await page.getByRole("button", { name: "保存方案", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出分享卡片" }).click();
  const file = await download;
  await file.saveAs(path.join(work, "card-qa.png"));
  assert.ok(file.suggestedFilename().includes(".png"));
  note("wizard, combinations, save and PNG export");
  await page.getByRole("button", { name: /我的方案/ }).click();
  await page
    .getByRole("dialog")
    .getByText(/体验优先/)
    .first()
    .waitFor();
  await page.getByRole("button", { name: "关闭", exact: true }).click();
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
  await visit("compare");
  await page.getByRole("button", { name: "添加报价", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("商品名称").fill("测试单日门票");
  await dialog.getByLabel("每份实际支付价格（元）").fill("375");
  await dialog.getByLabel("入园权益").selectOption("yes");
  await dialog.getByLabel(/我已核实/).check();
  await dialog.getByRole("button", { name: "保存报价" }).click();
  await page.getByRole("heading", { name: "测试单日门票" }).waitFor();
  assert.equal(
    await page.getByLabel("使用演示报价", { exact: false }).isChecked(),
    false,
  );
  await page.getByRole("button", { name: "编辑", exact: true }).click();
  await dialog.getByLabel("每份实际支付价格（元）").fill("325");
  await dialog.getByRole("button", { name: "保存报价" }).click();
  await page.reload();
  await page.getByText("¥325", { exact: false }).first().waitFor();
  await visit("smart");
  await page
    .getByText("体验优先 · 购买清单", { exact: true })
    .or(page.getByText("平衡推荐 · 购买清单", { exact: true }))
    .first()
    .waitFor();
  assert.ok(
    (
      await page.locator(".result-ticket strong").first().textContent()
    ).includes("975"),
  );
  note("quote edit, persist and recalculate");
  const fixture = await ctx.newPage();
  await fixture.setViewportSize({ width: 960, height: 450 });
  await fixture.setContent(
    '<html lang="zh-CN"><body style="background:white;color:black;padding:34px;font:34px Arial,PingFang SC,sans-serif"><div>北京环球 单日门票</div><br/><div>实付 ¥399.00</div><div>适用人数：1人</div><div>包含入园门票</div></body></html>',
  );
  await fixture.screenshot({ path: path.join(work, "receipt.png") });
  await fixture.setContent('<body style="background:white;"></body>');
  await fixture.screenshot({ path: path.join(work, "blank.png") });
  await fixture.close();
  await visit("scan");
  await page
    .locator("input[type=file]")
    .setInputFiles([
      path.join(work, "receipt.png"),
      path.join(work, "blank.png"),
    ]);
  await page
    .getByRole("button", { name: "核对并导入" })
    .nth(1)
    .waitFor({ timeout: 110000 });
  await page.getByRole("button", { name: "核对并导入" }).first().click();
  console.log(
    "OCR fields",
    await dialog.getByLabel("商品名称").inputValue(),
    await dialog.getByLabel("每份实际支付价格（元）").inputValue(),
  );
  assert.equal(
    +(await dialog.getByLabel("每份实际支付价格（元）").inputValue()),
    399,
  );
  await dialog.getByLabel("商品名称").fill("截图单日票");
  await dialog.getByLabel("每份适用人数").fill("1");
  await dialog.getByLabel("入园权益").selectOption("yes");
  await dialog.getByLabel(/我已核实/).check();
  await dialog.getByRole("button", { name: "确认并导入报价" }).click();
  await page.getByRole("button", { name: "核对并导入" }).click();
  assert.equal(
    await dialog.getByLabel("每份实际支付价格（元）").inputValue(),
    "",
  );
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await fits();
  await page.getByRole("link", { name: "查看套餐比价" }).click();
  await page.getByRole("heading", { name: "截图单日票" }).waitFor();
  await page
    .locator(".quote-card")
    .filter({ hasText: "截图单日票" })
    .getByRole("button", { name: "删除" })
    .click();
  await dialog.getByRole("button", { name: "删除报价" }).click();
  assert.equal(
    await page.getByRole("heading", { name: "截图单日票" }).count(),
    0,
  );
  await fits();
  note("multi-image local OCR, empty image, confirmation, import and delete");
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
