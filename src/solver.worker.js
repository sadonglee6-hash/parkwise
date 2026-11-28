import loadHighs from "highs";
import wasm from "highs/runtime?url";
import { prepareDecision } from "./engine.js";
const runtime = loadHighs({
  locateFile: () => new URL(wasm, self.location.href).href,
});
let model;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      model = prepareDecision(await runtime, data.plan, data.quotes, data.asOf);
      self.postMessage({ type: "ready" });
    } else if (data.type === "budget") {
      const results = model?.atBudget(data.cap) || [null, null, null];
      self.postMessage({ type: "budget", cap: data.cap, results });
    } else if (data.type === "next" && model) {
      if (data.advance) model.advanceFrontier();
      self.postMessage({ type: "points", ...model.points() });
    }
  } catch (e) {
    self.postMessage({
      type: data.type === "next" ? "frontier-error" : "error",
      message: e.message || "计算暂时失败，可调整报价后重试。",
    });
  }
};
