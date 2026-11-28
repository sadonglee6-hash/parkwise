import React from "react";
import { rideName } from "./Compare.jsx";
import { recordTime, safeProductUrl } from "./purchase.js";
export function LineTerms({ line: l }) {
  const url = safeProductUrl(l.productUrl);
  return (
    <details>
      <summary>使用人、所选项目与条件</summary>
      <p>
        实际入园日：
        {l.entry ? (l.visitDates || [l.date]).join("、") : "本商品仅含优速通"}
      </p>
      <p>使用人：{l.guests?.join("、") || "旧记录未列明"}</p>
      {!!l.fixed?.length && (
        <p>
          固定覆盖：{l.fixed.map(rideName).join("、")}
          {l.expressGuests && " · " + l.expressGuests.join("、")}
        </p>
      )}
      {(l.groups || []).map((g, i) => (
        <p key={i}>
          第 {i + 1} 组最多选 {g.limit} 项 · {g.ids.map(rideName).join("、")}
        </p>
      ))}
      {(l.selections || []).map((s) => (
        <p key={s.guest}>
          {s.guest}：{s.ids.map(rideName).join("、")}
        </p>
      ))}
      {[
        ["优惠资格", l.eligibility],
        ["价格条件", l.priceCondition],
        ["预约要求", l.reservation],
        ["退改规则", l.refund],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <p key={k}>
            {k} · {v}
          </p>
        ))}
      {!l.eligibility && !l.reservation && !l.refund && (
        <p>
          {l.notes?.join(" · ") || "购买前向渠道核实资格、预约及退改规则。"}
        </p>
      )}
      {(l.saleFrom || l.saleTo) && (
        <p>
          销售期 · {l.saleFrom || "起日未填"} 至 {l.saleTo || "止日未填"}
        </p>
      )}
      <p>报价记录时间 · {recordTime(l)}</p>
      {url && (
        <a
          className="textlink"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          打开商品页面核对 ↗
        </a>
      )}
    </details>
  );
}
