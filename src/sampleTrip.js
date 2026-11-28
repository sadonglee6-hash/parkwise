import { defaultPlan, contextKey } from "./data.js";
export const sampleDate = "2027-12-06";
export function sampleTrip() {
  const p = {
    ...defaultPlan(),
    date: sampleDate,
    guests: { adult: 1, child: 0, senior: 0, accessible: 0, student: 0 },
    priorities: { potter: 2, panda: 1 },
    budget: 900,
    examplePlan: true,
    tripId: "ocr-practice",
  };
  return { ...p, confirmedTrip: contextKey(p) };
}
export const samples = [
  {
    file: "day-ticket.png",
    name: "普通一日门票示例",
    template: "day",
    size: 86990,
    hash: "2fbc44085bbdce2f0a78a46ac3c0efda432045f8c291087e4056fc1e9f163db1",
  },
  {
    file: "express-bundle.png",
    name: "门票＋3项优速通示例",
    template: "bundle3",
    size: 182243,
    hash: "381162fbaa1eb3e81f0b661bb44e5ef9fb1cb395230326d57703a21c9cc6a33d",
  },
];
// The filenames were also used in V2. Cache by content so returning visitors
// receive the new dated examples even if their previous images are still fresh.
export function sampleImage(sample) {
  return "./examples/" + sample.file + "?rev=" + sample.hash.slice(0, 12);
}
// Old downloads of the V2 example images must also remain demonstration data.
const fingerprints = [
  ...samples,
  {
    size: 72629,
    hash: "e5550d14623eabb00d45f02ff61622836ea50b80ee76cf5b8e797a07718a8a48",
  },
  {
    size: 168227,
    hash: "99669f961bc81a820d9d5bbb58594d0d28fe865e49a42dba7923adfadab16346",
  },
];
export async function isSampleFile(file) {
  const possible = fingerprints.filter((s) => s.size === file.size);
  if (!possible.length || !crypto.subtle) return false;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  const hash = Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  return possible.some((s) => s.hash === hash);
}
