import React from "react";
import { Field } from "./ui.jsx";

export function UseDates({ q, patch, ocrStatus, suggestions = [] }) {
  function setRule(dateRule) {
    patch({
      dateRule,
      firstVisit: dateRule === "first" ? q.firstVisit || q.from : "",
      from: ["single", "range", "after"].includes(dateRule) ? q.from : "",
      to:
        dateRule === "single"
          ? q.from
          : ["range", "before"].includes(dateRule)
            ? q.to
            : "",
    });
  }
  return (
    <>
      <Field label="适用日期" status={ocrStatus}>
        <select value={q.dateRule} onChange={(e) => setRule(e.target.value)}>
          <option value="unknown">待确认</option>
          <option value="single">指定单日入园日期</option>
          <option value="first">指定首次入园日期</option>
          <option value="range">商品适用日期区间</option>
          <option value="any">已核实无日期区间限制</option>
          <option value="after">仅限某日及以后</option>
          <option value="before">仅限某日及以前</option>
        </select>
      </Field>
      {q.dateRule === "first" && (
        <Field label="首次入园日期">
          <input
            type="date"
            value={q.firstVisit || ""}
            onChange={(e) => patch({ firstVisit: e.target.value })}
          />
        </Field>
      )}
      {["single", "range", "after"].includes(q.dateRule) && (
        <Field label={q.dateRule === "single" ? "指定入园日" : "起始适用日期"}>
          <input
            type="date"
            value={q.from}
            onChange={(e) =>
              patch({
                from: e.target.value,
                ...(q.dateRule === "single" ? { to: e.target.value } : {}),
              })
            }
          />
        </Field>
      )}
      {["range", "before"].includes(q.dateRule) && (
        <Field label="结束适用日期">
          <input
            type="date"
            value={q.to}
            onChange={(e) => patch({ to: e.target.value })}
          />
        </Field>
      )}
      {suggestions.length > 0 && (
        <div className="date-evidence">
          <b>候选日期 · 需要确认</b>
          {suggestions.map((s, i) => (
            <div key={i}>
              <small>{s.reason}</small>
              {s.patch ? (
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() =>
                    patch({
                      ...s.patch,
                      ...(s.patch.firstVisit && q.dateRule === "unknown"
                        ? { dateRule: "first" }
                        : {}),
                    })
                  }
                >
                  采用{s.label}
                </button>
              ) : (
                <span>{s.label}</span>
              )}
            </div>
          ))}
        </div>
      )}
      {(q.template === "multi" ||
        (q.template === "custom" && q.entry === "yes")) && (
        <Field label="入园天数">
          <select
            value={q.duration}
            onChange={(e) =>
              patch({
                duration: e.target.value ? Number(e.target.value) : "",
                usePattern: e.target.value === "1" ? "consecutive" : "unknown",
              })
            }
          >
            <option value="">待确认</option>
            {(q.template === "multi" ? [2, 3] : [1, 2, 3]).map((n) => (
              <option key={n} value={n}>
                {n} 天
              </option>
            ))}
          </select>
        </Field>
      )}
      {q.duration > 1 && (
        <Field label="多日使用方式">
          <select
            value={q.usePattern ?? "consecutive"}
            onChange={(e) => patch({ usePattern: e.target.value })}
          >
            <option value="unknown">待核实商品规则</option>
            <option value="consecutive">从首日起连续使用</option>
            {+q.duration === 2 && (
              <option value="twoInSeven">首日后六天内另约一天</option>
            )}
            <option value="other">其他规则，暂存待核实</option>
          </select>
        </Field>
      )}
    </>
  );
}
export function ExtraDates({ q, patch }) {
  const fields = [
    ["saleFrom", "开始销售日期"],
    ["saleTo", "销售截止日期"],
    ["reserveFrom", "可预约入园日（起）"],
    ["reserveTo", "可预约入园日（止）"],
  ];
  if (q.dateRule === "first")
    fields.push(["from", "另有入园区间（起）"], ["to", "另有入园区间（止）"]);
  if (q.dateRule === "range" && q.duration > 1)
    fields.push(["firstVisit", "另有指定首日"]);
  return (
    <details className="extra-dates">
      <summary>销售期、可预约日及附加入园日期</summary>
      <p className="muted">
        销售期按今天判断。可预约入园日按商品日历填写，余位需另行核对。
      </p>
      <div className="fields two">
        {fields.map(([key, label]) => (
          <Field key={key} label={label}>
            <input
              type="date"
              value={q[key] || ""}
              onChange={(e) => patch({ [key]: e.target.value })}
            />
          </Field>
        ))}
        {(q.reserveFrom || q.reserveTo) && q.duration > 1 && (
          <Field label="可预约日历适用于">
            <select
              value={q.reserveScope || "unknown"}
              onChange={(e) => patch({ reserveScope: e.target.value })}
            >
              <option value="unknown">待确认</option>
              <option value="each">每次入园</option>
              <option value="first">仅首次入园</option>
              <option value="next">仅后续入园</option>
            </select>
          </Field>
        )}
      </div>
    </details>
  );
}
