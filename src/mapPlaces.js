import loopReference from "./coasterpedia-place.json" with { type: "json" };

// OSM coordinate records © OpenStreetMap contributors, ODbL 1.0.
// The independent Loop-Dee Doop-Dee point retains its source license in the JSON above.
// WGS84, [latitude, longitude]. Nodes retain their coordinates. Each closed way
// uses a representative point inside the source geometry. No queue entrances
// have been independently identified for the catalogued attractions.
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
    position: [39.8575571, 116.6771865],
    precision: "facility",
    sourceUrl: osm("node/10245273694"),
    footprintUrl: osm("way/910452355"),
    evidenceUrls: [
      osm("node/8575679030"),
      "https://www.universalbeijingresort.com/zh_CN/map?content_type=play",
    ],
    note: "园方导览将神龙大侠之旅标在功夫游戏和炫转武侠以西。开放地图有两个同名点，这里采用方位相符的西侧设施点。具体登乘位置待核实。",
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
  swirly: {
    position: [39.8535704, 116.6779192],
    precision: "building",
    sourceUrl: osm("way/923064768"),
    evidenceUrls: [officialLand("minionland")],
    note: "这里标出超级萌乐岛所在建筑。园方把超萌漩漩涡和萌转过山车分别标注，超萌漩漩涡的独立登乘位置待核实。",
  },
  loop: {
    ...loopReference,
    precision: "facility",
    footprintUrl: osm("way/923064768"),
    note: "萌转过山车有独立的设施参考点，坐标取自 Coasterpedia，位于超级萌乐岛馆内。请按现场指示前往乘车入口。",
  },
  lights: {
    position: [39.8533284, 116.6753266],
    precision: "building",
    sourceUrl: osm("way/765446324"),
    note: "图钉标在「灯光，摄像，开拍！」表演建筑内。",
  },
  "kungfu-games": {
    position: [39.8573697, 116.6776344],
    precision: "facility",
    sourceUrl: osm("node/10245273695"),
    note: "按主题馆内标为功夫游戏的活动设施定位。",
  },
  "panda-training": {
    position: [39.8572415, 116.6786348],
    precision: "facility",
    sourceUrl: osm("node/8575679031"),
    note: "按阿宝功夫训练营的活动设施定位，具体开放区域请依现场安排。",
  },
  "camp-jurassic": {
    position: null,
    precision: "area",
    sourceUrl: "https://www.universalbeijingresort.com/zh_CN/play/zhuluojiyingde",
    note: "园方将营地列在侏罗纪世界努布拉岛的飞龙居内。目前仅定位至景区，营地入口待核实。",
  },
  "raptor-encounter": {
    position: [39.855156, 116.6778766],
    precision: "building",
    sourceUrl: osm("way/923050373"),
    note: "图钉取自在开放地图中具名的奇遇迅猛龙建筑，互动地点及入场安排请以现场为准。",
  },
  untrainable: {
    position: [39.8547317, 116.674604],
    precision: "facility",
    sourceUrl: osm("node/9690934261"),
    note: "园方将不可驯服安排在好莱坞的环球辉煌剧院，图钉取自演出场地标记。",
  },
  ollivanders: {
    position: [39.8550818, 116.6802093],
    precision: "facility",
    sourceUrl: osm("node/8575679028"),
    note: "按开放地图标注的奥利凡德演出点定位。",
  },
  "hogwarts-conductor": {
    position: [39.8545715, 116.6798397],
    precision: "facility",
    sourceUrl: osm("node/8575679035"),
    note: "列车长在霍格莫德车站一带与游客互动，图钉取自具名的列车长项目点。",
  },
  "frog-choir": {
    position: [39.8550233, 116.6806975],
    precision: "facility",
    sourceUrl: osm("node/8575679036"),
    note: "按开放地图标注的青蛙合唱团演出地点定位。",
  },
  "triwizard-rally": {
    position: null,
    precision: "area",
    sourceUrl: officialLand("harrypotter"),
    note: "园方将动员会列在哈利·波特的魔法世界。当前开放地图中没有已核实的独立演出点。",
  },
  "transformers-encounter": {
    position: [39.856605, 116.6752654],
    precision: "facility",
    sourceUrl: osm("node/8575679038"),
    note: "定位到变形金刚基地内具名的传奇现场演出地点。",
  },
  "peach-tree": {
    position: [39.857714, 116.6779601],
    precision: "facility",
    sourceUrl: osm("node/8575679037"),
    note: "定位到功夫熊猫主题馆内的智慧仙桃树。",
  },
  "po-live": {
    position: [39.8576017, 116.6777521],
    precision: "building",
    sourceUrl: osm("way/910452355"),
    note: "园方描述的演出地点在阿宝功夫训练营附近。图钉仅标出所在的功夫熊猫主题馆。",
  },
  "sing-tour": {
    position: [39.8532762, 116.6789852],
    precision: "building",
    sourceUrl: osm("way/923050394"),
    note: "图钉位于小黄人乐园的照明剧场建筑内，实际观众入口请依剧场标识。",
  },
  "minion-meet": {
    position: [39.8535704, 116.6779192],
    precision: "building",
    sourceUrl: osm("way/923064768"),
    note: "按具名的小黄人见面会所在馆体定位，具体见面位置请以当日安排为准。",
  },
  "panda-meet": {
    position: [39.8576017, 116.6777521],
    precision: "building",
    sourceUrl: osm("way/910452355"),
    note: "见面会位于功夫熊猫盖世之地的主题馆内，图钉只表示馆体，具体会面处请依当日安排。",
  },
  "castle-lights": {
    position: [39.8556005, 116.6807031],
    precision: "building",
    sourceUrl: osm("way/926428876"),
    note: "图钉标在呈现灯光庆典的霍格沃茨城堡建筑，观众观看区域请依现场安排。",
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
    position: [39.8556005, 116.6807031],
    sourceUrl: osm("way/926428876"),
    officialUrl: officialLand("harrypotter"),
    note: "以霍格沃茨城堡的建筑轮廓为景区定位参照。",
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
