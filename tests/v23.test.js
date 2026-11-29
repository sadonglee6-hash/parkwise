import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { rides } from "../src/catalog.js";
import { defaultPlan } from "../src/data.js";
import { mapExperiences } from "../src/mapExperiences.js";
import { atlas } from "../src/interests.js";
import { mapPlaces, mapPlaceSource, zonePlaces } from "../src/mapPlaces.js";
import {
  adoptedRecord,
  currentMapRecord,
  editMapWish,
  visibleMapWishes,
  filterMapRides,
  mappedPosition,
  mapRights,
  precisionOf,
  priorityLabel,
  sameTrip,
  themes,
} from "../src/mapTrip.js";
import { makeSnapshot, setTaskProgress } from "../src/purchase.js";

const geo = JSON.parse(
  readFileSync(new URL("../public/map/geography.geojson", import.meta.url)),
);
const layer = (kind) =>
  geo.features.filter((feature) => feature.properties.kind === kind);
const ringOf = (feature) => feature.geometry.coordinates[0];

function contains(ring, [x, y]) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = ring[i - 1],
      [bx, by] = ring[i];
    if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay))
      inside = !inside;
  }
  return inside;
}

test("全部地图条目都有来源，已定位的设施和 7 个景区位于园内", () => {
  assert.equal(rides.length, 15);
  const zones = [...new Set(rides.map((ride) => ride.zone))].sort();
  assert.equal(zones.length, 7);
  assert.deepEqual(
    Object.keys(mapPlaces).sort(),
    mapExperiences.map((ride) => ride.id).sort(),
  );
  assert.deepEqual(Object.keys(zonePlaces).sort(), zones);
  assert.deepEqual(Object.keys(themes).sort(), zones);
  assert.equal(mapPlaceSource.coordinates, "WGS84");
  assert.match(mapPlaceSource.checkedOn, /^\d{4}-\d\d-\d\d$/);
  const boundary = ringOf(layer("boundary")[0]);
  const polygons = new Map(
    geo.features
      .filter((f) => f.geometry.type === "Polygon")
      .map((f) => [f.properties.osm, ringOf(f)]),
  );
  for (const [name, place] of Object.entries({ ...mapPlaces, ...zonePlaces })) {
    if (place.precision === "area") {
      assert.equal(place.position, null);
      assert.equal(mappedPosition(place), null);
      assert.equal(
        new URL(place.sourceUrl).hostname,
        "www.universalbeijingresort.com",
      );
      continue;
    }
    const [lat, lng] = place.position;
    assert.ok(
      contains(boundary, [lng, lat]),
      name + " 的点位应落在 OSM 度假区标注范围内",
    );
    if (name === "loop")
      assert.equal(new URL(place.sourceUrl).hostname, "coasterpedia.net");
    else
      assert.match(
        place.sourceUrl,
        /^https:\/\/www\.openstreetmap\.org\/(node|way)\/\d+$/,
        name,
      );
    assert.ok(place.note, name);
    const sourceRing = polygons.get(
      new URL(place.footprintUrl || place.sourceUrl).pathname.slice(1),
    );
    if (sourceRing)
      assert.ok(
        contains(sourceRing, [lng, lat]),
        name + " 的建筑定位应在其来源轮廓内",
      );
  }
  for (const zone of Object.values(zonePlaces)) {
    assert.equal(
      new URL(zone.officialUrl).hostname,
      "www.universalbeijingresort.com",
    );
  }
  assert.deepEqual(mapPlaces.carousel.position, [39.8571308, 116.677224]);
  assert.deepEqual(
    zonePlaces["变形金刚基地"].position,
    [39.856605, 116.6752654],
  );
});

test("同馆项目保留两个身份；设施、建筑、区域与入口精度分开", () => {
  assert.equal(precisionOf(mapPlaces.swirly), "building");
  assert.equal(precisionOf(mapPlaces.loop), "facility");
  assert.notDeepEqual(
    mappedPosition(mapPlaces.swirly),
    mappedPosition(mapPlaces.loop),
  );
  assert.equal(mapPlaces.swirly.sourceUrl, mapPlaces.loop.footprintUrl);
  assert.match(zonePlaces["哈利·波特的魔法世界"].sourceUrl, /way\/926428876$/);
  assert.equal(precisionOf(mapPlaces.panda), "facility");
  assert.ok(mapPlaces.panda.evidenceUrls.length >= 2);
  assert.equal(precisionOf(mapPlaces.carousel), "facility");
  for (const place of Object.values(mapPlaces)) {
    if (precisionOf(place) === "entrance") {
      const evidence = place.entrance || place;
      assert.ok(
        evidence.position && evidence.sourceUrl && evidence.note,
        "游客入口应有独立定位依据",
      );
    }
  }
  assert.equal(
    mappedPosition({ position: [39.85, 116.67], precision: "area" }),
    null,
  );
  assert.equal(mappedPosition(undefined), null);
  assert.equal(precisionOf(undefined), "unknown");
  const entrance = {
    position: [39.85, 116.67],
    sourceUrl: "https://example.org/entrance",
  };
  const withEntrance = { ...mapPlaces.panda, entrance };
  assert.equal(precisionOf(withEntrance), "entrance");
  assert.deepEqual(mappedPosition(withEntrance), entrance.position);
});

test("ODbL 离线底图的每条步道和广场沿用源包内真实 OSM 节点", () => {
  assert.equal(geo.type, "FeatureCollection");
  assert.equal(geo.metadata.license, mapPlaceSource.licenseUrl);
  assert.match(geo.metadata.license, /\/odbl\/1-0\//);
  assert.equal(geo.metadata.attribution, "© OpenStreetMap contributors");
  assert.equal(geo.metadata.attribution, mapPlaceSource.attribution);
  assert.match(geo.metadata.crsDescription, /WGS84 longitude, latitude/);
  assert.match(geo.metadata.upstreamSha256, /^[a-f\d]{64}$/);

  // This is the normalized XML subset emitted by build-map-geography.py.
  const xml = gunzipSync(
    readFileSync(new URL("../public/map/osm-source.osm.gz", import.meta.url)),
  ).toString();
  const attrs = (value) =>
    Object.fromEntries(
      [...value.matchAll(/([\w:]+)="([^"]*)"/g)].map((match) => [
        match[1],
        match[2],
      ]),
    );
  const nodes = new Map(
    [...xml.matchAll(/<node\b([^>]*)>/g)].map(([, attributes]) => {
      const { id, lon, lat } = attrs(attributes);
      return [id, [Number(lon), Number(lat)]];
    }),
  );
  const ways = new Map(
    [...xml.matchAll(/<way\b([^>]*)>([\s\S]*?)<\/way>/g)].map(
      ([, attributes, content]) => [attrs(attributes).id, content],
    ),
  );
  const paths = layer("path");
  assert.ok(
    paths.some((p) => p.geometry.type === "Polygon"),
    "需要有据可查的步行面",
  );
  assert.ok(
    paths.some((p) => p.geometry.type === "LineString" && p.properties.bridge),
    "需要有据可查的桥上步道",
  );
  for (const { properties, geometry } of paths) {
    const source = ways.get(properties.osm.replace(/^way\//, ""));
    assert.ok(source, properties.osm);
    assert.ok(
      ["footway", "path", "pedestrian", "steps"].includes(properties.pathType),
    );
    const refs = [...source.matchAll(/<nd ref="(\d+)"/g)].map(([, id]) =>
      nodes.get(id),
    );
    const tags = Object.fromEntries(
      [...source.matchAll(/<tag k="([^"]+)" v="([^"]*)"/g)].map(
        ([, key, value]) => [key, value],
      ),
    );
    assert.equal(properties.pathType, tags.highway);
    assert.notEqual(tags.access, "private");
    assert.notEqual(tags.foot, "no");
    assert.deepEqual(
      geometry.type === "Polygon"
        ? geometry.coordinates[0]
        : geometry.coordinates,
      refs,
      properties.osm,
    );
    if (geometry.type === "Polygon") assert.equal(tags.area, "yes");
  }
  for (const kind of ["building", "water", "vegetation", "service"])
    assert.ok(layer(kind).length, kind);
});

test("主入口区域落在已绘酒店步行通道上，保留具体闸机待核实的说明", () => {
  const gates = layer("gate");
  assert.equal(gates.length, 1);
  const { geometry, properties } = gates[0];
  assert.equal(properties.scope, "park");
  assert.match(properties.precision, /通道/);
  assert.match(properties.precision, /待核实/);
  assert.equal(
    new URL(properties.officialSource).hostname,
    "www.universalbeijingresort.com",
  );
  assert.equal(geometry.type, "Point");
  const passage = layer("path").find(
    (path) => path.properties.osm === properties.osm,
  );
  assert.equal(passage.properties.tunnel, "building_passage");
  const [start, end] = passage.geometry.coordinates;
  for (let axis = 0; axis < 2; axis++) {
    assert.ok(
      Math.abs(geometry.coordinates[axis] - (start[axis] + end[axis]) / 2) <
        1e-7,
    );
  }
  const hotel = layer("building").find(
    (f) => f.properties.osm === properties.contextOsm,
  );
  assert.ok(contains(ringOf(hotel), geometry.coordinates));
});

const day1 = "2098-03-16",
  day2 = "2098-03-17";
const plan = {
  ...defaultPlan(),
  tripId: "march-family",
  date: day1,
  days: 2,
  guests: { adult: 1, child: 1 },
  priorities: { potter: 2, loop: 1 },
  interests: ["cinema"],
};
const party = ["成人1", "儿童1"];

function snapshot(source = "personal", adopted = true, trip = plan) {
  function line(id, date, guests, fixed, values = {}) {
    return {
      id,
      name: id,
      date,
      guests,
      expressGuests: guests,
      fixed,
      selections: [],
      entry: false,
      price: 40,
      qty: 1,
      ...values,
    };
  }
  const lines = [
    line("two-day", day1, party, ["potter"], {
      entry: true,
      visitDates: [day1, day2],
      expressGuests: ["成人1"],
      price: 500,
      groups: [{ ids: ["loop", "hippogriff"], limit: 1 }],
      selections: [{ guest: "成人1", ids: ["loop"] }],
    }),
    line("overlap", day1, ["成人1"], ["potter", "flyers"]),
    line("child", day1, ["儿童1"], ["potter", "bumblebee"]),
    line("later", day2, ["儿童1"], ["loop", "panda"]),
    line("dropped", day1, ["成人1"], ["potter", "carousel"]),
  ];
  return makeSnapshot(
    trip,
    { lines, total: 660, coverage: {} },
    "同行购买清单",
    source,
    [],
    adopted,
  );
}

test("跨日入园和同行人范围不会扩展优速通，分组按实际所选项目显示", () => {
  const record = snapshot();
  assert.deepEqual(record.itinerary.dates, [day1, day2]);
  assert.deepEqual(record.itinerary.adoptedPlan.admissions[0].dates, [
    day1,
    day2,
  ]);
  const active = mapRights(record, day1);
  assert.deepEqual(active.potter, {
    planned: party,
    purchased: [],
    abandoned: [],
  });
  assert.deepEqual(active.loop.planned, ["成人1"]);
  assert.equal(active.hippogriff, undefined);
  assert.equal(active.panda, undefined);
  assert.equal(mapRights(record, day1, "child-1").loop, undefined);
  assert.deepEqual(Object.keys(mapRights(record, day2)).sort(), [
    "loop",
    "panda",
  ]);
  assert.deepEqual(mapRights(record, day2).loop.planned, ["儿童1"]);
  assert.deepEqual(mapRights(record, day2, "adult-1"), {});
  assert.deepEqual(mapRights(record, "2098-03-18"), {});
  assert.deepEqual(mapRights(record, day1, "absent-person"), {});
});

test("每人每天每项目只保留一项状态，已购高于计划，计划高于放弃", () => {
  const pending = snapshot();
  const paid = setTaskProgress(
    pending,
    pending.lines[1].taskId,
    "purchased",
    40,
  );
  const abandoned = setTaskProgress(paid, paid.lines[2].taskId, "abandoned");
  const checked = setTaskProgress(
    abandoned,
    abandoned.lines[3].taskId,
    "checked",
  );
  const complete = setTaskProgress(
    checked,
    checked.lines[4].taskId,
    "abandoned",
  );
  for (const record of [
    complete,
    { ...complete, lines: [...complete.lines].reverse() },
  ]) {
    const rights = mapRights(record, day1);
    assert.deepEqual(rights.potter, {
      purchased: ["成人1"],
      planned: [],
      abandoned: ["儿童1"],
    });
    assert.deepEqual(rights.carousel.abandoned, ["成人1"]);
    assert.deepEqual(rights.bumblebee.abandoned, ["儿童1"]);
    assert.deepEqual(rights.loop.planned, ["成人1"]);
    assert.deepEqual(rights.flyers.purchased, ["成人1"]);
    assert.deepEqual(mapRights(record, day1, "child-1").potter.purchased, []);
    assert.deepEqual(mapRights(record, day2).panda, {
      purchased: [],
      planned: ["儿童1"],
      abandoned: [],
    });
  }
  const reset = setTaskProgress(
    complete,
    complete.lines[1].taskId,
    "abandoned",
  );
  assert.deepEqual(mapRights(reset, day1).potter, {
    purchased: [],
    planned: ["成人1"],
    abandoned: ["儿童1"],
  });
  assert.deepEqual(mapRights(pending, day1).potter.planned, party);
});

test("只自动关联当前行程已采用清单，个人模式和示例模式互相隔离", () => {
  const personal = snapshot(),
    example = snapshot("example"),
    demo = snapshot("demo");
  const draft = snapshot("personal", false);
  const other = snapshot("personal", true, {
    ...plan,
    tripId: "another-family",
  });
  const records = [draft, other, demo, example, personal];
  assert.equal(currentMapRecord(records, plan, false)?.id, personal.id);
  assert.equal(currentMapRecord(records, plan, true)?.id, example.id);
  assert.equal(
    currentMapRecord(
      records.filter((r) => r !== personal),
      plan,
      false,
    ),
    null,
  );
  assert.equal(
    currentMapRecord(
      records.filter((r) => r !== example),
      plan,
      true,
    ),
    null,
  );
  assert.ok(sameTrip({ ...plan, budget: 77, priorities: {} }, personal));
  for (const change of [
    { tripId: "other" },
    { days: 1 },
    { date: day2 },
    { guests: { adult: 2 } },
  ]) {
    assert.ok(!sameTrip({ ...plan, ...change }, personal));
  }
  for (const record of [
    null,
    draft,
    { schema: 1 },
    {
      ...personal,
      itinerary: { ...personal.itinerary, destinationId: "another-park" },
    },
  ]) {
    assert.ok(!adoptedRecord(record));
    assert.deepEqual(mapRights(record, day1), {});
  }
});

test("残缺的本地清单会让位给可用行程，缺失数据不被解释成已购权益", () => {
  const valid = snapshot();
  const corruptions = [
    (record) => {
      delete record.itinerary.visitors;
    },
    (record) => {
      record.itinerary.visitors = [null];
    },
    (record) => {
      record.itinerary.dates = ["2098-02-31"];
    },
    (record) => {
      record.itinerary.adoptedPlan = null;
    },
    (record) => {
      record.lines = [null];
    },
    (record) => {
      record.lines[0].selections = [{}];
    },
    (record) => {
      record.source = "example";
    },
  ];
  for (const corrupt of corruptions) {
    const damaged = structuredClone(valid);
    damaged.id = "incomplete-record";
    corrupt(damaged);
    assert.equal(currentMapRecord([damaged, valid], plan, false)?.id, valid.id);
    assert.deepEqual(mapRights(damaged, day1), {});
  }
});

test("编辑心愿保留其他字段与原计划，跳过后重新选择不会复活旧心愿", () => {
  const original = structuredClone(plan);
  const skip = { ...original, wishSkipped: true };
  const added = editMapWish(skip, "flyers", 2);
  assert.equal(added.wishSkipped, false);
  assert.deepEqual(added.priorities, { flyers: 2 });
  assert.deepEqual(skip.priorities, plan.priorities);
  const optional = editMapWish(added, "flyers", 1);
  const ignored = editMapWish(optional, "loop", 0);
  const removed = editMapWish(ignored, "flyers", null);
  assert.deepEqual(ignored.priorities, { flyers: 1, loop: 0 });
  assert.deepEqual(removed, {
    ...original,
    wishSkipped: false,
    priorities: { loop: 0 },
  });
  assert.notEqual(priorityLabel(0), priorityLabel(undefined));
});

test("心愿、景区、类型和项目名称支持组合筛选，忽略常见排版标点", () => {
  const wishes = { potter: 2, hippogriff: 0, bumblebee: 1 };
  const query = (values) =>
    filterMapRides(atlas, values, wishes).map((r) => r.id);
  assert.deepEqual(query({ onlyWishes: true }).sort(), ["bumblebee", "potter"]);
  const potter = atlas.find((r) => r.id === "potter");
  assert.deepEqual(
    query({
      zone: potter.zone,
      type: potter.type,
      q: " 哈利 波特 ",
      onlyWishes: true,
    }),
    ["potter"],
  );
  assert.deepEqual(
    query({ zone: "好莱坞", type: potter.type, onlyWishes: true }),
    [],
  );
  assert.deepEqual(query({ q: "灯光摄像开拍" }), ["lights"]);
  assert.deepEqual(query({ q: "变形金刚火种源争夺战" }), ["allspark"]);
  assert.deepEqual(query({ q: "哈利™波特" }), ["potter"]);
  assert.deepEqual(query({ q: "不存在的项目" }), []);
});

test("官网地图玩乐目录与演出分类，导览心愿独立保存", () => {
  const expectedPlay = [
    "potter",
    "hippogriff",
    "jurassic",
    "flyers",
    "allspark",
    "decepticoaster",
    "bumblebee",
    "panda",
    "carousel",
    "lanterns",
    "minions",
    "swirly",
    "loop",
    "camp-jurassic",
    "raptor-encounter",
    "kungfu-games",
    "panda-training",
  ].sort();
  assert.deepEqual(
    filterMapRides(mapExperiences, { type: "category-play" })
      .map((x) => x.id)
      .sort(),
    expectedPlay,
  );
  assert.ok(
    filterMapRides(mapExperiences, {
      zone: "好莱坞",
      type: "category-show",
    }).some((x) => x.name === "不可驯服"),
  );
  const p = { priorities: { potter: 2 }, wishSkipped: true };
  const updated = editMapWish(p, "camp-jurassic", 1, true);
  assert.deepEqual(p.priorities, updated.priorities);
  assert.equal(updated.wishSkipped, true);
  assert.deepEqual(visibleMapWishes(updated), { "camp-jurassic": 1 });
  assert.deepEqual(
    visibleMapWishes(editMapWish(updated, "camp-jurassic", null, true)),
    {},
  );
});
