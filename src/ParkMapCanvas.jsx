import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Compass, Maximize, Minus, Plus, Layers2 } from "lucide-react";
import { drawGeography, drawPlaces } from "./mapDrawing.js";
import { mappedPosition } from "./mapTrip.js";
import { mapPlaces, zonePlaces } from "./mapPlaces.js";
import { mapExperiences } from "./mapExperiences.js";

export default function ParkMapCanvas({
  geo,
  items,
  wishes,
  rights,
  selected,
  zone,
  view,
  onRide,
  onZone,
  onCluster,
  onFacility,
}) {
  const surface = useRef(null),
    live = useRef(null),
    latest = useRef(null);
  const [services, setServices] = useState(false),
    [art, setArt] = useState(true),
    [layers, setLayers] = useState(false);
  const [scale, setScale] = useState({ zoom: 17, min: 15, max: 21 });
  latest.current = {
    items,
    wishes,
    rights,
    selected,
    zone,
    showArt: art,
    services,
    onRide,
    onZone,
    onCluster,
    onFacility,
  };
  useEffect(() => {
    if (!geo || !surface.current) return;
    const map = L.map(surface.current, {
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.05,
      zoomDelta: 0.75,
      minZoom: 12,
      maxZoom: 21.5,
      zoomAnimation: false,
      markerZoomAnimation: false,
      scrollWheelZoom: true,
      touchZoom: true,
      dragging: true,
      keyboard: true,
      preferCanvas: false,
      maxBoundsViscosity: 0.75,
    });
    const bounds = L.latLngBounds([]);
    for (const p of Object.values(zonePlaces))
      if (p.position) bounds.extend(p.position);
    for (const p of Object.values(mapPlaces)) {
      const pos = mappedPosition(p);
      if (pos) bounds.extend(pos);
    }
    for (const f of geo.features) {
      if (f.properties.kind === "gate" && f.geometry.type === "Point")
        bounds.extend([f.geometry.coordinates[1], f.geometry.coordinates[0]]);
      if (f.properties.kind === "boundary")
        bounds.extend(L.geoJSON(f).getBounds());
    }
    if (!bounds.isValid()) {
      map.remove();
      return;
    }
    for (const [name, z] of [
      ["mapGround", 350],
      ["mapLeaders", 390],
      ["mapZones", 410],
      ["mapFacilities", 425],
      ["mapPins", 440],
    ]) {
      const pane = map.createPane(name);
      pane.style.zIndex = String(z);
      if (z < 400) pane.style.pointerEvents = "none";
    }
    let overviewZoom = 16,
      atOverview = true,
      auto = false;
    function full() {
      auto = true;
      map.setMinZoom(12);
      map.fitBounds(bounds, { padding: [18, 19], animate: false });
      overviewZoom = map.getZoom();
      map.setMinZoom(overviewZoom - 0.9);
      map.setMaxBounds(bounds.pad(1.15));
      atOverview = true;
      auto = false;
      redraw();
    }
    let group;
    function redraw() {
      if (!group) return;
      drawPlaces(map, {
        ...latest.current,
        group,
        places: mapPlaces,
        zones: zonePlaces,
        overviewZoom,
        geography: geo,
      });
      setScale({
        zoom: map.getZoom(),
        min: map.getMinZoom(),
        max: map.getMaxZoom(),
      });
    }
    full();
    const clearGround = drawGeography(map, geo, mapExperiences);
    group = L.layerGroup().addTo(map);
    redraw();
    const markUser = () => {
      if (!auto) atOverview = false;
    };
    map.on("moveend zoomend", redraw);
    map.on("dragstart zoomstart", markUser);
    const focusZone = (name) => {
      const positions = mapExperiences
        .filter((r) => r.zone === name)
        .map((r) => mappedPosition(mapPlaces[r.id]))
        .filter(Boolean);
      if (zonePlaces[name]?.position) positions.push(zonePlaces[name].position);
      if (!positions.length) return;
      atOverview = false;
      map.fitBounds(L.latLngBounds(positions), {
        padding: [43, 44],
        maxZoom: overviewZoom + 1.65,
        animate: false,
      });
    };
    const run = (v) => {
      if (!v || v.kind === "all") {
        full();
        return;
      }
      if (v.kind === "zone") {
        focusZone(v.value);
        return;
      }
      const ride = mapExperiences.find((r) => r.id === v.value),
        pos = mappedPosition(mapPlaces[v.value]);
      if (pos) {
        atOverview = false;
        map.setView(
          pos,
          Math.min(
            map.getMaxZoom(),
            Math.max(map.getZoom(), overviewZoom + 1.65),
          ),
          { animate: false },
        );
      } else if (ride) focusZone(ride.zone);
    };
    live.current = { map, redraw, run };
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const fullView = atOverview;
        map.invalidateSize({ animate: false, pan: false });
        if (fullView) full();
        else redraw();
      });
    });
    observer.observe(surface.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      map.off("moveend zoomend", redraw);
      clearGround();
      map.remove();
      live.current = null;
    };
  }, [geo]);
  useEffect(() => {
    live.current?.redraw();
  }, [geo, items, wishes, rights, selected, zone, art, services]);
  useEffect(() => {
    live.current?.run(view);
  }, [geo, view]);
  return (
    <div className="park-canvas-wrap">
      <div
        ref={surface}
        className="park-canvas"
        data-map-ready={!!geo}
        aria-label="北京环球影城交互地图，可拖动或缩放"
      />
      <div className="map-compass" aria-label="北向上">
        <b>N</b>
        <img src={import.meta.env.BASE_URL + "map/art/compass.svg"} alt="" />
      </div>
      <div className="map-tools">
        <button
          aria-label="放大地图"
          disabled={scale.zoom >= scale.max - 0.02}
          onClick={() => live.current?.map.zoomIn()}
        >
          <Plus />
        </button>
        <button
          aria-label="缩小地图"
          disabled={scale.zoom <= scale.min + 0.02}
          onClick={() => live.current?.map.zoomOut()}
        >
          <Minus />
        </button>
      </div>
      <div className="map-mapactions">
        <button onClick={() => onZone("")}>
          <Maximize size={16} />
          全园视图
        </button>
        <button aria-expanded={layers} onClick={() => setLayers((v) => !v)}>
          <Layers2 size={16} />
          图层
        </button>
        {layers && (
          <div className="map-layer-choices">
            <label>
              <input
                type="checkbox"
                checked={art}
                onChange={(e) => setArt(e.target.checked)}
              />
              景区插画和名称
            </label>
            <label>
              <input
                type="checkbox"
                checked={services}
                onChange={(e) => setServices(e.target.checked)}
              />
              公共服务设施
            </label>
          </div>
        )}
      </div>
      <div className="map-attribution">
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap 贡献者 · ODbL
        </a>
        {" · "}
        <a
          href="https://coasterpedia.net/wiki/Loop-Dee-Doop-Dee"
          target="_blank"
          rel="noreferrer"
        >
          萌转点位 © Coasterpedia
        </a>
      </div>
    </div>
  );
}
