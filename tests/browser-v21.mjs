import assert from "node:assert/strict";
import path from "node:path";
export async function checkV21({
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
}) {
  await reset();
  await page.setViewportSize({ width: 390, height: 844 });
  await link("帮我制定购票计划").click();
  await btn("填写出行计划").click();
  await btn("增加儿童").click();
  await btn("确认行程，选择心愿项目").click();
  await btn("经典电影").click();
  await btn("奇幻探索").click();
  await btn("查看我的推荐").click();
  await page.getByRole("heading", { name: "为你推荐的环球心愿清单" }).waitFor();
  assert.ok((await page.locator(".atlas-card .reason").count()) > 0);
  await page.locator(".atlas-limits summary").first().click();
  await page
    .locator(".atlas-limits[open]")
    .getByRole("link", { name: "官方安全说明" })
    .waitFor();
  await btn("一键加入推荐").click();
  assert.ok((await page.locator(".dock-count").innerText()).includes("6"));
  await page.locator(".dock-count").click();
  const rows = dialog.locator(".wish-row");
  assert.equal(await rows.count(), 6);
  await rows.first().locator("select").selectOption("2");
  await rows.first().getByRole("button", { name: "替换" }).click();
  await btn("换成这个项目").first().click();
  assert.equal(await rows.count(), 6);
  await rows.last().getByRole("button", { name: /移除/ }).click();
  assert.equal(await rows.count(), 5);
  await btn("完成", dialog).click();
  await btn("室外项目").click();
  assert.ok(
    (await page.locator(".atlas-type").allTextContents()).every((t) =>
      t.includes("室外"),
    ),
  );
  await btn("室内项目").click();
  assert.ok(
    (await page.locator(".atlas-type").allTextContents()).every(
      (t) => t.includes("室内") && !t.includes("室内外"),
    ),
  );
  await btn("过山车").click();
  assert.ok(
    (await page.locator(".atlas-type").allTextContents()).every((t) =>
      t.includes("过山车"),
    ),
  );
  await page.getByLabel("按主题景区筛选").selectOption("未来水世界");
  assert.equal(await page.locator(".atlas-card").count(), 0);
  await btn("查看全部项目").click();
  await btn("演出与拍照").click();
  assert.ok((await page.locator(".atlas-card").count()) > 1);
  await btn("已加入心愿").click();
  assert.equal(await page.locator(".atlas-card").count(), 5);
  await btn("为我推荐").click();
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.locator(".atlas-heading").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(work, "atlas-desktop.png") });
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await fits();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .locator(".atlas-heading")
    .evaluate((el) =>
      el.scrollIntoView({ block: "start", behavior: "instant" }),
    );
  await page.screenshot({ path: path.join(work, "atlas-mobile.png") });
  await page.locator(".dock-count").click();
  await btn("清空心愿", dialog).click();
  await btn("确认清空已加入的心愿", dialog).click();
  await btn("完成", dialog).click();
  await btn("全部项目").click();
  await page
    .getByRole("button", { name: /哈利·波特与禁忌之旅.*非玩不可/ })
    .click();
  await btn("设置消费偏好").click();
  await btn("生成购票方案").click();
  await page.locator(".result-detail").waitFor();
  assert.match(await page.locator(".interest-basis").innerText(), /禁忌之旅/);
  await visit("compare");
  await page.locator(".quote-card").first().waitFor();
  await visit("home");
  await link("帮我制定购票计划").click();
  await btn("继续上一次规划", dialog).click();
  await page.locator(".interest-basis").waitFor();
  await visit("home");
  await link("帮我制定购票计划").click();
  await btn("开始新的规划", dialog).click();
  const newPlan = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("pw.v1.plan")),
  );
  assert.deepEqual(newPlan.priorities, {});
  assert.deepEqual(newPlan.interests, []);
  note(
    "interest selection, recommendations with official restrictions, eight filters, replacing, clearing, saved progress and fresh planning",
  );

  await reset();
  await link("上传截图，开始比价").click();
  const child = await fixture("child-offer", [
    "儿童一日门票",
    "实付 ￥320.00",
    "适用人数：1人",
    "优速通权益：无",
    "优惠资格：仅限新客",
  ]);
  await reviewUploaded(child);
  assert.equal(
    await dialog.getByLabel("适用票种", { exact: true }).inputValue(),
    "child",
  );
  assert.equal(await dialog.getByLabel("套餐类型").inputValue(), "day");
  // The image is the evidence. Correct uncertain OCR fields through the same personal quote form.
  await dialog.getByLabel("每份实际支付价格（元）").fill("320");
  await dialog.locator(".advanced-fields>summary").click();
  await dialog.getByLabel("优惠资格或其他限制").fill("仅限新客");
  await dialog.locator(".advanced-fields>summary").click();
  await dialog.getByLabel("购票渠道", { exact: true }).selectOption("飞猪");
  await dialog.getByLabel("适用日期", { exact: true }).selectOption("any");
  await dialog.getByLabel(/我已核实实付总价/).check();
  await btn("确认并导入报价", dialog).click();
  await link("计算购票方案").click();
  await btn("减少成人").click();
  await btn("减少成人").click();
  await btn("增加儿童").click();
  await btn("确认行程并比价").click();
  await page
    .getByRole("heading", { name: "已有门票，待核对本次适用条件" })
    .waitFor();
  await page.getByRole("button", { name: /核对本次适用条件 ·/ }).click();
  await dialog.getByText(/新客/).waitFor();
  await btn("确认本次行程满足条件", dialog).click();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().innerText(),
    "¥320",
  );
  await btn("调整行程").click();
  await page.getByLabel("计划入园日期").fill("2098-12-06");
  await btn("确认行程，选择心愿项目").click();
  await page.locator(".steps button").nth(3).click();
  await page
    .getByRole("heading", { name: "已有门票，待核对本次适用条件" })
    .waitFor();
  const persisted = await page.evaluate(
    () => JSON.parse(localStorage.getItem("pw.v1.quotes"))[0],
  );
  assert.equal(persisted.confirmed, true);
  assert.equal(persisted.price, 320);
  note(
    "child-ticket OCR with negative express statement, product confirmed before trip, targeted trip-only approval after date change",
  );

  await reset();
  await link("上传截图，开始比价").click();
  const two = await fixture("two-day", [
    "2日联票（成人票）",
    "实际支付：640元",
    "适用人数：1人",
    "适用票种：成人票",
    "首次入园日期：2098年12月6日",
    "从首日起连续使用两天",
    "包含入园门票",
  ]);
  await reviewUploaded(two);
  assert.equal(await dialog.getByLabel("套餐类型").inputValue(), "multi");
  assert.equal(
    await dialog.getByLabel("首次入园日期", { exact: true }).inputValue(),
    "2098-12-06",
  );
  assert.equal(
    await dialog.getByLabel("多日使用方式").inputValue(),
    "consecutive",
  );
  await dialog.getByLabel(/我已核实实付总价/).check();
  await btn("确认并导入报价", dialog).click();
  await link("计算购票方案").click();
  await page.getByLabel("计划入园日期").fill("2098-12-06");
  await page.getByLabel("游玩天数").selectOption("2");
  await btn("减少成人").click();
  await btn("确认行程并比价").click();
  await page.locator(".result-detail").waitFor();
  assert.equal(
    await page.locator(".result-ticket strong").first().innerText(),
    "¥640",
  );
  await page.locator(".line-items summary").first().click();
  await page.getByText(/实际入园日：2098-12-06、2098-12-07/).waitFor();
  note(
    "multi-day OCR, first-use date, continuous product paired with both actual admission dates",
  );
  await visit("scan");
  const shortDate = await fixture("no-year", [
    "成人一日门票",
    "实际支付：480元",
    "适用人数：1人",
    "入园日期：12月6日",
  ]);
  await reviewUploaded(shortDate);
  assert.equal(
    await dialog.getByLabel("适用日期", { exact: true }).inputValue(),
    "unknown",
  );
  await dialog.getByRole("button", { name: "采用入园日 2098-12-06" }).click();
  assert.equal(
    await dialog.getByLabel("指定入园日", { exact: true }).inputValue(),
    "2098-12-06",
  );
  await btn("取消", dialog).click();
  note(
    "OCR missing year offered the confirmed itinerary year only after explicit selection",
  );
}
