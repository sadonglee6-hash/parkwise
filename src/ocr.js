import { blankQuote, channels } from "./data.js";
import { rides } from "./catalog.js";

// Keep evidence on the recognition screen. Only a personally confirmed total
// enters a stored quote. Offers, deposits, and per-person rates stay as clues.
export function priceCandidates(raw) {
  const money =
    /([¥￥]\s*|(?:实付(?:金额|总额|价)?|实际支付|应付(?:金额)?|到手价|商品原价|原价|售价|总价|人均(?:价)?|每人|优惠券|券额|定金|订金|尾款|新人专享(?:价)?)\s*[:：]?\s*[-−]?\s*[¥￥]?\s*)(\d[\d,]*(?:\.\d{1,2})?)(?:\s*元)?|(\d[\d,]*(?:\.\d{1,2})?)\s*元/g;
  const found = [];
  const lines = raw
    .normalize("NFKC")
    .split(/[\r\n]+/)
    .map((line) => line.replace(/[ \t]/g, ""))
    .filter(Boolean);
  const standaloneLabel =
    /^(?:商品原价|原价|划线价|定金|订金|尾款|预付|优惠券|券额|抵扣|满减|人均(?:价格?)?|每人(?:价格?)?|新人专享(?:价)?|会员价|新客价|首单价|实际支付|实付(?:价|金额)?|起价)[:：]?$/;
  for (const [i, line] of lines.entries()) {
    let previous = 0;
    for (const m of line.matchAll(money)) {
      const value = Number((m[2] ?? m[3]).replaceAll(",", ""));
      const previousLabel =
        previous === 0 && standaloneLabel.test(lines[i - 1] || "")
          ? lines[i - 1]
          : "";
      const head = previousLabel + line.slice(previous, m.index) + (m[1] || "");
      const tail = line.slice(m.index + m[0].length);
      // A trailing label can describe the next amount on the same line.
      const suffix = /[¥￥\d]/.test(tail) ? "" : tail.replace(/^[（(：:]/, "");
      const conditional =
        /新人|新客|首单|专享|会员价/.test(head) ||
        /^(?:新人|新客|首单|会员专享)/.test(suffix);
      let label = "商品报价",
        usable = true;
      if (
        /起价|起售价/.test(head) ||
        /^起|^以上|^[-~～至]\s*[¥￥]?\d/.test(tail) ||
        /[¥￥]?\d+(?:\.\d+)?[-~～至]$/.test(line.slice(0, m.index))
      ) {
        label = "起价或区间价";
        usable = false;
      } else if (
        /定金|订金|尾款|预付|首付/.test(head) ||
        /^(?:定金|订金|尾款)/.test(suffix)
      ) {
        label = "定金或分期金额";
        usable = false;
      } else if (
        /人均|每人|单人均价/.test(head) ||
        /^(?:\/人|每人|人均)/.test(suffix)
      ) {
        label = "人均价";
        usable = false;
      } else if (
        /优惠券|优惠金额|券额|抵扣|立减|已减|满减|满$|减$/.test(head) ||
        /^(?:优惠券|券额)/.test(suffix)
      ) {
        label = "优惠或门槛金额";
        usable = false;
      } else if (
        /原价|划线价|市场价/.test(head) ||
        /^(?:原价|划线价)/.test(suffix)
      ) {
        label = "原价";
        usable = false;
      } else if (conditional) label = "资格价，需核实";
      else if (/实付|实际支付|应付|到手/.test(head)) label = "实付价";
      else if (/总价|合计|双人/.test(head)) label = "每份总价";
      if (
        Number.isFinite(value) &&
        !found.some((x) => x.value === value && x.label === label)
      )
        found.push({ value, label, usable, conditional });
      previous = m.index + m[0].length;
    }
  }
  return found;
}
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
  const candidates = priceCandidates(raw);
  q.price =
    candidates.length === 1 &&
    candidates[0].usable &&
    !candidates[0].conditional
      ? candidates[0].value
      : "";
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
  if (
    /不含(?:入园)?门票|不包含(?:入园)?门票|仅优速通|(?:另购|另行购买|另买)(?:入园)?门票|不能作为入园凭证/.test(
      text,
    )
  )
    q.entry = "no";
  else if (
    /含(?:入园)?门票|指定(?:日|日期)(?:单日)?门票|单日门票|入园门票/.test(text)
  )
    q.entry = "yes";
  const count = text.match(/(?:适用人数|适用)\s*[:：]?\s*(\d+)\s*人/);
  if (count) q.people = Number(count[1]);
  else if (/双人票|双人套餐/.test(text)) q.people = 2;
  // Receipt timestamps, payment dates and refund deadlines are not visit dates.
  const dateEvidence = [];
  for (let i = 0; i < lines.length; i++) {
    if (
      !/(?:入园日|适用日|使用日|游玩日|游览日|有效期|有效日期)/.test(lines[i])
    )
      continue;
    const value = lines[i].split(
      /(?:下单|订单|支付|付款|采集|购买|退款|退改|预约截止)(?:时间|日期)?/,
    )[0];
    dateEvidence.push(value);
    if (/^20\d{2}[-/.年]/.test(lines[i + 1] || ""))
      dateEvidence.push(lines[i + 1]);
  }
  const dateText = dateEvidence.join(" ");
  const dates = [
    ...dateText.matchAll(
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
  else if (dates.length === 2 && /至|到|~|～|—/.test(dateText)) {
    q.from = dates[0];
    q.to = dates[1];
  }
  if (q.from && q.to) q.dateRule = q.from === q.to ? "single" : "range";
  if (!/任选|选[一二三四五1-5]|不含|不适用/.test(text) && /优速通/.test(text))
    q.fixed = rides
      .filter((r) => text.includes(r.name.replace("™", "")))
      .map((r) => r.id);
  const ticketAudiences = [
    ["child", /儿童(?:单日|一日|优惠)?票|儿童门票/],
    ["senior", /(?:长者|老人)(?:单日|一日|优惠)?票|长者门票/],
    ["student", /大学生(?:单日|一日|优惠)?票/],
    ["accessible", /残障(?:游客)?(?:单日|一日|优惠)?票/],
    ["adult", /成人(?:单日|一日|标准)?票|成人门票/],
  ];
  const matching = ticketAudiences.filter(([, pattern]) =>
    pattern.test(q.name),
  );
  if (matching.length === 1) q.audience = matching[0][0];
  q.expressMentioned = /优速通/.test(text) && !/不(?:含|包含)优速通/.test(text);
  const title = q.name.replace(/[\s·]/g, "");
  if (
    q.entry === "yes" &&
    /(?:单日|一日)门票/.test(title) &&
    !q.expressMentioned
  )
    q.template = "day";
  if (q.entry === "no" && /单项优速通/.test(title)) q.template = "single";
  q.eligibility = lines
    .filter((l) =>
      /限购|仅限|证件|学生|资格|居民|新人|新客|首单|会员价/.test(l),
    )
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
