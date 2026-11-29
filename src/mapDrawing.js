import L from "leaflet";
import {
  themes,
  priorityLabel,
  progressLabel,
  precisionOf,
  precisionText,
  mappedPosition,
} from "./mapTrip.js";

const svgNS = "http://www.w3.org/2000/svg";
const artUrl = (name) => import.meta.env.BASE_URL + "map/art/" + name + ".svg";
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
};
const clean = (name) => name.replaceAll("™", "");
export const glyphs = {
  star: '<path d="m12 2 2.8 6 6.6.8-4.8 4.6 1.3 6.6-5.9-3.2-5.9 3.2 1.3-6.6L2.6 8.8l6.6-.8Z"/>',
  bolt: '<path d="M14 1 4 14h7l-1 9 10-14h-7Z"/>',
  paid: '<path d="m11 1-8 12h6l-1 7 5-7h-2l3-6h-4Z"/><path fill="none" stroke="currentColor" stroke-width="3.4" d="m13 17 3 3 6-7"/>',
  gate: '<path fill="none" stroke="currentColor" stroke-width="2" d="M3 21V7h4V4h10v3h4v14h-4v-7a5 5 0 0 0-10 0v7Z"/>',
  off: '<path fill="none" stroke="currentColor" stroke-width="2.5" d="M5 19 19 5"/>',
};
function glyph(id) {
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = glyphs[id];
  return svg;
}
function marker(
  map,
  layer,
  latlng,
  element,
  size,
  anchor,
  label,
  callback,
  kind,
  pane = "mapPins",
) {
  const m = L.marker(latlng, {
    pane,
    icon: L.divIcon({
      html: element,
      className: "pw-marker " + kind,
      iconSize: size,
      iconAnchor: anchor,
    }),
    title: label,
    alt: label,
    keyboard: true,
    riseOnHover: true,
  }).addTo(layer);
  m.on("click", callback);
  const node = m.getElement();
  node.setAttribute("aria-label", label);
  node.setAttribute("role", "button");
  return m;
}
const styles = {
  boundary: {
    color: "#a99872",
    weight: 1.2,
    dashArray: "5 5",
    fillColor: "#f1e9d4",
    fillOpacity: 0.55,
  },
  vegetation: {
    color: "#a0ad87",
    weight: 0.75,
    fillColor: "url(#pw-map-grove)",
    fillOpacity: 1,
  },
  water: {
    color: "#82a49b",
    weight: 1.1,
    fillColor: "url(#pw-map-water)",
    fillOpacity: 1,
  },
  building: {
    color: "#a9987f",
    weight: 0.9,
    fillColor: "url(#pw-map-roof)",
    fillOpacity: 0.96,
  },
};
function texture(map) {
  const svg = map.getPane("mapGround").querySelector("svg");
  if (!svg) return;
  const defs = document.createElementNS(svgNS, "defs");
  defs.innerHTML =
    '<pattern id="pw-map-grove" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#cbcfac"/><path d="m1 9 2-3 2 3m4-6 1-2 2 2" fill="none" stroke="#a1ae88" stroke-width=".7"/><circle cx="10" cy="11" r="1.1" fill="#b9c298"/></pattern><pattern id="pw-map-water" width="23" height="12" patternUnits="userSpaceOnUse"><rect width="23" height="12" fill="#a6c8bd"/><path d="M1 3q4 1.2 8 0m3 6q4-1 8 0" stroke="#d1e0cb" stroke-width=".8" fill="none"/></pattern><pattern id="pw-map-roof" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#dfd0b5"/><path d="m0 5 5-5" stroke="#cbbb9e" stroke-width=".5"/></pattern>';
  svg.insertBefore(defs, svg.firstChild);
}
export function drawGeography(map, geo) {
  const renderer = L.svg({ pane: "mapGround", padding: 0.4 }).addTo(map),
    group = L.layerGroup().addTo(map);
  texture(map);
  const path = (features, style) =>
    L.geoJSON(features, {
      renderer,
      interactive: false,
      style,
      pane: "mapGround",
    }).addTo(group);
  const fs = geo.features;
  for (const kind of ["boundary", "vegetation", "water", "building"])
    path(
      fs.filter((f) => f.properties.kind === kind),
      (f) =>
        kind === "vegetation" && f.properties.vegetationType === "grass"
          ? { ...styles.vegetation, fillColor: "#e0dfbe", color: "#c5c69f" }
          : styles[kind],
    );
  const roads = fs.filter((f) => f.properties.kind === "path");
  const plazas = roads.filter((f) => f.geometry.type.includes("Polygon"));
  const lines = roads.filter((f) => f.geometry.type.includes("LineString"));
  path(plazas, () => ({
    color: "#bdab87",
    weight: 0.85,
    fillColor: "#f6e9ca",
    fillOpacity: 1,
  }));
  const outer = path(lines, () => ({
    color: "#b8ab8a",
    weight: 3.7,
    opacity: 0.92,
    lineCap: "round",
  }));
  const inner = path(lines, () => ({
    color: "#fff5db",
    weight: 2.25,
    opacity: 1,
    lineCap: "round",
  }));
  const resize = () => {
    const multiplier = Math.max(
      0.76,
      Math.min(2.7, Math.pow(1.65, map.getZoom() - 17.3)),
    );
    outer.setStyle({ weight: 3.7 * multiplier });
    inner.setStyle({ weight: 2.25 * multiplier });
  };
  resize();
  map.on("zoomend", resize);
  return () => {
    map.off("zoomend", resize);
    group.remove();
    renderer.remove();
  };
}
const dist = (a, b) => a.distanceTo(b);
function cluster(map, items, threshold) {
  const clusters = [];
  for (const item of items) {
    const xy = map.latLngToContainerPoint(item.pos);
    const near = clusters.find((group) => dist(group.xy, xy) < threshold);
    if (near) near.items.push(item);
    else clusters.push({ xy, items: [item] });
  }
  return clusters;
}
function insideBox(anchor, width, height) {
  return {
    l: anchor.x - width / 2,
    t: anchor.y - height,
    r: anchor.x + width / 2,
    b: anchor.y,
  };
}
function overlap(a, b) {
  return (
    Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) *
    Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))
  );
}
function outside(r, w, h) {
  return (
    Math.max(0, 4 - r.l) +
    Math.max(0, r.r - w + 4) +
    Math.max(0, 4 - r.t) +
    Math.max(0, r.b - h + 4)
  );
}
// Only the printed illustration may be displaced. The fine leader ends on its real anchor.
function zoneOffset(p, width, height, taken, size) {
  const options = [
    [0, -7],
    [0, height + 8],
    [-width * 0.55, 0],
    [width * 0.55, 0],
    [-width * 0.55, height * 0.75],
    [width * 0.55, height * 0.75],
    [0, -height * 0.55],
    [0, height * 1.55],
    [-width, 0],
    [width, 0],
  ];
  let best,
    score = Infinity;
  for (const [dx, dy] of options) {
    const box = insideBox(p.add([dx, dy]), width, height);
    const cost =
      taken.reduce((s, r) => s + overlap(box, r), 0) +
      outside(box, size.x, size.y) * Math.max(width, height) * 5 +
      Math.hypot(dx, dy) * 0.32;
    if (cost < score) {
      best = { dx, dy, box };
      score = cost;
    }
  }
  return best;
}
function setMarkerText(m, text, direction = "right") {
  m.bindTooltip(text, {
    permanent: true,
    direction,
    offset: direction === "right" ? [7, 0] : [-7, 0],
    className: "pw-point-name",
    opacity: 1,
    interactive: false,
  });
}
export function drawPlaces(map, opts) {
  const {
    group,
    places,
    zones,
    items,
    wishes,
    rights,
    selected,
    overviewZoom,
    zone,
    showArt,
    services,
    geography,
    onRide,
    onZone,
    onCluster,
    onFacility,
  } = opts;
  group.clearLayers();
  const zoom = map.getZoom(),
    relative = zoom - overviewZoom,
    size = map.getSize();
  const points = items
    .map((r) => ({ ride: r, pos: mappedPosition(places[r.id]) }))
    .filter((x) => x.pos)
    .sort(
      (a, b) => Number(b.ride.id === selected) - Number(a.ride.id === selected),
    );
  const groups = cluster(
    map,
    points,
    relative > 2.5 ? 5 : relative > 0.8 ? 17 : 23,
  );
  const taken = groups.map((g) => insideBox(g.xy.add([0, 11]), 24, 24)),
    reserved = [];
  const container = map.getContainer(),
    frame = container.getBoundingClientRect();
  for (const control of container.parentElement.querySelectorAll(
    ".map-compass, .map-tools, .map-mapactions, .map-attribution",
  )) {
    const r = control.getBoundingClientRect();
    reserved.push({
      l: r.left - frame.left - 3,
      t: r.top - frame.top - 3,
      r: r.right - frame.left + 3,
      b: r.bottom - frame.top + 3,
    });
  }
  const siteSymbols = geography.features.filter(
    (f) =>
      f.geometry.type === "Point" &&
      (f.properties.kind === "gate" ||
        (services && f.properties.kind === "service")),
  );
  for (const f of siteSymbols) {
    const a = f.properties,
      isGate = a.kind === "gate",
      label = a.name || (isGate ? "园区入口区域" : "公共服务设施");
    const icon = el("span", isGate ? "gate-symbol" : "service-symbol");
    if (isGate) icon.append(glyph("gate"));
    else
      icon.textContent =
        {
          toilets: "WC",
          drinking_water: "水",
          information: "i",
          first_aid: "+",
          atm: "¥",
          bureau_de_change: "兑",
          restaurant: "餐",
          fast_food: "餐",
          cafe: "饮",
          lockers: "柜",
          bench: "座",
        }[a.serviceType] || "服";
    const pos = [f.geometry.coordinates[1], f.geometry.coordinates[0]];
    taken.push(insideBox(map.latLngToContainerPoint(pos).add([0, 15]), 30, 30));
    const m = marker(
      map,
      group,
      pos,
      icon,
      [isGate ? 30 : 25, isGate ? 30 : 25],
      [isGate ? 15 : 12, isGate ? 15 : 12],
      label,
      () => onFacility(f),
      "facility-marker",
      "mapFacilities",
    );
    if (isGate && relative > 0.45) setMarkerText(m, "主入口区域");
  }
  for (const [name, theme] of Object.entries(themes)) {
    const pos = zones[name]?.position;
    if (!pos || (zone && zone !== name)) continue;
    const p = map.latLngToContainerPoint(pos);
    if (p.x < -90 || p.x > size.x + 90 || p.y < -90 || p.y > size.y + 90)
      continue;
    const illustrated = showArt && relative < 1.3,
      width = illustrated
        ? size.x < 520
          ? 84
          : 117
        : Math.max(65, name.length * 11 + 12),
      height = illustrated ? (size.x < 520 ? 67 : 85) : 21;
    const { dx, dy, box } = zoneOffset(
      p,
      width,
      height,
      [...taken, ...reserved],
      size,
    );
    reserved.push(box);
    const anchor = map.containerPointToLatLng([p.x + dx, p.y + dy - 4]);
    if (Math.abs(dx) > 3 || dy > 6)
      L.polyline([pos, anchor], {
        pane: "mapLeaders",
        interactive: false,
        color: theme.color,
        weight: 0.85,
        opacity: 0.62,
      }).addTo(group);
    const wrap = el("span", "zone-print" + (illustrated ? "" : " small"));
    wrap.style.setProperty("--zone-color", theme.color);
    if (illustrated) {
      const img = el("img");
      img.src = artUrl(theme.art);
      img.alt = "";
      img.draggable = false;
      wrap.append(img);
    }
    wrap.append(el("span", "zone-name", name));
    marker(
      map,
      group,
      pos,
      wrap,
      [width, height],
      [width / 2 - dx, height - dy],
      name + " · 聚焦景区",
      () => onZone(name),
      "zone-marker",
      "mapZones",
    );
  }
  const existing = groups
    .map((g) => insideBox(g.xy.add([0, 11]), 22, 22))
    .concat(reserved);
  for (const g of groups) {
    const rs = g.items.map((i) => i.ride),
      r = rs[0],
      single = rs.length === 1,
      chosen = rs.some((x) => x.id === selected);
    const pri = Math.max(-1, ...rs.map((x) => wishes[x.id] ?? -1));
    const states = ["purchased", "planned", "abandoned"].filter((k) =>
      rs.some((x) => rights[x.id]?.[k]?.length),
    );
    const icon = el(
      "span",
      "ride-symbol priority-" +
        (pri === 2 ? "must" : pri === 1 ? "wish" : "none") +
        (chosen ? " chosen" : ""),
    );
    if (pri === 2) icon.append(glyph("star"));
    else icon.append(el("i", "pin-core"));
    if (!single) icon.append(el("small", "cluster-count", String(rs.length)));
    if (states.length) {
      const badges = el("span", "pin-rights");
      for (const k of states) {
        const badge = el("i", "pass-" + k);
        badge.append(
          glyph(k === "purchased" ? "paid" : k === "planned" ? "bolt" : "off"),
        );
        badges.append(badge);
      }
      icon.append(badges);
    }
    const label = single
      ? clean(r.name) +
        " · " +
        priorityLabel(wishes[r.id]) +
        " · " +
        precisionText[precisionOf(places[r.id])] +
        (states.length
          ? " · " + states.map((k) => progressLabel[k]).join("、")
          : "")
      : rs.length + " 个邻近项目：" + rs.map((x) => clean(x.name)).join("、");
    const m = marker(
      map,
      group,
      g.items[0].pos,
      icon,
      [26, 26],
      [13, 13],
      label,
      () => (single ? onRide(r.id) : onCluster(rs.map((x) => x.id))),
      "ride-marker",
    );
    m.getElement().dataset.rides = rs.map((x) => x.id).join(" ");
    if (single && (relative > 0.58 || chosen || items.length <= 3)) {
      const width = Math.min(185, clean(r.name).length * 12 + 17),
        p = g.xy;
      for (const side of ["right", "left"]) {
        const box = {
          l: side === "right" ? p.x + 21 : p.x - 21 - width,
          r: side === "right" ? p.x + 21 + width : p.x - 21,
          t: p.y - 11,
          b: p.y + 11,
        };
        if (
          !outside(box, size.x, size.y) &&
          !existing.some((b) => overlap(b, box) > 4)
        ) {
          setMarkerText(m, clean(r.name), side);
          existing.push(box);
          break;
        }
      }
    }
  }
}
