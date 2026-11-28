import { interpretProduct } from "./ticketLanguage.js";

// Keep evidence on the recognition screen. Only a personally confirmed total
// enters a stored quote. Offers, deposits, and per-person rates stay as clues.
export function priceCandidates(raw) {
  const money =
    /([¥￥]\s*|(?:实付(?:金额|总额|价)?|实际支付|应付(?:金额)?|到手价|商品原价|原价|直播(?:间)?(?:专享)?价|售价|双人(?:票)?总价|总价|人均(?:价)?|每人|优惠券|券额|定金|订金|尾款|新人专享(?:价)?)\s*[:：]?\s*[-−]?\s*[¥￥]?\s*)(\d[\d,]*(?:\.\d{1,2})?)(?:\s*元)?|(\d[\d,]*(?:\.\d{1,2})?)\s*元/g;
  const found = [];
  const lines = raw
    .normalize("NFKC")
    .split(/[\r\n]+/)
    .map((line) => line.replace(/[ \t]/g, ""))
    .filter(Boolean);
  const standaloneLabel =
    /^(?:商品原价|原价|划线价|定金|订金|尾款|预付|优惠券|券额|抵扣|满减|人均(?:价格?)?|每人(?:价格?)?|新人专享(?:价)?|会员价|新客价|首单价|直播(?:间)?(?:专享)?价|实际支付|实付(?:价|金额)?|起价)[:：]?$/;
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
        /新人|新客|首单|专享|会员价|直播/.test(head) ||
        /^(?:新人|新客|首单|会员专享|直播价)/.test(suffix);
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
      } else if (/直播/.test(head + suffix)) label = "直播价，需核实";
      else if (conditional) label = "资格价，需核实";
      else if (/实付|实际支付|应付|到手/.test(head)) label = "实付价";
      else if (/双人/.test(head)) label = "双人票总价";
      else if (/总价|合计/.test(head)) label = "每份总价";
      if (
        Number.isFinite(value) &&
        !found.some((x) => x.value === value && x.label === label)
      )
        found.push({
          value,
          label,
          usable,
          conditional,
          ...(conditional
            ? {
                condition: /直播/.test(head + suffix)
                  ? "请核对直播价是否仍对本单有效"
                  : /新人|新客|首单/.test(head + suffix)
                    ? "限新人或首单，请核对下单账号资格"
                    : "请核对该专享价格的购买资格",
              }
            : {}),
        });
      previous = m.index + m[0].length;
    }
  }
  return found;
}
export function recognizeTicket(raw, plan) {
  const result = interpretProduct(raw, plan);
  const candidates = priceCandidates(raw);
  result.draft.price =
    candidates.length === 1 &&
    candidates[0].usable &&
    !candidates[0].conditional
      ? candidates[0].value
      : "";
  return { ...result, candidates };
}
export function parseTicket(raw, plan) {
  return recognizeTicket(raw, plan).draft;
}
