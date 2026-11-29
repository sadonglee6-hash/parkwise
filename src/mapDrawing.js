import L from "leaflet";
import { mapPlaces } from "./mapPlaces.js";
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
    color: "#8da47f",
    weight: 0.75,
    fillColor: "url(#pw-map-grove)",
    fillOpacity: 1,
  },
  water: {
    color: "#5f9299",
    weight: 1.1,
    fillColor: "url(#pw-map-water)",
    fillOpacity: 1,
  },
  building: {
    color: "#a89778",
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
    '<pattern id="pw-map-grove" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#c0cba9"/><path d="m1 9 2-3 2 3m4-6 1-2 2 2" fill="none" stroke="#90a67b" stroke-width=".7"/><circle cx="10" cy="11" r="1.1" fill="#afbf96"/></pattern><pattern id="pw-map-water" width="23" height="12" patternUnits="userSpaceOnUse"><rect width="23" height="12" fill="#90bdbe"/><path d="M1 3q4 1.2 8 0m3 6q4-1 8 0" stroke="#cbe0d5" stroke-width=".8" fill="none"/></pattern><pattern id="pw-map-roof" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#e3d6bb"/><path d="m0 5 5-5" stroke="#cbbb9e" stroke-width=".5"/></pattern>';
  svg.insertBefore(defs, svg.firstChild);
}
export function drawGeography(map, geo, experiences = []) {
  // Only tint a venue when its real footprint matches the mapped source object.
  const venueThemes = new Map();
  for (const ride of experiences) {
    const place = mapPlaces[ride.id];
    const source = place?.sourceUrl?.match(
      /openstreetmap\.org\/(way\/\d+)\/?$/,
    )?.[1];
    if (source && mappedPosition(place) && themes[ride.zone])
      venueThemes.set(source, themes[ride.zone]);
  }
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
      ({ properties }) => {
        if (kind === "vegetation" && properties.vegetationType === "grass")
          return {
            ...styles.vegetation,
            fillColor: "#d4d9b5",
            color: "#bdc49e",
          };
        const theme = kind === "building" && venueThemes.get(properties.osm);
        return theme
          ? {
              ...styles.building,
              color: theme.color,
              fillColor: theme.wash,
              weight: 1.5,
            }
          : styles[kind];
      },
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
  // Try nearby integer offsets as well as the natural position above the
  // anchor. Long land names can otherwise cover adjacent rides on a phone.
  const options = [[0, -7]];
  const reachX = Math.min(width, 95),
    reachY = Math.max(75, height * 2);
  for (let dy = -reachY; dy <= reachY + height; dy += 13) {
    for (let dx = -reachX; dx <= reachX; dx += 13) options.push([dx, dy]);
  }
  let best,
    score = Infinity;
  for (const [dx, dy] of options) {
    const box = insideBox(p.add([dx, dy]), width, height);
    // Always keep the land's dotted anchor outside the plaque.
    if (
      p.x > box.l - 3 &&
      p.x < box.r + 3 &&
      p.y > box.t - 3 &&
      p.y < box.b + 3
    )
      continue;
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
// Place names are part of the marker button. Reserve space for points, controls
// and previously placed text, so labels stay clickable and retain their anchor.
function placeNames(map, group, marker, names, p, reserved, size) {
  const label = el("span", "map-place-name");
  label.setAttribute("aria-hidden", "true");
  for (const name of names) label.append(el("span", "", name));
  const markerNode = marker.getElement();
  markerNode.append(label);
  const width = label.offsetWidth,
    height = label.offsetHeight,
    anchor = marker.options.icon.options.iconAnchor,
    near = anchor[0] + 7;
  const candidates = [];
  for (const gap of [near, near + 13, near + (size.x < 520 ? 20 : 32)]) {
    candidates.push(
      [gap, -height / 2],
      [-width - gap, -height / 2],
      [-width / 2, -gap - height],
      [-width / 2, gap],
      [gap, -gap - height],
      [-width - gap, -gap - height],
      [gap, gap],
      [-width - gap, gap],
    );
  }
  for (const [left, top] of candidates) {
    const box = {
      l: p.x + left - 2,
      t: p.y + top - 2,
      r: p.x + left + width + 2,
      b: p.y + top + height + 2,
    };
    if (
      outside(box, size.x, size.y) ||
      reserved.some((other) => overlap(other, box) > 0)
    )
      continue;
    label.style.left = anchor[0] + left + "px";
    label.style.top = anchor[1] + top + "px";
    reserved.push(box);
    const edge = L.point(
      Math.max(box.l, Math.min(p.x, box.r)),
      Math.max(box.t, Math.min(p.y, box.b)),
    );
    L.polyline([marker.getLatLng(), map.containerPointToLatLng(edge)], {
      pane: "mapLeaders",
      interactive: false,
      color: "#676d54",
      opacity: 0.7,
      weight: 1,
    }).addTo(group);
    return true;
  }
  label.remove();
  return false;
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
  const taken = groups.map((g) => insideBox(g.xy.add([0, 16]), 34, 32)),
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
  const gateLabels = [];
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
    if (isGate)
      gateLabels.push({ marker: m, xy: map.latLngToContainerPoint(pos) });
  }
  const existing = [...taken, ...reserved];
  for (const gate of gateLabels)
    placeNames(
      map,
      group,
      gate.marker,
      ["主入口区域"],
      gate.xy,
      existing,
      size,
    );
  const labels = [];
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
    if (relative >= -0.1 || chosen || items.length <= 3)
      labels.push({
        marker: m,
        names:
          rs.length > 2
            ? [clean(r.name) + " 等 " + rs.length + " 项"]
            : rs.map((ride) => clean(ride.name)),
        xy: g.xy,
        land: r.zone,
        chosen,
        priority: pri,
        hasPass: states.length > 0,
      });
  }
  // Give personal choices first pick of the available space. On a phone,
  // dense names progressively appear as the map is enlarged or land-filtered.
  labels.sort(
    (a, b) =>
      Number(b.chosen) - Number(a.chosen) ||
      b.priority - a.priority ||
      Number(b.hasPass) - Number(a.hasPass),
  );
  const writeName = (entry) =>
    placeNames(map, group, entry.marker, entry.names, entry.xy, existing, size);
  // Small screens need room for a few actual attractions before laying out
  // the decorative land plaques. Prefer one readable project per land.
  const placed = new Set(),
    lands = new Set();
  if (size.x < 520) {
    for (const entry of labels) {
      if (lands.has(entry.land) || !writeName(entry)) continue;
      lands.add(entry.land);
      placed.add(entry);
      if (lands.size === 3) break;
    }
  }
  for (const [name, theme] of Object.entries(themes)) {
    const pos = zones[name]?.position;
    if (!showArt || !pos || (zone && zone !== name)) continue;
    const p = map.latLngToContainerPoint(pos);
    if (p.x < -90 || p.x > size.x + 90 || p.y < -90 || p.y > size.y + 90)
      continue;
    const illustrated = showArt && relative < 1.3,
      compact = size.x < 520;
    const width =
      (compact && illustrated
        ? Math.min(name.length, 5) * 11
        : name.length * (compact ? 11 : 13)) +
      (illustrated ? (compact ? 36 : 50) : 13);
    const height = illustrated ? (compact ? 30 : 39) : 22;
    const { dx, dy, box } = zoneOffset(p, width, height, existing, size);
    existing.push(box);
    // A land plaque can move. Its dotted leader always meets the verified
    // reference point, never the location at which we typeset the plaque.
    const edge = L.point(
      Math.max(box.l, Math.min(p.x, box.r)),
      Math.max(box.t, Math.min(p.y, box.b)),
    );
    if (edge.distanceTo(p) > 3) {
      L.polyline([pos, map.containerPointToLatLng(edge)], {
        pane: "mapLeaders",
        interactive: false,
        color: theme.color,
        weight: 1.35,
        opacity: 0.85,
        dashArray: "2 3",
      }).addTo(group);
      L.circleMarker(pos, {
        pane: "mapLeaders",
        radius: 2.5,
        color: "#fff8e7",
        weight: 1,
        fillColor: theme.color,
        fillOpacity: 1,
        interactive: false,
      }).addTo(group);
    }
    const wrap = el(
      "span",
      "zone-print" +
        (illustrated ? "" : " small") +
        (compact ? " compact" : ""),
    );
    wrap.style.setProperty("--zone-color", theme.color);
    if (illustrated) {
      const img = el("img");
      img.src = artUrl(theme.art);
      img.alt = "";
      img.draggable = false;
      wrap.append(img);
    }
    const title = el("span", "zone-name");
    const split =
      compact &&
      illustrated &&
      name.match(/^(哈利·波特|侏罗纪世界|变形金刚|功夫熊猫)(.+)$/);
    if (split) title.append(el("span", "", split[1]), el("span", "", split[2]));
    else title.textContent = name;
    wrap.append(title);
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
  for (const entry of labels) if (!placed.has(entry)) writeName(entry);
}
