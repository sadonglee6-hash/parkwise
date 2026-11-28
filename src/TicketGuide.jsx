import React from "react";
import { Ticket, Zap, Layers2, CalendarDays, ArrowRight } from "lucide-react";
export default function TicketGuide({ onNext }) {
  return (
    <section className="panel ticket-guide">
      <div className="section-head">
        <h2>30 秒看懂环球票务</h2>
        <button className="btn plain" onClick={onNext}>
          跳过介绍 <ArrowRight size={15} />
        </button>
      </div>
      <div className="guide-grid">
        {[
          [Ticket, "普通门票", "在有效日期入园，按现场开放情况排队体验项目。"],
          [Zap, "优速通", "指定项目的优先通行权益，单买时还需要门票。"],
          [Layers2, "门票＋优速通套餐", "一份商品包含入园和部分优先通行权益。"],
          [
            CalendarDays,
            "年卡",
            "按卡种的可约日期和预约要求，在有效期内多次入园。",
          ],
        ].map(([Icon, t, s]) => (
          <article key={t}>
            <span className="route-ico">
              <Icon size={22} />
            </span>
            <h3>{t}</h3>
            <p>{s}</p>
          </article>
        ))}
      </div>
      <p className="notice">
        <Ticket size={18} />
        没有购买优速通，并不代表不能玩对应项目，通常仍可以通过普通排队通道体验。
      </p>
      <div className="form-actions">
        <a
          className="textlink"
          href="https://www.universalbeijingresort.com/zh_CN/contact/faq"
          target="_blank"
          rel="noreferrer"
        >
          官方票务问答 ↗
        </a>
        <button className="btn primary" onClick={onNext}>
          填写出行计划 <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
