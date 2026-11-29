import { atlas } from "./interests.js";
import { officialMapExtras } from "./officialMapExtras.js";

export const officialGuide = {
  map: "https://www.universalbeijingresort.com/zh_CN/map",
  play: "https://www.universalbeijingresort.com/zh_CN/map?content_type=play&type=list",
  show: "https://www.universalbeijingresort.com/zh_CN/map?content_type=show&type=list",
  app: "https://www.universalbeijingresort.com/zh_CN/app-miniprogram-download",
};
export const categoryName = { play: "玩乐", show: "演出" };
// Public POI identifiers from the operator's play and show directories.
const officialPointIds = {
  potter: 122,
  hippogriff: 151,
  jurassic: 226,
  flyers: 169,
  allspark: 188,
  decepticoaster: 187,
  bumblebee: 306,
  panda: 133,
  carousel: 309,
  lanterns: 310,
  minions: 159,
  loop: 167,
  swirly: 168,
  lights: 172,
  waterworld: 154,
};
export const mapExperiences = [
  ...atlas.map((ride) => {
    const officialCategory = new URL(ride.source).pathname.includes("/show/")
      ? "show"
      : "play";
    return {
      ...ride,
      officialCategory,
      officialMapUrl:
        officialGuide.map +
        "?content_type=" +
        officialCategory +
        "&nid=" +
        officialPointIds[ride.id],
    };
  }),
  ...officialMapExtras.map((ride) => ({ ...ride, guideOnly: true })),
];
