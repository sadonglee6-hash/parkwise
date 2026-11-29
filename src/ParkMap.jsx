import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  Heart,
  List,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  Ticket,
  Zap,
  Check,
} from "lucide-react";
import ParkMapCanvas from "./ParkMapCanvas.jsx";
import { MapDetail } from "./MapDetails.jsx";
import { mapExperiences, officialGuide } from "./mapExperiences.js";
import { mapPlaces, zonePlaces } from "./mapPlaces.js";
import {
  themes,
  adoptedRecord,
  currentMapRecord,
  sameTrip,
  editMapWish,
  mapRights,
  filterMapRides,
  mappedPosition,
  visibleMapWishes,
} from "./mapTrip.js";
import { tripConfirmed, countGuests } from "./data.js";
import "./park-map.css";

const allFilters = { q: "", zone: "", type: "", onlyWishes: false };
const types = [...new Set(mapExperiences.map((r) => r.type))];
const officialPlayCount = mapExperiences.filter(
  (ride) => ride.officialCategory === "play",
).length;
const base = import.meta.env.BASE_URL;
function readLink() {
  const [, kind, value] = location.hash.slice(1).split("/");
  return { kind, value };
}
function Legend() {
  return (
    <div className="map-legend" aria-label="点位图例">
      <span>
        <Star className="legend-star" size={14} />
        非玩不可
      </span>
      <span>
        <i className="legend-dot" />
        有时间就玩
      </span>
      <span>
        <i className="legend-dot gray" />
        未加入心愿
      </span>
      <span>
        <Zap size={14} className="legend-planned" />
        计划优速通
      </span>
      <span>
        <b className="legend-paid">
          <Zap size={13} />
          <Check size={10} />
        </b>
        已购优速通
      </span>
      <span>
        <DoorOpen size={14} />
        入口区域
      </span>
    </div>
  );
}
export default function ParkMap({
  plan,
  setPlan,
  saved,
  training,
  onActivate,
  onOpenRecord,
}) {
  const [geo, setGeo] = useState(null),
    [error, setError] = useState(false),
    [attempt, retry] = useState(0);
  const [f, setF] = useState(allFilters),
    [selected, setSelected] = useState(""),
    [facility, setFacility] = useState(null),
    [cluster, setCluster] = useState([]);
  const [panel, setPanel] = useState("peek"),
    [filters, setFilters] = useState(false),
    [view, setView] = useState({ kind: "all" });
  const [recordId, setRecordId] = useState("auto"),
    [pickedDay, setDay] = useState(""),
    [pickedGuest, setGuest] = useState("");
  const panelScroll = useRef(null);
  const records = useMemo(() => saved.filter(adoptedRecord), [saved]);
  const record =
    recordId === "auto"
      ? currentMapRecord(records, plan, training)
      : records.find((r) => r.id === recordId);
  const editable =
    !record ||
    (sameTrip(plan, record) && Boolean(record.demo) === Boolean(training));
  const wishPlan = editable ? plan : record?.plan;
  const priorities = useMemo(() => visibleMapWishes(wishPlan), [wishPlan]);
  const itin = record?.itinerary,
    dates = itin?.dates || [],
    date = dates.includes(pickedDay) ? pickedDay : dates[0] || "",
    visitors = itin?.visitors || [],
    visitor = visitors.find((v) => v.id === pickedGuest),
    guestId = visitor?.id || "";
  const rights = useMemo(
    () => mapRights(record, date, guestId),
    [record, date, guestId],
  );
  const items = useMemo(
    () => filterMapRides(mapExperiences, f, priorities),
    [f, priorities],
  );
  const detail = mapExperiences.find((r) => r.id === selected);
  function top() {
    if (panelScroll.current) panelScroll.current.scrollTop = 0;
  }
  function clearDetail() {
    setSelected("");
    setFacility(null);
    setCluster([]);
    top();
  }
  function openRide(id, focus = true) {
    setFacility(null);
    setCluster([]);
    setSelected(id);
    setPanel("open");
    top();
    if (focus) setView({ kind: "ride", value: id });
  }
  function focusZone(name, reset = false) {
    clearDetail();
    setF((old) => (reset ? allFilters : { ...old, zone: name }));
    setView({ kind: name ? "zone" : "all", value: name });
    setPanel("peek");
  }
  function updateFilter(key, value) {
    clearDetail();
    setF((old) => ({ ...old, [key]: value }));
    setPanel("open");
  }
  function changeRecord(value) {
    setRecordId(value);
    setDay("");
    setGuest("");
  }
  useEffect(() => {
    function follow() {
      const { kind, value } = readLink();
      if (kind === "record" && value) {
        changeRecord(value);
        clearDetail();
        setView({ kind: "all" });
      }
      if (kind === "place" && mapExperiences.some((r) => r.id === value)) {
        setF(allFilters);
        openRide(value);
      }
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    fetch(base + "map/geography.geojson", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (data.type !== "FeatureCollection" || !data.features?.length)
          throw Error();
        setGeo(data);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  function activate() {
    onActivate(record);
    setRecordId(record.id);
  }
  const list = cluster.length
    ? items.filter((r) => cluster.includes(r.id))
    : items;
  const title =
    detail?.name ||
    facility?.properties.name ||
    (cluster.length ? "邻近项目" : "项目列表");
  const personal = records.filter((s) => !s.demo),
    samples = records.filter((s) => s.demo);
  const recordOptions = (arr) =>
    arr.map((s) => (
      <option key={s.id} value={s.id}>
        {s.demo ? "演示 · " : ""}
        {s.date} · {s.title} · {s.count} 人 ·{" "}
        {s.created?.slice(11, 16)
          ? new Date(s.created).toLocaleTimeString("zh-CN", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Shanghai",
            })
          : ""}
      </option>
    ));
  return (
    <main className="park-map-page container">
      <a href="#home" className="back">
        <ArrowLeft size={14} />
        工具首页
      </a>
      <div className="map-page-head">
        <div>
          <h1>智慧游园地图</h1>
          <p>
            北京环球影城 · 七大景区 · 收录 {officialPlayCount} 项玩乐和{" "}
            {mapExperiences.length - officialPlayCount} 项演出
          </p>
        </div>
        <div className="map-head-actions">
          <a
            className="map-guide-link"
            href={officialGuide.map}
            target="_blank"
            rel="noreferrer"
          >
            园方全景地图 <ArrowUpRight size={14} />
          </a>
          <a className="map-planner-link" href="#smart">
            智能购票 <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
      <details className="map-trip-options">
        <summary>
          <Ticket size={17} />
          <b>行程与权益</b>
          <span>
            {record
              ? (record.demo ? "演示清单 · " : "") +
                date +
                " · " +
                record.count +
                " 人"
              : tripConfirmed(plan)
                ? plan.date + " · " + countGuests(plan) + " 人 · 当前心愿"
                : "当前心愿 · 未加载购票清单"}
          </span>
          <ChevronDown size={15} />
        </summary>
        <div className="map-trip-fields">
          <label>
            权益清单
            <select
              value={
                records.some((r) => r.id === recordId) ||
                ["auto", "none"].includes(recordId)
                  ? recordId
                  : "none"
              }
              onChange={(e) => changeRecord(e.target.value)}
            >
              <option value="auto">当前行程 · 自动匹配清单</option>
              <option value="none">只看当前规划的心愿</option>
              {personal.length > 0 && (
                <optgroup label="已采用的个人清单">
                  {recordOptions(personal)}
                </optgroup>
              )}
              {samples.length > 0 && (
                <optgroup label="演示清单">{recordOptions(samples)}</optgroup>
              )}
            </select>
          </label>
          {record && (
            <>
              <label>
                权益日期
                <select value={date} onChange={(e) => setDay(e.target.value)}>
                  {dates.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label>
                同行游客
                <select
                  value={guestId}
                  onChange={(e) => setGuest(e.target.value)}
                >
                  <option value="">全部 {visitors.length} 人</option>
                  {visitors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
        {!record && (
          <p>采用购票方案后，地图可按日期和同行人显示已选的优速通权益。</p>
        )}
      </details>
      <div className="map-toolbar">
        <label className="map-search">
          <Search size={17} />
          <input
            type="search"
            aria-label="搜索项目名称"
            placeholder="搜索项目名称"
            value={f.q}
            onChange={(e) => updateFilter("q", e.target.value)}
          />
        </label>
        <button
          className="map-filter-toggle"
          aria-expanded={filters}
          onClick={() => setFilters((v) => !v)}
        >
          <SlidersHorizontal size={16} />
          筛选
        </button>
        <div className={"map-filters " + (filters ? "open" : "")}>
          <label>
            <span>景区</span>
            <select
              aria-label="按主题景区筛选"
              value={f.zone}
              onChange={(e) => focusZone(e.target.value)}
            >
              <option value="">全部景区</option>
              {Object.keys(themes).map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <label>
            <span>体验</span>
            <select
              aria-label="按体验类型筛选"
              value={f.type}
              onChange={(e) => updateFilter("type", e.target.value)}
            >
              <option value="">全部类型</option>
              <optgroup label="园方分类">
                <option value="category-play">全部玩乐</option>
                <option value="category-show">全部演出</option>
              </optgroup>
              <optgroup label="体验细分">
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </optgroup>
            </select>
          </label>
          <button
            className="map-wish-filter"
            aria-pressed={f.onlyWishes}
            onClick={() => updateFilter("onlyWishes", !f.onlyWishes)}
          >
            <Heart size={15} />
            只看心愿
          </button>
        </div>
      </div>
      <div className="map-layout">
        <div className="map-frame">
          {geo ? (
            <ParkMapCanvas
              {...{
                geo,
                items,
                wishes: priorities,
                rights,
                selected,
                zone: f.zone,
                view,
              }}
              onZone={(name) => focusZone(name, !name)}
              onRide={openRide}
              onCluster={(ids) => {
                clearDetail();
                setCluster(ids);
                setPanel("open");
              }}
              onFacility={(feature) => {
                clearDetail();
                setFacility(feature);
                setPanel("open");
              }}
            />
          ) : (
            <div className="map-loading" role="status">
              {error ? (
                <>
                  <p>地理资料加载失败，仍可浏览项目列表。</p>
                  <button
                    className="btn secondary"
                    onClick={() => retry((n) => n + 1)}
                  >
                    重新加载地图
                  </button>
                </>
              ) : (
                <>
                  <Compass size={30} />
                  正在加载园区地理资料…
                </>
              )}
            </div>
          )}
          <Legend />
        </div>
        <aside
          className={"map-panel " + (panel === "open" ? "expanded" : "peek")}
          aria-label="地图项目与详情"
        >
          <button
            className="sheet-handle"
            aria-expanded={panel === "open"}
            onClick={() => setPanel((v) => (v === "open" ? "peek" : "open"))}
          >
            <List size={16} />
            <b>{title}</b>
            <small>
              {detail
                ? "项目详情"
                : facility
                  ? "设施详情"
                  : list.length + " 项"}
            </small>
            {panel === "open" ? (
              <ChevronDown size={17} />
            ) : (
              <ChevronUp size={17} />
            )}
          </button>
          <div className="map-panel-scroll" ref={panelScroll}>
            {detail ? (
              <MapDetail
                {...{
                  ride: detail,
                  place: mapPlaces[detail.id],
                  priority: priorities[detail.id],
                  rights: rights[detail.id],
                  total: guestId ? 1 : visitors.length,
                  date,
                  person: visitor?.label,
                  record,
                  editable,
                }}
                onActivate={activate}
                onWish={(v) =>
                  setPlan((p) => editMapWish(p, detail.id, v, detail.guideOnly))
                }
                onRecord={() => onOpenRecord(record.id)}
                onBack={() => {
                  clearDetail();
                  setPanel("open");
                }}
              />
            ) : facility ? (
              <div className="map-facility">
                <button className="map-back" onClick={clearDetail}>
                  <ArrowLeft size={15} />
                  返回项目列表
                </button>
                <h2>{facility.properties.name || "公共服务设施"}</h2>
                <p>
                  {facility.properties.precision ||
                    facility.properties.note ||
                    "公开地图标注的设施位置，现场以园区标识为准。"}
                </p>
                <div className="map-sources-inline">
                  {facility.properties.officialSource && (
                    <a
                      href={facility.properties.officialSource}
                      target="_blank"
                      rel="noreferrer"
                    >
                      官方入口说明 ↗
                    </a>
                  )}
                  {(facility.properties.sourceUrl ||
                    facility.properties.osm) && (
                    <a
                      href={
                        facility.properties.sourceUrl ||
                        "https://www.openstreetmap.org/" +
                          facility.properties.osm
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      查看地理依据 ↗
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="map-list-head">
                  <h2>
                    {cluster.length ? "邻近的项目" : f.zone || "项目列表"}
                  </h2>
                  <span>{list.length} 项</span>
                </div>
                {f.zone && zonePlaces[f.zone] && (
                  <p className="map-zone-note">
                    {zonePlaces[f.zone].note}{" "}
                    <a
                      href={zonePlaces[f.zone].sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      位置依据 ↗
                    </a>{" "}
                    ·{" "}
                    <a
                      href={zonePlaces[f.zone].officialUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      官方景区资料 ↗
                    </a>
                  </p>
                )}
                {cluster.length > 0 && (
                  <button className="map-back" onClick={clearDetail}>
                    <ArrowLeft size={15} />
                    显示筛选结果
                  </button>
                )}
                <ul className="map-list">
                  {list.map((r) => (
                    <li key={r.id}>
                      <button onClick={() => openRide(r.id)}>
                        <i style={{ background: themes[r.zone]?.color }} />
                        <span>
                          <b>{r.name}</b>
                          <small>
                            {r.zone} · {r.type}
                            {!mappedPosition(mapPlaces[r.id])
                              ? " · 仅定位至景区"
                              : ""}
                          </small>
                        </span>
                        <em>
                          {priorities[r.id] === 2 ? (
                            <Star size={15} className="legend-star" />
                          ) : priorities[r.id] === 1 ? (
                            <i className="legend-dot" />
                          ) : null}
                          {rights[r.id]?.purchased.length ? (
                            <Check size={15} />
                          ) : rights[r.id]?.planned.length ? (
                            <Zap size={14} />
                          ) : null}
                        </em>
                        <ArrowUpRight size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
                {!list.length && (
                  <div className="map-no-results">
                    <p>没有符合这些条件的项目。</p>
                    <button
                      className="btn secondary"
                      onClick={() => focusZone("", true)}
                    >
                      清除筛选
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
      <details className="map-provenance">
        <summary>
          <MapPin size={14} />
          地理来源与标记精度
        </summary>
        <p>
          步道、建筑、水域和服务设施来自
          OpenStreetMap。景区牌签的引线指向景区参考点。仅核实到景区的项目可以从列表打开，地图会聚焦所属景区。公开资料中的设施点、建筑参考点和游客入口使用不同的精度说明。虚线沿用公开地图中的度假区范围。检票边界、项目队列入口及临时开放情况请依现场标识核对。
        </p>
        <a href={officialGuide.show} target="_blank" rel="noreferrer">
          园方演出目录 ↗
        </a>
        <a href={base + "map/SOURCES.md"} target="_blank" rel="noreferrer">
          资料说明与更新日期 ↗
        </a>
        <a
          href={base + "map/geography.geojson"}
          download="ParkWise-OSM.geojson"
        >
          下载地理数据
        </a>
        <a href={base + "map/osm-places.osm.gz"} download>
          下载项目与景区的原始点位
        </a>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap 数据许可 ↗
        </a>
        <a
          href="https://www.universalbeijingresort.com/zh_CN/map?content_type=play&type=list"
          target="_blank"
          rel="noreferrer"
        >
          官方项目地图 ↗
        </a>
      </details>
    </main>
  );
}
