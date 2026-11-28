import React, { useState } from "react";
import {
  Layers2,
  Plus,
  ScanLine,
  Pencil,
  Trash2,
  ArrowRight,
  Scale,
} from "lucide-react";
import { Head, LinkBtn, Modal } from "./ui.jsx";
import QuoteEditor from "./QuoteEditor.jsx";
import {
  blankQuote,
  assessQuote,
  money,
  countGuests,
  guestTypes,
} from "./data.js";
import { rides } from "./catalog.js";
export const rideName = (id) =>
  rides.find((r) => r.id === id)?.name.replace("™", "") || id;
export function Dataset({ demo, setDemo, owned }) {
  return (
    <label className="dataset">
      <input
        type="checkbox"
        checked={demo}
        onChange={(e) => setDemo(e.target.checked)}
      />
      使用演示报价 <small>可试算，非实时售价</small>
    </label>
  );
}
function QuoteCard({ q, plan, onEdit, onDelete }) {
  const status = assessQuote(q, plan);
  const wishes = Object.keys(plan.priorities).filter(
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
        <span className="tag">{q.demo ? "演示报价" : q.channel}</span>
        <span className={"status " + (status === "可参与计算" ? "ok" : "")}>
          {status}
        </span>
      </div>
      <h3>{q.name}</h3>
      <div className="price">
        {money(q.price)} <small>/ {q.people} 人份</small>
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
          {q.from || q.to
            ? (q.from || "不限") + " 至 " + (q.to || "不限")
            : "无日期区间限制"}{" "}
          ·{" "}
          {{ any: "全周", weekday: "周一至周五", weekend: "周末" }[q.calendar]}
        </dd>
        <dt>适用游客</dt>
        <dd>
          {guestTypes[q.audience] || "不限票种"}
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
            ? "每人最多覆盖 " + match + " 个心愿项目"
            : "选择心愿项目后可比较"}
        </dd>
      </dl>
      <details>
        <summary>优速通与购买条件</summary>
        <p>固定权益：{q.fixed.map(rideName).join("、") || "无"}</p>
        {q.groups.map((g, i) => (
          <p key={i}>
            第 {i + 1} 组限选 {g.limit} 项：{g.ids.map(rideName).join("、")}
          </p>
        ))}
        {[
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
      {!q.demo && (
        <div className="quote-actions">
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
  addQuote,
  demo,
  setDemo,
  setStep,
  notify,
}) {
  const [editor, setEditor] = useState(null),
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
            我的报价 <small>{owned.length} 份</small>
          </h3>
          <p>
            当前行程 · {plan.date} 入园 · {countGuests(plan)} 人 · {plan.days}{" "}
            天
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
        <Dataset {...{ demo, setDemo, owned }} />
        <LinkBtn to="smart" onClick={() => setStep(1)} className="plain">
          修改出行计划 <ArrowRight size={14} />
        </LinkBtn>
      </div>
      {quotes.length ? (
        <>
          <div className="compare-grid">
            {quotes.slice(0, visible).map((q) => (
              <QuoteCard
                key={q.id}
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
      ) : (
        <div className="panel empty">
          <Scale size={36} />
          <h3>添加第一份报价</h3>
          <p>可以录入商品页的价格与权益，也可以上传购票截图。</p>
        </div>
      )}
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
          initial={editor}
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
                setOwned((old) => old.filter((q) => q.id !== remove.id));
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
