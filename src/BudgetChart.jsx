import React, {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { money } from "./data.js";
import "./budget-chart.css";

export default function BudgetChart({
  points = [],
  currentTotal,
  complete,
  onSelect,
  isApplied,
}) {
  const id = useId();
  const plot = useRef(null);
  const [width, setWidth] = useState(480);
  const [inspected, setInspected] = useState(null);
  const budget =
    Number.isFinite(currentTotal) && currentTotal >= 0 ? currentTotal : null;

  // Equal totals can buy different combinations. Keep each observed pair intact.
  const offers = useMemo(() => {
    const unique = new Map();
    for (const point of points) {
      if (
        ![point.total, point.core, point.ordinary].every(
          (v) => Number.isFinite(v) && v >= 0,
        )
      )
        continue;
      const key = [point.total, point.core, point.ordinary].join("/");
      unique.set(key, { ...point, key });
    }
    return [...unique.values()].sort(
      (a, b) => a.total - b.total || b.core - a.core || b.ordinary - a.ordinary,
    );
  }, [points]);

  useLayoutEffect(() => {
    if (!plot.current) return;
    const resize = () =>
      setWidth(
        Math.max(1, Math.round(plot.current.getBoundingClientRect().width)),
      );
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, [Boolean(offers.length)]);

  if (!offers.length) {
    return (
      <section className="budget-chart" aria-labelledby={id}>
        <h3 id={id}>预算与优速通权益</h3>
        <p>
          尚无可绘制的价格点。加入适用的报价后，即可比较不同总预算下的权益。
        </p>
      </section>
    );
  }

  const totals = [...new Set(offers.map((offer) => offer.total))];
  const cheapest = totals[0];
  const affordable = budget === null ? [] : totals.filter((v) => v <= budget);
  const defaultTotal = affordable.at(-1) ?? cheapest;
  const selected =
    (inspected?.budget === budget &&
      offers.find((p) => p.key === inspected.key)) ||
    offers.find((p) => p.total === defaultTotal);
  const distinctCombos = totals.length === offers.length;
  const showSteps = Boolean(
    complete && distinctCombos && (totals.length > 1 || budget > totals.at(-1)),
  );
  const applied = isApplied
    ? isApplied(selected.total)
    : budget === selected.total;
  const choosePoint = (key) => setInspected({ budget, key });
  const top = 33,
    bottom = width < 440 ? 160 : 178;
  const left = 35,
    right = Math.max(left + 1, width - 12);
  const minVisible = Math.min(cheapest, budget ?? cheapest);
  const maxVisible = Math.max(totals.at(-1), budget ?? 0);
  const span = maxVisible - minVisible;
  // Reserve room for marks at either edge, including a single free offer.
  const pad = span > 0 ? span * 0.045 : Math.max(1, maxVisible * 0.05);
  const lo = Math.max(0, minVisible - pad),
    hi = maxVisible + pad;
  const x = (value) => left + ((right - left) * (value - lo)) / (hi - lo);
  const highest = offers.reduce((n, p) => Math.max(n, p.core, p.ordinary), 1);
  const stride = Math.max(1, Math.ceil(highest / 4));
  const maxY = Math.ceil(highest / stride) * stride;
  const y = (value) => bottom - ((bottom - top) * value) / maxY;
  const xTicks =
    minVisible === maxVisible
      ? [minVisible]
      : [
          minVisible,
          ...(width >= 540 && span >= 4
            ? [Math.round((minVisible + maxVisible) / 2)]
            : []),
          maxVisible,
        ];
  const yTicks = Array.from(
    { length: maxY / stride + 1 },
    (_, i) => i * stride,
  );

  const stepPath = (value) =>
    offers
      .map((p, i) =>
        i ? `H${x(p.total)}V${y(p[value])}` : `M${x(p.total)},${y(p[value])}`,
      )
      .join(" ") + ((budget ?? 0) > totals.at(-1) ? ` H${x(budget)}` : "");

  function inspectPlot(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) * width) / rect.width;
    const py = ((event.clientY - rect.top) * (bottom + 30)) / rect.height;
    const price = totals.reduce((nearest, v) =>
      Math.abs(x(v) - px) < Math.abs(x(nearest) - px) ? v : nearest,
    );
    const atPrice = offers.filter((p) => p.total === price);
    const distance = (p) =>
      Math.min(Math.abs(y(p.core) - py), Math.abs(y(p.ordinary) - py));
    choosePoint(
      atPrice.reduce((nearest, p) =>
        distance(p) < distance(nearest) ? p : nearest,
      ).key,
    );
  }

  function browseOffers(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    const i = offers.findIndex((p) => p.key === selected.key);
    const target = {
      ArrowDown: Math.min(i + 1, offers.length - 1),
      ArrowUp: Math.max(i - 1, 0),
      Home: 0,
      End: offers.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    choosePoint(offers[target].key);
  }

  const below = budget !== null && budget < cheapest;
  return (
    <section className="budget-chart" aria-labelledby={id}>
      <header className="bc-heading">
        <h3 id={id}>预算与优速通权益</h3>
        <p>每位游客在一个心愿项目获得优速通，计 1 份权益。</p>
      </header>
      <ul className="bc-key" aria-label="图例">
        <li>
          <i className="bc-key-core" aria-hidden="true" />
          核心心愿
        </li>
        <li>
          <i className="bc-key-ordinary" aria-hidden="true" />
          普通心愿
        </li>
      </ul>
      <div className="bc-axis">权益份数（份）</div>
      <div className="bc-plot" ref={plot}>
        <svg
          viewBox={`0 0 ${width} ${bottom + 30}`}
          role="img"
          aria-labelledby={id + "-title"}
          aria-describedby={id + "-description"}
          onClick={inspectPlot}
        >
          <title id={id + "-title"}>
            同行总预算与核心、普通心愿的优速通权益份数
          </title>
          <desc id={id + "-description"}>
            {totals.length} 个可行价格，最低 {money(cheapest)}。
            {budget !== null && `当前同行总预算 ${money(budget)}。`}
            可在图下逐项查看实际价格和权益。
          </desc>
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                className={tick === 0 ? "bc-baseline" : "bc-grid"}
                x1={left}
                x2={right}
                y1={y(tick)}
                y2={y(tick)}
              />
              <text x={left - 8} y={y(tick) + 4} textAnchor="end">
                {tick}
              </text>
            </g>
          ))}
          {xTicks.map((tick, i) => (
            <text
              key={tick}
              x={x(tick)}
              y={bottom + 22}
              textAnchor={
                xTicks.length === 1
                  ? tick === 0
                    ? "start"
                    : "middle"
                  : i === 0
                    ? "start"
                    : i === xTicks.length - 1
                      ? "end"
                      : "middle"
              }
            >
              {tick.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}
            </text>
          ))}
          {budget !== null && (
            <g>
              <line
                className="bc-budget-mark"
                x1={x(budget)}
                x2={x(budget)}
                y1="21"
                y2={bottom + 4}
              />
              <text
                className="bc-budget-label"
                x={Math.max(8, Math.min(width - 8, x(budget)))}
                y="14"
                textAnchor={x(budget) > width / 2 ? "end" : "start"}
              >
                当前预算 {money(budget)}
              </text>
            </g>
          )}
          {selected.total !== budget && (
            <line
              className="bc-inspection"
              x1={x(selected.total)}
              x2={x(selected.total)}
              y1={top}
              y2={bottom}
            />
          )}
          {showSteps && (
            <>
              <path className="bc-core-line" d={stepPath("core")} />
              <path className="bc-ordinary-line" d={stepPath("ordinary")} />
            </>
          )}
          {offers.map((p) => (
            <g key={p.key}>
              <rect
                className="bc-ordinary-dot"
                x={x(p.total) - 3.7}
                y={y(p.ordinary) - 3.7}
                width="7.4"
                height="7.4"
                transform={`rotate(45 ${x(p.total)} ${y(p.ordinary)})`}
              />
              <circle
                className="bc-core-dot"
                cx={x(p.total)}
                cy={y(p.core)}
                r="2.9"
              />
            </g>
          ))}
        </svg>
      </div>
      <div className="bc-axis bc-horizontal">同行总预算（元）</div>
      {(below || !complete) && (
        <p className="bc-qualification">
          {below &&
            `当前预算距离${complete ? "最低可行价格" : "已找到的最低价格"}还差 ${money(cheapest - budget)}。`}
          {!complete && "图中仅列已验证的组合，价格点之间的权益变化仍待核实。"}
        </p>
      )}
      <div className="bc-detail">
        <label htmlFor={id + "-select"}>查看可行价格点</label>
        <select
          id={id + "-select"}
          value={selected.key}
          onKeyDown={browseOffers}
          onChange={(e) => choosePoint(e.target.value)}
        >
          {offers.map((p) => (
            <option key={p.key} value={p.key}>
              {money(p.total)}
              {!distinctCombos &&
                ` · 核心 ${p.core} 份 / 普通 ${p.ordinary} 份`}
            </option>
          ))}
        </select>
        <div className="bc-summary" aria-live="polite" aria-atomic="true">
          <span>
            核心心愿 <strong>{selected.core}</strong> 份
          </span>
          <span>
            普通心愿 <strong>{selected.ordinary}</strong> 份
          </span>
        </div>
        <button
          className="bc-apply"
          type="button"
          onClick={() => onSelect(selected.total)}
          disabled={applied || typeof onSelect !== "function"}
        >
          {applied ? "已是当前预算" : "采用此总预算"}
        </button>
      </div>
    </section>
  );
}
