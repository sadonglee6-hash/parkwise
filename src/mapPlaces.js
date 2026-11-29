// Coordinate data © OpenStreetMap contributors, ODbL 1.0. Snapshot reviewed 2026-11-29.
// WGS84, [latitude, longitude]. Nodes retain their coordinates. Each closed way
// uses a representative point inside the source geometry. No queue entrances
// have been independently identified for these 15 attractions.
export const mapPlaceSource = {
  checkedOn: "2026-11-29",
  attribution: "© OpenStreetMap contributors",
  attributionUrl: "https://www.openstreetmap.org/copyright",
  license: "ODbL 1.0",
  licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
  coordinates: "WGS84",
};

const osm = (object) => "https://www.openstreetmap.org/" + object;
const officialLand = (slug) =>
  "https://www.universalbeijingresort.com/zh_CN/themelands/" + slug;

// OSM labels this shared building “Fun Land” in English and names a separate
// experience in Chinese. The operator places both rides in Super Silly Fun Land.
// Neither the polygon nor that account resolves an individual boarding location.
const funLand = {
  position: [39.8535704, 116.6779192],
  precision: "building",
  sourceUrl: osm("way/923064768"),
  evidenceUrls: [
    "https://www.universalbeijingresort.com/zh_CN/itinerary/story-maker",
    "https://coasterpedia.net/wiki/Loop-Dee-Doop-Dee",
  ],
  note: "两项骑乘共用超级萌乐岛馆。图钉标在馆内，具体乘坐位置待核实。",
};

export const mapPlaces = {
  potter: {
    position: [39.8559133, 116.6811693],
    precision: "facility",
    sourceUrl: osm("way/1037134656"),
    note: "图钉标在禁忌之旅的设施范围内。",
  },
  hippogriff: {
    position: [39.8552844, 116.6812135],
    precision: "facility",
    sourceUrl: osm("way/1037134657"),
    note: "图钉标在鹰马飞行的过山车设施范围内。",
  },
  jurassic: {
    position: [39.8560572, 116.6776025],
    precision: "building",
    sourceUrl: osm("way/765446329"),
    note: "图钉标在侏罗纪世界大冒险的建筑范围内。",
  },
  flyers: {
    position: [39.8552232, 116.6760255],
    precision: "facility",
    sourceUrl: osm("way/923050389"),
    note: "地图资料以英文 Jurassic Flyers 标注此设施，中文名按度假区官网使用「飞越侏罗纪」。",
  },
  allspark: {
    position: [39.8575712, 116.6746002],
    precision: "building",
    sourceUrl: osm("way/923021469"),
    note: "图钉标在火种源争夺战的骑乘建筑内。",
  },
  decepticoaster: {
    position: [39.8564294, 116.673849],
    precision: "facility",
    sourceUrl: osm("way/1120176770"),
    note: "图钉标在霸天虎过山车的设施范围内。",
  },
  bumblebee: {
    position: [39.8568917, 116.6749218],
    precision: "building",
    sourceUrl: osm("way/923050368"),
    note: "图钉取自大黄蜂回旋机的设施建筑轮廓。",
  },
  panda: {
    position: [39.8576017, 116.6777521],
    precision: "building",
    sourceUrl: osm("way/910452355"),
    evidenceUrls: [osm("node/8575679030"), osm("node/10245273694")],
    note: "两处同名骑乘标记相距约百米，均在功夫熊猫主题馆内。此处按共同馆体定位。",
  },
  carousel: {
    position: [39.8571308, 116.677224],
    precision: "facility",
    sourceUrl: osm("node/10245273698"),
    note: "图钉取自主题馆内的炫转武侠骑乘设施标记。",
  },
  lanterns: {
    position: [39.8574047, 116.6781279],
    precision: "facility",
    sourceUrl: osm("node/10245273688"),
    note: "图钉取自主题馆内的灯影传奇骑乘设施标记。",
  },
  minions: {
    position: [39.8528573, 116.6782983],
    precision: "facility",
    sourceUrl: osm("node/10242568448"),
    note: "图钉取自标为「小黄人闹翻天」的项目地点。",
  },
  swirly: { ...funLand },
  loop: { ...funLand },
  lights: {
    position: [39.8533284, 116.6753266],
    precision: "building",
    sourceUrl: osm("way/765446324"),
    note: "图钉标在「灯光，摄像，开拍！」表演建筑内。",
  },
  waterworld: {
    position: [39.8578197, 116.6795468],
    precision: "facility",
    sourceUrl: osm("way/1120176779"),
    note: "图钉标在未来水世界特技表演场地内。",
  },
};

// Zone focus uses a documented in-zone landmark or an interior point,
// not a surveyed boundary, an official centre, or a walking destination.
export const zonePlaces = {
  "哈利·波特的魔法世界": {
    officialName: "哈利·波特的魔法世界™",
    position: [39.8546191, 116.6799148],
    sourceUrl: osm("way/923064763"),
    officialUrl: officialLand("harrypotter"),
    note: "以霍格莫德车站商店为景区定位参照。",
  },
  变形金刚基地: {
    position: [39.856605, 116.6752654],
    sourceUrl: osm("node/8575679038"),
    officialUrl: officialLand("transformer"),
    note: "以「变形金刚：传奇现场」演出地点为景区定位参照。",
  },
  侏罗纪世界努布拉岛: {
    position: [39.8556532, 116.677024],
    sourceUrl: osm("node/8575679021"),
    officialUrl: officialLand("jurassicworld"),
    note: "以侏罗纪集市为景区定位参照。",
  },
  功夫熊猫盖世之地: {
    position: [39.8573419, 116.6779006],
    sourceUrl: osm("way/1120176778"),
    officialUrl: officialLand("kungfupanda"),
    note: "以地图中功夫熊猫盖世之地标注范围内的一点为参照。",
  },
  小黄人乐园: {
    position: [39.8528149, 116.6777754],
    sourceUrl: osm("node/8575679020"),
    officialUrl: officialLand("minionland"),
    note: "以小黄人集市为景区定位参照。",
  },
  好莱坞: {
    position: [39.8534502, 116.6760668],
    sourceUrl: osm("way/910437914"),
    officialUrl: officialLand("hollywood"),
    note: "以梅尔斯餐厅为景区定位参照。",
  },
  未来水世界: {
    position: [39.8578197, 116.6795468],
    sourceUrl: osm("way/1120176779"),
    officialUrl: officialLand("waterworld"),
    note: "以未来水世界特技表演场地为景区定位参照。",
  },
};
