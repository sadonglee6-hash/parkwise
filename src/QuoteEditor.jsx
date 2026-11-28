import { safeProductUrl } from "./purchase.js";
import React, { useState } from "react";
import { Plus, Trash2, Check } from "lucide-react";
import { Field, Modal } from "./ui.jsx";
import { rangeLabel } from "./ticketDates.js";
import { UseDates, ExtraDates } from "./QuoteDates.jsx";
import { rides, sources } from "./catalog.js";
import {
  guestTypes,
  channels,
  contextKey,
  tripReviewKey,
  manualConditions,
  approvalScope,
  productTemplates,
  applyTemplate,
  ruleProblem,
  money,
} from "./data.js";
function RideChecks({ ids, onChange }) {
  return (
    <div className="checkcloud">
      {rides.map((r) => (
        <label key={r.id}>
          <input
            type="checkbox"
            checked={ids.includes(r.id)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...ids, r.id]
                  : ids.filter((x) => x !== r.id),
              )
            }
          />
          {r.name.replace("™", "")}
        </label>
      ))}
    </div>
  );
}
export default function QuoteEditor({ initial, onClose, onSave, ocr, plan }) {
  const [q, setQ] = useState(() => ({
      ...structuredClone(initial),
      template: initial.template || "custom",
      dateRule:
        initial.dateRule ||
        (initial.from === initial.to && initial.from
          ? "single"
          : initial.from && initial.to
            ? "range"
            : initial.from
              ? "after"
              : initial.to
                ? "before"
                : "any"),
      confirmed: !!initial.confirmed,
    })),
    [error, setError] = useState("");
  const set = (key, value) =>
    setQ((old) => ({
      ...old,
      [key]: value,
      confirmed: key === "confirmed" ? value : false,
      ...(["entry", "groups"].includes(key) ||
      (key === "fixed" && (old.template !== "single" || value.length > 1))
        ? { template: "custom" }
        : {}),
    }));
  const isExample = Boolean(
    initial.demo || ocr?.example || initial.origin === "example",
  );
  const replaceTemplate = (template) =>
    setQ((old) => applyTemplate(old, template));
  const patch = (values) =>
    setQ((old) => ({ ...old, ...values, confirmed: false }));
  function evidence(key) {
    if (!ocr || initial[key] !== q[key] || (key === "channel" && isExample))
      return undefined;
    if (key === "template") return ocr.templateMatched ? "需要确认" : "未识别";
    if (key === "price" && ocr.candidates?.length && initial.price === "")
      return "需要确认";
    if (key === "dateRule" && ocr.suggestions?.length) return "需要确认";
    if (key === "entry" && ocr.conflicts) return "需要确认";
    return initial[key] !== "" &&
      initial[key] !== undefined &&
      initial[key] !== "unknown"
      ? "已识别"
      : "未识别";
  }
  const groupSet = (i, patch) =>
    set(
      "groups",
      q.groups.map((g, j) => (i === j ? { ...g, ...patch } : g)),
    );
  function submit(e) {
    e.preventDefault();
    if (q.productUrl?.trim() && !safeProductUrl(q.productUrl)) {
      setError("请填写完整的 http 或 https 商品链接。");
      return;
    }
    if (!q.name.trim()) {
      setError("请填写商品名称。");
      return;
    }
    if (q.confirmed) {
      const problem = ruleProblem(q);
      if (problem) {
        setError(problem + "。请补全后确认，或取消勾选并存为待核实报价。");
        return;
      }
      if (q.price === "" || !Number.isFinite(+q.price) || +q.price < 0) {
        setError("请确认整份商品的实际支付价格。");
        return;
      }
    }
    if (q.from && q.to && q.from > q.to) {
      setError("结束日期须晚于或等于开始日期。");
      return;
    }
    onSave({
      ...q,
      name: q.name.trim(),
      productUrl: safeProductUrl(q.productUrl),
      price: q.price === "" ? "" : +q.price,
      people: q.people === "" ? "" : +q.people,
      duration: q.duration === "" ? "" : +q.duration,
      demo: isExample,
      origin: isExample ? "example" : ocr ? "ocr" : q.origin || "manual",
      contextKey: "",
      approvalVersion: 2,
      tripApproval:
        approvalScope({ ...q, approvalVersion: 2 }) === approvalScope(initial)
          ? initial.tripApproval ||
            (initial.contextKey &&
            !plan.tripId &&
            initial.contextKey === contextKey(plan)
              ? tripReviewKey(plan)
              : "")
          : "",
    });
    onClose();
  }
  return (
    <Modal
      title={ocr ? "核对截图报价" : initial.name ? "编辑报价" : "添加渠道报价"}
      onClose={onClose}
      wide
    >
      <form className="edit-form" onSubmit={submit}>
        {isExample && (
          <div className="source-banner trial">
            <b>演示示例 · 非实时售价</b>
            <span>这份报价仅进入快速试算。</span>
          </div>
        )}
        {ocr && (
          <details className="evidence-bar">
            <summary>
              <img src={ocr.preview} alt="" />
              对照原图与识别文字
            </summary>
            <div className="ocr-evidence">
              <img src={ocr.preview} alt="待核对的购票截图" />
              <pre>{ocr.text || "未识别到文字，请手动填写。"}</pre>
            </div>
          </details>
        )}
        <h3>基础信息</h3>
        {ocr?.templateMatched && (
          <p className="template-hint">
            识别建议 · {productTemplates[initial.template]}
            。请对照商品核对权益。
          </p>
        )}
        {ocr?.conflicts && (
          <p className="error">
            截图中的优速通信息有冲突，请对照原图核准商品权益。
          </p>
        )}
        <div className="fields two">
          <Field label="商品名称" status={evidence("name")}>
            <input
              required
              maxLength={100}
              value={q.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="例如：指定日门票＋3项优速通"
            />
          </Field>
          <Field label="购票渠道" status={evidence("channel")}>
            <select
              value={q.channel}
              onChange={(e) => set("channel", e.target.value)}
            >
              <option value="">待补充渠道</option>
              {isExample && <option value="演示示例">演示示例</option>}
              {channels.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field
            label="适用票种"
            status={evidence("audience")}
            hint={ocr ? "请核对是否限成人、儿童或其他资格" : ""}
          >
            <select
              disabled={!!q.composition}
              value={q.audience}
              onChange={(e) => set("audience", e.target.value)}
            >
              <option value="unknown">待确认票种</option>
              <option value="all">不限票种</option>
              {Object.entries(guestTypes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="每份实际支付价格（元）"
            status={evidence("price")}
            hint={
              ocr &&
              (initial.price === ""
                ? "未能确定实付价，请对照截图填写"
                : "OCR 候选金额，请核实折扣后的实付价")
            }
          >
            <input
              required={q.confirmed}
              type="number"
              min="0"
              max="100000"
              step=".01"
              value={q.price}
              onChange={(e) =>
                patch({ price: e.target.value, priceCondition: "" })
              }
              placeholder="输入实付金额"
            />
          </Field>
          <Field
            label="每份适用人数"
            status={evidence("people")}
            hint={ocr && !initial.people ? "未识别到适用人数" : ""}
          >
            <input
              type="number"
              min="1"
              max="20"
              required={q.confirmed}
              value={q.people}
              onChange={(e) => set("people", e.target.value)}
            />
          </Field>
          {+q.people > 1 && (q.fixed.length > 0 || q.groups.length > 0) && (
            <Field
              label="每份享有优速通的人数"
              hint="按商品规则填写，入园人数和享有优速通的人数可以不同。"
            >
              <select
                value={q.expressPeople || ""}
                onChange={(e) => set("expressPeople", e.target.value)}
              >
                <option value="">待确认人数</option>
                {Array.from({ length: Math.min(12, +q.people) }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} 人
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="套餐类型" status={evidence("template")}>
            <select
              value={q.template}
              onChange={(e) => replaceTemplate(e.target.value)}
            >
              {q.template === "unknown" && (
                <option value="unknown">待选择商品模板</option>
              )}
              {Object.entries(productTemplates).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="入园权益" status={evidence("entry")}>
            <select
              value={q.entry}
              onChange={(e) => set("entry", e.target.value)}
            >
              <option value="unknown">需要核实</option>
              <option value="yes">包含入园门票</option>
              <option value="no">仅优速通，不含门票</option>
            </select>
          </Field>
          <UseDates
            q={q}
            patch={patch}
            ocrStatus={evidence("dateRule")}
            suggestions={ocr?.suggestions}
          />
          {q.template === "single" && (
            <Field label="单项优速通项目">
              <select
                value={q.fixed[0] || ""}
                onChange={(e) =>
                  set("fixed", e.target.value ? [e.target.value] : [])
                }
              >
                <option value="">待确认项目</option>
                {rides.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        {(q.saleFrom || q.saleTo || q.reserveFrom || q.reserveTo) && (
          <div className="template-review">
            <b>另有日期条件</b>
            {(q.saleFrom || q.saleTo) && (
              <p>销售期 · {rangeLabel(q.saleFrom, q.saleTo)}</p>
            )}
            {(q.reserveFrom || q.reserveTo) && (
              <p>可预约入园日 · {rangeLabel(q.reserveFrom, q.reserveTo)}</p>
            )}
            <small>可在高级信息中核对和修改。</small>
          </div>
        )}
        {q.expressMentioned &&
          ["unknown", "custom"].includes(q.template) &&
          !q.fixed.length &&
          !q.groups.length && (
            <p className="notice">
              截图提到优速通。请先选择对应套餐模板，或在高级信息中填写实际权益。
            </p>
          )}
        {ocr?.candidates?.length > 0 && (
          <div className="price-evidence">
            <b>截图中的金额</b>
            <p>选择已经核实的整份商品实付总价，或在上方手动填写。</p>
            <div>
              {ocr.candidates.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={!c.usable}
                  aria-pressed={
                    q.price !== "" && +q.price === c.value && c.usable
                  }
                  onClick={() =>
                    patch({ price: c.value, priceCondition: c.condition || "" })
                  }
                >
                  {c.label} {money(c.value)}
                </button>
              ))}
            </div>
          </div>
        )}
        {q.template === "full14" && (
          <div className="template-review">
            <b>请核对这 14 项固定权益</b>
            <p>
              {q.fixed
                .map((id) => rides.find((r) => r.id === id)?.name)
                .join("、")}
            </p>
            <a href={sources[2].url} target="_blank" rel="noreferrer">
              核对官方项目清单 ↗
            </a>
          </div>
        )}
        {["bundle3", "bundle5"].includes(q.template) && (
          <div className="template-review">
            <b>请对照商品确认分组</b>
            {q.groups.map((g, i) => (
              <p key={i}>
                {i === 0 ? "热门组" : "精彩组"} {g.ids.length} 选 {g.limit} ·{" "}
                {g.ids
                  .map((id) => rides.find((r) => r.id === id)?.name)
                  .join("、")}
              </p>
            ))}
            <a
              className="textlink"
              href={sources.find((s) => s.url.includes("TKT")).url}
              target="_blank"
              rel="noreferrer"
            >
              官方模板来源 ↗
            </a>
          </div>
        )}
        {q.template === "express" && (
          <p className="muted">
            请在高级信息中填写商品实际包含的固定项目或限选分组。
          </p>
        )}
        {ocr && (q.eligibility || q.audience !== "all") && (
          <p className="ocr-conditions">
            <strong>识别到的适用条件</strong>{" "}
            {[guestTypes[q.audience], q.eligibility]
              .filter(Boolean)
              .join(" · ")}
            。请在高级信息中核对。
          </p>
        )}
        <details className="advanced-fields">
          <summary>高级信息 · 使用限制、预约与自定义权益</summary>
          <ExtraDates q={q} patch={patch} />
          <div className="fields two">
            {" "}
            <Field label="适用星期">
              <select
                value={q.calendar}
                onChange={(e) => set("calendar", e.target.value)}
              >
                <option value="any">不限星期</option>
                <option value="weekday">周一至周五</option>
                <option value="weekend">周六、周日</option>
              </select>
            </Field>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={!!q.composition}
              onChange={(e) =>
                setQ((old) => ({
                  ...old,
                  confirmed: false,
                  composition: e.target.checked ? { adult: 1, child: 1 } : null,
                  audience: e.target.checked ? "all" : old.audience,
                }))
              }
            />
            每份有指定同行构成（如一大一小）
          </label>
          {q.composition && (
            <div className="composition">
              {Object.entries(guestTypes).map(([key, label]) => (
                <Field key={key} label={label + "每份人数"}>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    required
                    value={q.composition[key] || 0}
                    onChange={(e) =>
                      set("composition", {
                        ...q.composition,
                        [key]: +e.target.value,
                      })
                    }
                  />
                </Field>
              ))}
            </div>
          )}
          <h3>优速通权益</h3>
          {ocr && (
            <p className="muted">
              单项、固定套装和分组限选需按商品页逐一核对。
            </p>
          )}
          <details open={q.fixed.length > 0 || undefined}>
            <summary>固定覆盖项目（已选 {q.fixed.length} 项）</summary>
            <RideChecks ids={q.fixed} onChange={(v) => set("fixed", v)} />
          </details>
          {q.groups.map((g, i) => (
            <div className="groupedit" key={i}>
              <div className="row between">
                <b>选项组 {i + 1}</b>
                <label>
                  最多选{" "}
                  <input
                    aria-label={"第" + (i + 1) + "组可选数量"}
                    type="number"
                    min="1"
                    max="15"
                    value={g.limit}
                    onChange={(e) => groupSet(i, { limit: +e.target.value })}
                  />{" "}
                  项
                </label>
                <button
                  type="button"
                  className="iconbtn"
                  aria-label="移除分组"
                  onClick={() =>
                    set(
                      "groups",
                      q.groups.filter((_, j) => i !== j),
                    )
                  }
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <RideChecks
                ids={g.ids}
                onChange={(ids) => groupSet(i, { ids })}
              />
            </div>
          ))}
          <button
            type="button"
            className="btn secondary small"
            onClick={() => set("groups", [...q.groups, { ids: [], limit: 1 }])}
          >
            <Plus size={15} />
            添加可选项目分组
          </button>
          <h3>购买条件</h3>
          <div className="fields two">
            {[
              ["eligibility", "优惠资格或其他限制"],
              ["reservation", "预约要求"],
              ["refund", "退改规则"],
            ].map(([k, label]) => (
              <Field key={k} label={label}>
                <input
                  value={q[k]}
                  maxLength={320}
                  onChange={(e) => set(k, e.target.value)}
                  placeholder="按商品页填写"
                />
              </Field>
            ))}
            <Field label="商品页面链接（选填）">
              <input
                type="url"
                placeholder="https://"
                value={q.productUrl || ""}
                onChange={(e) => set("productUrl", e.target.value)}
              />
            </Field>
            <Field label="报价采集时间（北京时间）">
              <input
                type="datetime-local"
                value={q.collected?.includes("T") ? q.collected : ""}
                onChange={(e) => set("collected", e.target.value)}
              />
            </Field>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={q.resident}
              onChange={(e) => set("resident", e.target.checked)}
            />
            仅适用于北京常住游客
          </label>
        </details>
        <label className="check verify">
          <input
            type="checkbox"
            checked={q.confirmed}
            onChange={(e) => set("confirmed", e.target.checked)}
          />
          我已核实实付总价、人数、票种和商品使用规则
        </label>
        {!q.confirmed && (
          <p className="muted">
            可以先保存待核实报价。商品信息与本次行程的特殊资格分别确认。
          </p>
        )}
        {q.confirmed &&
          manualConditions({ ...q, approvalVersion: 2 }).length > 0 && (
            <p className="notice">
              商品信息可以先保存。确认出行计划后，可单独核对本次行程的特殊条件。
            </p>
          )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            取消
          </button>
          <button className="btn primary">
            <Check size={16} />
            {!q.confirmed
              ? "保存为待核实报价"
              : isExample
                ? "确认并导入演示试算"
                : ocr
                  ? "确认并导入报价"
                  : "保存报价"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
