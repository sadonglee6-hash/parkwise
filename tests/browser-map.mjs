import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { chromium, devices } from "playwright-core";
import { defaultPlan, contextKey, dayAfter } from "../src/data.js";
import {
  makeSnapshot,
  purchaseStorageKey,
  setTaskProgress,
} from "../src/purchase.js";
import { zonePlaces, mapPlaces } from "../src/mapPlaces.js";
import { mapExperiences } from "../src/mapExperiences.js";
import { mappedPosition } from "../src/mapTrip.js";

const output = path.resolve(process.env.PARKWISE_QA_DIR || ".qa/map");
const site = new URL(process.env.PARKWISE_URL || "http://127.0.0.1:4185/");
site.pathname = site.pathname.replace(/\/?$/, "/");
site.hash = "";
const route = (name) => new URL("#" + name, site).href;
const scenes = {
  "哈利·波特的魔法世界": "magic",
  变形金刚基地: "machine",
  侏罗纪世界努布拉岛: "jurassic",
  功夫熊猫盖世之地: "panda",
  小黄人乐园: "minions",
  好莱坞: "hollywood",
  未来水世界: "waterworld",
};
const potter = "哈利·波特与禁忌之旅";
const flyer = "鹰马飞行";
const plan = {
  ...defaultPlan(),
  date: "2098-12-06",
  days: 2,
  guests: { adult: 2 },
  priorities: {},
  interests: [],
};
plan.confirmedTrip = contextKey(plan);
const day2 = dayAfter(plan.date, 1);

function recordFixture() {
  const ticket = (date, guest, entry, fixed) => ({
    id: entry ? "admission" : "express-potter",
    name: entry ? "测试入园票" : "测试单项优速通",
    price: entry ? 450 : 110,
    qty: guest.length,
    entry,
    fixed,
    date,
    guests: guest,
  });
  const lines = [
    ticket(plan.date, ["成人1", "成人2"], true, []),
    ticket(day2, ["成人1", "成人2"], true, []),
    ticket(plan.date, ["成人1"], false, ["potter"]),
    ticket(plan.date, ["成人2"], false, ["potter"]),
    ticket(day2, ["成人2"], false, ["potter"]),
  ];
  let record = makeSnapshot(
    plan,
    { lines, total: 2130, coverage: { potter: 2 } },
    "地图回归行程",
    "personal",
    [],
    true,
  );
  record = setTaskProgress(record, "item-2", "purchased", 110);
  return setTaskProgress(record, "item-4", "abandoned");
}

async function noOverflow(page) {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "页面发生横向溢出",
  );
}

async function until(check, message) {
  const limit = Date.now() + 7000;
  let actual;
  do {
    actual = await check();
    if (actual) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  } while (Date.now() < limit);
  assert.fail(message);
}

async function startMap(page) {
  await page.goto(route("home"), { waitUntil: "domcontentloaded" });
  const snapshot = recordFixture();
  await page.evaluate(
    ({ plan, key, snapshot }) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("pw.v1.plan", JSON.stringify(plan));
      localStorage.setItem("pw.v1.step", "2");
      localStorage.setItem(key, JSON.stringify(snapshot));
    },
    { plan, key: purchaseStorageKey(snapshot.id), snapshot },
  );
  // Reload the same origin so the normal V2.2 stores read the seeded adopted plan.
  await page.reload({ waitUntil: "domcontentloaded" });
  const geography = page.waitForResponse(
    (response) =>
      response.url() === new URL("map/geography.geojson", site).href,
  );
  await page.goto(route("map"), { waitUntil: "domcontentloaded" });
  const response = await geography;
  assert.equal(response.status(), 200);
  const geo = await response.json();
  assert.equal(geo.type, "FeatureCollection");
  assert.match(geo.metadata.attribution, /OpenStreetMap/);
  assert.match(geo.metadata.source, /^https:\/\/api\.openstreetmap\.org\//);
  assert.match(geo.metadata.upstreamSha256, /^[0-9a-f]{64}$/);
  for (const kind of [
    "path",
    "building",
    "water",
    "vegetation",
    "gate",
    "service",
  ]) {
    assert.ok(
      geo.features.some(
        (f) =>
          f.properties.kind === kind &&
          /^(node|way|relation)\/\d+$/.test(f.properties.osm),
      ),
      "缺少真实 OSM 图层 " + kind,
    );
  }
  await page.locator(".zone-marker img").first().waitFor();
  await page.waitForFunction(
    () => document.querySelectorAll(".zone-marker img").length === 7,
  );
  const ground = page
    .locator(".park-canvas svg")
    .filter({ has: page.locator("defs #pw-map-water") });
  assert.ok(
    (await ground.locator("g > path").count()) >=
      geo.features.filter((f) => f.properties.kind === "building").length,
  );
  return geo;
}

async function zoneAnchors(page) {
  const symbols = await page
    .locator(".zone-marker")
    .evaluateAll(async (nodes) =>
      Promise.all(
        nodes.map(async (node) => {
          const image = node.querySelector("img");
          await image.decode();
          const position = new DOMMatrixReadOnly(
            getComputedStyle(node).transform,
          );
          return {
            name: node.querySelector(".zone-name").textContent,
            path: image.currentSrc,
            width: image.naturalWidth,
            x: position.m41,
            y: position.m42,
          };
        }),
      ),
    );
  assert.equal(symbols.length, 7);
  assert.deepEqual(
    symbols.map((s) => s.name).sort(),
    Object.keys(scenes).sort(),
  );
  for (const s of symbols) {
    assert.equal(
      s.path,
      new URL("map/art/" + scenes[s.name] + ".svg", site).href,
    );
    assert.ok(s.width > 0);
    const anchor = zonePlaces[s.name];
    assert.match(
      anchor.sourceUrl,
      /^https:\/\/(www\.)?openstreetmap\.org\/(?:node|way|relation)\/\d+/,
    );
    const [lat, lng] = anchor.position;
    assert.ok(lat > 39.84 && lat < 39.88 && lng > 116.65 && lng < 116.7);
    s.mx = (lng * Math.PI) / 180;
    s.my = -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  }
  // Check visible Leaflet marker anchors, independently projecting the raw WGS84 coordinates.
  // Art can be offset to avoid collisions, but its map anchor must remain on the source site.
  const first = symbols[0];
  let dot = 0,
    length = 0;
  for (const s of symbols.slice(1)) {
    const dx = s.mx - first.mx,
      dy = s.my - first.my;
    dot += dx * (s.x - first.x) + dy * (s.y - first.y);
    length += dx * dx + dy * dy;
  }
  const scale = dot / length;
  assert.ok(scale > 0);
  for (const s of symbols)
    assert.ok(
      Math.hypot(
        s.x - first.x - scale * (s.mx - first.mx),
        s.y - first.y - scale * (s.my - first.my),
      ) < 2.5,
      "地理投影偏离来源锚点 " + s.name,
    );
}

async function layers(page, enable) {
  const button = page.getByRole("button", { name: "图层", exact: true });
  if ((await button.getAttribute("aria-expanded")) !== "true")
    await button.click();
  await page.getByLabel("公共服务设施", { exact: true }).setChecked(enable);
  await button.click();
}

async function extent(page) {
  return page.locator(".facility-marker").evaluateAll((markers) => {
    const xy = markers.map((node) => {
      const r = node.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
    return xy.reduce(
      (max, a) =>
        Math.max(max, ...xy.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]))),
      0,
    );
  });
}

async function mapPixel(page, mobile) {
  const canvas = page.locator(".park-canvas");
  await canvas.evaluate((n) =>
    n.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  return canvas.evaluate((el, mobile) => {
    const r = el.getBoundingClientRect(),
      valid = (x, y) => {
        const hit = document.elementFromPoint(x, y);
        return (
          hit &&
          el.contains(hit) &&
          (mobile || !hit.closest(".pw-marker, .leaflet-tooltip"))
        );
      };
    const margin = mobile ? 64 : 30;
    for (const fy of [0.48, 0.32, 0.6, 0.23, 0.7, 0.42])
      for (const fx of [0.5, 0.38, 0.65, 0.27, 0.73]) {
        const x = r.left + r.width * fx,
          y = r.top + r.height * fy;
        if (
          y < 20 ||
          y >= innerHeight - 30 ||
          x < margin ||
          x > innerWidth - margin
        )
          continue;
        if (valid(x, y) && (!mobile || (valid(x - 21, y) && valid(x + 21, y))))
          return { x, y };
      }
    throw Error("地图未留出可执行手势的地表");
  }, mobile);
}

async function desktopNavigation(page) {
  await layers(page, true);
  const initial = await extent(page);
  assert.ok(initial > 20);
  await page.getByRole("button", { name: "放大地图" }).click();
  await until(
    async () => (await extent(page)) > initial * 1.25,
    "放大按钮未改变地理要素的像素间距",
  );
  await page.getByRole("button", { name: "缩小地图" }).click();
  await until(
    async () => Math.abs((await extent(page)) - initial) < 3,
    "缩小未恢复地图比例",
  );
  const p = await mapPixel(page, false);
  const pane = page.locator(".park-canvas .leaflet-map-pane");
  const transform = () => pane.evaluate((el) => getComputedStyle(el).transform);
  const before = await transform();
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 58, p.y - 36, { steps: 10 });
  await page.mouse.up();
  await until(async () => (await transform()) !== before, "鼠标拖动未平移地图");
  await page.getByRole("button", { name: "全园视图", exact: true }).click();
  await until(
    async () => (await page.locator(".zone-marker img").count()) === 7,
    "全园视图未恢复七区插画",
  );
  await layers(page, false);
}

async function pinch(ctx, page) {
  await layers(page, true);
  const before = await extent(page),
    p = await mapPixel(page, true);
  assert.ok(before > 20);
  const cdp = await ctx.newCDPSession(page);
  const touches = (r) => [
    { id: 1, x: p.x - r, y: p.y },
    { id: 2, x: p.x + r, y: p.y },
  ];
  try {
    await cdp.send("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 5,
    });
    assert.ok(await page.evaluate(() => navigator.maxTouchPoints >= 2));
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: touches(20),
    });
    for (let r = 24; r <= 60; r += 4) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: touches(r),
      });
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } finally {
    await cdp.detach();
  }
  await until(
    async () => (await extent(page)) > before * 1.35,
    "双指手势未放大地图地理要素",
  );
  assert.ok(
    await page.evaluate(() => Math.abs(visualViewport.scale - 1) < 0.02),
    "手势放大了整个网页",
  );
  await page.getByRole("button", { name: "全园视图", exact: true }).tap();
  await layers(page, false);
}

async function checkListAndFilters(page, mobile) {
  const layerButton = page.getByRole("button", { name: "图层", exact: true });
  await layerButton.click();
  const artLayer = page.getByLabel("景区插画和名称");
  await artLayer.uncheck();
  await until(
    async () => (await page.locator(".zone-marker").count()) === 0,
    "关闭景区牌签后应保留项目图层",
  );
  assert.ok((await page.locator(".ride-marker").count()) > 0);
  await artLayer.check();
  await layerButton.click();
  const list = page.locator(".map-list > li");
  assert.equal(await list.count(), mapExperiences.length);
  const allIds = await page
    .locator(".ride-marker")
    .evaluateAll((ms) => ms.flatMap((m) => m.dataset.rides.split(" ")));
  assert.equal(
    new Set(allIds).size,
    Object.values(mapPlaces).filter(mappedPosition).length,
    "每个已定位项目应在独立或聚类图钉中出现",
  );
  const handle = page.locator(".sheet-handle");
  if (mobile) {
    assert.equal(await handle.getAttribute("aria-expanded"), "false");
    await handle.tap();
    assert.equal(await handle.getAttribute("aria-expanded"), "true");
    await handle.tap();
    assert.equal(await handle.getAttribute("aria-expanded"), "false");
  }
  const search = page.getByRole("searchbox", { name: "搜索项目名称" });
  await search.fill("侏罗纪营地");
  assert.equal(await list.count(), 1);
  assert.match(await list.innerText(), /仅定位至景区/);
  await list.getByRole("button").click();
  assert.equal(
    new URL(
      await page
        .locator(".map-detail")
        .getByRole("link", { name: "在园方地图查看此项目" })
        .getAttribute("href"),
    ).searchParams.get("nid"),
    "481",
  );
  await page
    .locator(".map-detail")
    .getByRole("heading", { name: "仅定位至景区" })
    .waitFor();
  await page
    .locator(".map-detail")
    .getByRole("button", { name: "有时间就玩", exact: true })
    .click();
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("pw.v1.plan")).mapWishes[
          "camp-jurassic"
        ],
    ),
    1,
  );
  await page.getByRole("button", { name: "全园视图", exact: true }).click();
  await search.fill("禁忌之旅");
  assert.equal(await list.count(), 1);
  assert.match(await list.innerText(), /禁忌之旅/);
  await search.fill("没有这项体验");
  await page.getByText("没有符合这些条件的项目。", { exact: true }).waitFor();
  await page.getByRole("button", { name: "清除筛选", exact: true }).click();
  const zone = page.getByRole("combobox", { name: "按主题景区筛选" }),
    type = page.getByRole("combobox", { name: "按体验类型筛选" });
  if (mobile)
    await page.getByRole("button", { name: "筛选", exact: true }).tap();
  await zone.selectOption("哈利·波特的魔法世界");
  await until(
    async () =>
      (await list.count()) ===
      mapExperiences.filter((x) => x.zone === "哈利·波特的魔法世界").length,
    "所属景区筛选不正确",
  );
  await type.selectOption("家庭过山车");
  assert.equal(await list.count(), 1);
  assert.match(await list.innerText(), /鹰马飞行/);
  await page.getByRole("button", { name: "全园视图", exact: true }).click();
  await until(
    async () =>
      (await list.count()) === mapExperiences.length &&
      (await page.locator(".zone-marker img").count()) === 7,
    "复位未清空筛选",
  );
  // Focus an actual map label and open an attraction at its geographic marker.
  const focus = page.getByRole("button", {
    name: "哈利·波特的魔法世界 · 聚焦景区",
    exact: true,
  });
  await focus.click();
  await until(
    async () => (await zone.inputValue()) === "哈利·波特的魔法世界",
    "景区地标未聚焦",
  );
  await page.locator('.ride-marker[data-rides="potter"]').click();
  const detail = page.locator(".map-detail");
  await detail.getByRole("heading", { name: new RegExp(potter) }).waitFor();
  const source = detail.getByRole("link", { name: "查看位置依据" });
  assert.match(
    await source.getAttribute("href"),
    /openstreetmap\.org\/(way|node|relation)\/\d+/,
  );
  assert.ok(
    await detail.getByRole("heading", { name: "设施点位" }).isVisible(),
  );
  await detail.getByRole("button", { name: "非玩不可", exact: true }).click();
  assert.equal(
    await detail
      .getByRole("button", { name: "非玩不可", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await detail.getByRole("button", { name: "返回项目列表" }).click();
  await page
    .locator(".map-list")
    .getByRole("button", { name: new RegExp(flyer) })
    .click();
  await detail.getByRole("button", { name: "有时间就玩", exact: true }).click();
  await page.getByRole("button", { name: "全园视图", exact: true }).click();
  await page.getByRole("button", { name: "只看心愿", exact: true }).click();
  assert.equal(await list.count(), 3);
  await noOverflow(page);
}

async function smartSync(page) {
  await page.locator(".map-planner-link").click();
  const atlas = page.locator(".wish-atlas");
  await atlas.waitFor();
  await atlas.getByLabel("侏罗纪营地的游览心愿优先级").selectOption("2");
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("pw.v1.plan")).mapWishes[
          "camp-jurassic"
        ],
    ),
    2,
  );
  await atlas
    .locator(".wish-dock")
    .getByRole("button", { name: /心愿清单/ })
    .click();
  const modal = page.getByRole("dialog"),
    p = modal.getByRole("combobox", { name: /禁忌之旅.*心愿优先级/ }),
    h = modal.getByRole("combobox", { name: /鹰马飞行.*心愿优先级/ });
  assert.equal(await p.inputValue(), "2");
  assert.equal(await h.inputValue(), "1");
  await h.selectOption("2");
  await page.goto(route("map/place/hippogriff"));
  await page
    .locator(".map-detail")
    .getByRole("button", { name: "非玩不可", pressed: true })
    .waitFor();
}

async function datedPurchase(page) {
  await page.goto(route("map/place/potter"));
  const detail = page.locator(".map-detail"),
    opts = page.locator(".map-trip-options");
  await detail.getByRole("heading", { name: new RegExp(potter) }).waitFor();
  if (!(await opts.evaluate((n) => n.open)))
    await opts.locator("summary").click();
  const date = opts.getByLabel("权益日期"),
    person = opts.getByLabel("同行游客");
  assert.equal(await date.inputValue(), plan.date);
  const status = (title) => detail.locator("li").filter({ hasText: title });
  assert.match(
    await status("已确认购买").innerText(),
    /已确认购买 1\/2 人[\s\S]*成人1/,
  );
  assert.match(
    await status("计划购买").innerText(),
    /计划购买 1\/2 人[\s\S]*成人2/,
  );
  const pin = page.locator('.ride-marker[data-rides~="potter"]');
  assert.equal(await pin.locator(".pass-purchased").count(), 1);
  assert.equal(await pin.locator(".pass-planned").count(), 1);
  await person.selectOption("adult-2");
  assert.equal(await status("已确认购买").count(), 0);
  assert.match(await status("计划购买").innerText(), /1\/1 人[\s\S]*成人2/);
  await date.selectOption(day2);
  assert.equal(await status("计划购买").count(), 0);
  assert.match(await status("已放弃购买").innerText(), /1\/1 人[\s\S]*成人2/);
  assert.equal(await pin.locator(".pass-abandoned").count(), 1);
  assert.equal(await pin.locator(".pass-purchased, .pass-planned").count(), 0);
  await person.selectOption("adult-1");
  await detail.getByText(/没有对应的优速通记录/).waitFor();
  await noOverflow(page);
}

await mkdir(output, { recursive: true });
// A fresh run directory prevents concurrent tests from sharing or removing a browser profile.
const run = await mkdtemp(path.join(output, "map-run-"));
try {
  for (const mobile of [false, true]) {
    const name = mobile ? "iphone13" : "desktop";
    const root = path.join(run, name),
      tmp = path.join(root, "tmp");
    await mkdir(tmp, { recursive: true });
    const ctx = await chromium.launchPersistentContext(
      path.join(root, "profile"),
      {
        ...(mobile
          ? devices["iPhone 13"]
          : { viewport: { width: 1440, height: 960 } }),
        headless: true,
        executablePath:
          process.env.PARKWISE_CHROME ||
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        artifactsDir: root,
        downloadsPath: root,
        args: [
          "--disable-breakpad",
          "--disable-crash-reporter",
          "--disk-cache-dir=" + path.join(root, "cache"),
        ],
        env: { ...process.env, TMPDIR: tmp },
      },
    );
    try {
      const page = ctx.pages()[0],
        errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(12000);
      await startMap(page);
      await zoneAnchors(page);
      await noOverflow(page);
      await page.screenshot({
        path: path.join(output, name + "-map-overview.png"),
      });
      if (mobile) {
        await pinch(ctx, page);
      } else await desktopNavigation(page);
      await checkListAndFilters(page, mobile);
      await smartSync(page);
      await datedPurchase(page);
      await page.screenshot({
        path: path.join(output, name + "-map-details.png"),
      });
      assert.deepEqual(errors, []);
      console.log(
        "PASS",
        name,
        "sourced geography, seven projected anchors, official play and show listings, area-only entries, filters and focus, synchronized wishes, dated/person-specific plan and purchase states,",
        mobile
          ? "touch sheet and two-finger zoom."
          : "mouse pan and zoom controls.",
      );
    } finally {
      await ctx.close();
    }
  }
} finally {
  await rm(run, { recursive: true, force: true });
}
