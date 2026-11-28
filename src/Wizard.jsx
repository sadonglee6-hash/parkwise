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
import { rideName } from "./Compare.jsx";
import TicketGuide from "./TicketGuide.jsx";
import QuoteStatus, { ModeSwitch, SourceNotice } from "./QuoteStatus.jsx";
import { groupResults } from "./diagnosis.js";
import { rides, guestGuidance } from "./catalog.js";
import {
  modes,
  preferences,
  guestTypes,
  localDay,
  money,
  countGuests,
  assessQuote,
  tripConfirmed,
  contextKey,
  noWishes,
} from "./data.js";
import { downloadCard } from "./share.js";
const stepNames = ["出行计划", "心愿项目", "消费偏好", "购票方案"];
function TripForm({ p, update, next, returnToResult }) {
  const guestN = countGuests(p);
  return (
    <form
      className="panel wizard-panel"
      onSubmit={(e) => {
        e.preventDefault();
        if (tripValid(p)) {
          update({ confirmedTrip: contextKey(p) });
          next();
        }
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
            <div>
              <b>{v}</b>
              <small className="guest-help">
                {guestGuidance[k].text}{" "}
                <SourceLink href={guestGuidance[k].url}>规则</SourceLink>
              </small>
            </div>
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
      <div className="budget-shortcuts">
        <span>人均快捷预算</span>
        {[600, 900, 1500].map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={n === p.budget}
            onClick={() => update({ budget: n })}
          >
            {money(n)}
          </button>
        ))}
        <b>同行人总预算 {money(p.budget * guestN)}</b>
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
          {returnToResult ? "确认行程并比价" : "确认行程，选择心愿项目"}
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
        给熟悉的项目标记优先级，其他项目可以留待以后决定。
      </p>
      <div className="wish-skip">
        <p>{noWishes}</p>
        <button
          className="btn secondary"
          onClick={() => {
            update({ wishSkipped: true });
            next();
          }}
        >
          我还不了解环球的项目，暂时跳过心愿选择 <ArrowRight size={15} />
        </button>
      </div>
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
                    className={p.priorities[r.id] === n ? "chosen" : ""}
                    aria-pressed={p.priorities[r.id] === n}
                    aria-label={r.name + " " + t}
                    key={n}
                    onClick={() =>
                      update({
                        wishSkipped: false,
                        priorities: { ...p.priorities, [r.id]: n },
                      })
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
          <Next
            onClick={() => {
              update({ wishSkipped: false });
              next();
            }}
          >
            设置消费偏好
          </Next>
        </div>
      </div>
    </section>
  );
}
function Preference({ p, update, next, back, demo }) {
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
        <span>{demo ? "演示试算 · 非实时售价" : "精准比价 · 个人报价"}</span>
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
function Result({ p, quotes, onSave, setStep, notify, demo, setDemo }) {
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
      <>
        <SourceNotice demo={demo} />
        <QuoteStatus
          plan={p}
          quotes={quotes}
          confirmedTrip={true}
          failed
          setDemo={setDemo}
        />
      </>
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
    demo,
    lines: r.lines,
    coverage: r.coverage,
  };
  const mainReason = !desired.length
    ? "本次按全员入园成本比较，已选择当前模式中满足行程的最低费用组合。"
    : [
        demo
          ? "在这组演示报价中，覆盖全员入园的成本最低。"
          : "在当前已录入的有效报价范围内，此组合的入园成本最低。",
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
      <SourceNotice demo={demo} />
      {!desired.length && (
        <div className="wish-skip">
          <p>{noWishes}</p>
          <button className="btn plain" onClick={() => setStep(2)}>
            补充心愿项目 <ArrowRight size={14} />
          </button>
        </div>
      )}
      <div className="resultgrid merged">
        {groupResults(data).map(({ result: x, indices }) => (
          <button
            key={indices.join("-")}
            aria-pressed={indices.includes(sel)}
            onClick={() =>
              setSel(indices.includes(p.preference) ? p.preference : indices[0])
            }
            className={
              "result-ticket " + (indices.includes(sel) ? "selected" : "")
            }
          >
            <div className="row between">
              <b>{indices.map((i) => modes[i]).join(" / ")}</b>
              {indices.includes(p.preference) && (
                <span className="tag">我的偏好</span>
              )}
            </div>
            {x ? (
              <>
                {indices.length > 1 && <small>购买组合、总价和权益相同</small>}
                <strong>{money(x.total)}</strong>
                <small>
                  人均 {money(x.total / n)}
                  {x.total > budget
                    ? " · 超预算 " + money(x.total - budget)
                    : ""}
                </small>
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
            {snap.demo && <span className="tag warm">演示数据试算</span>}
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
          {desired.length > 0 && (
            <div className="coverage-grid">
              <div>
                <h3>已获优速通覆盖</h3>
                <p>
                  {desired
                    .filter((id) => r.coverage[id] > 0)
                    .map(
                      (id) =>
                        rideName(id) +
                        "（" +
                        r.coverage[id] +
                        "/" +
                        n +
                        " 人）",
                    )
                    .join("、") || "无"}
                </p>
              </div>
              <div>
                <h3>未购买优速通的心愿项目</h3>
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
          )}
          <p className="notice">
            <ShieldCheck size={17} />
            未购买优速通并不代表不能游玩，实际体验以项目开放情况及现场安排为准。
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
      {!demo && (
        <QuoteStatus
          plan={p}
          quotes={quotes}
          confirmedTrip={true}
          setDemo={setDemo}
        />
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
  onSave,
  notify,
}) {
  const update = (patch) => setPlan((old) => ({ ...old, ...patch })),
    move = (s) => {
      setStep(s);
      window.scrollTo({ top: 0, behavior: "instant" });
    };
  const needsTrip = !tripValid(p) || (!demo && !tripConfirmed(p));
  const current = step > 1 && needsTrip ? 1 : step;
  const effectivePlan = React.useMemo(
    () => (p.wishSkipped ? { ...p, priorities: {} } : p),
    [p],
  );
  return (
    <main className="container subpage">
      <Head
        name="智能购票"
        sub="从你的行程和心愿出发，算出适合同行伙伴的购票组合。"
        icon={Ticket}
      />
      {current === 0 ? (
        <TicketGuide onNext={() => move(1)} />
      ) : (
        <>
          <div className="wizard-source">
            <ModeSwitch {...{ demo, setDemo }} />
            {current === 1 && !demo && !tripConfirmed(p) && (
              <p>请确认下方日期、人数和预算，精准比价将使用这份行程。</p>
            )}
          </div>
          <nav className="steps" aria-label="计算步骤">
            {stepNames.map((s, i) => (
              <button
                key={s}
                className={
                  i + 1 === current ? "active" : i + 1 < current ? "done" : ""
                }
                disabled={i > 0 && needsTrip}
                onClick={() => move(i + 1)}
              >
                <i>{i + 1 < current ? <Check size={15} /> : i + 1}</i>
                {s}
              </button>
            ))}
          </nav>
          {current === 1 ? (
            <TripForm
              p={p}
              update={update}
              returnToResult={step === 4}
              next={() => move(step === 4 ? 4 : 2)}
            />
          ) : current === 2 ? (
            <WishList
              p={p}
              update={update}
              back={() => move(1)}
              next={() => move(3)}
            />
          ) : current === 3 ? (
            <Preference
              {...{ p, update, demo }}
              back={() => move(2)}
              next={() => move(4)}
            />
          ) : (
            <Result
              key={JSON.stringify([demo, effectivePlan, quotes])}
              p={effectivePlan}
              {...{ quotes, onSave, notify, demo, setDemo }}
              setStep={move}
            />
          )}
        </>
      )}
    </main>
  );
}
