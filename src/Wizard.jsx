import React, { useState, useEffect } from "react";
import {
  Ticket,
  CalendarDays,
  SlidersHorizontal,
  Check,
  ArrowLeft,
  Wallet,
  Scale,
  Sparkles,
} from "lucide-react";
import { Head, Field, Next, Stepper, SourceLink, tripValid } from "./ui.jsx";
import Results from "./Results.jsx";
import WishAtlas from "./WishAtlas.jsx";
import TicketGuide from "./TicketGuide.jsx";
import { ModeSwitch } from "./QuoteStatus.jsx";
import { guestGuidance } from "./catalog.js";
import {
  preferences,
  guestTypes,
  localDay,
  money,
  countGuests,
  tripConfirmed,
  contextKey,
} from "./data.js";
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
            min={p.examplePlan ? undefined : localDay()}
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
            min="0"
            step="0.01"
            value={p.budget ?? ""}
            onChange={(e) =>
              update({
                budget: e.target.value === "" ? "" : Number(e.target.value),
              })
            }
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
          min="0"
          max={Math.max(4000, p.budget)}
          step="1"
          value={p.budget}
          onChange={(e) => update({ budget: +e.target.value })}
        />
        <div className="scale">
          <span>¥0</span>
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
export default function Wizard({
  plan: p,
  setPlan,
  step,
  setStep,
  quotes,
  demo,
  setDemo,
  onSave,
  training,
  notify,
  onReview,
}) {
  const [asOf, setAsOf] = useState(localDay);
  useEffect(() => {
    const roll = () => setAsOf(localDay());
    const timer = setInterval(roll, 30000);
    window.addEventListener("focus", roll);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", roll);
    };
  }, []);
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
            <WishAtlas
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
            <Results
              key={JSON.stringify([
                demo,
                { ...effectivePlan, budget: undefined },
                quotes,
                asOf,
              ])}
              p={effectivePlan}
              {...{
                quotes,
                onSave,
                notify,
                demo,
                setDemo,
                onReview,
                update,
                training,
                asOf,
              }}
              setStep={move}
            />
          )}
        </>
      )}
    </main>
  );
}
