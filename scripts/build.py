import csv
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
M_TO_FT = 3.28084
KMH_TO_MPH = 0.621371

NUM = r"(\d[\d,]*(?:\.\d+)?)"


def clean(s):
    return re.sub(r"\[\d+\]", "", (s or "").replace("\xa0", " ")).strip()


def to_float(s):
    return float(s.replace(",", ""))


def parse_feet(raw):
    s = clean(raw)
    if not s:
        return None
    ft = re.search(NUM + r"\s*(?:ft|feet|foot)\b", s)
    if ft:
        return round(to_float(ft.group(1)), 1)
    m = re.search(NUM + r"\s*(?:m|metres|meters)\b", s)
    if m:
        return round(to_float(m.group(1)) * M_TO_FT, 1)
    return None


def parse_mph(raw):
    s = clean(raw)
    mph = re.search(NUM + r"\s*mph", s)
    if mph:
        return round(to_float(mph.group(1)), 1)
    kmh = re.search(NUM + r"\s*km/h", s)
    if kmh:
        return round(to_float(kmh.group(1)) * KMH_TO_MPH, 1)
    return None


def parse_seconds(raw):
    s = clean(raw).lower()
    if not s:
        return None
    clock = re.search(r"(\d+):(\d{2})", s)
    if clock:
        return int(clock.group(1)) * 60 + int(clock.group(2))
    mins = re.search(r"(\d+(?:\.\d+)?)\s*(?:min|minute)", s)
    secs = re.search(r"(\d+(?:\.\d+)?)\s*(?:s\b|sec|second)", s)
    if mins or secs:
        total = (float(mins.group(1)) * 60 if mins else 0) + (float(secs.group(1)) if secs else 0)
        return int(total) or None
    return None


def parse_capacity(raw):
    m = re.match(NUM, clean(raw))
    return to_float(m.group(1)) if m else None


def parse_angle(raw):
    m = re.search(NUM + r"\s*°", clean(raw))
    return to_float(m.group(1)) if m else None


def to_num(s):
    s = clean(s)
    try:
        return float(s) if s else None
    except ValueError:
        return None


def status_group(raw):
    s = clean(raw).lower()
    if s.startswith("operating"):
        return "Operating"
    if any(k in s for k in ("construction", "production")):
        return "Upcoming"
    if not s:
        return "Unknown"
    return "Closed"


def strip_wiki_suffix(name):
    return re.sub(r"\s*\([^)]*\)\s*$", "", name) or name


def rings_of(geometry):
    if geometry["type"] == "Polygon":
        return [geometry["coordinates"]]
    return geometry["coordinates"]


def point_in_ring(x, y, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


class Locator:
    def __init__(self, features, name_key):
        self.shapes = []
        for f in features:
            polys = rings_of(f["geometry"])
            pts = [p for poly in polys for p in poly[0]]
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            self.shapes.append((f["properties"][name_key], polys, (min(xs), min(ys), max(xs), max(ys)), pts))

    def find(self, lon, lat, max_km=None):
        for name, polys, (x0, y0, x1, y1), _ in self.shapes:
            if x0 <= lon <= x1 and y0 <= lat <= y1:
                for poly in polys:
                    if point_in_ring(lon, lat, poly[0]) and not any(point_in_ring(lon, lat, h) for h in poly[1:]):
                        return name
        if max_km is None:
            return None
        best, best_d = None, max_km
        for name, _, _, pts in self.shapes:
            for px, py in pts[::2]:
                d = haversine_km(lat, lon, py, px)
                if d < best_d:
                    best, best_d = name, d
        return best


def haversine_km(lat1, lon1, lat2, lon2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


def locate(countries, lat, lon):
    if lat is None or lon is None:
        return lat, lon, None
    for la, lo in ((lat, lon), (-lat, lon), (lat, -lon)):
        found = countries.find(lo, la, max_km=60)
        if found:
            return la, lo, found
    return lat, lon, None


def filled(row):
    return sum(1 for v in row.values() if clean(v))


CLOSED_WORDS = ("defunct", "former", "demolished", "removed", "closed", "dismantled", "relocated")
LIMITS = {"height": 600, "drop": 600, "angle": 125, "speed": 160, "gforce": 7}


def within_limits(rec):
    for k, cap in LIMITS.items():
        if rec[k] is not None and rec[k] > cap:
            rec[k] = None
    return rec


def current_status(group, description):
    desc = (description or "").lower()
    if group in ("Operating", "Unknown") and any(w in desc for w in CLOSED_WORDS):
        return "Closed"
    if group == "Unknown" and "roller coaster" in desc:
        return "Operating"
    return group


def build_rows(wiki):
    countries = Locator(json.loads((DATA / "countries-50m.geojson").read_text())["features"], "NAME")
    states = Locator(json.loads((DATA / "us-states.json").read_text())["features"], "name")
    best = {}
    for row in csv.DictReader(open(DATA / "coaster_db.csv", encoding="utf-8")):
        key = (row["coaster_name"], row["Location"])
        if key not in best or filled(row) > filled(best[key]):
            best[key] = row

    out = []
    for row in best.values():
        w = wiki.get(row["coaster_name"]) or {}
        lat, lon = to_num(row["latitude"]), to_num(row["longitude"])
        if (lat is None or lon is None) and w.get("coords"):
            lat, lon = round(w["coords"]["lat"], 4), round(w["coords"]["lon"], 4)
        lat, lon, country = locate(countries, lat, lon)
        state = states.find(lon, lat, max_km=30) if country == "United States of America" else None
        year = to_num(row["year_introduced"])
        out.append(within_limits({
            "id": len(out),
            "wiki": row["coaster_name"],
            "name": strip_wiki_suffix(row["coaster_name"]),
            "park": clean(row["Location"]) or None,
            "country": {"United States of America": "United States"}.get(country, country),
            "state": state,
            "lat": lat,
            "lon": lon,
            "status": status_group(row["Status"]),
            "statusRaw": clean(row["Status"]) or None,
            "type": row["Type_Main"] or "Other",
            "typeRaw": clean(row["Type"]) or None,
            "model": clean(row["Model"]) or None,
            "manufacturer": clean(row["Manufacturer"]) or None,
            "designer": clean(row["Designer"]) or None,
            "launch": clean(row["Lift/launch system"]) or None,
            "year": int(year) if year else None,
            "opened": clean(row["opening_date_clean"]) or None,
            "speed": parse_mph(row["Speed"]),
            "height": parse_feet(row["Height"]),
            "drop": parse_feet(row["Drop"]),
            "length": parse_feet(row["Length"]),
            "inversions": to_num(row["Inversions_clean"]),
            "gforce": to_num(row["Gforce_clean"]),
            "angle": parse_angle(row["Max vertical angle"]),
            "duration": parse_seconds(row["Duration"]),
            "capacity": parse_capacity(row["Capacity"]),
            "cost": clean(row["Cost"]) or None,
            "heightReq": clean(row["Height restriction"]) or None,
            "img": w.get("img"),
            "summary": w.get("extract"),
            "blurb": w.get("description"),
            "url": w.get("url") or "https://en.wikipedia.org/wiki/" + row["coaster_name"].replace(" ", "_"),
        }))
        out[-1]["status"] = current_status(out[-1]["status"], w.get("description"))
    return out


def slim_geo(path, name_key, decimals=2):
    feats = []
    for f in json.loads(path.read_text())["features"]:
        def rnd(c):
            return [rnd(x) for x in c] if isinstance(c[0], list) else [round(c[0], decimals), round(c[1], decimals)]
        feats.append({"type": "Feature", "properties": {"name": f["properties"][name_key]},
                      "geometry": {"type": f["geometry"]["type"], "coordinates": rnd(f["geometry"]["coordinates"])}})
    return {"type": "FeatureCollection", "features": feats}


def main():
    wiki_path = DATA / "wiki.json"
    rows = build_rows(json.loads(wiki_path.read_text()) if wiki_path.exists() else {})
    js = "window.COASTERS = " + json.dumps(rows, separators=(",", ":")) + ";\n"
    js += "window.WORLD = " + json.dumps(slim_geo(DATA / "countries-110m.geojson", "NAME"), separators=(",", ":")) + ";\n"
    js += "window.US_STATES = " + json.dumps(slim_geo(DATA / "us-states.json", "name"), separators=(",", ":")) + ";\n"
    (ROOT / "data.js").write_text(js)
    located = sum(1 for r in rows if r["country"])
    print(f"{len(rows)} coasters, {located} with a country, {sum(1 for r in rows if r['img'])} with an image", file=sys.stderr)


if __name__ == "__main__":
    main()
