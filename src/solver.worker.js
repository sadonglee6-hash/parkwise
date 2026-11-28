import loadHighs from "highs";
import wasm from "highs/runtime?url";
import { calculate } from "./engine.js";
const runtime = loadHighs({
  locateFile: () => new URL(wasm, self.location.href).href,
});
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({
      result: calculate(await runtime, data.plan, data.quotes),
    });
  } catch (e) {
    self.postMessage({
      error: e.message || "计算暂时失败，可调整报价后重试。",
    });
  }
};
