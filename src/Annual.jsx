import React, { useState } from "react";
import { ChartNoAxesCombined, Ticket } from "lucide-react";
import { Head, Field, useLocal, SourceLink } from "./ui.jsx";
import { annualCost, money } from "./data.js";
import { passes } from "./catalog.js";
const colors = ["#3e8a83", "#b37944", "#7069a6", "#ab6074"];
function CostChart({ n, ticket, prices, selected, setSelected, onVisits }) {
  const maxX = Math.max(12, n),
    w = 700,
    h = 260,
    x0 = 65,
    y0 = 220,
    x1 = 677,
    top = 22;
  const maxY = Math.max(
    ticket * maxX,
    ...Object.values(prices).map(Number),
    100,
  );
  const x = (j) => x0 + ((j - 1) / (maxX - 1)) * (x1 - x0),
    y = (v) => y0 - (v / maxY) * (y0 - top);
  const [hover, setHover] = useState(null);
  const at = hover ?? n;
  const locate = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return Math.max(
      1,
      Math.min(
        maxX,
        Math.round(
          1 +
            ((((e.clientX - rect.left) / rect.width) * w - x0) / (x1 - x0)) *
              (maxX - 1),
        ),
      ),
    );
  };
  return (
    <div className="chartbox">
      <div className="row between">
        <h3>累计入园成本</h3>
        <small>单位 / 元</small>
      </div>
      <svg
        className="chart"
        viewBox={"0 0 " + w + " " + h}
        role="img"
        aria-label={"到访" + n + "次，累计门票成本" + money(n * ticket)}
        onPointerMove={(e) => setHover(locate(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => onVisits(locate(e))}
      >
        {[0, 1, 2, 3, 4].map((k) => {
          const v = Math.round((maxY * k) / 4);
          return (
            <g key={k}>
              <line
                x1={x0}
                x2={x1}
                y1={y(v)}
                y2={y(v)}
                stroke="#deded1"
                strokeDasharray="4 5"
              />
              <text x={x0 - 10} y={y(v) + 4} textAnchor="end">
                {v.toLocaleString()}
              </text>
            </g>
          );
        })}
        {[
          1,
          Math.round(maxX / 4),
          Math.round(maxX / 2),
          Math.round((maxX * 3) / 4),
          maxX,
        ].map((j) => (
          <text x={x(j)} y={y0 + 25} textAnchor="middle" key={j}>
            {j} 次
          </text>
        ))}
        {passes
          .filter((p) => +prices[p.id] > 0)
          .map((p) => (
            <line
              key={p.id}
              x1={x0}
              x2={x1}
              y1={y(+prices[p.id])}
              y2={y(+prices[p.id])}
              stroke={colors[passes.indexOf(p)]}
              strokeWidth={selected === p.id ? 3 : 1.5}
              opacity={selected === p.id ? 1 : 0.55}
            />
          ))}
        <line
          x1={x0}
          x2={x1}
          y1={y(ticket)}
          y2={y(ticket * maxX)}
          stroke="#143b48"
          strokeWidth="3.5"
        />
        <line
          x1={x(at)}
          x2={x(at)}
          y1={top}
          y2={y0}
          stroke="#a79365"
          strokeDasharray="4 4"
        />
        <circle
          cx={x(at)}
          cy={y(at * ticket)}
          r="5"
          fill="#143b48"
          stroke="#fcfbf4"
          strokeWidth="2"
        />
      </svg>
      <div className="legend">
        <span>
          <i style={{ background: "#143b48" }} />
          普通门票
        </span>
        {passes.map((p, i) => (
          <button
            key={p.id}
            aria-pressed={selected === p.id}
            className={selected === p.id ? "chosen" : ""}
            onClick={() => setSelected(p.id)}
          >
            <i style={{ background: colors[i] }} />
            {p.name}
          </button>
        ))}
      </div>
      <p className="chart-caption">
        第 {at} 次 · 普通门票累计 {money(at * ticket)} ·{" "}
        {passes.find((p) => p.id === selected).name} {money(prices[selected])}
      </p>
    </div>
  );
}
export default function Annual({ plan, setPlan }) {
  const [a, setA] = useLocal("annual", () => ({
    ticket: 480,
    prices: Object.fromEntries(passes.map((p) => [p.id, p.demoPrice])),
    edited: {},
    customTicket: false,
    days: "weekday",
    student: false,
    verified: {},
    notes: {},
    selected: "light",
  }));
  const n = plan.visits,
    setN = (visits) => setPlan((p) => ({ ...p, visits }));
  const update = (patch) => setA((old) => ({ ...old, ...patch }));
  const sel = passes.find((p) => p.id === a.selected) || passes[0],
    cost = annualCost(n, +a.ticket, +a.prices[sel.id]);
  const eligible = (p) => !!a.verified[p.id] && (!p.student || a.student);
  const qualified = passes
    .filter((p) => eligible(p) && a.prices[p.id] > 0)
    .sort((p, q) => a.prices[p.id] - a.prices[q.id]);
  const best = qualified[0],
    saving = best
      ? Math.round((a.ticket * n - a.prices[best.id]) * 100) / 100
      : 0;
  return (
    <main className="container subpage">
      <Head
        name="年卡回本计算"
        sub="按你预计的到访次数和实际报价，看看哪一次入园能摊平年卡成本。"
        icon={ChartNoAxesCombined}
      />
      <div className="annual-layout">
        <aside className="panel annual-form">
          <h2>一年内的出行计划</h2>
          <div className="sliderheading">
            <span>预计入园次数</span>
            <b>
              {n}
              <small> 次</small>
            </b>
          </div>
          <input
            aria-label="预计入园次数"
            type="range"
            min="1"
            max="30"
            value={n}
            onChange={(e) => setN(+e.target.value)}
          />
          <div className="scale">
            <span>1 次</span>
            <span>30 次</span>
          </div>
          <Field
            label="每次预计单日票价（元）"
            hint={
              a.customTicket ? "按你的自填报价测算" : "当前为演示票价，可替换"
            }
          >
            <input
              type="number"
              min=".01"
              step=".01"
              value={a.ticket}
              onChange={(e) =>
                update({ ticket: e.target.value, customTicket: true })
              }
            />
          </Field>
          <Field label="通常出行时段">
            <select
              value={a.days}
              onChange={(e) => update({ days: e.target.value, verified: {} })}
            >
              <option value="weekday">主要在工作日</option>
              <option value="weekend">主要在周末</option>
              <option value="mixed">工作日和周末都有</option>
            </select>
          </Field>
          <label className="check">
            <input
              type="checkbox"
              checked={a.student}
              onChange={(e) => update({ student: e.target.checked })}
            />
            具备经购买页核实的大学生资格
          </label>
          <hr />
          <span className="muted">
            选择要比较的年卡，填写报价并核对出行日历。
          </span>
        </aside>
        <section className="panel annual-chart">
          <CostChart
            n={n}
            ticket={Number(a.ticket) || 0}
            prices={a.prices}
            selected={sel.id}
            setSelected={(id) => update({ selected: id })}
            onVisits={setN}
          />
          {(!a.customTicket || passes.some((p) => !a.edited[p.id])) && (
            <small className="chart-demo">
              图表含演示报价，可在下方逐卡替换。
            </small>
          )}
          <div className="annual-stats">
            <div>
              <small>票价回本点</small>
              <strong>{cost ? "第 " + cost.breakEven + " 次" : "—"}</strong>
            </div>
            <div>
              <small>年卡平均每次</small>
              <strong>{cost ? money(cost.average) : "—"}</strong>
            </div>
            <div>
              <small>逐次买票总额</small>
              <strong>{cost ? money(cost.total) : "—"}</strong>
            </div>
          </div>
        </section>
      </div>
      <section className="panel annual-details">
        <h2>年卡报价与适用条件</h2>
        <div className="tabs">
          {passes.map((p) => (
            <button
              key={p.id}
              className={sel.id === p.id ? "active" : ""}
              onClick={() => update({ selected: p.id })}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="fields two">
          <Field
            label={sel.name + "报价（元）"}
            hint={a.edited[sel.id] ? "自填报价" : "演示报价 · 可编辑"}
          >
            <input
              type="number"
              min=".01"
              step=".01"
              value={a.prices[sel.id]}
              onChange={(e) =>
                update({
                  prices: { ...a.prices, [sel.id]: e.target.value },
                  edited: { ...a.edited, [sel.id]: true },
                })
              }
            />
          </Field>
          <Field label="已知适用日期与限制">
            <input
              value={a.notes[sel.id] || ""}
              onChange={(e) =>
                update({
                  notes: { ...a.notes, [sel.id]: e.target.value },
                  verified: { ...a.verified, [sel.id]: false },
                })
              }
              placeholder="例如：计划到访的周六均在可预约日历中"
            />
          </Field>
        </div>
        <p>
          {sel.note} <SourceLink href={sel.source}>核对官方说明</SourceLink>
        </p>
        <label className="check verify">
          <input
            type="checkbox"
            checked={!!a.verified[sel.id]}
            onChange={(e) =>
              update({
                verified: { ...a.verified, [sel.id]: e.target.checked },
              })
            }
          />
          已核对
          {a.days === "weekday"
            ? "工作日"
            : a.days === "weekend"
              ? "周末"
              : "工作日和周末"}
          计划日期、购买资格和预约要求
        </label>
        <div className="notice">
          <Ticket size={20} />
          <span>
            {!cost
              ? "请填写大于零的单日票价与年卡价格。"
              : !eligible(sel)
                ? "此卡的回本点仅作价格测算，使用条件仍需核实。"
                : n >= cost.breakEven
                  ? "按当前输入，" +
                    sel.name +
                    "已达到票价回本点，预计节省 " +
                    money(cost.saving) +
                    "。"
                  : "按当前输入，" +
                    sel.name +
                    "还需入园 " +
                    (cost.breakEven - n) +
                    " 次才达到票价回本点。"}
          </span>
        </div>
        {best && a.ticket > 0 && (
          <p className="conclusion">
            {saving >= 0
              ? "在已核实条件的年卡中，" +
                best.name +
                "总成本最低，较逐次购票节省 " +
                money(saving) +
                "。"
              : "按已核实的年卡报价，目前逐次购买门票更省。"}
            {(!a.customTicket || !a.edited[best.id]) && " 金额含演示输入。"}
          </p>
        )}
      </section>
    </main>
  );
}
