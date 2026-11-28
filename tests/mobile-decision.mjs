import { chromium, devices } from "playwright-core";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { defaultPlan, contextKey } from "../src/data.js";
const work = path.resolve(process.env.PARKWISE_QA_DIR || ".qa/touch"),
  base = process.env.PARKWISE_URL || "http://127.0.0.1:4183";
await mkdir(path.join(work, "tmp"), { recursive: true });
const ctx = await chromium.launchPersistentContext(path.join(work, "profile"), {
  ...devices["iPhone 13"],
  headless: true,
  executablePath:
    process.env.PARKWISE_CHROME ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: [
    "--disable-breakpad",
    "--disable-crash-reporter",
    "--disk-cache-dir=" + path.join(work, "cache"),
  ],
  env: { ...process.env, TMPDIR: path.join(work, "tmp") },
});
try {
  const page = ctx.pages()[0],
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/#home");
  const plan = {
    ...defaultPlan(),
    date: "2098-12-06",
    guests: { adult: 3 },
    budget: 590,
    priorities: { potter: 2, hippogriff: 1 },
  };
  plan.confirmedTrip = contextKey(plan);
  await page.evaluate((p) => {
    localStorage.clear();
    sessionStorage.clear();
    for (const [k, v] of Object.entries({ plan: p, demo: true, step: 4 }))
      localStorage.setItem("pw.v1." + k, JSON.stringify(v));
  }, plan);
  await page.goto(base + "/#smart");
  await page.reload();
  await page.locator(".result-detail").waitFor();
  const matrix = page.locator(".matrix-scroll").last();
  const usable = () =>
    page.evaluate(
      () =>
        navigator.maxTouchPoints > 0 &&
        document.documentElement.scrollWidth <= innerWidth,
    );
  assert.ok(await usable());
  await matrix.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const box = await matrix.boundingBox(),
    x = box.x + box.width * 0.88,
    y = box.y + box.height * 0.55;
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let i = 1; i <= 8; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x - i * 22, y }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForFunction(
    () => document.querySelector(".ride-matrix").parentElement.scrollLeft > 0,
  );
  const pinned = await matrix.locator("tbody th").first().boundingBox();
  assert.ok(Math.abs(pinned.x - box.x) < 3);
  const select = page.getByLabel("查看可行价格点");
  await select.selectOption({ index: 0 });
  await page.getByRole("button", { name: "采用此总预算", exact: true }).tap();
  await page.waitForFunction(
    () =>
      !document.querySelector(".calculating") &&
      document.getElementById("unit-limit").value === "480",
  );
  const adopt = page.getByRole("button", {
    name: "采用此方案，生成购票清单",
    exact: true,
  });
  await adopt.scrollIntoViewIfNeeded();
  const bounds = await adopt.boundingBox();
  assert.ok(bounds.height >= 44);
  await adopt.tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "我的购票清单" }).waitFor();
  const task = dialog.locator("article.purchase-task").first();
  await task.getByLabel("购买进度").selectOption("checked");
  await task.getByRole("button", { name: "保存进度" }).tap();
  await task
    .locator(".task-heading")
    .getByText("已核对", { exact: true })
    .waitFor();
  await page.screenshot({ path: path.join(work, "iphone-checklist.png") });
  assert.ok(await usable());
  assert.deepEqual(errors, []);
  console.log(
    "PASS iPhone 13 touch emulation: swipe a pinned matrix, tap an actual threshold, adopt a plan, record progress. CTA height",
    bounds.height,
  );
} finally {
  await ctx.close();
}
