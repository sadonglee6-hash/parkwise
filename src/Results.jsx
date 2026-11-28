import React, { useState } from "react";
import {
  ArrowRight,
  Bookmark,
  ClipboardCheck,
  Download,
  RotateCcw,
  Ticket,
  Wallet,
} from "lucide-react";
import {
  countGuests,
  modes,
  money,
  noWishes,
  assessQuote,
  preferences,
} from "./data.js";
import {
  cents,
  groupBudget,
  metrics,
  neededPerPerson,
  recommendedIndex,
  wishEntries,
} from "./decision.js";
import { makeSnapshot, recordTime } from "./purchase.js";
import {
  PlanMatrix,
  RideMatrix,
  UpgradeAnalysis,
} from "./DecisionMatrices.jsx";
import { groupResults } from "./diagnosis.js";
import { planInterestReason } from "./interests.js";
import { useDecision } from "./useDecision.js";
import { downloadCard } from "./share.js";
import { LineTerms } from "./LineTerms.jsx";
import QuoteStatus, { SourceNotice } from "./QuoteStatus.jsx";
import { LinkBtn } from "./ui.jsx";
import BudgetChart from "./BudgetChart.jsx";

function itemSummary(result) {
  const quantities = new Map();
  for (const line of result.lines) {
    const existing = quantities.get(line.id);
    quantities.set(line.id, {
      name: line.name,
      qty: line.qty + (existing?.qty || 0),
    });
  }
  return [...quantities.values()]
    .map((l) => l.name + " × " + l.qty + " 份")
    .join("、");
}
function Recommendation({ p, results, index }) {
  const n = countGuests(p),
    budget = groupBudget(p),
    selected = index === null ? results[0] : results[index],
    m = metrics(p, selected);
  if (index === null)
    return (
      <>
        <h2>当前预算尚不足以满足全员入园</h2>
        <p>
          最低需要 {money(selected.total)}，全队还差{" "}
          {money(selected.total - budget)}。可以调整预算，或补充有效的入园报价。
        </p>
      </>
    );
  const difference = (cents(budget) - cents(selected.total)) / 100;
  return (
    <>
      <div className="rec-label">
        <Ticket size={18} />
        更适合你的购票方案
      </div>
      <h2>
        {modes[index]}{" "}
        <em>
          {money(selected.total / n)}
          <small> / 人</small>
        </em>
      </h2>
      <p>
        {!wishEntries(p).length
          ? "你选择了只比较入园成本。"
          : p.preference === 0
            ? "你选择了省钱派，优先采用全员入园成本最低的组合。"
            : m.core + m.ordinary
              ? "按你的心愿，这份组合包含 " +
                m.core +
                " 份非玩不可权益和 " +
                m.ordinary +
                " 份普通心愿权益。"
              : "在这份预算和报价下，增加可选优速通未能覆盖更多心愿。"}
        全队预计支出 {money(selected.total)}，
        {difference > 0
          ? "还可以留下 " + money(difference) + "。"
          : "刚好用完预算。"}
        {p.preference === 2 && index === 1 ? " 体验优先方案超过当前预算。" : ""}
      </p>
      <p className="verdict-buy">
        <b>建议购买</b> {itemSummary(selected)}
      </p>
    </>
  );
}
function Simulator({ p, results, index, change, solver }) {
  const n = countGuests(p),
    budget = groupBudget(p),
    rec = index === null ? null : results[index],
    rangeMax = Math.max(
      1500,
      Math.ceil(results[2].total / n / 100) * 100,
      p.budget,
    );
  const [draft, setDraft] = useState(null);
  function setBudget(v) {
    if (Number.isFinite(v) && v >= 0 && Number.isSafeInteger(cents(v) * 12))
      change(Math.round(v * 100) / 100);
  }
  const pts = solver.frontier.points.slice();
  for (const r of [
    results[0],
    results[2],
    ...(!solver.pending && results[1] ? [results[1]] : []),
  ]) {
    if (pts.some((x) => cents(x.total) === cents(r.total))) continue;
    const { core, ordinary } = metrics(p, r);
    pts.push({ total: r.total, core, ordinary });
  }
  pts.sort((a, b) => a.total - b.total);
  return (
    <section className="decision-section simulator">
      <div className="sim-title">
        <Wallet size={22} />
        <h2>动态预算模拟</h2>
      </div>
      <p className="sim-intro">
        你的预算不一定需要花完。拖动滑块，查看当前报价下能买到的权益。
      </p>
      <div className="sim-input">
        <label htmlFor="unit-limit">人均预算</label>
        <span>
          ¥{" "}
          <input
            id="unit-limit"
            aria-label="模拟器人均预算金额"
            type="number"
            min="0"
            step=".01"
            value={draft ?? p.budget}
            onFocus={() => setDraft(String(p.budget))}
            onChange={(e) => {
              setDraft(e.target.value);
              if (e.target.value !== "" && e.target.validity.valid)
                setBudget(+e.target.value);
            }}
            onBlur={() => setDraft(null)}
          />
        </span>
        <small>同行人总预算 {money(budget)}</small>
      </div>
      <input
        aria-label="调整模拟人均预算"
        type="range"
        min="0"
        max={rangeMax}
        step="1"
        value={p.budget}
        onChange={(e) => {
          setDraft(null);
          setBudget(+e.target.value);
        }}
      />
      <div className="scale">
        <span>¥0</span>
        <span>{money(rangeMax)} / 人</span>
      </div>
      <div className="sim-summary" aria-live="polite">
        {solver.pending ? (
          <b>正在按新预算重新计算…</b>
        ) : rec ? (
          <>
            <div>
              <small>{preferences[p.preference]} · 当前推荐组合</small>
              <b>{modes[index]}</b>
            </div>
            <div>
              <small>全队预计支出</small>
              <b>{money(rec.total)}</b>
            </div>
            <div>
              <small>全队剩余预算</small>
              <b>{money(budget - rec.total)}</b>
            </div>
            <div>
              <small>有优速通的心愿</small>
              <b>
                {metrics(p, rec).projects} / {wishEntries(p).length} 项
              </b>
            </div>
          </>
        ) : (
          <b>
            全员入园最低需要 {money(results[0].total)}，全队还差{" "}
            {money(results[0].total - budget)}。
          </b>
        )}
      </div>
      {!solver.pending && rec && (
        <p className="sim-combination">
          <b>当前购买组合</b> {itemSummary(rec)}
        </p>
      )}
      <BudgetChart
        points={pts}
        currentTotal={budget}
        complete={solver.frontier.complete}
        isApplied={(total) => neededPerPerson(total, n) === p.budget}
        onSelect={(total) => {
          setDraft(null);
          setBudget(neededPerPerson(total, n));
        }}
      />
      {p.preference === 0 && wishEntries(p).length > 0 && (
        <p className="decision-note">
          图表按心愿优先级显示可选权益。你的省钱派建议采用最低入园成本。
        </p>
      )}
      {n > 1 && (
        <p className="decision-note">
          选用全队临界价时，人均预算向上取整到分，确保全队金额足够。
        </p>
      )}
      {!solver.frontier.complete &&
        (solver.active ? (
          <p className="decision-note" role="status">
            正在验算更多价格临界点…
          </p>
        ) : (
          <div>
            <p>{solver.pointError || "当前显示已验证的临界点。"}</p>
            <button className="btn secondary" onClick={solver.more}>
              继续验算临界点
            </button>
          </div>
        ))}
    </section>
  );
}
export default function Results({
  p,
  quotes,
  onSave,
  setStep,
  notify,
  demo,
  setDemo,
  onReview,
  update,
  training,
  asOf,
}) {
  const solver = useDecision(p, quotes, asOf);
  const [manual, setManual] = useState(null);
  if (solver.error)
    return (
      <div className="panel empty">
        <h2>暂时无法完成计算</h2>
        <p>{solver.error}</p>
        <button className="btn secondary" onClick={solver.retry}>
          重试计算
        </button>{" "}
        <LinkBtn to="compare" className="plain">
          检查报价
        </LinkBtn>
      </div>
    );
  const data = solver.results;
  if (!data)
    return (
      <div className="panel empty" role="status">
        <span className="spinner" />
        <h3>正在组合门票与优速通…</h3>
      </div>
    );
  if (!data[0])
    return (
      <>
        <SourceNotice demo={demo} />
        <QuoteStatus
          plan={p}
          quotes={quotes}
          onReview={onReview}
          confirmedTrip
          failed
          setDemo={setDemo}
        />
      </>
    );
  const groups = groupResults(data).filter((g) => g.result),
    n = countGuests(p),
    wishes = wishEntries(p),
    rec = solver.pending ? null : recommendedIndex(p, data);
  const chosen = manual !== null && data[manual] ? manual : (rec ?? 0),
    r = data[chosen];
  const snapshot = (i, adopted = false) =>
    makeSnapshot(
      p,
      data[i],
      modes[i],
      training ? "example" : demo ? "demo" : "personal",
      quotes,
      adopted,
    );
  const adopt = (i) => {
    if (!solver.pending && data[i]) onSave(snapshot(i, true), true);
  };
  const interest = planInterestReason(p, r);
  return (
    <section
      className={
        "results decision-results" + (solver.pending ? " calculating" : "")
      }
    >
      <div className="section-head">
        <h2>你的购票方案</h2>
        <button className="btn plain" onClick={() => setStep(1)}>
          <RotateCcw size={15} />
          调整行程
        </button>
      </div>
      <SourceNotice demo={demo} />
      <div className="trip-strip">
        <span>
          {p.date} 起 · {p.days} 天 · {n} 人
        </span>
        <span>
          人均预算 {money(p.budget)} · 全队 {money(groupBudget(p))}
        </span>
        <span>
          {wishes.length} 项心愿 ·{" "}
          {
            quotes.filter((q) => assessQuote(q, p, asOf) === "可参与计算")
              .length
          }{" "}
          份有效报价
        </span>
      </div>
      <div className="decision-verdict" aria-live="polite">
        {solver.pending ? (
          <h2>正在按新预算重新计算…</h2>
        ) : (
          <Recommendation p={p} results={data} index={rec} />
        )}
      </div>
      {!wishes.length && (
        <div className="wish-skip">
          <p>{noWishes}</p>
          <button className="btn plain" onClick={() => setStep(2)}>
            补充心愿项目 <ArrowRight size={14} />
          </button>
        </div>
      )}
      <div
        className="settled"
        inert={solver.pending || undefined}
        aria-hidden={solver.pending || undefined}
      >
        <PlanMatrix
          plan={p}
          groups={groups}
          minimum={data[0].total}
          chosen={chosen}
          recommended={rec}
          select={setManual}
          adopt={adopt}
        />
        <RideMatrix plan={p} groups={groups} />
        <UpgradeAnalysis plan={p} groups={groups} />
      </div>
      <Simulator
        p={p}
        results={data}
        index={rec}
        solver={solver}
        change={(budget) => update({ budget })}
      />
      <section
        className="decision-section result-detail settled"
        inert={solver.pending || undefined}
        aria-hidden={solver.pending || undefined}
      >
        <div className="detail-heading">
          <h2>{modes[chosen]} · 购买明细</h2>
          <b>全队 {money(r.total)}</b>
        </div>
        {interest && <p className="interest-basis">{interest}</p>}
        {r.total > groupBudget(p) && (
          <p className="over">
            采用此方案将比当前总预算多支出 {money(r.total - groupBudget(p))}。
          </p>
        )}
        <div className="line-items">
          {r.lines.map((l, i) => (
            <article key={i}>
              <div>
                <b>{l.name}</b>
                <small>
                  {l.date} · {l.channel || "渠道待补充"} ·{" "}
                  {l.entry ? "含入园" : "仅优速通"}
                </small>
                <small>报价记录 · {recordTime(l)}</small>
              </div>
              <div>
                <b>{money(l.price * l.qty)}</b>
                <small>
                  {money(l.price)} × {l.qty} 份
                </small>
              </div>
              <LineTerms line={l} />
            </article>
          ))}
        </div>
        <p className="decision-note">
          {demo
            ? "此清单使用演示报价。"
            : "库存、优惠资格和最终支付价格请在渠道下单前核对。"}
        </p>
        <div className="adopt-actions">
          <button className="btn primary" onClick={() => adopt(chosen)}>
            <ClipboardCheck size={17} />
            采用此方案，生成购票清单
          </button>
          <button
            className="btn secondary"
            onClick={() => onSave(snapshot(chosen), false)}
          >
            <Bookmark size={16} />
            保存方案
          </button>
          <button
            className="btn secondary"
            onClick={() =>
              downloadCard(snapshot(chosen)).catch(() =>
                notify("导出失败，请重试"),
              )
            }
          >
            <Download size={16} />
            导出分享卡片
          </button>
          <LinkBtn to="compare" className="plain">
            查看或修改报价
          </LinkBtn>
        </div>
      </section>
      {!demo && (
        <QuoteStatus
          plan={p}
          quotes={quotes}
          onReview={onReview}
          confirmedTrip
          setDemo={setDemo}
        />
      )}
      {p.visits > 1 && (
        <div className="bottom-action">
          <span>未来一年预计到访 {p.visits} 次。</span>
          <LinkBtn to="annual" className="secondary">
            测算年卡回本
          </LinkBtn>
        </div>
      )}
    </section>
  );
}
