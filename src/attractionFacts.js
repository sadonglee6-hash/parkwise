// Venue describes the experience. Queues, entrances and walkways can be exposed to weather.
// These URLs reproduce the published resort map's 室内 / 室外 filter results.
const official = "https://www.universalbeijingresort.com/zh_CN/";
const indoorRides = official + "api/content/list/play?place=44";
const outdoorRides = official + "api/content/list/play?place=45";
const indoorShows = official + "api/content/list/show?place=44";
const outdoorShows = official + "api/content/list/show?place=45";

export const attractionFacts = {
  potter: {
    venue: "indoor",
    features: ["immersive", "thrill", "fantasy", "film", "scenic"],
    fact: "穿过霍格沃茨的走廊与教室，跟随哈利体验魔法飞行。",
    source: official + "play/haliboteyujinjizhilutm",
    venueSource: indoorRides,
  },
  hippogriff: {
    venue: "outdoor",
    features: ["coaster", "fantasy", "scenic"],
    fact: "柳条鹰马造型的列车绕过海格的小屋，在弯道上盘旋、俯冲。",
    source: official + "play/yingmafeixingtm",
    venueSource: outdoorRides,
  },
  jurassic: {
    venue: "indoor",
    features: ["immersive", "thrill", "film"],
    fact: "乘坐探险车进入努布拉岛的热带荒野布景，与恐龙相遇。",
    source: official + "play/zhuluojishijiedamaoxian",
    venueSource: indoorRides,
  },
  flyers: {
    venue: "mixed",
    features: ["scenic"],
    fact: "滑翔机从室内驶向室外，可以从高处俯瞰努布拉岛的山体和水域。",
    source: official + "itinerary/family",
    venueSource: official + "itinerary/family",
  },
  allspark: {
    venue: "indoor",
    features: ["immersive", "thrill", "film"],
    fact: "3D画面配合车辆的加速、倾斜和颠簸，呈现火种源争夺战。",
    source:
      official + "accessibility-info/transformers-battle-for-the-allspark",
    venueSource: indoorRides,
  },
  decepticoaster: {
    venue: "outdoor",
    features: ["coaster", "thrill"],
    fact: "高速过山车包含急加速、翻转、爬升和下落。",
    source: official + "accessibility-info/decepticoaster",
    venueSource: outdoorRides,
  },
  bumblebee: {
    venue: "outdoor",
    features: ["film"],
    fact: "坐上迷你金刚造型的小车，随着大黄蜂的音乐参与旋转测试。",
    source: official + "play/dahuangfenghuixuanji",
    venueSource: outdoorRides,
  },
  panda: {
    venue: "indoor",
    features: ["immersive", "fantasy", "film"],
    fact: "乘船跟随阿宝和盖世五侠，在和平山谷迎战天煞。",
    source: official + "itinerary/young-adult",
    venueSource: indoorRides,
  },
  carousel: {
    venue: "indoor",
    features: ["scenic", "fantasy"],
    fact: "可挑选不同功夫角色造型的坐骑，随音乐绕圈旋转。",
    source: official + "play/xuanzhuanwuxia",
    venueSource: indoorRides,
  },
  lanterns: {
    venue: "indoor",
    features: ["scenic", "fantasy"],
    fact: "十二盏大型花灯对应十二位功夫大侠，构成和平山谷的节庆灯景。",
    source: official + "play/dengyingchuanqi",
    venueSource: indoorRides,
  },
  minions: {
    venue: "indoor",
    features: ["immersive", "thrill", "film"],
    fact: "座舱动作和灯光模拟高速空中追逐，包含倾斜、颠簸和急停。",
    source: official + "accessibility-info/despicable-me-minion-mayhem",
    venueSource: indoorRides,
  },
  swirly: {
    venue: "indoor",
    features: ["scenic"],
    fact: "生物车造型的座舱旋转升降，从高处能看到超级萌乐岛。",
    source: official + "play/chaomengxuanxuanwo",
    venueSource: indoorRides,
  },
  loop: {
    venue: "indoor",
    features: ["coaster", "thrill"],
    fact: "列车在轨道上急加速、爬升、侧倾和下落。",
    source: official + "accessibility-info/loop-dee-doop-dee",
    venueSource: indoorRides,
  },
  lights: {
    venue: "indoor",
    features: ["show", "film", "immersive"],
    fact: "观众走进摄影棚，在布景中观看电影特效如何呈现。",
    source: official + "show/dengguangshexiangkaipai",
    venueSource: indoorShows,
  },
  waterworld: {
    venue: "outdoor",
    features: ["show", "film", "scenic"],
    fact: "水上舞台上演摩托艇追逐、爆破和飞机坠落特技。",
    source: official + "show/weilaishuishijietejibiaoyan",
    venueSource: outdoorShows,
  },
};
