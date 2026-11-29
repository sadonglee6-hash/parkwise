import React from "react";
import { ArrowLeft, ExternalLink, MapPin, Star, Zap } from "lucide-react";
import { AttractionCover } from "./WishAtlas.jsx";
import { officialGuide, categoryName } from "./mapExperiences.js";
import { venueLabels } from "./interests.js";
import {
  precisionOf,
  precisionText,
  priorityLabel,
  progressLabel,
} from "./mapTrip.js";
export function MapDetail({
  ride,
  place,
  priority,
  rights,
  total,
  date,
  person,
  record,
  editable,
  onActivate,
  onWish,
  onBack,
  onRecord,
}) {
  const precision = place ? precisionOf(place) : "area",
    source = place?.entrance?.sourceUrl || place?.sourceUrl;
  const statusRows = Object.entries(progressLabel).filter(
    ([k]) => rights?.[k]?.length,
  );
  return (
    <article className="map-detail" aria-label={ride.name + "详情"}>
      <button className="map-back" onClick={onBack}>
        <ArrowLeft size={15} />
        返回项目列表
      </button>
      <AttractionCover key={ride.id} ride={ride} />
      <h2>{ride.name}</h2>
      <p className="map-ride-tags">
        {[
          categoryName[ride.officialCategory],
          ride.type,
          venueLabels[ride.venue],
          ride.zone,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p>{ride.description}</p>
      <div className="map-detail-line">
        <h3>
          <MapPin size={15} />
          {precisionText[precision]}
        </h3>
        <p>
          {place?.entrance?.note ||
            place?.note ||
            "园方已列明所属景区，地图聚焦该景区。此项目的单独场地和游客入口仍待核实。"}
        </p>
        {ride.officialMapUrl && (
          <p>
            <a href={ride.officialMapUrl} target="_blank" rel="noreferrer">
              {new URL(ride.officialMapUrl).searchParams.has("nid")
                ? "在园方地图查看此项目"
                : "查看园方演出地图"}{" "}
              ↗
            </a>
          </p>
        )}
        {source && (
          <a href={source} target="_blank" rel="noreferrer">
            查看位置依据 <ExternalLink size={12} />
          </a>
        )}
      </div>
      <div className="map-detail-line">
        <h3>
          <Star size={15} />
          心愿优先级
        </h3>
        {editable ? (
          <div className="map-wish-buttons">
            {[
              [2, "非玩不可"],
              [1, "有时间就玩"],
              [0, "不感兴趣"],
              [null, "尚未决定"],
            ].map(([id, l]) => (
              <button
                key={l}
                aria-pressed={id === (priority ?? null)}
                onClick={() => onWish(id)}
              >
                {l}
              </button>
            ))}
          </div>
        ) : (
          <>
            <p>此清单保存的心愿 · {priorityLabel(priority)}</p>
            <button className="map-action-link" onClick={onActivate}>
              切换到此行程并编辑心愿
            </button>
          </>
        )}
      </div>
      <div className="map-detail-line">
        <h3>
          <Zap size={15} />
          优速通权益
        </h3>
        {ride.guideOnly ? (
          <p>
            此项作为游览心愿保存。当前优速通试算使用购票图鉴里的项目，有关此体验的权益请核对实际商品。
          </p>
        ) : record ? (
          <>
            <p>
              {date} · {person ? person : "全体同行人"} · 共 {total} 人
              {record.demo ? " · 演示清单" : ""}
            </p>
            {statusRows.length ? (
              <ul>
                {statusRows.map(([k, l]) => (
                  <li key={k}>
                    <b>
                      {l} {rights[k].length}/{total} 人
                    </b>
                    <small>{rights[k].join("、")}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p>这份清单在所选日期及游客范围内没有对应的优速通记录。</p>
            )}
            <button className="map-action-link" onClick={onRecord}>
              查看购买清单
            </button>
          </>
        ) : (
          <p>可在购票结果中采用方案，或选择一份已采用的清单查看人数和日期。</p>
        )}
      </div>
      <div className="map-detail-line">
        <h3>{ride.officialCategory === "show" ? "演出与入场" : "游玩信息"}</h3>
        {ride.height && <p>{ride.height}</p>}
        {ride.officialCategory === "show" && (
          <p>
            {ride.scheduleNote ||
              "演出安排随日期变化，可在园方 App 或小程序查看当天场次。"}
          </p>
        )}
        <div className="map-sources-inline">
          <a href={ride.source} target="_blank" rel="noreferrer">
            {ride.source.includes("/themelands/")
              ? "官方景区资料 ↗"
              : "官方项目资料 ↗"}
          </a>
          {ride.safetySource && (
            <a href={ride.safetySource} target="_blank" rel="noreferrer">
              官方安全说明 ↗
            </a>
          )}
          {ride.officialCategory === "show" && (
            <a href={officialGuide.app} target="_blank" rel="noreferrer">
              园方 App 与小程序 ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
