import { blankQuote, channels } from "./data.js";
import { rides } from "./catalog.js";
export function parseTicket(raw) {
  const text = raw
    .normalize("NFKC")
    .replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "");
  const lines = raw
    .normalize("NFKC")
    .split(/[\r\n]+/)
    .map((s) => s.replace(/\s+/g, "").trim())
    .filter(Boolean);
  const q = blankQuote();
  q.people = "";
  q.confirmed = false;
  const prices = [
    ...text.matchAll(
      /(?:[¥￥]\s*|(?:实付|售价|到手价|应付)\s*[:：]?\s*)([0-9][0-9,]*(?:\.\d{1,2})?)/g,
    ),
  ].map((m) => Number(m[1].replaceAll(",", "")));
  const unique = [...new Set(prices)];
  const actual = [
    ...text.matchAll(
      /(?:实付|到手价)\s*[:：]?\s*[¥￥]?\s*([\d,]+(?:\.\d{1,2})?)/g,
    ),
  ].map((m) => Number(m[1].replaceAll(",", "")));
  if (new Set(actual).size === 1) q.price = actual[0];
  else if (unique.length === 1) q.price = unique[0];
  q.name = (
    lines.find(
      (l) =>
        /门票|优速通|入园票|单日票|双人票/.test(l) &&
        !/(不含|不包含|规则|限制|须知|须购买)/.test(l),
    ) || ""
  ).slice(0, 100);
  q.channel =
    channels.find((c) => text.includes(c)) ||
    (/飞猪/.test(text)
      ? "飞猪"
      : /京东/.test(text)
        ? "京东"
        : /天猫/.test(text)
          ? "天猫"
          : "其他渠道");
  if (/不含(?:入园)?门票|不包含(?:入园)?门票|仅优速通/.test(text))
    q.entry = "no";
  else if (
    /含(?:入园)?门票|指定(?:日|日期)(?:单日)?门票|单日门票|入园门票/.test(text)
  )
    q.entry = "yes";
  const count = text.match(/(?:适用人数|适用)\s*[:：]?\s*(\d+)\s*人/);
  if (count) q.people = Number(count[1]);
  const dates = [
    ...text.matchAll(
      /(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})日?/g,
    ),
  ]
    .map(
      (m) => m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0"),
    )
    .filter((s) => {
      const t = Date.parse(s);
      return Number.isFinite(t) && new Date(t).toISOString().startsWith(s);
    });
  if (dates.length === 1) q.from = q.to = dates[0];
  else if (dates.length === 2 && /至|到|~|～/.test(text)) {
    q.from = dates[0];
    q.to = dates[1];
  }
  if (!/任选|选[一二三四五1-5]|不含|不适用/.test(text) && /优速通/.test(text))
    q.fixed = rides
      .filter((r) => text.includes(r.name.replace("™", "")))
      .map((r) => r.id);
  q.eligibility = lines
    .filter((l) => /限购|仅限|证件|学生|资格|居民/.test(l))
    .join("；")
    .slice(0, 320);
  q.reservation = lines
    .filter((l) => /预约/.test(l))
    .join("；")
    .slice(0, 320);
  q.refund = lines
    .filter((l) => /退改|退票|退款|不可退/.test(l))
    .join("；")
    .slice(0, 320);
  return q;
}
