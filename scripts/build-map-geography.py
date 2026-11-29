#!/usr/bin/env python3
"""Build ParkWise's local WGS84 vector basemap from a licensed OSM API extract.

The exact source subset shipped in public/map is sufficient for an offline rebuild.
Only tagged features are drawn. Topology selects footways; no edges are invented.
"""
import argparse
from collections import defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
MAP = ROOT / "public/map"
BBOX = "116.666,39.850,116.692,39.869"
OSM_URL = "https://api.openstreetmap.org/api/0.6/map?bbox=" + BBOX
HOTEL_INFO = "https://www.universalbeijingresort.com/en/hotel/univeral-studios-grand-hotel"
RESORT = "740165118"
GATE_PASSAGE = "1119510098"
HOTEL = "867200072"
# A real, separately mapped forecourt and its walk under the hotel cross the
# edge of the resort feature. Preserve their observed geometry out to CityWalk.
FORECOURT = {"923050366", "1119510097", GATE_PASSAGE}
WALK = {"footway", "pedestrian", "path", "steps"}
WALK_ACCESS = {"yes", "designated", "permissive", "customers", "destination"}
AMENITIES = {
    "toilets": "洗手间",
    "atm": "自动取款机",
    "bureau_de_change": "货币兑换",
    "drinking_water": "饮水处",
    "first_aid": "急救服务",
    "clinic": "医疗服务",
    "luggage_locker": "寄存柜",
}
IDENTITY = ("id", "version", "timestamp")
# Do not distribute editor identities, payment or contact details in the subset.
KEEP_TAGS = {
    "name", "name:zh", "highway", "area", "access", "foot", "barrier",
    "building", "landuse", "natural", "landcover", "leisure", "amenity",
    "tourism", "information", "bridge", "tunnel", "layer", "water",
    "access:conditional", "foot:conditional", "military",
}


def tags(element):
    return {t.get("k"): t.get("v") for t in element.findall("tag")}


def refs(way):
    return [n.attrib["ref"] for n in way.findall("nd")]


def inside(point, ring):
    """Even/odd inclusion. Used for selecting features, not remapping geometry."""
    x, y = point
    result = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        if (ay > y) != (by > y) and x < (bx-ax) * (y-ay) / (by-ay) + ax:
            result = not result
    return result


def representative(ring):
    """Return an interior display point; a building label is never a doorway."""
    ys = sorted({p[1] for p in ring})
    # Scan between vertex latitudes so horizontal edges and vertex tangencies
    # cannot lead to an odd number of intersections. Prefer the widest interval.
    best_width, best = 0, None
    for low, high in zip(ys, ys[1:]):
        y = (low + high) / 2
        cross = sorted(ax + (bx-ax)*(y-ay)/(by-ay)
                       for (ax, ay), (bx, by) in zip(ring, ring[1:])
                       if (ay > y) != (by > y))
        for left, right in zip(cross[::2], cross[1::2]):
            if right - left > best_width:
                best_width, best = right - left, [round((left+right)/2, 7), round(y, 7)]
    if best is None:
        raise ValueError("Degenerate OSM area")
    return best


def restricted(tag):
    # Retain generic signed walking ways only when OSM gives no conflicting
    # restriction. A connected roadway, lift, staff entrance or cycleway is
    # not a visitor walking way. Conditional access isn't modeled here.
    return (any(tag.get(k) and tag[k] not in WALK_ACCESS for k in ("access", "foot"))
            or bool(tag.get("access:conditional") or tag.get("foot:conditional")
                    or tag.get("military")))


def walking_network(ways, nodes):
    eligible = {key: way for key, way in ways.items()
                if tags(way).get("highway") in WALK and not restricted(tags(way))}
    if GATE_PASSAGE not in eligible:
        raise ValueError("Re-verify the mapped public entry passage before rebuilding")
    at_node = defaultdict(set)
    for key, way in eligible.items():
        for ref in refs(way):
            nt = tags(nodes[ref])
            if restricted(nt) or (nt.get("barrier") and nt.get("foot") not in WALK_ACCESS):
                continue
            at_node[ref].add(key)
    visited, queue = {GATE_PASSAGE}, [GATE_PASSAGE]
    while queue:
        key = queue.pop()
        for ref in refs(eligible[key]):
            adjacent = at_node[ref] - visited
            visited.update(adjacent)
            queue.extend(adjacent)
    return visited


def export_source(path, nodes, ways, wanted_nodes, wanted_ways, meta, keep_tags=KEEP_TAGS):
    root = ET.Element("osm", version="0.6", generator="ParkWise OSM subset",
                      attribution="© OpenStreetMap contributors", license="ODbL-1.0",
                      upstream_sha256=meta["upstreamSha256"], retrieved=meta["retrieved"])
    all_nodes = wanted_nodes | {ref for key in wanted_ways for ref in refs(ways[key])}
    for elements, keep, fields in [(nodes, all_nodes, IDENTITY + ("lon", "lat")),
                                    (ways, wanted_ways, IDENTITY)]:
        for key in sorted(keep, key=int):
            source = elements[key]
            elem = ET.SubElement(root, source.tag, {k: source.attrib[k] for k in fields if k in source.attrib})
            if source.tag == "way":
                for ref in refs(source):
                    ET.SubElement(elem, "nd", ref=ref)
            for k, v in sorted(tags(source).items()):
                if k in keep_tags:
                    ET.SubElement(elem, "tag", k=k, v=v)
    content = ET.tostring(root, encoding="utf-8", xml_declaration=True)
    path.write_bytes(gzip.compress(content, mtime=0))


def place_evidence(nodes, ways):
    """Check the actual frontend records, including aliases and supporting OSM points."""
    result = subprocess.run([
        "node", "--input-type=module", "-e",
        "import {mapPlaces,zonePlaces} from './src/mapPlaces.js';"
        "console.log(JSON.stringify([...Object.values(mapPlaces),...Object.values(zonePlaces)]));",
    ], cwd=ROOT, capture_output=True, text=True, check=True)
    wanted = {"node": set(), "way": set()}
    for place in json.loads(result.stdout):
        primary = place["sourceUrl"]
        if place.get("precision") == "area":
            if place["position"] is not None or not primary.startswith("https://www.universalbeijingresort.com/"):
                raise ValueError("Area-only references require a park source and no coordinates")
            continue
        lat, lon = place["position"]
        footprint = place.get("footprintUrl")
        urls = list(place.get("evidenceUrls", []))
        if primary.startswith("https://www.openstreetmap.org/"):
            urls.append(primary)
        else:
            separate = json.loads((ROOT / "src" / "coasterpedia-place.json").read_text())
            if (primary != separate["sourceUrl"] or place["position"] != separate["position"]
                    or place.get("license") != "CC BY-SA 4.0" or not footprint):
                raise ValueError("Review the independent coordinate source: " + primary)
        if footprint:
            # Keep sources separate but independently verify the node falls inside its stated building.
            if not re.fullmatch(r"https://www[.]openstreetmap[.]org/way/[0-9]+", footprint):
                raise ValueError("Review the mapped footprint: " + footprint)
            urls.append(footprint)
        for url in urls:
            match = re.fullmatch(r"https://www[.]openstreetmap[.]org/(node|way)/([0-9]+)", url)
            if not match:
                if url == primary or "openstreetmap.org/" in url:
                    raise ValueError("Unsupported geographic source: " + url)
                continue  # Operator pages are citations, not redistributable geographic data.
            kind, key = match.groups()
            wanted[kind].add(key)
            if kind == "node":
                node = nodes[key]
                if url == primary and [lon, lat] != [float(node.get("lon")), float(node.get("lat"))]:
                    raise ValueError("Catalog coordinate differs from " + url)
            else:
                ring = [[float(nodes[n].get("lon")), float(nodes[n].get("lat"))]
                        for n in refs(ways[key])]
                if url in {primary, footprint} and (ring[0] != ring[-1] or not inside([lon, lat], ring)):
                    raise ValueError("Catalog coordinate falls outside " + url)
    return wanted["node"], wanted["way"]


def build(source, destination, archive, retrieved, place_archive=None):
    raw = source.read_bytes()
    xml = gzip.decompress(raw) if raw.startswith(b"\x1f\x8b") else raw
    root = ET.fromstring(xml)
    nodes = {e.attrib["id"]: e for e in root.findall("node")}
    ways = {e.attrib["id"]: e for e in root.findall("way")}
    xy = {i: [float(o.attrib["lon"]), float(o.attrib["lat"])] for i, o in nodes.items()}
    extent = [xy[i] for i in refs(ways[RESORT])]
    if extent[0] != extent[-1] or tags(ways[RESORT]).get("tourism") != "theme_park":
        raise ValueError("Re-verify the OSM resort polygon")
    network = walking_network(ways, nodes)
    # The hotel passage and named adjacency have been reviewed manually.
    passage = [xy[i] for i in refs(ways[GATE_PASSAGE])]
    if len(passage) != 2 or tags(ways[GATE_PASSAGE]).get("tunnel") != "building_passage":
        raise ValueError("OSM entrance passage changed; review its topology")
    gate = [round((a+b)/2, 7) for a, b in zip(*passage)]
    if not inside(gate, [xy[i] for i in refs(ways[HOTEL])]):
        raise ValueError("OSM passage no longer crosses the named entrance hotel")

    meta = {
        "attribution": "© OpenStreetMap contributors",
        "license": "https://opendatacommons.org/licenses/odbl/1-0/",
        "source": OSM_URL,
        "retrieved": retrieved or root.get("retrieved"),
        "upstreamSha256": root.get("upstream_sha256") or hashlib.sha256(xml).hexdigest(),
        "crsDescription": "WGS84 longitude, latitude",
    }
    if not meta["retrieved"]:
        raise ValueError("Pass --retrieved YYYY-MM-DD for a newly downloaded raw extract")
    kept_ways, kept_nodes, features = set(network) | {RESORT, HOTEL}, set(), []

    def add(elem, kind, shape, positions, precision, **extra):
        key = elem.attrib["id"]
        (kept_nodes if elem.tag == "node" else kept_ways).add(key)
        t = tags(elem)
        props = {"kind": kind, "osm": elem.tag + "/" + key, "osmVersion": int(elem.attrib["version"]),
                 "updated": elem.attrib.get("timestamp", ""), "precision": precision}
        if t.get("name:zh") or t.get("name"):
            props["name"] = t.get("name:zh") or t["name"]
        props.update(extra)
        features.append({"type": "Feature", "id": kind + ":" + props["osm"],
                         "properties": props,
                         "geometry": {"type": shape, "coordinates": positions}})

    add(ways[RESORT], "boundary", "Polygon", [extent], "OSM 度假区标注范围，游客通行边界未核实",
        scope="resort")
    for key, way in sorted(ways.items(), key=lambda pair: int(pair[0])):
        if key == RESORT:
            continue
        t = tags(way)
        ring = [xy[i] for i in refs(way)]
        if key not in FORECOURT and not any(inside(point, extent) for point in ring):
            continue
        closed = len(ring) >= 4 and ring[0] == ring[-1]
        if key in network:
            # A closed pedestrian loop is still a line unless marked area=yes.
            is_area = closed and t.get("area") == "yes"
            extra = {k: t[k] for k in ("bridge", "tunnel", "layer") if k in t}
            add(way, "path", "Polygon" if is_area else "LineString", [ring] if is_area else ring,
                "OSM 步行面" if is_area else "OSM 步道中心线", pathType=t["highway"], **extra)
        if not closed:
            continue
        if t.get("natural") == "water" or t.get("amenity") == "fountain":
            add(way, "water", "Polygon", [ring], "OSM 水域轮廓", waterType=t.get("water", t.get("amenity", "water")))
        if (t.get("landuse") in {"forest", "grass", "meadow"} or t.get("natural") in {"wood", "scrub", "grassland"}
                or t.get("landcover") in {"trees", "grass"} or t.get("leisure") == "garden"):
            add(way, "vegetation", "Polygon", [ring], "OSM 绿地轮廓",
                vegetationType=t.get("landuse") or t.get("natural") or t.get("landcover") or t["leisure"])
        if t.get("building") and t["building"] not in {"no", "construction", "demolished"}:
            add(way, "building", "Polygon", [ring], "OSM 建筑轮廓", buildingType=t["building"])
        if t.get("amenity") in AMENITIES and not restricted(t):
            add(way, "service", "Point", representative(ring), "设施区域内示意点，具体门口待核实",
                serviceType=t["amenity"], name=t.get("name") or AMENITIES[t["amenity"]])
    for key, node in sorted(nodes.items(), key=lambda pair: int(pair[0])):
        t = tags(node)
        if t.get("amenity") in AMENITIES and inside(xy[key], extent) and not restricted(t):
            add(node, "service", "Point", xy[key], "OSM 服务设施点",
                serviceType=t["amenity"], name=t.get("name") or AMENITIES[t["amenity"]])
    add(ways[GATE_PASSAGE], "gate", "Point", gate, "大酒店下方已绘步行通道的中点，具体检票闸机位置待核实",
        name="北京环球影城主入口区域", scope="park", officialSource=HOTEL_INFO, contextOsm="way/" + HOTEL)
    if place_archive:
        place_nodes, place_ways = place_evidence(nodes, ways)
        # Isolate the POI archive from both basemap rendering and network selection.
        export_source(place_archive, nodes, ways, place_nodes, place_ways, meta,
                      KEEP_TAGS | {"name:en", "attraction", "building:levels", "shop"})
    data = {"type": "FeatureCollection", "metadata": meta, "features": features}
    destination.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")
    if archive:
        export_source(archive, nodes, ways, kept_nodes, kept_ways, meta)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, nargs="?", default=MAP/"osm-source.osm.gz")
    parser.add_argument("--output", type=Path, default=MAP/"geography.geojson")
    parser.add_argument("--archive-source", type=Path)
    parser.add_argument("--archive-places", type=Path, help="Extract the OSM evidence used by mapPlaces.js separately")
    parser.add_argument("--verify-places", type=Path, help="Only verify the current mapPlaces.js against this .osm.gz")
    parser.add_argument("--retrieved", help="Beijing calendar date when the raw extract was obtained")
    args = parser.parse_args()
    if args.verify_places:
        with gzip.open(args.verify_places, "rb") as f:
            root = ET.parse(f).getroot()
        nodes = {e.attrib["id"]: e for e in root.findall("node")}
        ways = {e.attrib["id"]: e for e in root.findall("way")}
        named_nodes, named_ways = place_evidence(nodes, ways)
        print(f"Checked {len(named_nodes)} referenced points and {len(named_ways)} areas against the catalog.")
    else:
        build(args.source, args.output, args.archive_source, args.retrieved, args.archive_places)
