import React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ScanLine,
  MapPin,
  Ticket,
  Compass,
  Bookmark,
  SlidersHorizontal,
  CalendarDays,
} from "lucide-react";
import { LinkBtn } from "./ui.jsx";
const tools = [
  {
    route: "annual",
    name: "年卡回本计算",
    text: "一年去几次，买年卡才值得？",
    action: "测算回本点",
    art: "annual",
  },
  {
    route: "compare",
    name: "多渠道套餐比价",
    text: "把不同渠道的价格与权益放在一起看。",
    action: "比较报价",
    art: "compare",
  },
  {
    route: "scan",
    name: "截图识票",
    text: "上传商品截图，自动提取票价与权益。",
    action: "识别截图",
    art: "scan",
  },
];
export default function Home({ savedCount, openSaved }) {
  return (
    <main className="container home">
      <section className="hero">
        <div className="hero-art" />
        <div className="hero-content">
          <span className="destination">
            <MapPin size={13} /> 北京环球影城 <i /> BEIJING
          </span>
          <h1>
            怎样买票，才最适合
            <br />
            <em>你的环球之旅？</em>
          </h1>
          <p>
            不用反复翻攻略，也不用自己计算复杂的票务组合。
            <br />
            告诉我们你的出行计划，找到更适合你的购票方案。
          </p>
          <div className="hero-actions">
            <LinkBtn to="smart" className="gold">
              <Ticket size={18} />
              开始智能计算
              <ArrowRight size={16} />
            </LinkBtn>
            <LinkBtn to="scan" className="outline-light">
              <ScanLine size={18} />
              上传购票截图
            </LinkBtn>
          </div>
        </div>
        <div className="ticket-stub" aria-hidden="true">
          <span>PARKWISE</span>
          <i className="barcode" />
          <span>ADMIT ONE</span>
        </div>
      </section>
      <section className="toolbox">
        <div className="section-head">
          <div>
            <span className="small-icon">
              <Compass size={19} />
            </span>
            <h2>购票工具箱</h2>
          </div>
          <span className="section-aside">把预算花在值得的体验上。</span>
        </div>
        <div className="toolgrid">
          {tools.map((x) => (
            <a
              key={x.route}
              className={"toolcard " + x.art}
              href={"#" + x.route}
            >
              <img src={"./art/" + x.art + ".webp"} alt="" />
              <div className="toolcopy">
                <h3>{x.name}</h3>
                <p>{x.text}</p>
                <span>
                  {x.action}
                  <ArrowRight size={15} />
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>
      <section className="process">
        <div className="section-head">
          <div>
            <span className="small-icon">
              <Ticket size={19} />
            </span>
            <h2>一份购票方案，怎样生成？</h2>
          </div>
          <LinkBtn to="smart" className="plain">
            开始规划 <ArrowUpRight size={15} />
          </LinkBtn>
        </div>
        <div className="route-line">
          {[
            [CalendarDays, "出行计划", "日期、同行人和预算"],
            [Compass, "心愿项目", "选出你最想玩的项目"],
            [SlidersHorizontal, "消费偏好", "决定为哪些体验加预算"],
            [Ticket, "购票方案", "查看组合、比价与分享"],
          ].map(([Icon, title, sub], i) => (
            <div key={title} className="route-stop">
              <span className="route-ico">
                <Icon size={20} />
              </span>
              <div>
                <b>{title}</b>
                <small>{sub}</small>
              </div>
              {i < 3 && <i />}
            </div>
          ))}
        </div>
      </section>
      {!!savedCount && (
        <button onClick={openSaved} className="saved-home">
          <Bookmark size={17} />
          查看已保存的 {savedCount} 份方案 <ArrowRight size={16} />
        </button>
      )}
    </main>
  );
}
