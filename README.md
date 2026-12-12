# Coaster Atlas

A single-file dashboard of about 1,000 roller coasters worldwide: records, a zoomable map, trends, a searchable table, and a detail view with Wikipedia photo and summary.

**Live:** https://daithi-walker.github.io/coaster-atlas/

**Share offline:** send `docs/index.html`. It is self-contained; photos load from Wikimedia when a coaster is opened, so the viewer needs internet only for those.

## Rebuild

```bash
python3 -I scripts/fetch_wiki.py   # photo URLs, summaries, coordinates, current status (cached in data/wiki.json)
python3 -I scripts/build.py        # parse data/coaster_db.csv into data.js
python3 -I scripts/bundle.py       # inline everything into docs/index.html (served by GitHub Pages)
```

## Data

- `data/coaster_db.csv`: Rob Mulla's Roller Coaster Database (Kaggle), scraped from Wikipedia in 2022.
- Wikipedia (MediaWiki API) for photos, summaries, missing coordinates and closures since 2022.
- Natural Earth country borders and a US states GeoJSON for the map and for assigning country and state.

Only coasters with a Wikipedia article are included. Figures above physical limits (heights over 600 ft, angles over 125°) are dropped as scrape errors.
