import csv
import json
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "wiki.json"
API = "https://en.wikipedia.org/w/api.php"
USER_AGENT = "coaster-dashboard/0.1 (personal non-commercial project)"
BATCH = 20


def get(params):
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(6):
        res = subprocess.run(["curl", "-s", "--max-time", "30", "-A", USER_AGENT, "-w", "\n%{http_code}", url],
                             capture_output=True, text=True)
        body, _, code = res.stdout.rpartition("\n")
        if code == "200":
            return json.loads(body)
        print(f"  HTTP {code}, retrying", file=sys.stderr)
        time.sleep(5 * (attempt + 1))
    raise RuntimeError("Wikipedia API kept failing")


def fetch_batch(titles):
    data = get({
        "action": "query", "format": "json", "formatversion": 2, "redirects": 1, "titles": "|".join(titles),
        "prop": "pageimages|extracts|coordinates|description|info", "inprop": "url",
        "piprop": "thumbnail", "pithumbsize": 500, "exintro": 1, "explaintext": 1, "exlimit": "max",
    })
    q = data.get("query", {})
    alias = {t: t for t in titles}
    for step in ("normalized", "redirects"):
        for m in q.get(step, []):
            for src, dst in list(alias.items()):
                if dst == m["from"]:
                    alias[src] = m["to"]
    pages = {p["title"]: p for p in q.get("pages", [])}
    out = {}
    for title in titles:
        p = pages.get(alias[title])
        if not p or p.get("missing"):
            out[title] = {}
            continue
        coords = (p.get("coordinates") or [None])[0]
        out[title] = {
            "img": (p.get("thumbnail") or {}).get("source"),
            "extract": p.get("extract"),
            "url": p.get("fullurl"),
            "coords": {"lat": coords["lat"], "lon": coords["lon"]} if coords else None,
            "description": p.get("description"),
        }
    return out


def main():
    cache = json.loads(OUT.read_text()) if OUT.exists() else {}
    titles = sorted({r["coaster_name"] for r in csv.DictReader(open(ROOT / "data" / "coaster_db.csv", encoding="utf-8"))})
    todo = [t for t in titles if t not in cache]
    print(f"{len(todo)} to fetch, {len(cache)} cached", file=sys.stderr)
    for i in range(0, len(todo), BATCH):
        cache.update(fetch_batch(todo[i:i + BATCH]))
        OUT.write_text(json.dumps(cache, indent=0))
        print(f"  {min(i + BATCH, len(todo))}/{len(todo)}", file=sys.stderr)
        time.sleep(1)
    print(f"done: {sum(1 for v in cache.values() if v.get('img'))} images of {len(cache)}", file=sys.stderr)


if __name__ == "__main__":
    main()
