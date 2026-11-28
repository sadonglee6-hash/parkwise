import { needsApproval } from "./data.js";
import React from "react";
import { ArrowRight, Camera, Plus } from "lucide-react";
import { diagnose } from "./diagnosis.js";
import { LinkBtn } from "./ui.jsx";
export function ModeSwitch({ demo, setDemo }) {
  return (
    <div className="mode-selector" aria-label="计算模式">
      {[
        [true, "快速试算", "演示试算 · 非实时售价"],
        [false, "精准比价", "仅使用个人报价"],
      ].map(([value, title, sub]) => (
        <button
          type="button"
          key={title}
          aria-pressed={demo === value}
          className={demo === value ? "selected" : ""}
          onClick={() => setDemo(value)}
        >
          <b>{title}</b>
          <small>{sub}</small>
        </button>
      ))}
    </div>
  );
}
export function SourceNotice({ demo }) {
  return (
    <div className={"source-banner " + (demo ? "trial" : "actual")}>
      <b>{demo ? "演示试算 · 非实时售价" : "根据用户确认的实际报价计算"}</b>
      <span>
        {demo
          ? "金额来自演示数据，用于了解买法与费用差异。"
          : "仅限当前已录入的有效报价范围内。待核实报价不参与正式推荐。"}
      </span>
    </div>
  );
}
export default function QuoteStatus({
  plan,
  quotes,
  confirmedTrip,
  failed = false,
  setDemo,
  onAdd,
  onReview,
}) {
  const d = diagnose(plan, quotes, confirmedTrip),
    needsEntry =
      d.onlyExpress || !quotes.length || (confirmedTrip && !d.entryCount);
  const pending = d.excluded.filter((x) => x.status === needsApproval);
  const pendingEntry =
    !d.entryCount && pending.some((x) => x.q.entry === "yes");
  return (
    <section className="panel quote-health">
      <h2>
        {pendingEntry
          ? "已有门票，待核对本次适用条件"
          : needsEntry
            ? "还差一份有效入园门票报价"
            : failed
              ? "这些报价还拼不齐本次行程"
              : "报价完整度"}
      </h2>
      <p>
        {pendingEntry
          ? "门票的商品信息已保存。核实这次出行的特殊条件后，会立即重新组合报价。"
          : d.onlyExpress
            ? "目前录入的是优速通。优速通不能单独作为入园凭证，请补充门票或含门票的套餐。"
            : !quotes.length
              ? "先录入一份门票或含门票的套餐，就可以开始比较入园成本。"
              : failed && !d.missing.length
                ? "现有门票的每份人数、同行构成或连续天数无法组合成全员逐日入园。可补充适合余下游客或日期的门票。"
                : "全员各入园日都需要门票。优速通类报价可按心愿选填。"}
      </p>
      {!confirmedTrip && (
        <p className="muted">确认行程后，会按实际入园日和同行人检查适用性。</p>
      )}
      {d.missing.length > 0 && (
        <ul className="gaps" aria-label="按日补齐门票的一种方式">
          {d.missing.map((x) => (
            <li key={x.date}>
              {x.date} · 可补充 {x.guests} 的入园门票
            </li>
          ))}
        </ul>
      )}
      <dl className="health-grid">
        {d.status.map((x) => (
          <div key={x.name}>
            <dt>{x.name}</dt>
            <dd>
              {x.added
                ? x.usable
                  ? x.usable + " 份可用"
                  : confirmedTrip
                    ? "已添加，尚无可用报价"
                    : "已添加，待核对行程"
                : x.required
                  ? "待添加 · 入园必需"
                  : "尚未添加 · 可选"}
            </dd>
          </div>
        ))}
      </dl>
      {pending.length > 0 && onReview && (
        <div className="health-actions">
          {pending.map(({ q }) => (
            <button
              className="btn secondary"
              key={q.id}
              onClick={() => onReview(q.id)}
            >
              核对本次适用条件 · {q.name}
            </button>
          ))}
        </div>
      )}
      {d.excluded.length > 0 && (
        <details className="exclusions" open={failed || undefined}>
          <summary>未纳入推荐的报价（{d.excluded.length}）</summary>
          <ul>
            {d.excluded.map(({ q, status }) => (
              <li key={q.id}>
                {q.name} · {status}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!pendingEntry && (needsEntry || failed || d.missing.length > 0) && (
        <div className="health-actions">
          <LinkBtn to="scan" className="primary">
            <Camera size={16} />
            上传门票截图
          </LinkBtn>
          {onAdd ? (
            <button className="btn secondary" onClick={onAdd}>
              <Plus size={15} />
              手动添加门票报价
            </button>
          ) : (
            <LinkBtn to="compare/add-entry" className="secondary">
              手动添加门票报价
            </LinkBtn>
          )}
          <button className="btn plain" onClick={() => setDemo(true)}>
            切换至演示试算 <ArrowRight size={14} />
          </button>
        </div>
      )}
    </section>
  );
}
