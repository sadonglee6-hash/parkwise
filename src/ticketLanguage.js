import { applyTemplate, blankQuote, channels } from "./data.js";
import { rides } from "./catalog.js";
import { validDate } from "./ticketDates.js";

const digit = {
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
  十四: 14,
};
const quantities = /([一二两三四五六七八九十]+)(?=个?[项日天人]|选)/g;
const numeric = (s) => s.replace(quantities, (t) => String(digit[t] ?? t));
const noExpress =
  /不(?:含有?|包含|提供|含任何)(?:任何|环球)?优速通|无(?:任何|环球)?优速通|优速通(?:通行)?(?:权益|项目|服务)?[:：]?(?:无|不含|未包含|没有|不提供)|(?:\d+项|单项)?优速通(?:需另购|须另购|可另购|另售|另行购买)|(?:另购|另售)(?:\d+项|单项)?优速通/g;
const noEntry =
  /不(?:包含|含|提供)(?:园区|北京环球影城)?(?:入园)?(?:门票|资格|权益)|(?:入园)?门票(?:权益)?[:：]?(?:无|不含)|需(?:另行|单独|另外|自行)?(?:购买|购)(?:园区)?(?:入园)?门票|另购(?:入园)?门票|仅(?:含|包含|售|提供)?(?:环球)?(?:\d+项|单项)?优速通|不能作为入园凭证/;
const titleWord =
  /门票|入园票|单日票|一日票|\d+日(?:联票|票)|多日票|成人票|儿童票|双人票|优速通|[三五35]项套装/;
const audienceTerms = {
  adult: /成人|标准成人/,
  child: /儿童|小童/,
  senior: /长者|老年|老人/,
  student: /大学生/,
  accessible: /残障|残疾/,
};
function audienceOf(lines, name) {
  const explicit = lines.filter((l) =>
    /^(?:适用票种|适用人群|票种|票类|适用对象)[:：]/.test(l),
  );
  const evidence = (explicit.length ? explicit : [name]).join(" ");
  if (
    /不限票种|所有游客|不限人群|全票种|成人儿童通用|成人与儿童通用/.test(
      evidence,
    )
  )
    return "all";
  if (/不适用|不含|除外|不可/.test(evidence)) return "unknown";
  const found = Object.entries(audienceTerms).filter(([, pattern]) =>
    pattern.test(evidence),
  );
  return found.length === 1 ? found[0][0] : "unknown";
}
const dateTag =
  /(销售(?:有效期|期|日期|截止(?:日期)?)|售卖(?:期|日期)|购买(?:截止(?:日期)?|期限)|发售期|可预约(?:入园)?日期(?:范围|区间)?|可约入园日|预约(?:时间|截止|办理期)|首次入园(?:日期|日)?|首日(?:入园)?(?:日期)?|(?:指定|计划)首日|入园(?:日期|日)|适用(?:日期|日|区间|期)|使用(?:日期|区间|有效期)|游玩日期|游览日期|商品可使用日期|下单(?:日期|时间)|订单(?:日期|时间)|支付(?:日期|时间)|退款期限|领取日期|购买日期)/g;
const dateToken =
  /(?:(20\d{2})(?:年|[-/.]))?(\d{1,2})(?:月(\d{1,2})日?|[-/.](\d{1,2}))(?!\d)/g;
function dateEvidence(lines, plan) {
  const draft = {},
    suggestions = [],
    ambiguous = new Set(),
    assigned = new Map();
  const year = validDate(plan?.date) ? Number(plan.date.slice(0, 4)) : 0;
  function collect(tag, value) {
    if (/下单|订单|支付|退款|领取|购买日期|办理|预约时间|预约截止/.test(tag))
      return;
    const tokens = [...value.matchAll(dateToken)];
    if (!tokens.length) return;
    if (
      tokens.length > 2 ||
      (tokens.length === 2 &&
        !/[至到~～—–－-]/.test(
          value.slice(tokens[0].index + tokens[0][0].length, tokens[1].index),
        ))
    ) {
      suggestions.push({
        label: tokens.map((t) => t[0]).join("、"),
        reason: "截图列出多个离散日期，请按实际使用规则核对。",
        patch: null,
      });
      return;
    }
    const uncertain = tokens.some((t) => !t[1]);
    let lastMonth = 0,
      base = tokens[0][1] ? +tokens[0][1] : year;
    if (!base) {
      suggestions.push({
        label: tokens.map((t) => t[0]).join(" 至 "),
        reason: "截图未写年份，请核对商品年份和日期用途后填写。",
        patch: null,
      });
      return;
    }
    const dates = tokens.map((t) => {
      const month = +t[2],
        day = +(t[3] || t[4]);
      base = t[1] ? +t[1] : base + (lastMonth > month ? 1 : 0);
      lastMonth = month;
      return [
        base,
        String(month).padStart(2, "0"),
        String(day).padStart(2, "0"),
      ].join("-");
    });
    if (!dates.every(validDate)) return;
    const [start, end] = dates;
    let field, patch;
    if (/销售|售卖|购买截|购买期限|发售/.test(tag)) {
      field = "销售日期";
      patch = end
        ? { saleFrom: start, saleTo: end }
        : /截止|截至|至/.test(tag + value)
          ? { saleTo: start }
          : /起售|起|开售/.test(value)
            ? { saleFrom: start }
            : { saleFrom: start, saleTo: start };
    } else if (/可预?约/.test(tag)) {
      field = "可预约入园日";
      patch = { reserveFrom: start, reserveTo: end || start };
    } else if (
      /首/.test(tag) ||
      (!end && /起连续|起连用|开始连续/.test(value))
    ) {
      if (end) return;
      field = "首日";
      patch = { firstVisit: start };
    } else {
      field = "入园日";
      patch = end
        ? { dateRule: "range", from: start, to: end }
        : { dateRule: "single", from: start, to: start };
    }
    if (uncertain || tag === "无标注") {
      suggestions.push({
        label: field + " " + dates.join(" 至 "),
        patch,
        ...(uncertain
          ? { reason: "截图未写年份，按当前行程年份推算" }
          : { reason: "截图未标明日期用途" }),
      });
    } else if (
      assigned.has(field) &&
      JSON.stringify(assigned.get(field)) !== JSON.stringify(patch)
    ) {
      ambiguous.add(field);
    } else assigned.set(field, patch);
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const tags = [...line.matchAll(dateTag)];
    if (!tags.length) {
      if (
        /(?:年|月).{0,8}日(?:起|开始)连续(?:使用|入园)?[23](?:天|日)/.test(line)
      ) {
        collect("指定首日", line);
        continue;
      }
      if (
        /^(?:20\d{2}年)?\d{1,2}月\d{1,2}日(?:起连续[123]天)?$/.test(line) &&
        !(i > 0 && [...lines[i - 1].matchAll(dateTag)].length)
      )
        collect("无标注", line);
      continue;
    }
    tags.forEach((m, j) => {
      let value = line.slice(m.index + m[0].length, tags[j + 1]?.index);
      if (
        !/\d/.test(value) &&
        /^(?:20\d{2}[-/.年]|\d{1,2}月)/.test(lines[i + 1] || "")
      )
        value += lines[i + 1];
      collect(m[0], value);
    });
  }
  for (const [key, patch] of assigned)
    if (!ambiguous.has(key)) Object.assign(draft, patch);
  if (draft.firstVisit && !draft.dateRule) draft.dateRule = "first";
  return { draft, suggestions };
}
export function interpretProduct(raw, plan) {
  const lines = raw
    .normalize("NFKC")
    .split(/[\r\n]+/)
    .map((s) => s.replace(/\s+/g, ""))
    .filter(Boolean);
  const normalized = lines.map(numeric),
    text = normalized.join("\n");
  const titleIndex = normalized.findIndex(
    (l) =>
      titleWord.test(l) &&
      !/^适用|^(?:包含|含入园|不含|不包含|权益|仅限|优速通权益[:：]|使用规则|预约)/.test(
        l,
      ),
  );
  const name = (titleIndex < 0 ? "" : lines[titleIndex])
    .replace(/^(?:商品名称|产品名称|票名)[:：]?/, "")
    .slice(0, 100);
  const title = numeric(name);
  let q = blankQuote();
  q.name = name;
  q.people = "";
  q.audience = audienceOf(lines, name);
  q.channel =
    channels.find((c) => text.includes(c)) ||
    (/抖音官方旗舰店/.test(text) ? "抖音官方旗舰店" : "");
  const excludedExpress = text !== text.replace(noExpress, "");
  const affirmativeText = text.replace(noExpress, "");
  const counts = [
    ...new Set(
      [
        ...affirmativeText.matchAll(
          /(14|3|5)项(?:环球)?(?:优速通|套装|通行)|优速通(?:套装)?[（(]?(14|3|5)项/g,
        ),
      ].map((m) => m[1] || m[2]),
    ),
  ];
  const expressCount = counts[0];
  const express = /优速通/.test(affirmativeText) || !!expressCount;
  const negativeEntry = noEntry.test(text);
  const positiveEntry =
    /包含(?:入园)?门票|含(?:1张|一张)?入园(?:权益|门票)|入园权益[:：]?(?:有|包含)/.test(
      text.replace(/不(?:包含|含)[^\n，。；]{0,12}/g, ""),
    );
  const titleEntry =
    /门票|入园票|(?:单|多|\d+)日(?:联票|票)|(?:成人|儿童)票/.test(title) &&
    !noEntry.test(title);
  const multi = title.match(
    /([23])(?:日|天)(?:联|连|入园|标准|成人|儿童)?(?:门票|票)|多日(?:门)?票/,
  );
  const conflicts = (excludedExpress && express) || counts.length > 1;
  const count = text.match(/(?:适用人数|每份人数|适用)[:：]?(\d+)人/);
  if (count) q.people = +count[1];
  else if (/双人|2人(?:票|套餐)/.test(title)) q.people = 2;
  else if (/单人(?:票|套餐)/.test(title)) q.people = 1;
  let entry = negativeEntry
    ? positiveEntry
      ? "unknown"
      : "no"
    : positiveEntry || titleEntry
      ? "yes"
      : /^(?:环球)?(?:单项|14项)优速通(?:$|[（(·])/.test(title)
        ? "no"
        : "unknown";
  let template = "custom";
  if (!conflicts) {
    if (multi) template = "multi";
    else if (expressCount === "14") template = "full14";
    else if (
      expressCount &&
      entry === "yes" &&
      (/优速通|项套装/.test(title) ||
        /(?:含|包含|赠送|覆盖)[35]项(?:环球)?优速通/.test(affirmativeText))
    )
      template = expressCount === "3" ? "bundle3" : "bundle5";
    else if (expressCount && entry !== "yes") template = "express";
    else if (/单项优速通/.test(affirmativeText)) template = "single";
    else if (
      entry === "yes" &&
      !express &&
      /单日|1日|指定日(?:期)?(?:门)?票/.test(title)
    )
      template = "day";
  }
  if (multi)
    q.duration = multi[1]
      ? +multi[1]
      : +(text.match(/使用天数[:：]?([23])天/)?.[1] || 0) || "";
  q = applyTemplate(q, template);
  if (template === "custom") q.template = "unknown";
  q.entry = entry;
  q.expressMentioned = express || conflicts;
  if (multi) {
    q.usePattern =
      /连续(?:使用|入园|游玩)?[23](?:天|日)|连续[23](?:天|日)(?:内)?使用/.test(
        text,
      )
        ? "consecutive"
        : "unknown";
    if (
      /(?:首日后|首次入园后).{0,8}6天.{0,10}(?:任选|另选|另择)1天/.test(text) &&
      +q.duration === 2
    )
      q.usePattern = "twoInSeven";
  }
  if (!conflicts && template === "single") {
    const context = [
      title,
      ...normalized.filter((l) =>
        /^(?:覆盖项目|固定项目|适用项目|优速通项目)[:：]/.test(l),
      ),
    ].join(" ");
    const clean = (s) => s.replace(/[™:：，,“”·'!！、]/g, "");
    const matched = rides.filter((r) => clean(context).includes(clean(r.name)));
    if (matched.length === 1) q.fixed = [matched[0].id];
  }
  const dates = dateEvidence(normalized, plan);
  Object.assign(q, dates.draft);
  const automatic = [];
  for (const line of lines) {
    if (
      /^(?:优惠资格[:：]?)?仅限北京常住(?:游客|居民|人口)[。.]?$/.test(line)
    ) {
      q.resident = true;
      automatic.push(line);
    }
    if (
      /^(?:适用星期|可用日期|仅限)[:：]?(?:周一至周五|星期一至星期五)[。.]?$/.test(
        line,
      )
    ) {
      q.calendar = "weekday";
      automatic.push(line);
    }
    if (
      /^(?:适用星期|可用日期|仅限)[:：]?(?:周六[及、和]周日|周六、日)[。.]?$/.test(
        line,
      )
    ) {
      q.calendar = "weekend";
      automatic.push(line);
    }
  }
  q.eligibility = lines
    .filter(
      (l) =>
        !automatic.includes(l) &&
        !(
          /(?:新人|新客|首单|会员|直播)(?:专享)?价/.test(l) &&
          /[¥￥元]/.test(l) &&
          !/仅限|资格[:：]/.test(l)
        ) &&
        /新人|新客|限购|证件|首单|会员(?:价|限定|专享)|仅限|不可叠加|仅可|节假日(?:除外|不可用)|(?:不可用|不适用)日期|需要.{0,4}验证|^(?:特殊限制|优惠资格|使用限制)[:：]/.test(
          l,
        ) &&
        !/^仅限(?:成人|儿童|长者|大学生)(?:票)?$/.test(l),
    )
    .map((l) => l.replace(/^(?:特殊限制|优惠资格|使用限制)[:：]/, ""))
    .join("；")
    .slice(0, 320);
  q.reservation = lines
    .filter((l) => /预约/.test(l) && !/可预约(?:入园)?日期/.test(l))
    .join("；")
    .slice(0, 320);
  q.refund = lines
    .filter((l) => /退改|退票|退款|不可退/.test(l))
    .join("；")
    .slice(0, 320);
  return {
    draft: q,
    suggestions: dates.suggestions,
    templateMatched: template !== "custom",
    conflicts,
  };
}
