import React, { useState } from "react";
import { Plus, Trash2, Check, ScanLine } from "lucide-react";
import { Field, Modal } from "./ui.jsx";
import { rides } from "./catalog.js";
import { guestTypes, channels, contextKey } from "./data.js";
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
      confirmed:
        initial.confirmed &&
        (!initial.contextKey || initial.contextKey === contextKey(plan)),
    })),
    [error, setError] = useState("");
  const set = (key, value) => setQ((old) => ({ ...old, [key]: value }));
  const groupSet = (i, patch) =>
    set(
      "groups",
      q.groups.map((g, j) => (i === j ? { ...g, ...patch } : g)),
    );
  function submit(e) {
    e.preventDefault();
    if (!q.name.trim()) {
      setError("请填写商品名称。");
      return;
    }
    if (
      q.composition &&
      Object.values(q.composition).reduce((s, n) => s + Number(n), 0) !==
        Number(q.people)
    ) {
      setError("请核对每份人数，同行构成合计须与每份适用人数一致。");
      return;
    }
    if (q.from && q.to && q.from > q.to) {
      setError("结束日期须晚于或等于开始日期。");
      return;
    }
    if (
      q.groups.some(
        (g) => !g.ids.length || g.limit > g.ids.length || g.limit < 1,
      )
    ) {
      setError("请为每个分组选择项目，并检查可选数量。");
      return;
    }
    const all = [...q.fixed, ...q.groups.flatMap((g) => g.ids)];
    if (new Set(all).size !== all.length) {
      setError("同一个项目出现在多个权益组中，请核对分组。");
      return;
    }
    if (
      q.confirmed &&
      (q.entry === "unknown" || (q.entry === "no" && !all.length))
    ) {
      setError(
        "请补充入园或优速通权益，或取消勾选核实状态作为待核实报价保存。",
      );
      return;
    }
    onSave({
      ...q,
      name: q.name.trim(),
      price: +q.price,
      people: +q.people,
      duration: +q.duration,
      demo: false,
      contextKey: q.confirmed && q.eligibility.trim() ? contextKey(plan) : "",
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
        {ocr && (
          <>
            <div className="notice">
              <ScanLine size={19} />
              <span>
                识别字段均待核实。请对照原图确认商品、实付价、日期及权益；空白字段可手动补充。
              </span>
            </div>
            <details open>
              <summary>查看截图与识别原文</summary>
              <div className="ocr-evidence">
                <img src={ocr.preview} alt="待核对的购票截图" />
                <pre>{ocr.text || "未识别到文字，请对照图片填写。"}</pre>
              </div>
            </details>
          </>
        )}
        <div className="fields two">
          <Field label="商品名称">
            <input
              required
              maxLength={100}
              value={q.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="例如：指定日门票＋3项优速通"
            />
          </Field>
          <Field label="购票渠道">
            <select
              value={q.channel}
              onChange={(e) => set("channel", e.target.value)}
            >
              {channels.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field
            label="每份实际支付价格（元）"
            hint={
              ocr &&
              (initial.price === ""
                ? "未能确定实付价，请对照截图填写"
                : "OCR 候选金额，请核实折扣后的实付价")
            }
          >
            <input
              required
              type="number"
              min="0"
              max="100000"
              step=".01"
              value={q.price}
              onChange={(e) => set("price", e.target.value)}
              placeholder="输入实付金额"
            />
          </Field>
          <Field
            label="每份适用人数"
            hint={ocr && !initial.people ? "未识别到适用人数" : ""}
          >
            <input
              type="number"
              min="1"
              max="20"
              required
              value={q.people}
              onChange={(e) => set("people", e.target.value)}
            />
          </Field>
          <Field label="入园权益">
            <select
              value={q.entry}
              onChange={(e) => set("entry", e.target.value)}
            >
              <option value="unknown">需要核实</option>
              <option value="yes">包含入园门票</option>
              <option value="no">仅优速通，不含门票</option>
            </select>
          </Field>
          <Field
            label="适用票种"
            hint={ocr ? "请核对是否限成人、儿童或其他资格" : ""}
          >
            <select
              disabled={!!q.composition}
              value={q.audience}
              onChange={(e) => set("audience", e.target.value)}
            >
              <option value="all">不限票种</option>
              {Object.entries(guestTypes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="起始适用日期"
            hint={
              ocr && !initial.from
                ? "未识别到日期，请核对后填写"
                : "无起始限制时可留空"
            }
          >
            <input
              type="date"
              value={q.from}
              onChange={(e) => set("from", e.target.value)}
            />
          </Field>
          <Field label="结束适用日期" hint="指定日商品请填写同一天">
            <input
              type="date"
              value={q.to}
              onChange={(e) => set("to", e.target.value)}
            />
          </Field>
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
          <Field label="连续入园天数" hint="套餐的优速通按首日计算">
            <select
              value={q.duration}
              onChange={(e) => set("duration", +e.target.value)}
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n} 天
                </option>
              ))}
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
          <p className="muted">单项、固定套装和分组限选需按商品页逐一核对。</p>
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
            <RideChecks ids={g.ids} onChange={(ids) => groupSet(i, { ids })} />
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
          <Field label="报价采集时间（北京时间）">
            <input
              type="datetime-local"
              required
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
        <label className="check verify">
          <input
            type="checkbox"
            checked={q.confirmed}
            onChange={(e) => set("confirmed", e.target.checked)}
          />
          我已核实适用日期、价格、人数、资格和权益，可用于计算
        </label>
        {!q.confirmed && (
          <p className="muted">
            可以先保存待核实报价。补全并核实后，它会自动参与购票计算。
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
            {ocr ? "确认并导入报价" : "保存报价"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
