import React, { useState, useEffect } from "react";
import {
  Ticket,
  CalendarDays,
  SlidersHorizontal,
  Check,
  ArrowLeft,
  ArrowRight,
  Compass,
  Wallet,
  Scale,
  Sparkles,
  Bookmark,
  Download,
  RotateCcw,
  ChevronRight,
  Zap,
  ShieldCheck,
} from "lucide-react";
import {
  Head,
  Field,
  Next,
  Stepper,
  SourceLink,
  LinkBtn,
  tripValid,
} from "./ui.jsx";
import { Dataset, rideName } from "./Compare.jsx";
import { rides } from "./catalog.js";
import {
  modes,
  preferences,
  guestTypes,
  localDay,
  money,
  countGuests,
  assessQuote,
} from "./data.js";
import { downloadCard } from "./share.js";
const stepNames = ["出行计划", "心愿项目", "消费偏好", "购票方案"];
function TripForm({ p, update, next }) {
  const guestN = countGuests(p);
  return (
    <form
      className="panel wizard-panel"
      onSubmit={(e) => {
        e.preventDefault();
        if (tripValid(p)) next();
      }}
    >
      <div className="form-title">
        <CalendarDays />
        <h2>你的出行计划</h2>
      </div>
      <div className="fields two">
        <Field label="计划入园日期">
          <input
            type="date"
            required
            min={localDay()}
            value={p.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </Field>
        <Field label="游玩天数">
          <select
            value={p.days}
            onChange={(e) => update({ days: +e.target.value })}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} 天
              </option>
            ))}
          </select>
        </Field>
      </div>
      <h3>同行游客</h3>
      <div className="guestgrid">
        {Object.entries(guestTypes).map(([k, v]) => (
          <div key={k}>
            <span>{v}</span>
            <Stepper
              label={v}
              value={p.guests[k] || 0}
              max={(p.guests[k] || 0) + Math.max(0, 12 - guestN)}
              onChange={(n) => update({ guests: { ...p.guests, [k]: n } })}
            />
          </div>
        ))}
      </div>
      <p className="muted">
        请填写需要购票的人数，儿童、长者及其他优惠资格以对应商品条款为准。
      </p>
      <div className="fields two">
        <Field label="每人全程购票预算（元）">
          <input
            required
            type="number"
            min="1"
            max="20000"
            step="1"
            value={p.budget || ""}
            onChange={(e) => update({ budget: Number(e.target.value) })}
          />
        </Field>
        <Field label="未来一年预计入园次数">
          <input
            required
            type="number"
            min="1"
            max="30"
            value={p.visits || ""}
            onChange={(e) => update({ visits: Number(e.target.value) })}
          />
        </Field>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={p.resident}
          onChange={(e) => update({ resident: e.target.checked })}
        />
        本次同行游客均为北京常住人口
      </label>
      <div className="form-actions">
        <small>
          {!guestN
            ? "请至少添加一位游客。"
            : "共 " + guestN + " 人 · 全程预算 " + money(p.budget * guestN)}
        </small>
        <Next type="submit" disabled={!guestN}>
          选择心愿项目
        </Next>
      </div>
    </form>
  );
}
function WishList({ p, update, next, back }) {
  const zones = [...new Set(rides.map((r) => r.zone))],
    [zone, setZone] = useState("全部");
  const chosen = Object.values(p.priorities).filter(Boolean).length;
  return (
    <section className="panel wizard-panel">
      <div className="form-title">
        <Compass />
        <h2>你想体验什么？</h2>
      </div>
      <p className="muted">
        给心仪项目标记优先级。尚未选择的项目按「不感兴趣」处理。
      </p>
      <div className="tabs zones">
        {["全部", ...zones].map((z) => (
          <button
            key={z}
            className={z === zone ? "active" : ""}
            onClick={() => setZone(z)}
          >
            {z}
          </button>
        ))}
      </div>
      <div className="ridegrid">
        {rides
          .filter((r) => zone === "全部" || r.zone === zone)
          .map((r) => (
            <article
              className={"ridecard priority-" + (p.priorities[r.id] || 0)}
              key={r.id}
            >
              <div className="ride-meta">
                <span>{r.zone}</span>
                <span>{r.type}</span>
              </div>
              <h3>{r.name}</h3>
              <p>{r.description}</p>
              <div className="ride-facts">
                <span>
                  <Zap size={13} />
                  {r.express ? "部分套餐适用优速通" : "优先权益需核实"}
                </span>
                <details>
                  <summary>游玩限制</summary>
                  <p>
                    {r.height}。
                    <SourceLink href={r.safetySource}>官方说明</SourceLink>
                  </p>
                </details>
              </div>
              <div className="priority-tabs">
                {[
                  [2, "非玩不可"],
                  [1, "有时间就玩"],
                  [0, "不感兴趣"],
                ].map(([n, t]) => (
                  <button
                    className={(p.priorities[r.id] || 0) === n ? "chosen" : ""}
                    aria-pressed={(p.priorities[r.id] || 0) === n}
                    aria-label={r.name + " " + t}
                    key={n}
                    onClick={() =>
                      update({ priorities: { ...p.priorities, [r.id]: n } })
                    }
                  >
                    {t}
                  </button>
                ))}
              </div>
            </article>
          ))}
      </div>
      <div className="form-actions">
        <button className="btn plain" onClick={back}>
          <ArrowLeft size={15} />
          上一步
        </button>
        <div className="row">
          <small>已选 {chosen} 项</small>
          <Next onClick={next}>设置消费偏好</Next>
        </div>
      </div>
    </section>
  );
}
function Preference({ p, update, next, back, demo, setDemo, owned }) {
  const desc = [
    "能排队就不额外花钱。",
    "愿意为重要项目购买部分优速通。",
    "愿意增加预算，获得更多优先通行权益。",
  ];
  return (
    <section className="panel wizard-panel">
      <div className="form-title">
        <SlidersHorizontal />
        <h2>你的消费偏好</h2>
      </div>
      <p className="muted">我们会计算三种组合，并优先展示符合你偏好的方案。</p>
      <div className="preferencegrid">
        {preferences.map((t, i) => {
          const Icon = [Wallet, Scale, Sparkles][i];
          return (
            <button
              key={t}
              aria-pressed={p.preference === i}
              className={p.preference === i ? "selected" : ""}
              onClick={() => update({ preference: i })}
            >
              <Icon size={25} />
              <b>{t}</b>
              <span>{desc[i]}</span>
            </button>
          );
        })}
      </div>
      <div className="budgetbox">
        <div className="sliderheading">
          <span>每人全程购票预算</span>
          <b>{money(p.budget)}</b>
        </div>
        <input
          aria-label="每人购票预算"
          type="range"
          min="1"
          max={Math.max(4000, p.budget)}
          step="1"
          value={p.budget}
          onChange={(e) => update({ budget: +e.target.value })}
        />
        <div className="scale">
          <span>¥1</span>
          <span>{money(Math.max(4000, p.budget))}</span>
        </div>
      </div>
      <div className="row between">
        <Dataset {...{ demo, setDemo, owned }} />
        <a className="textlink" href="#compare">
          管理报价 ↗
        </a>
      </div>
      <div className="form-actions">
        <button className="btn plain" onClick={back}>
          <ArrowLeft size={15} />
          上一步
        </button>
        <Next onClick={next}>生成购票方案</Next>
      </div>
    </section>
  );
}
function Result({ p, quotes, onSave, setStep, notify }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [sel, setSel] = useState(p.preference);
  useEffect(() => {
    setData(null);
    setError("");
    const worker = new Worker(new URL("./solver.worker.js", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }) => {
      if (data.error) setError(data.error);
      else setData(data.result);
      worker.terminate();
    };
    worker.onerror = () => {
      setError("计算模块加载失败，请重试。");
      worker.terminate();
    };
    worker.postMessage({ plan: p, quotes });
    return () => worker.terminate();
  }, [p, quotes, attempt]);
  if (error)
    return (
      <div className="panel empty">
        <h2>暂时无法完成计算</h2>
        <p>{error}</p>
        <button
          className="btn secondary"
          onClick={() => setAttempt((a) => a + 1)}
        >
          重试计算
        </button>
        <LinkBtn to="compare" className="plain">
          检查报价
        </LinkBtn>
      </div>
    );
  if (!data)
    return (
      <div className="panel empty" role="status">
        <span className="spinner" />
        <h3>正在组合门票与优速通…</h3>
      </div>
    );
  if (!data[0])
    return (
      <div className="panel empty">
        <Ticket size={38} />
        <h2>当前没有可用的完整购票方案</h2>
        <p>
          请为每位同行游客、每个入园日补全有效门票。仅有优速通或待核实的报价无法满足入园需求。
        </p>
        <LinkBtn to="compare" className="primary">
          检查或补充报价
        </LinkBtn>
      </div>
    );
  const n = countGuests(p),
    budget = n * p.budget,
    r = data[sel],
    desired = Object.keys(p.priorities).filter((id) => p.priorities[id] > 0);
  const snap = r && {
    id: crypto.randomUUID(),
    date: p.date,
    days: p.days,
    count: n,
    title: modes[sel],
    total: r.total,
    budget,
    demo: r.lines.some((l) => l.demo),
    lines: r.lines,
    coverage: r.coverage,
  };
  const mainReason = [
    "在当前有效报价中，优先选出覆盖所有入园日且总价最低的组合。",
    "在全程预算内优先覆盖「非玩不可」项目，同等覆盖时选择较低总价。",
    "优先覆盖更多心愿项目，在相同优先级和覆盖下选择较低总价。",
  ][sel];
  return (
    <section className="results">
      <div className="section-head">
        <div>
          <h2>你的购票方案</h2>
        </div>
        <button className="btn plain" onClick={() => setStep(1)}>
          <RotateCcw size={15} />
          调整行程
        </button>
      </div>
      <p className="muted">
        {p.date} 入园 · {n} 人 · {p.days} 天 · 全程预算 {money(budget)} ·{" "}
        {quotes.filter((q) => assessQuote(q, p) === "可参与计算").length}{" "}
        份可用报价
      </p>
      <div className="resultgrid">
        {data.map((x, i) => (
          <button
            key={i}
            aria-pressed={sel === i}
            onClick={() => setSel(i)}
            className={"result-ticket " + (sel === i ? "selected" : "")}
          >
            <div className="row between">
              <b>{modes[i]}</b>
              {p.preference === i && <span className="tag">我的偏好</span>}
            </div>
            {x ? (
              <>
                <strong>{money(x.total)}</strong>
                <small>人均 {money(x.total / n)}</small>
                <i
                  style={{
                    width:
                      (x.total /
                        Math.max(
                          1,
                          ...data.filter(Boolean).map((v) => v.total),
                        )) *
                        100 +
                      "%",
                  }}
                />
                <span>
                  {x.total === data[0].total
                    ? "与最低入园成本持平"
                    : "比省钱方案多 " + money(x.total - data[0].total)}
                </span>
              </>
            ) : (
              <>
                <strong>超出预算</strong>
                <small>入园至少需 {money(data[0].total)}</small>
              </>
            )}
          </button>
        ))}
      </div>
      {r ? (
        <div className="panel result-detail">
          <div className="row between">
            <h2>{modes[sel]} · 购买清单</h2>
            {snap.demo && <span className="tag warm">含演示报价</span>}
          </div>
          <p>
            {mainReason}
            {r.total > budget
              ? " 当前超出预算 " + money(r.total - budget) + "。"
              : ""}
          </p>
          <div className="line-items">
            {r.lines.map((l, i) => (
              <article key={i}>
                <div>
                  <b>{l.name}</b>
                  <small>
                    {l.date} · {l.channel} · {l.entry ? "含入园" : "仅优速通"}
                  </small>
                </div>
                <div>
                  <b>{money(l.price * l.qty)}</b>
                  <small>
                    {money(l.price)} × {l.qty} 份
                  </small>
                </div>
                <details>
                  <summary>使用人、所选项目与条件</summary>
                  <p>使用人：{l.guests.join("、")}</p>
                  {l.fixed.length > 0 && (
                    <p>固定覆盖：{l.fixed.map(rideName).join("、")}</p>
                  )}
                  {l.groups.map((g, j) => (
                    <p key={j}>
                      第 {j + 1} 组可选 {g.limit} 项：
                      {g.ids.map(rideName).join("、")}
                    </p>
                  ))}
                  {l.selections.map((s) => (
                    <p key={s.guest}>
                      {s.guest}：{s.ids.map(rideName).join("、")}
                    </p>
                  ))}
                  <p>
                    {l.notes.join(" · ") ||
                      "购买前核对购买资格、预约及退改规则。"}
                  </p>
                </details>
              </article>
            ))}
          </div>
          <div className="coverage-grid">
            <div>
              <h3>已获优速通覆盖</h3>
              <p>
                {desired
                  .filter((id) => r.coverage[id] > 0)
                  .map(
                    (id) =>
                      rideName(id) + "（" + r.coverage[id] + "/" + n + " 人）",
                  )
                  .join("、") || "无"}
              </p>
            </div>
            <div>
              <h3>尚未覆盖的心愿</h3>
              <p>
                {desired
                  .filter((id) => (r.coverage[id] || 0) < n)
                  .map(
                    (id) =>
                      rideName(id) +
                      "（" +
                      (n - (r.coverage[id] || 0)) +
                      " 人）",
                  )
                  .join("、") ||
                  (desired.length ? "全员心愿已覆盖" : "尚未选择心愿项目")}
              </p>
            </div>
          </div>
          <p className="notice">
            <ShieldCheck size={17} />
            优速通覆盖的是优先通行权益。实际能体验的项目取决于开放情况、身高限制及现场安排。
          </p>
          <div className="form-actions">
            <LinkBtn to="compare" className="plain">
              查看或修改报价
              <ChevronRight size={15} />
            </LinkBtn>
            <div className="row">
              <button className="btn secondary" onClick={() => onSave(snap)}>
                <Bookmark size={16} />
                保存方案
              </button>
              <button
                className="btn primary"
                onClick={() =>
                  downloadCard(snap).catch(() => notify("导出失败，请重试"))
                }
              >
                <Download size={16} />
                导出分享卡片
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel empty">
          <h3>当前预算不足以覆盖全员入园</h3>
          <p>
            最低总价 {money(data[0].total)}，还差{" "}
            {money(data[0].total - budget)}。
          </p>
          <button className="btn secondary" onClick={() => setStep(3)}>
            调整预算
          </button>
        </div>
      )}
      {p.visits > 1 && (
        <div className="bottom-action">
          <span>未来一年预计到访 {p.visits} 次，可和年卡成本再比一次。</span>
          <LinkBtn to="annual" className="secondary">
            测算年卡回本
            <ArrowRight size={15} />
          </LinkBtn>
        </div>
      )}
    </section>
  );
}
export default function Wizard({
  plan: p,
  setPlan,
  step,
  setStep,
  quotes,
  demo,
  setDemo,
  owned,
  onSave,
  notify,
}) {
  const update = (patch) => setPlan((old) => ({ ...old, ...patch })),
    move = (s) => {
      setStep(s);
      window.scrollTo({ top: 0, behavior: "instant" });
    };
  const current = step > 1 && !tripValid(p) ? 1 : step;
  return (
    <main className="container subpage">
      <Head
        name="智能购票"
        sub="从你的行程和心愿出发，算出适合同行伙伴的购票组合。"
        icon={Ticket}
      />
      <nav className="steps" aria-label="计算步骤">
        {stepNames.map((s, i) => (
          <button
            key={s}
            className={
              i + 1 === current ? "active" : i + 1 < current ? "done" : ""
            }
            disabled={i > 0 && !tripValid(p)}
            onClick={() => move(i + 1)}
          >
            <i>{i + 1 < current ? <Check size={15} /> : i + 1}</i>
            {s}
          </button>
        ))}
      </nav>
      {current === 1 ? (
        <TripForm p={p} update={update} next={() => move(2)} />
      ) : current === 2 ? (
        <WishList
          p={p}
          update={update}
          back={() => move(1)}
          next={() => move(3)}
        />
      ) : current === 3 ? (
        <Preference
          {...{ p, update, demo, setDemo, owned }}
          back={() => move(2)}
          next={() => move(4)}
        />
      ) : (
        <Result p={p} {...{ quotes, onSave, notify }} setStep={move} />
      )}
    </main>
  );
}
