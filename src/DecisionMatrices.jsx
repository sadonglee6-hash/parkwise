import React from "react";
import { Check, Circle, CircleDot } from "lucide-react";
import { countGuests, modes, money } from "./data.js";
import {
  compareRights,
  groupBudget,
  metrics,
  wishEntries,
} from "./decision.js";
import { rideName } from "./Compare.jsx";

export const groupTitle = (g) => g.indices.map((i) => modes[i]).join(" / ");
export function PlanMatrix({
  plan,
  groups,
  minimum,
  chosen,
  recommended,
  select,
  adopt,
}) {
  const n = countGuests(plan),
    wishes = wishEntries(plan),
    budget = groupBudget(plan);
  const rows = [
    ["人均费用", (r) => money(r.total / n)],
    ["全程入园", () => n + " 人 × " + plan.days + " 天"],
    ["有优速通的心愿", (r, m) => m.projects + " / " + wishes.length + " 项"],
    ["其中非玩不可", (r, m) => m.coreProjects + " / " + m.must + " 项"],
    ["比最低价多付", (r) => money(r.total - minimum) + " / 全队"],
    [
      "与总预算相比",
      (r) =>
        r.total > budget
          ? "超出 " + money(r.total - budget)
          : "余 " + money(budget - r.total),
    ],
  ];
  return (
    <section className="decision-section" aria-label="购票方案对比">
      <h2>购票方案对比</h2>
      {groups.length > 1 && (
        <p className="matrix-instruction">左右滑动可查看各方案。</p>
      )}
      <div
        className="matrix-scroll"
        tabIndex="0"
        aria-label="横向查看各方案总价和预算"
      >
        <table className="decision-table plan-matrix">
          <thead>
            <tr>
              <th scope="col">同行人总费用</th>
              {groups.map((g) => (
                <th
                  key={groupTitle(g)}
                  scope="col"
                  className={g.indices.includes(chosen) ? "picked" : ""}
                >
                  <button
                    className={
                      "result-ticket " +
                      (g.indices.includes(chosen) ? "selected" : "")
                    }
                    aria-pressed={g.indices.includes(chosen)}
                    onClick={() => select(g.indices[0])}
                  >
                    <b>{groupTitle(g)}</b>
                    <strong>{money(g.result.total)}</strong>
                    <span>
                      {g.indices.includes(recommended)
                        ? "本次推荐"
                        : g.result.total === minimum
                          ? "最低成本"
                          : g.result.total > budget
                            ? "超出预算"
                            : "预算内可选"}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, get]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {groups.map((g) => (
                  <td
                    key={groupTitle(g)}
                    className={
                      name === "与总预算相比" && g.result.total > budget
                        ? "over"
                        : ""
                    }
                  >
                    {get(g.result, metrics(plan, g.result))}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">购票清单</th>
              {groups.map((g) => (
                <td key={groupTitle(g)}>
                  <button
                    className="table-action"
                    aria-label={"采用" + groupTitle(g) + "，生成购票清单"}
                    onClick={() => adopt(g.indices[0])}
                  >
                    采用此方案
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {groups.some((g) => g.indices.length > 1) && (
        <p className="decision-note">购买组合、总价和权益相同的方案已合并。</p>
      )}
      {!!wishes.length && (
        <p className="decision-note">
          有一位同行人获得优速通即计入该项目，具体人数见下表。
        </p>
      )}
    </section>
  );
}
export function RideMatrix({ plan, groups }) {
  const n = countGuests(plan),
    entries = wishEntries(plan);
  if (!entries.length) return null;
  return (
    <section className="decision-section">
      <h2>心愿项目的优速通权益</h2>
      {groups.length > 1 && (
        <p className="matrix-instruction">
          左右滑动查看各方案，项目名称固定在左侧。
        </p>
      )}
      <div
        className="matrix-scroll"
        tabIndex="0"
        aria-label="横向查看各项目的优速通人数"
      >
        <table className="decision-table ride-matrix">
          <thead>
            <tr>
              <th scope="col">项目与优先级</th>
              {groups.map((g) => (
                <th key={groupTitle(g)} scope="col">
                  {groupTitle(g)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map(([id, priority]) => (
              <tr key={id}>
                <th scope="row">
                  {rideName(id)}
                  <small>{priority === 2 ? "非玩不可" : "有时间就玩"}</small>
                </th>
                {groups.map((g) => {
                  const v = g.result.coverage[id] || 0;
                  const Icon = !v ? Circle : v === n ? Check : CircleDot;
                  return (
                    <td key={groupTitle(g)}>
                      <span
                        className={
                          "right-count " +
                          (!v ? "none" : v === n ? "all" : "partial")
                        }
                      >
                        <Icon size={15} />
                        {v}/{n} 人
                      </span>
                      <small>
                        {v === n
                          ? "全员优速通"
                          : v
                            ? "部分同行人"
                            : "未购优速通"}
                      </small>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="decision-note">
        未购买优速通不代表不能游玩，实际体验取决于项目开放情况、游玩限制及现场安排。
      </p>
    </section>
  );
}
export function UpgradeAnalysis({ plan, groups }) {
  const n = countGuests(plan);
  return (
    <section className="decision-section upgrades">
      <h2>多花的钱换来什么？</h2>
      {groups.length === 1 ? (
        <p>当前报价只算出一种不同的购买组合。增加预算也没有新增的心愿权益。</p>
      ) : (
        groups.slice(1).map((to, i) => {
          const from = groups[i],
            d = compareRights(plan, from.result, to.result);
          const gained = d.changes.filter((x) => x.gained.length),
            lost = d.changes.filter((x) => x.lost.length);
          const gainCount = gained.reduce((a, x) => a + x.gained.length, 0),
            lossCount = lost.reduce((a, x) => a + x.lost.length, 0);
          return (
            <article key={groupTitle(to)}>
              <div className="delta-head">
                <h3>
                  {modes[from.indices.at(-1)]} → {modes[to.indices[0]]}
                </h3>
                <b>
                  {d.extra === 0
                    ? "同价"
                    : (d.extra > 0 ? "+" : "−") +
                      money(Math.abs(d.extra) / n) +
                      " / 人"}
                </b>
              </div>
              <p>
                {d.extra === 0
                  ? "同行人总费用相同。"
                  : "同行人合计" +
                    (d.extra > 0 ? "多付 " : "少付 ") +
                    money(Math.abs(d.extra)) +
                    "。"}
                {gainCount
                  ? "新增 " +
                    gainCount +
                    " 份心愿权益，涉及 " +
                    gained.length +
                    " 个项目，其中 " +
                    gained.filter((x) => x.priority === 2).length +
                    " 个非玩不可。"
                  : "没有新增的相关心愿权益。"}
                {lossCount > 0 ? "同时移除 " + lossCount + " 份原有权益。" : ""}
                {gainCount > 0 && lossCount === gainCount
                  ? "全队心愿权益总份数持平。"
                  : ""}
              </p>
              {d.changes.length > 0 && (
                <details>
                  <summary>查看具体项目与使用人</summary>
                  <ul>
                    {d.changes.map((c) => (
                      <li key={c.id}>
                        <b>{rideName(c.id)}</b> ·{" "}
                        {c.priority === 2 ? "非玩不可" : "有时间就玩"} ·{" "}
                        {c.from}/{n} → {c.to}/{n} 人
                        {c.gained.length > 0 && (
                          <small>新增给{c.gained.join("、")}</small>
                        )}
                        {c.lost.length > 0 && (
                          <small>移除{c.lost.join("、")}的权益</small>
                        )}
                        {c.moved.map((x) => (
                          <small key={x.guest}>
                            {x.guest}的适用日从 {x.from.join("、")} 调整为{" "}
                            {x.to.join("、")}
                          </small>
                        ))}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}
