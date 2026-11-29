import React from "react";
import { ArrowLeft, ExternalLink, MapPin, Star, Zap } from "lucide-react";
import { AttractionCover } from "./WishAtlas.jsx";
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
  const precision = precisionOf(place),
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
        {ride.type} · {venueLabels[ride.venue]} · {ride.zone}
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
            "缺少可核实的项目位置，可先查看所属景区。"}
        </p>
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
        {record ? (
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
        <h3>游玩限制</h3>
        <p>{ride.height}</p>
        <div className="map-sources-inline">
          <a href={ride.source} target="_blank" rel="noreferrer">
            官方项目资料 ↗
          </a>
          <a href={ride.safetySource} target="_blank" rel="noreferrer">
            官方安全说明 ↗
          </a>
        </div>
      </div>
    </article>
  );
}
