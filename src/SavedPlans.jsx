import React, { useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ExternalLink,
  FileDown,
  Trash2,
} from "lucide-react";
import { Modal } from "./ui.jsx";
import { downloadCard } from "./share.js";
import { localDay, money } from "./data.js";
import {
  purchaseTotals,
  recordTime,
  safeProductUrl,
  setTaskProgress,
  sourceText,
  states,
} from "./purchase.js";
import { LineTerms } from "./LineTerms.jsx";

function ProgressForm({ record, onCommit }) {
  const [status, setStatus] = useState(record?.status || "pending"),
    [actual, setActual] = useState(record?.actual ?? ""),
    [error, setError] = useState("");
  return (
    <form
      className="task-progress"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onCommit(status, actual);
          setError("");
        } catch (e) {
          setError(e.message);
        }
      }}
    >
      <label>
        购买进度
        <select
          aria-label="购买进度"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setError("");
          }}
        >
          {Object.entries(states).map(([v, s]) => (
            <option key={v} value={v}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label>
        实际支付金额（元）
        <input
          type="number"
          min="0"
          step=".01"
          required={status === "purchased"}
          value={actual}
          placeholder="本项累计实付"
          onChange={(e) => setActual(e.target.value)}
        />
      </label>
      <button className="btn secondary" type="submit">
        保存进度
      </button>
      {error && <span role="alert">{error}</span>}
    </form>
  );
}
function Checklist({ s, update }) {
  const amounts = purchaseTotals(s);
  return (
    <>
      <div className="ledger">
        {[
          [s.total, "原计划预计总费用"],
          [amounts.paid, "当前实际支付"],
          [amounts.unpaid, "尚未支付的预计金额"],
          [
            Math.abs(amounts.remaining),
            amounts.remaining < 0 ? "预计超出原预算" : "预计结余预算",
          ],
        ].map(([amount, label]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{money(amount)}</b>
          </div>
        ))}
      </div>
      <p className="decision-note">
        原总预算 {money(s.budget)}
        。结余按实付金额和待付余额估算，放弃购买时已记录的实付仍会保留。
        {amounts.abandoned > 0
          ? "已放弃项目的待付余额 " +
            money(amounts.abandoned) +
            " 已从待购费用扣除。"
          : ""}
      </p>
      {s.lines.map((l, i) => {
        const id = l.taskId || "item-" + i,
          rec = s.progress?.[id],
          status = rec?.status || "pending",
          url = safeProductUrl(l.productUrl),
          expired = l.saleTo && l.saleTo < localDay();
        return (
          <article className="purchase-task" key={id} aria-label={l.name}>
            <div className="task-heading">
              <h3>{l.name}</h3>
              <b>{states[status]}</b>
            </div>
            <p>
              {l.channel || "渠道未记录"} · {l.qty} 份 ·{" "}
              {l.guests?.length ?? "待确认"} 人使用 · 预计{" "}
              {money(l.price * l.qty)}
            </p>
            <p>
              {(l.visitDates || [l.date]).join("、")} ·{" "}
              {l.entry ? "含入园" : "仅优速通"}
            </p>
            <p className="decision-note">报价记录 · {recordTime(l)}</p>
            {expired && (
              <p className="over">
                此报价的销售期已于 {l.saleTo} 结束，请先向渠道更新报价。
              </p>
            )}
            {url && (
              <a
                className="textlink"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                核对商品页面 <ExternalLink size={14} />
              </a>
            )}
            <LineTerms line={l} />
            {(l.reservation ||
              l.eligibility ||
              l.priceCondition ||
              l.refund) && (
              <label className="check task-check">
                <input
                  type="checkbox"
                  checked={!!s.checks?.[id]}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    update((old) => ({
                      ...old,
                      checks: { ...old.checks, [id]: checked },
                    }));
                  }}
                />
                <span>已核对本项资格、预约及退改条件</span>
              </label>
            )}
            <ProgressForm
              key={id + "-" + status + "-" + rec?.actual}
              record={rec}
              onCommit={(state, actual) => {
                const next = setTaskProgress(s, id, state, actual);
                update((old) => ({
                  ...old,
                  progress: { ...old.progress, [id]: next.progress[id] },
                }));
              }}
            />
          </article>
        );
      })}
      <p className="decision-note">
        下单和支付在相应购票渠道完成。这里记录你的购票进度。
      </p>
    </>
  );
}
export default function SavedPlans({
  saved,
  setSaved,
  selected,
  setSelected,
  onClose,
  onReplan,
  onMap,
  onStart,
  notify,
}) {
  const [deleting, setDeleting] = useState(""),
    [replan, setReplan] = useState(false);
  const s = saved.find((x) => x.id === selected);
  function remove(id) {
    setSaved((old) => old.filter((x) => x.id !== id));
    if (selected === id) setSelected("");
    setDeleting("");
  }
  const exportSnap = (s) =>
    downloadCard(s).catch(() => notify("导出失败，请重试"));
  const label = (s) =>
    s.demo === undefined
      ? "历史来源未记录"
      : s.demo
        ? sourceText(true)
        : "已确认的个人报价";
  const confirmDelete = (id) => (
    <div className="delete-ask">
      <span>删除这份方案和购买记录？</span>
      <button className="btn secondary small" onClick={() => setDeleting("")}>
        保留记录
      </button>
      <button className="btn plain small" onClick={() => remove(id)}>
        确认删除
      </button>
    </div>
  );
  return (
    <Modal
      title={
        s
          ? s.selectionStatus === "adopted"
            ? "我的购票清单"
            : "已保存的购票方案"
          : "我的方案"
      }
      wide
      onClose={onClose}
    >
      {s ? (
        <>
          <button
            className="btn plain"
            onClick={() => {
              setSelected("");
              setReplan(false);
              setDeleting("");
            }}
          >
            <ArrowLeft size={15} />
            返回历史方案
          </button>
          <div className={"snapshot-source " + (s.demo ? "demo" : "")}>
            <b>{label(s)}</b>
            {!s.demo && s.source === "personal" && (
              <small>采纳时的有效报价范围 · 待核实报价未参与推荐</small>
            )}
          </div>
          <div className="snapshot-heading">
            <h3>{s.title}</h3>
            <p>
              {s.date} 起 · {s.days} 天 · {s.count} 人
            </p>
          </div>
          {s.selectionStatus === "adopted" && (
            <button className="btn secondary" onClick={() => onMap(s)}>
              在地图查看此清单
            </button>
          )}
          {s.selectionStatus === "adopted" ? (
            <Checklist
              s={s}
              update={(fn) =>
                setSaved((old) => old.map((x) => (x.id === s.id ? fn(x) : x)))
              }
            />
          ) : (
            <>
              <p>
                {s.schema === 2
                  ? "已保存当时的报价与购买组合。"
                  : "这是早期版本保存的方案。"}
                原始总价为 {money(s.total)}
                。重新试算后可以采用方案并跟踪购买进度。
              </p>
              {(s.lines || []).map((l, i) => (
                <article className="purchase-task" key={i}>
                  <b>
                    {l.name} × {l.qty}
                  </b>
                  <p>
                    {l.channel || "渠道未记录"} · {l.date || s.date}
                  </p>
                  <LineTerms line={l} />
                </article>
              ))}
            </>
          )}
          <div className="adopt-actions">
            <button className="btn secondary" onClick={() => exportSnap(s)}>
              <FileDown size={15} />
              导出分享卡片
            </button>
            <button className="btn secondary" onClick={() => setReplan(true)}>
              从这份清单生成新方案
            </button>
            <button className="btn plain" onClick={() => setDeleting(s.id)}>
              <Trash2 size={15} />
              删除记录
            </button>
          </div>
          {replan && (
            <div className="replan-note">
              <p>
                {s.plan
                  ? "将把这份清单的行程和心愿带入规划器，用当前有效报价重新试算。已保存的购买进度会保留。"
                  : "旧版没有保存完整同行构成和心愿。请重新确认行程后生成方案，原记录会保留。"}
              </p>
              <button className="btn primary" onClick={() => onReplan(s)}>
                进入新规划
              </button>{" "}
              <button className="btn plain" onClick={() => setReplan(false)}>
                取消
              </button>
            </div>
          )}
          {deleting === s.id && confirmDelete(s.id)}
        </>
      ) : !saved.length ? (
        <div className="empty">
          <Bookmark size={32} />
          <h3>还没有保存的购票方案</h3>
          <p>计算完成后，可以采用方案并逐项记录实际购买进度。</p>
          <button className="btn primary" onClick={onStart}>
            开始智能计算
          </button>
        </div>
      ) : (
        saved.map((x) => (
          <article className="saved-item" key={x.id}>
            <div>
              <small>
                {x.date} · {x.count} 人 · {x.days} 天 · {label(x)}
              </small>
              <h3>
                {x.title} <em>{money(x.total)}</em>
              </h3>
              <p>
                {(x.lines || []).map((l) => l.name + " × " + l.qty).join("、")}
              </p>
              {x.selectionStatus === "adopted" && (
                <small>
                  <Check size={14} /> 已购买{" "}
                  {
                    Object.values(x.progress || {}).filter(
                      (t) => t.status === "purchased",
                    ).length
                  }{" "}
                  / {x.lines.length} 项
                </small>
              )}
            </div>
            <div className="row">
              <button
                className="btn secondary small"
                onClick={() => setSelected(x.id)}
              >
                {x.selectionStatus === "adopted"
                  ? "继续购票清单"
                  : x.schema === 2
                    ? "查看已保存方案"
                    : "查看历史方案"}
              </button>
              <button className="btn plain small" onClick={() => exportSnap(x)}>
                分享卡片
              </button>
              <button
                className="iconbtn"
                aria-label={"删除" + x.title}
                onClick={() => setDeleting(x.id)}
              >
                <Trash2 size={16} />
              </button>
            </div>
            {deleting === x.id && confirmDelete(x.id)}
          </article>
        ))
      )}
    </Modal>
  );
}
