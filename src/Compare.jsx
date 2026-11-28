import { visitLabel, rangeLabel } from "./ticketDates.js";
import React, { useState } from "react";
import {
  Layers2,
  Plus,
  ScanLine,
  Pencil,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { Head, LinkBtn, Modal } from "./ui.jsx";
import QuoteEditor from "./QuoteEditor.jsx";
import {
  blankQuote,
  assessQuote,
  money,
  countGuests,
  guestTypes,
  tripConfirmed,
  applyTemplate,
  needsApproval,
} from "./data.js";
import QuoteStatus, { ModeSwitch, SourceNotice } from "./QuoteStatus.jsx";
import { safeProductUrl } from "./purchase.js";
import { rides } from "./catalog.js";
export const rideName = (id) =>
  rides.find((r) => r.id === id)?.name.replace("™", "") || id;
function QuoteCard({ q, plan, onEdit, onDelete, onReview }) {
  const status =
    q.demo || tripConfirmed(plan)
      ? assessQuote(q, plan)
      : q.confirmed
        ? "待确认行程"
        : "需要核实";
  const wishes = Object.keys(plan.wishSkipped ? {} : plan.priorities).filter(
    (id) => plan.priorities[id] > 0,
  );
  const match =
    q.fixed.filter((id) => wishes.includes(id)).length +
    q.groups.reduce(
      (sum, g) =>
        sum +
        Math.min(g.limit, g.ids.filter((id) => wishes.includes(id)).length),
      0,
    );
  return (
    <article className="quote-card">
      <div className="row between">
        <span className="tag">
          {q.origin === "example"
            ? "截图示例"
            : q.demo
              ? "演示报价"
              : q.channel || "渠道待补充"}
        </span>
        <span className={"status " + (status === "可参与计算" ? "ok" : "")}>
          {status}
        </span>
      </div>
      <h3>{q.name}</h3>
      <div className="price">
        {q.price === "" ? "价格待确认" : money(q.price)}{" "}
        <small>/ {q.people ? q.people + " 人份" : "人数待确认"}</small>
      </div>
      <dl>
        <dt>入园</dt>
        <dd>
          {q.entry === "yes"
            ? q.duration + " 天门票"
            : q.entry === "no"
              ? "需另购门票"
              : "等待核实"}
        </dd>
        <dt>适用日期</dt>
        <dd>
          {visitLabel(q)} ·{" "}
          {{ any: "全周", weekday: "周一至周五", weekend: "周末" }[q.calendar]}
        </dd>
        <dt>适用游客</dt>
        <dd>
          {guestTypes[q.audience] ||
            (q.audience === "all" ? "不限票种" : "待确认票种")}
          {q.resident ? "，限北京常住游客" : ""}
          {q.composition &&
            " · " +
              Object.entries(q.composition)
                .filter(([, n]) => n > 0)
                .map(([type, n]) => guestTypes[type] + n + "人")
                .join("＋")}
        </dd>
        <dt>心愿匹配</dt>
        <dd>
          {wishes.length
            ? (+q.people > 1 && (q.fixed.length || q.groups.length)
                ? q.expressPeople
                  ? "每份 " + q.expressPeople + " 人可各选或享有至多 "
                  : "适用人数待核实，每位可享有至多 "
                : "每人最多覆盖 ") +
              match +
              " 个心愿项目"
            : "选择心愿项目后可比较"}
        </dd>
      </dl>
      <details>
        <summary>优速通与购买条件</summary>
        {safeProductUrl(q.productUrl) && (
          <a
            className="textlink"
            href={safeProductUrl(q.productUrl)}
            target="_blank"
            rel="noopener noreferrer"
          >
            查看商品页面 ↗
          </a>
        )}
        <p>固定权益：{q.fixed.map(rideName).join("、") || "无"}</p>
        {q.groups.map((g, i) => (
          <p key={i}>
            第 {i + 1} 组限选 {g.limit} 项：{g.ids.map(rideName).join("、")}
          </p>
        ))}
        {[
          ["销售期", rangeLabel(q.saleFrom, q.saleTo)],
          ["可预约入园日", rangeLabel(q.reserveFrom, q.reserveTo)],
          ["优惠资格", q.eligibility],
          ["预约", q.reservation],
          ["退改", q.refund],
          ["采集时间", q.collected?.replace("T", " ")],
        ].map(([a, b]) => (
          <p key={a}>
            {a}：{b || "待核实"}
          </p>
        ))}
      </details>
      {(!q.demo || q.origin === "example") && (
        <div className="quote-actions">
          {status === needsApproval && (
            <button onClick={() => onReview(q.id)}>核对本次适用条件</button>
          )}
          <button onClick={onEdit}>
            <Pencil size={14} />
            编辑
          </button>
          <button onClick={onDelete}>
            <Trash2 size={14} />
            删除
          </button>
        </div>
      )}
    </article>
  );
}
export default function Compare({
  plan,
  quotes,
  owned,
  setOwned,
  setExamples,
  addQuote,
  demo,
  setDemo,
  setStep,
  notify,
  onReview,
  training,
}) {
  const [editor, setEditor] = useState(() =>
      location.hash === "#compare/add-entry"
        ? applyTemplate(blankQuote(), "day")
        : location.hash === "#compare/add"
          ? blankQuote()
          : null,
    ),
    [remove, setRemove] = useState(null),
    [visible, setVisible] = useState(3);
  return (
    <main className="container subpage">
      <Head
        name="多渠道套餐比价"
        sub="按出行日期、适用人数和心愿权益，逐项对照每份报价。"
        icon={Layers2}
      />
      <div className="panel comparison-top">
        <div>
          <h3>
            {demo ? "演示报价" : "我的报价"} <small>{quotes.length} 份</small>
          </h3>
          <p>
            {tripConfirmed(plan)
              ? "当前行程 · " +
                plan.date +
                " · " +
                countGuests(plan) +
                " 人 · " +
                plan.days +
                " 天"
              : "尚未确认出行日期及人数"}
          </p>
        </div>
        <div className="row">
          <LinkBtn to="scan" className="secondary">
            <ScanLine size={16} />
            截图识票
          </LinkBtn>
          <button
            className="btn primary"
            onClick={() => setEditor(blankQuote())}
          >
            <Plus size={16} />
            添加报价
          </button>
        </div>
      </div>
      <div className="compare-toolbar">
        <ModeSwitch {...{ demo, setDemo }} />
        <LinkBtn to="smart" onClick={() => setStep(1)} className="plain">
          修改出行计划 <ArrowRight size={14} />
        </LinkBtn>
      </div>
      <SourceNotice demo={demo} />
      {!demo && (
        <QuoteStatus
          onReview={onReview}
          plan={plan}
          quotes={quotes}
          confirmedTrip={tripConfirmed(plan)}
          setDemo={setDemo}
          onAdd={() => setEditor(applyTemplate(blankQuote(), "day"))}
        />
      )}
      {quotes.length ? (
        <>
          <div className="compare-grid">
            {quotes.slice(0, visible).map((q) => (
              <QuoteCard
                key={q.id}
                onReview={onReview}
                q={q}
                plan={plan}
                onEdit={() => setEditor(q)}
                onDelete={() => setRemove(q)}
              />
            ))}
          </div>
          {quotes.length > visible && (
            <button
              className="btn secondary more"
              onClick={() => setVisible((v) => v + 6)}
            >
              显示其余 {quotes.length - visible} 份报价
            </button>
          )}
        </>
      ) : null}
      <div className="bottom-action">
        <div>
          <b>组合后，哪种买法更合适？</b>
          <p>一起计算门票和优速通，避免重复购买入园权益。</p>
        </div>
        <LinkBtn to="smart" onClick={() => setStep(4)} className="primary">
          计算购票组合
          <ArrowRight size={16} />
        </LinkBtn>
      </div>
      {editor && (
        <QuoteEditor
          initial={
            training ? { ...editor, demo: true, origin: "example" } : editor
          }
          plan={plan}
          onClose={() => setEditor(null)}
          onSave={(q) => {
            addQuote(q);
            setVisible((v) => Math.max(v, owned.length + 1));
            notify("报价已保存");
          }}
        />
      )}
      {remove && (
        <Modal title="删除这份报价？" onClose={() => setRemove(null)}>
          <p>「{remove.name}」将从本机的报价及后续计算中移除。</p>
          <div className="form-actions">
            <button className="btn secondary" onClick={() => setRemove(null)}>
              取消
            </button>
            <button
              className="btn primary"
              onClick={() => {
                (remove.demo ? setExamples : setOwned)((old) =>
                  old.filter((q) => q.id !== remove.id),
                );
                setRemove(null);
                notify("报价已删除");
              }}
            >
              删除报价
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
