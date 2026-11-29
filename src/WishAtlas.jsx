import React, { useState, useRef, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Heart,
  ListFilter,
  Plus,
  ShieldCheck,
  Star,
  X,
  Zap,
  Camera,
  Clapperboard,
  Compass,
  Sparkles,
  Orbit,
  UsersRound,
  ExternalLink,
} from "lucide-react";
import { Modal, SourceLink } from "./ui.jsx";
import {
  atlas,
  interests,
  filters,
  venueLabels,
  recommendations,
  visibleAttractions,
} from "./interests.js";
import { officialMapExtras } from "./officialMapExtras.js";
import { attractionPhotos, localPhoto } from "./attractionPhotos.js";
const icons = [Orbit, Clapperboard, Sparkles, Camera, UsersRound, Compass];
const priorityLabels = ["不感兴趣", "有时间就玩", "非玩不可"];
const zones = [...new Set(atlas.map((r) => r.zone))];
export function AttractionCover({ ride, rec }) {
  const photo = attractionPhotos[ride.id];
  const preferred = localPhoto(ride.id);
  const [failed, setFailed] = useState("");
  const photoShown = Boolean(preferred && failed !== preferred);
  const src = photoShown ? preferred : "./atlas/" + ride.art + ".webp";
  return (
    <>
      <div className={"atlas-cover " + (photoShown ? "real-cover" : "illustrated-cover")}>
        <img
          src={src}
          alt={photoShown ? photo.subject : ride.name + "氛围插画（非实景）"}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => { if (photoShown) setFailed(preferred); }}
        />
        <span className="atlas-zone">{ride.zone}</span>
        <span className="atlas-visual-kind">{photoShown ? photo.kind : "氛围插画"}</span>
        {rec && <small>{rec.tier}</small>}
      </div>
      {photo && (
        <div className="atlas-photo-credit">
          {photoShown ? (
            <span>
              <a href={photo.source} target="_blank" rel="noreferrer">{photo.photographer}</a>
              {" · "}
              <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a>
              {" · 等比缩放展示"}
            </span>
          ) : (
            <span>{preferred && failed === preferred ? "照片未能加载，保留插画" : "氛围插画 · 非实景"}</span>
          )}
          <a className="atlas-photo-link" href={photo.source} target="_blank" rel="noreferrer" aria-label={"查看" + ride.name + "的" + photo.kind + "及署名"}>
            {photo.kind === "景区实景" ? "查看景区实景" : photo.kind === "项目入口实景" ? "查看入口实景" : "查看实景照片"} <ExternalLink size={13} />
          </a>
        </div>
      )}
    </>
  );
}
export default function WishAtlas({ p, update, back, next }) {
  const chosen = p.interests || [],
    priorities = p.priorities || {};
  const [open, setOpen] = useState(!chosen.length),
    [filter, setFilter] = useState(chosen.length ? "recommended" : "all"),
    [zone, setZone] = useState(""),
    [list, setList] = useState(""),
    [replacing, setReplacing] = useState("");
  const heading = useRef(null);
  const recs = useMemo(
    () => recommendations(chosen, p.guests, priorities),
    [chosen, p.guests, priorities],
  );
  const suggested = new Map(recs.map((x) => [x.ride.id, x]));
  const guideWishes = officialMapExtras.filter(ride => p.mapWishes?.[ride.id] > 0);
  const wishes = atlas.filter((r) => priorities[r.id] > 0);
  const visible = visibleAttractions(filter, zone, priorities, recs);
  function scrollList() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }
  function showCatalog(nextFilter) {
    setFilter(nextFilter);
    setZone("");
    setOpen(false);
    scrollList();
  }
  function change(id, value) {
    const result = { ...priorities };
    if (value === undefined) delete result[id];
    else result[id] = value;
    update({ priorities: result, wishSkipped: false });
  }
  function addSuggested() {
    const result = { ...priorities };
    for (const { ride } of recs)
      if (result[ride.id] === undefined) result[ride.id] = 1;
    update({ priorities: result, wishSkipped: false });
  }
  function replaceWith(id) {
    const result = { ...priorities, [id]: priorities[replacing] };
    delete result[replacing];
    update({ priorities: result, wishSkipped: false });
    setReplacing("");
    setList("view");
  }
  function toggleInterest(id) {
    update({
      interests: chosen.includes(id)
        ? chosen.filter((x) => x !== id)
        : [...chosen, id],
    });
  }
  return (
    <section className="wish-atlas">
      <div className="panel discover">
        <div className="discover-head">
          <div>
            <h2>你期待怎样的环球之旅？</h2>
            <p>
              每个人都有不同的游玩方式。找到你感兴趣的体验，ParkWise
              将为你推荐一份可以自由调整的心愿清单。
            </p>
          </div>
          <button
            className="btn plain"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? "收起偏好" : "调整游玩偏好"}
            <ChevronDown size={16} />
          </button>
        </div>
        {open && (
          <>
            <div className="interest-cards" aria-label="游玩偏好，可多选">
              {interests.map((item, i) => {
                const active = chosen.includes(item.id),
                  Icon = icons[i];
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={active}
                    onClick={() => toggleInterest(item.id)}
                    className={active ? "picked" : ""}
                  >
                    <img src={"./atlas/" + item.art + ".webp"} alt="" />
                    <span className="interest-body">
                      <strong>
                        <Icon size={16} />
                        {item.label}
                      </strong>
                      <span>{item.description}</span>
                    </span>
                    <i>{active ? <Check size={14} /> : <Plus size={13} />}</i>
                  </button>
                );
              })}
            </div>
            <div className="discover-actions">
              <button
                className="btn primary"
                onClick={() => showCatalog("recommended")}
                disabled={!chosen.length}
              >
                查看我的推荐 <ArrowRight size={16} />
              </button>
              <button
                className="btn secondary"
                onClick={() => showCatalog("all")}
              >
                我熟悉项目，直接自选
              </button>
            </div>
          </>
        )}
        {!open && chosen.length > 0 && (
          <p className="picked-label">
            已选偏好 ·{" "}
            {interests
              .filter((i) => chosen.includes(i.id))
              .map((i) => i.label)
              .join("、")}
          </p>
        )}
        {p.wishSkipped && wishes.length > 0 && (
          <p className="muted">
            本次已跳过心愿。点「设置消费偏好」可恢复下方保留的选择。
          </p>
        )}
        <button
          className="skip-atlas"
          onClick={() => {
            update({ wishSkipped: true });
            next();
          }}
        >
          暂时跳过心愿选择，只算入园成本 <ArrowRight size={14} />
        </button>
      </div>
      {guideWishes.length > 0 && (
        <section className="panel guide-wishes">
          <h2>地图中的游览心愿</h2>
          <p>
            以下 {guideWishes.length}{" "}
            项已随行程保存。优速通费用按购票图鉴和已确认的报价计算。
          </p>
          <ul>
            {guideWishes.map((ride) => (
              <li key={ride.id}>
                <a href={"#map/place/" + ride.id}>{ride.name}</a>
                <select
                  aria-label={ride.name + "的游览心愿优先级"}
                  value={p.mapWishes[ride.id]}
                  onChange={(event) => {
                    const value = Number(event.target.value),
                      mapWishes = { ...p.mapWishes };
                    if (value === 0) delete mapWishes[ride.id];
                    else mapWishes[ride.id] = value;
                    update({ mapWishes });
                  }}
                >
                  <option value="2">非玩不可</option>
                  <option value="1">有时间就玩</option>
                  <option value="0">移除心愿</option>
                </select>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="atlas-heading">
        <div>
          <h2 tabIndex="-1" ref={heading}>
            {filter === "recommended"
              ? "为你推荐的环球心愿清单"
              : "电影旅行图鉴"}
          </h2>
          <p>
            {filter === "recommended" && chosen.length
              ? "根据「" +
                interests
                  .filter((i) => chosen.includes(i.id))
                  .map((i) => i.label)
                  .join("、") +
                "」匹配。加入后可调整优先级。"
              : "按体验类型或主题景区找项目，尚未决定的可以留空。"}
          </p>
        </div>
        {filter === "recommended" && recs.length > 0 && (
          <button
            className="btn secondary"
            disabled={recs.every((r) => priorities[r.ride.id] !== undefined)}
            onClick={addSuggested}
          >
            <Heart size={15} />
            一键加入推荐
          </button>
        )}
      </div>
      <div className="atlas-controls">
        <div className="atlas-filters" aria-label="体验筛选">
          {filters.map(([id, label]) => (
            <button
              type="button"
              key={id}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="zone-filter">
          <ListFilter size={16} />
          <select
            aria-label="按主题景区筛选"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          >
            <option value="">全部景区</option>
            {zones.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="photo-mode">
        <div>
          <strong>
            <Camera size={16} /> 实景照片图鉴
          </strong>
          <p>
            每个项目均附真实照片来源。已导入的实景照片优先显示；未导入时保留原创插画。项目、入口与景区实景分别标注。
          </p>
        </div>
        <span className="photo-mode-label">实景资料 · 可追溯</span>
      </div>
      {replacing && (
        <p className="notice">
          正在替换「{atlas.find((r) => r.id === replacing)?.name}
          」，请从下方选择另一项。
          <button className="textlink" onClick={() => setReplacing("")}>
            取消替换
          </button>
        </p>
      )}
      {filter === "recommended" &&
        (chosen.includes("family") || p.guests.child > 0) && (
          <p className="notice">
            <ShieldCheck size={17} />
            请先对照同行人的身高与陪同要求，再决定是否加入。
          </p>
        )}
      {visible.length ? (
        <div className="atlas-grid">
          {visible.map((r) => {
            const selection = priorities[r.id],
              rec = suggested.get(r.id);
            return (
              <article
                key={r.id}
                className={"atlas-card " + (selection > 0 ? "in-list" : "")}
              >
                <AttractionCover ride={r} rec={rec} />
                <div className="atlas-copy">
                  <div className="atlas-type">
                    {r.type} <i /> {venueLabels[r.venue]}
                  </div>
                  <h3>{r.name.replace("™", "")}</h3>
                  <p>{r.description}</p>
                  {rec && (
                    <p className="reason">
                      <Star size={14} />
                      <span>{rec.reason}</span>
                    </p>
                  )}
                  <div className="atlas-right">
                    <Zap size={14} />
                    {r.express ? "部分套餐可用优速通" : "优先权益需另核对"}
                  </div>
                  <details className="atlas-limits">
                    <summary>
                      {rec?.checkRestrictions
                        ? "需要确认游玩限制"
                        : "游玩限制与官方资料"}
                    </summary>
                    <p>
                      {r.height}。
                      <SourceLink href={r.safetySource}>
                        官方安全说明
                      </SourceLink>
                    </p>
                    <SourceLink href={r.source}>官方体验说明</SourceLink>
                  </details>
                  <div className="choice-state">
                    {selection === undefined
                      ? "尚未决定"
                      : priorityLabels[selection]}
                    {selection !== undefined && (
                      <button
                        aria-label={"撤回" + r.name + "的选择"}
                        onClick={() => change(r.id, undefined)}
                      >
                        撤回
                      </button>
                    )}
                  </div>
                  <div className="priority-tabs">
                    {[2, 1, 0].map((n) => (
                      <button
                        aria-label={r.name + " " + priorityLabels[n]}
                        aria-pressed={selection === n}
                        key={n}
                        className={selection === n ? "chosen" : ""}
                        onClick={() => change(r.id, n)}
                      >
                        {priorityLabels[n]}
                      </button>
                    ))}
                  </div>
                  {replacing && replacing !== r.id && !(selection > 0) && (
                    <button
                      className="btn secondary"
                      onClick={() => replaceWith(r.id)}
                    >
                      换成这个项目
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="panel empty">
          <h3>
            {filter === "recommended" && !chosen.length
              ? "先选一两种感兴趣的体验"
              : filter === "wishes"
                ? "还没有符合筛选的心愿"
                : "当前筛选没有匹配项目"}
          </h3>
          <button
            className="btn secondary"
            onClick={() => {
              if (filter === "recommended" && !chosen.length) {
                setOpen(true);
                document.querySelector(".discover")?.scrollIntoView();
              } else showCatalog("all");
            }}
          >
            {filter === "recommended" && !chosen.length
              ? "选择游玩偏好"
              : "查看全部项目"}
          </button>
        </div>
      )}
      <div className="wish-dock">
        <button className="dock-back" aria-label="返回出行计划" onClick={back}>
          <ArrowLeft size={18} />
        </button>
        <button className="dock-count" onClick={() => setList("view")}>
          <Heart size={19} />
          <span>
            心愿清单 <b>{wishes.length}</b>
            <small>
              {wishes.filter((r) => priorities[r.id] === 2).length} 项非玩不可 ·
              查看与修改
            </small>
          </span>
        </button>
        <button
          className="btn primary"
          onClick={() => {
            update({ wishSkipped: false });
            next();
          }}
        >
          设置消费偏好 <ArrowRight size={16} />
        </button>
      </div>
      {list && (
        <Modal title="我的心愿清单" onClose={() => setList("")}>
          <p>
            已选择 {wishes.length} 项体验，其中{" "}
            {wishes.filter((r) => priorities[r.id] === 2).length} 项非玩不可。
          </p>
          {wishes.map((r) => (
            <div className="wish-row" key={r.id}>
              <b>{r.name.replace("™", "")}</b>
              <div>
                <select
                  aria-label={r.name + "的心愿优先级"}
                  value={priorities[r.id]}
                  onChange={(e) => change(r.id, +e.target.value)}
                >
                  <option value="2">非玩不可</option>
                  <option value="1">有时间就玩</option>
                </select>
                <button
                  onClick={() => {
                    setReplacing(r.id);
                    setList("");
                    showCatalog("all");
                  }}
                >
                  替换
                </button>
                <button
                  aria-label={"移除" + r.name}
                  onClick={() => change(r.id, undefined)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
          <div className="form-actions">
            <button
              className="btn plain"
              disabled={!wishes.length}
              onClick={() => {
                if (list !== "clear") {
                  setList("clear");
                  return;
                }
                update({
                  priorities: Object.fromEntries(
                    Object.entries(priorities).filter(([, v]) => v === 0),
                  ),
                  wishSkipped: false,
                });
                setList("view");
              }}
            >
              {list === "clear" ? "确认清空已加入的心愿" : "清空心愿"}
            </button>
            <button className="btn primary" onClick={() => setList("")}>
              完成
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
