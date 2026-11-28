import { mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
const dest = "public/ocr";
await mkdir(dest, { recursive: true });
const assets = {
  "worker.min.js": "tesseract.js/dist/worker.min.js",
  "worker.min.js.LICENSE.txt": "tesseract.js/dist/worker.min.js.LICENSE.txt",
  "tesseract-core-lstm.wasm.js":
    "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract-core-LICENSE.txt": "tesseract.js-core/LICENSE",
  "tesseract-LICENSE.txt": "tesseract.js/LICENSE.md",
};
for (const variant of ["simd", "relaxedsimd"]) {
  const file = "tesseract-core-" + variant + "-lstm.wasm.js";
  assets[file] = "tesseract.js-core/" + file;
}
for (const lang of ["eng", "chi_sim"])
  assets[lang + ".traineddata.gz"] =
    "@tesseract.js-data/" +
    lang +
    "/4.0.0_best_int/" +
    lang +
    ".traineddata.gz";
for (const [out, src] of Object.entries(assets))
  await copyFile(path.join("node_modules", src), path.join(dest, out));
