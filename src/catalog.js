// Officially documented rights are independent of the date-specific quotes supplied to the engine.
const base = "https://www.universalbeijingresort.com/zh_CN/";
const guide =
  "https://www.universalbeijingresort.com/sites/default/files/doc_fds3hjk3_sdf8n3io_120hfio/2024-12/Guide-for-Rider-Safety-and-Accessibility-CN_20241127_Comments%20removed_compressed.pdf";

export const sources = [
  { name: "官方票务与价格日历", url: base + "tickets-offers" },
  { name: "产品条款与使用条件", url: base + "terms-conditions" },
  { name: "门票与优速通套餐分组", url: base + "TKT%2BUEP" },
  { name: "官方游玩项目列表", url: base + "map?content_type=play&type=list" },
  { name: "园区预约说明", url: base + "park-reservation" },
  { name: "官方销售渠道与授权伙伴", url: base + "trade_partners" },
  { name: "指定日门票与预约规则", url: base + "parkresvupdate" },
  { name: "年卡条款与适用日期", url: base + "node/460" },
  { name: "骑乘安全与无障碍指南", url: guide },
];

const wizard = "哈利·波特的魔法世界";
const transformers = "变形金刚基地";
const jurassic = "侏罗纪世界努布拉岛";
const panda = "功夫熊猫盖世之地";
const minions = "小黄人乐园";
const adultBelow122 = "低于122厘米的儿童须由成人陪同";
const minimumWithAdult = (height) => "至少" + height + "厘米，" + adultBelow122;

export const bundleGroups = {
  popular: ["potter", "jurassic", "allspark"],
  classic: [
    "decepticoaster",
    "minions",
    "panda",
    "lights",
    "carousel",
    "swirly",
  ],
};

// Covers only the 14-ride bundle pictured on the official TKT+UEP product page.
export const fullExpressIds = [
  ...bundleGroups.popular,
  ...bundleGroups.classic,
  "hippogriff",
  "bumblebee",
  "lanterns",
  "loop",
  "flyers",
];

const records = [
  {
    id: "potter",
    name: "哈利·波特与禁忌之旅™",
    zone: wizard,
    type: "沉浸骑乘",
    description: "跟随哈利飞过霍格沃茨，穿梭于实景和银幕之间。",
    height: "至少122厘米",
    page: "play/haliboteyujinjizhilutm",
    safety: "harry-potter-and-the-forbidden-journey",
  },
  {
    id: "hippogriff",
    name: "鹰马飞行™",
    zone: wizard,
    type: "家庭过山车",
    description: "坐上鹰马造型的列车，在海格小屋旁的弯道间穿行。",
    height: minimumWithAdult(99),
    page: "play/yingmafeixingtm",
    safety: "flight-of-the-hippogriff",
  },
  {
    id: "jurassic",
    name: "侏罗纪世界大冒险",
    zone: jurassic,
    type: "冒险骑乘",
    description: "搭乘探险车进入努布拉岛，与恐龙近距离相遇。",
    height: minimumWithAdult(102),
    page: "play/zhuluojishijiedamaoxian",
    safety: "jurassic-world-adventure",
  },
  {
    id: "flyers",
    name: "飞越侏罗纪",
    zone: jurassic,
    type: "悬挂滑翔",
    description: "乘滑翔机从室内飞向室外，由高处俯瞰努布拉岛。",
    height: minimumWithAdult(100),
    page: "play/feiyuezhuluojigaixiangmuzanweikaifang",
    safety: "jurassic-flyers",
  },
  {
    id: "allspark",
    name: "变形金刚：火种源争夺战",
    zone: transformers,
    type: "3D骑乘",
    description: "搭上运输机器人，加入汽车人与霸天虎的火种源争夺战。",
    height: minimumWithAdult(102),
    page: "play/bianxingjinganghuozhongyuanzhengduozhan",
    safety: "transformers-battle-for-the-allspark",
  },
  {
    id: "decepticoaster",
    name: "霸天虎过山车",
    zone: transformers,
    type: "发射过山车",
    description: "从利钻魔的基地出发，体验高速发射和翻转。",
    height: "至少132厘米",
    page: "play/batianhuguoshanche",
    safety: "decepticoaster",
  },
  {
    id: "bumblebee",
    name: "大黄蜂回旋机",
    zone: transformers,
    type: "旋转骑乘",
    description: "在大黄蜂担任 DJ 的舞池中，坐上小车随音乐甩动。",
    height: adultBelow122,
    page: "play/dahuangfenghuixuanji",
  },
  {
    id: "panda",
    name: "功夫熊猫：神龙大侠之旅",
    zone: panda,
    type: "室内乘船",
    description: "乘船穿过和平山谷，和阿宝一起应对天煞的挑战。",
    height: minimumWithAdult(80),
    page: "play/gongfuxiongmaoshenlongdaxiazhilu",
    safety: "kung-fu-panda-journey-of-the-dragon-warrior",
  },
  {
    id: "carousel",
    name: "炫转武侠",
    zone: panda,
    type: "旋转木马",
    description: "选一位功夫伙伴作坐骑，在彩灯下随着音乐旋转。",
    height: adultBelow122,
    page: "play/xuanzhuanwuxia",
    safety: "carousel-of-kung-fu-heroes",
  },
  {
    id: "lanterns",
    name: "灯影传奇",
    zone: panda,
    type: "升降骑乘",
    description: "坐进灯笼形座舱，在空中俯瞰功夫熊猫盖世之地。",
    height: adultBelow122,
    page: "play/dengyingchuanqi",
    safety: "lanterns-of-legendary-legends",
  },
  {
    id: "minions",
    name: "神偷奶爸小黄人闹翻天",
    zone: minions,
    type: "模拟骑乘",
    description: "走进格鲁的实验室，参加一场小黄人训练。",
    height: "低于102厘米仅限固定座位，低于122厘米的儿童须成人陪同",
    page: "play/shentounaibaxiaohuangrennaofantian",
    safety: "despicable-me-minion-mayhem",
  },
  {
    id: "swirly",
    name: "超萌漩漩涡",
    zone: minions,
    type: "升降骑乘",
    description: "坐上色彩缤纷的座舱，在超级萌乐岛绕圈升降。",
    height: adultBelow122,
    page: "play/chaomengxuanxuanwo",
  },
  {
    id: "loop",
    name: "萌转过山车",
    zone: minions,
    type: "家庭过山车",
    description: "乘小列车挑战转弯、爬升和下落。",
    height: "限92至190厘米，低于122厘米的儿童须成人陪同",
    page: "play/mengzhuanguoshanche",
    safety: "loop-dee-doop-dee",
  },
  {
    id: "lights",
    name: "灯光，摄像，开拍！",
    zone: "好莱坞",
    type: "电影特效秀",
    description: "走进摄影棚，在风雨和巨浪的特效中看电影场景如何成形。",
    height: adultBelow122,
    page: "show/dengguangshexiangkaipai",
  },
  {
    id: "waterworld",
    name: "未来水世界特技表演",
    zone: "未来水世界",
    type: "水上特技秀",
    description: "在看台上观看摩托艇追逐、高空跳水和实景爆破。",
    height: adultBelow122,
    page: "show/weilaishuishijietejibiaoyan",
  },
];

export const rides = records.map(({ page, safety, ...ride }) => ({
  ...ride,
  source: base + page,
  safetySource: safety ? base + "accessibility-info/" + safety : guide,
  // The show is absent from the pictured offers. Other products must state their rights.
  express: fullExpressIds.includes(ride.id) ? true : null,
}));

// These round amounts are illustrative editable inputs, not live or historical price quotations.
export const passes = [
  {
    id: "light",
    name: "轻享年卡",
    demoPrice: 1200,
    student: false,
    note: "主要覆盖周一至周四，逐日查看可预约日历。",
    source: base + "node/460",
  },
  {
    id: "leisure",
    name: "悠享年卡",
    demoPrice: 1800,
    student: false,
    note: "部分周五、周末和节假日前后可能受限，每次入园须预约。",
    source: base + "node/460",
  },
  {
    id: "premium",
    name: "臻享年卡",
    demoPrice: 3600,
    student: false,
    note: "约365天可预约，单独收费或非公开活动可能例外，名额以预约结果为准。",
    source: base + "node/460",
  },
  {
    id: "student",
    name: "大学生年卡",
    demoPrice: 1000,
    student: true,
    note: "请核对购买页的学籍资格、验证方式和可约日期。以官方日历确认周末能否入园。",
    source: base + "tickets-offers",
  },
];

export const guestGuidance = {
  adult: {
    text: "购票当日 12 至 64 周岁适用标准门票。",
    url: base + "terms-conditions",
  },
  child: {
    text: "购票当日 3 至 11 周岁可选儿童票。入园日未满 3 周岁可免票，请携带年龄证明。",
    url: base + "contact/faq",
  },
  senior: {
    text: "购票当日已满 65 周岁可选长者票。",
    url: base + "terms-conditions",
  },
  accessible: {
    text: "持政府或官方机构签发的有效残障证件，可到主入口售票处购买优惠门票。",
    url: base + "terms-conditions",
  },
  student: {
    text: "大学生年卡须核验学籍。单日票是否有学生优惠，请核对所购商品。",
    url: base + "tickets-offers",
  },
};
