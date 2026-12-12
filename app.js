(() => {
  const ALL = window.COASTERS;
  const TYPES = ["Steel", "Wood", "Other"];
  const TYPE_COLOR = { Steel: "var(--type-steel)", Wood: "var(--type-wood)", Other: "var(--type-other)" };
  const FT_TO_M = 0.3048;
  const MPH_TO_KMH = 1.609344;

  const state = { search: "", country: "all", usState: "all", status: "all", type: "all", units: "imperial",
    metric: "speed", sortKey: "speed", sortDir: -1, tableLimit: 50 };

  const METRICS = {
    speed: { label: "Speed", short: "Fastest", unit: () => state.units === "metric" ? "km/h" : "mph", conv: v => state.units === "metric" ? v * MPH_TO_KMH : v, digits: 0 },
    height: { label: "Height", short: "Tallest", unit: lenUnit, conv: len, digits: 0 },
    drop: { label: "Drop", short: "Biggest drop", unit: lenUnit, conv: len, digits: 0 },
    length: { label: "Length", short: "Longest", unit: lenUnit, conv: len, digits: 0 },
    inversions: { label: "Inversions", short: "Most inversions", unit: () => "", conv: v => v, digits: 0 },
    gforce: { label: "G-force", short: "Highest g", unit: () => "g", conv: v => v, digits: 1 },
    duration: { label: "Duration", short: "Longest ride", unit: () => "", conv: v => v, digits: 0, fmt: secs },
    angle: { label: "Steepest", short: "Steepest", unit: () => "°", conv: v => v, digits: 0 },
  };

  function lenUnit() { return state.units === "metric" ? "m" : "ft"; }
  function len(v) { return state.units === "metric" ? v * FT_TO_M : v; }
  function secs(v) { const m = Math.floor(v / 60), s = Math.round(v % 60); return m ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`; }
  function fmtNum(v, d = 0) { return v.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d }); }
  function fmt(key, v, withUnit = true) {
    if (v == null) return "–";
    const m = METRICS[key];
    if (m.fmt) return m.fmt(v);
    const u = m.unit();
    return fmtNum(m.conv(v), m.digits) + (withUnit && u ? (u === "°" || u === "g" ? u : " " + u) : "");
  }
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
  function where(c) { return [c.park, c.state, c.country].filter(Boolean).join(", "); }
  const $ = s => document.querySelector(s);

  function matches(c) {
    if (state.country !== "all" && c.country !== state.country) return false;
    if (state.country === "United States" && state.usState !== "all" && c.state !== state.usState) return false;
    if (state.status !== "all" && c.status !== state.status) return false;
    if (state.type !== "all" && c.type !== state.type) return false;
    if (state.search) {
      const hay = [c.name, c.park, c.manufacturer, c.model, c.country, c.state, c.designer].join(" ").toLowerCase();
      if (!state.search.split(/\s+/).every(t => hay.includes(t))) return false;
    }
    return true;
  }
  const rows = () => ALL.filter(matches);
  const top = (list, key) => list.filter(c => c[key] != null).sort((a, b) => b[key] - a[key]);

  const tip = $("#viz-tip");
  function showTip(e, html) {
    tip.innerHTML = html; tip.hidden = false;
    const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX + pad, y = e.clientY + pad;
    if (x + w > innerWidth - 8) x = e.clientX - w - pad;
    if (y + h > innerHeight - 8) y = e.clientY - h - pad;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  function hideTip() { tip.hidden = true; }
  function coasterTip(c, extra) {
    return `<b>${esc(c.name)}</b><span class="muted">${esc(where(c))}</span><br>` +
      `<span class="kv">${esc(c.type)} · ${esc(c.status)}${c.year ? " · " + c.year : ""}</span>` +
      (extra ? `<br><span class="kv">${extra}</span>` : "");
  }

  function setupFilters() {
    const countries = d3.rollups(ALL.filter(c => c.country), v => v.length, c => c.country).sort((a, b) => b[1] - a[1]);
    $("#f-country").innerHTML = `<option value="all">All countries (${countries.length})</option>` +
      countries.map(([n, k]) => `<option value="${esc(n)}">${esc(n)} (${k})</option>`).join("");
    const states = d3.rollups(ALL.filter(c => c.state), v => v.length, c => c.state).sort((a, b) => a[0].localeCompare(b[0]));
    $("#f-state").innerHTML = `<option value="all">All states</option>` + states.map(([n, k]) => `<option value="${esc(n)}">${esc(n)} (${k})</option>`).join("");

    $("#f-search").addEventListener("input", e => { state.search = e.target.value.trim().toLowerCase(); update(); });
    $("#f-country").addEventListener("change", e => setCountry(e.target.value));
    $("#f-state").addEventListener("change", e => { state.usState = e.target.value; update(); zoomToRows(); });
    segment("#f-status", v => { state.status = v; update(); });
    segment("#f-type", v => { state.type = v; update(); });
    segment("#units", v => { state.units = v; update(); }, "units");
    $("#f-reset").addEventListener("click", () => {
      Object.assign(state, { search: "", country: "all", usState: "all", status: "all", type: "all" });
      $("#f-search").value = ""; $("#f-country").value = "all"; $("#f-state").value = "all";
      ["#f-status", "#f-type"].forEach(s => document.querySelectorAll(s + " button").forEach((b, i) => b.classList.toggle("on", i === 0)));
      update(); zoomRegion("world");
    });
  }

  function setCountry(name, usState = "all") {
    state.country = name; state.usState = usState;
    $("#f-country").value = name; $("#f-state").value = usState;
    update(); zoomToRows();
  }

  function segment(sel, onPick, attr = "v") {
    document.querySelectorAll(sel + " button").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll(sel + " button").forEach(x => x.classList.toggle("on", x === b));
      onPick(b.dataset[attr]);
    }));
  }

  function renderStats(list) {
    const tiles = [{ label: "Coasters", value: fmtNum(list.length), sub: `${list.filter(c => c.status === "Operating").length} operating, ${new Set(list.map(c => c.country).filter(Boolean)).size} countries` }];
    for (const key of ["speed", "height", "drop", "length", "inversions"]) {
      const best = top(list, key)[0];
      if (!best) continue;
      const m = METRICS[key], u = m.unit();
      tiles.push({ label: m.short, value: `${fmtNum(m.conv(best[key]), m.digits)}<small>${esc(u)}</small>`, sub: `${best.name} · ${best.park || best.country || ""}`, id: best.id });
    }
    $("#overview").innerHTML = tiles.map(t => `<div class="card stat${t.id != null ? " link" : ""}" ${t.id != null ? `data-id="${t.id}" tabindex="0" role="button"` : ""}>
      <div class="label">${t.label}</div><div class="value">${t.value}</div><div class="sub" title="${esc(t.sub)}">${esc(t.sub)}</div></div>`).join("");
    $("#overview").querySelectorAll(".stat.link").forEach(el => {
      const open = () => openDetail(+el.dataset.id);
      el.addEventListener("click", open);
      el.addEventListener("keydown", e => { if (e.key === "Enter") open(); });
    });
  }

  const map = { svg: null, g: null, zoom: null, proj: null, w: 0, h: 0, k: 1 };

  function setupMap() {
    const svg = d3.select("#map-svg");
    map.svg = svg; map.g = svg.append("g");
    map.g.append("g").attr("class", "lands");
    map.g.append("g").attr("class", "states");
    map.g.append("g").attr("class", "dots");
    map.zoom = d3.zoom().scaleExtent([1, 60]).on("zoom", e => {
      map.k = e.transform.k;
      map.g.attr("transform", e.transform);
      map.g.selectAll(".dot").attr("r", dotR()).attr("stroke-width", 0.8 / map.k);
    });
    svg.call(map.zoom).on("dblclick.zoom", null);
    segment("#map-region", r => zoomRegion(r), "r");
    $("#map-legend").innerHTML = TYPES.map(t => `<span><i style="background:${TYPE_COLOR[t]}"></i>${t}</span>`).join("") +
      `<span><i style="background:var(--text-muted);opacity:.35"></i>Closed (faded)</span>`;
    drawMapBase();
  }

  function dotR() { return Math.max(1.2, 4.2 / Math.sqrt(map.k)) / Math.sqrt(map.k); }

  function drawMapBase() {
    const el = $("#map-svg");
    map.w = el.clientWidth; map.h = el.clientHeight;
    map.proj = d3.geoNaturalEarth1().fitExtent([[8, 8], [map.w - 8, map.h - 8]], { type: "Sphere" });
    const path = d3.geoPath(map.proj);
    map.g.select(".lands").selectAll("path").data(window.WORLD.features.filter(f => f.properties.name !== "Antarctica"))
      .join("path").attr("class", "land").attr("d", path);
    map.g.select(".states").selectAll("path").data(window.US_STATES.features).join("path").attr("class", "state").attr("d", path);
  }

  function renderMap(list) {
    const placed = list.filter(c => c.lat != null && c.lon != null);
    const missing = list.length - placed.length;
    $("#map-missing").textContent = missing ? `${missing} of ${list.length} have no location and are not shown.` : "";
    const order = { Closed: 0, Unknown: 1, Upcoming: 2, Operating: 3 };
    placed.sort((a, b) => order[a.status] - order[b.status]);
    map.g.select(".dots").selectAll("circle").data(placed, d => d.id).join("circle")
      .attr("class", d => "dot" + (d.status === "Closed" ? " closed" : ""))
      .attr("cx", d => map.proj([d.lon, d.lat])[0]).attr("cy", d => map.proj([d.lon, d.lat])[1])
      .attr("r", dotR()).attr("stroke-width", 0.8 / map.k)
      .style("fill", d => TYPE_COLOR[d.type])
      .on("mousemove", (e, d) => showTip(e, coasterTip(d, [d.speed != null && fmt("speed", d.speed), d.height != null && fmt("height", d.height) + " tall"].filter(Boolean).join(" · "))))
      .on("mouseleave", hideTip)
      .on("click", (e, d) => { hideTip(); openDetail(d.id); })
      .raise();
  }

  const REGIONS = { usa: [-125, 24.5, -66.5, 49.5], europe: [-11, 35, 31, 61], asia: [98, 18, 146, 46] };

  function zoomRegion(r) {
    document.querySelectorAll("#map-region button").forEach(b => b.classList.toggle("on", b.dataset.r === r));
    if (r === "world") { map.svg.transition().duration(600).call(map.zoom.transform, d3.zoomIdentity); return; }
    const [x0, y0, x1, y1] = REGIONS[r];
    zoomToPoints([[x0, y0], [x1, y1], [x0, y1], [x1, y0], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]]);
  }

  function zoomToPoints(lonlats) {
    const pts = lonlats.map(p => map.proj(p));
    const [minX, maxX] = d3.extent(pts, p => p[0]), [minY, maxY] = d3.extent(pts, p => p[1]);
    const dx = Math.max(maxX - minX, 30), dy = Math.max(maxY - minY, 30);
    const k = Math.min(40, 0.85 / Math.max(dx / map.w, dy / map.h));
    const t = d3.zoomIdentity.translate(map.w / 2, map.h / 2).scale(k).translate(-(minX + maxX) / 2, -(minY + maxY) / 2);
    map.svg.transition().duration(700).call(map.zoom.transform, t);
  }

  function zoomToRows() {
    document.querySelectorAll("#map-region button").forEach(b => b.classList.remove("on"));
    if (state.country === "all") { zoomRegion("world"); return; }
    const pts = rows().filter(c => c.lat != null).map(c => [c.lon, c.lat]);
    if (pts.length) zoomToPoints(pts);
  }

  function barChart(sel, items, { value, label, color = () => "var(--s1)", valueText, onClick, tipHtml, labelW = 170 }) {
    const svg = d3.select(sel), w = svg.node().clientWidth;
    const rowH = 24, h = Math.max(items.length * rowH, 24);
    svg.attr("height", h).attr("viewBox", `0 0 ${w} ${h}`).selectAll("*").remove();
    if (!items.length) { svg.append("text").attr("x", 0).attr("y", 16).text("No coasters match the filters."); return; }
    const x = d3.scaleLinear().domain([0, d3.max(items, value)]).range([0, Math.max(40, w - labelW - 70)]);
    const g = svg.selectAll("g.bar-row").data(items).join("g").attr("class", "bar-row").attr("transform", (d, i) => `translate(0,${i * rowH})`);
    g.append("rect").attr("class", "hit").attr("width", w).attr("height", rowH);
    g.append("text").attr("class", "name").attr("x", labelW - 8).attr("y", rowH / 2 + 4).attr("text-anchor", "end")
      .text(d => { const t = label(d); return t.length > 26 ? t.slice(0, 25) + "…" : t; });
    g.append("path").attr("class", "bar").style("fill", color)
      .attr("d", d => { const bw = Math.max(2, x(value(d))), y0 = 5, bh = rowH - 10, r = Math.min(4, bw / 2);
        return `M${labelW},${y0}h${bw - r}a${r},${r} 0 0 1 ${r},${r}v${bh - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${bw - r}z`; });
    g.append("text").attr("class", "value").attr("x", d => labelW + Math.max(2, x(value(d))) + 6).attr("y", rowH / 2 + 4).text(valueText);
    if (onClick) g.style("cursor", "pointer").on("click", (e, d) => { hideTip(); onClick(d); });
    if (tipHtml) g.on("mousemove", (e, d) => showTip(e, tipHtml(d))).on("mouseleave", hideTip);
  }

  function setupLeaderboard() {
    $("#lb-metric").innerHTML = Object.entries(METRICS).map(([k, m]) => `<button data-m="${k}" class="${k === state.metric ? "on" : ""}">${m.label}</button>`).join("");
    segment("#lb-metric", m => { state.metric = m; renderLeaderboard(rows()); }, "m");
  }

  function renderLeaderboard(list) {
    const key = state.metric, ranked = top(list, key);
    $("#lb-desc").textContent = `Top ${Math.min(15, ranked.length)} by ${METRICS[key].label.toLowerCase()}. ${ranked.length} of ${list.length} coasters list this figure.`;
    barChart("#lb-chart", ranked.slice(0, 15), {
      value: d => d[key], label: d => d.name, color: d => TYPE_COLOR[d.type],
      valueText: d => fmt(key, d[key]), onClick: d => openDetail(d.id),
      tipHtml: d => coasterTip(d, `${METRICS[key].label}: ${fmt(key, d[key])}`),
    });
  }

  function axes(svg, x, y, w, h, m, xLabel, yLabel, xFmt) {
    svg.append("g").attr("class", "axis gridline").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(w - m.l - m.r)).tickFormat(d3.format("~s"))).call(g => g.select(".domain").remove());
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(w / 80))).tickFormat(xFmt || d3.format("~s")));
    if (xLabel) svg.append("text").attr("class", "ref-label").attr("x", w - m.r).attr("y", h - 4).attr("text-anchor", "end").text(xLabel);
    if (yLabel) svg.append("text").attr("class", "ref-label").attr("x", m.l).attr("y", 10).text(yLabel);
  }

  function renderScatter(list) {
    const pts = list.filter(c => c.speed != null && c.height != null);
    const svg = d3.select("#scatter"), w = svg.node().clientWidth, h = 340, m = { l: 40, r: 12, t: 18, b: 34 };
    svg.attr("height", h).attr("viewBox", `0 0 ${w} ${h}`).selectAll("*").remove();
    const hx = d => METRICS.height.conv(d.height), sy = d => METRICS.speed.conv(d.speed);
    const x = d3.scaleLinear().domain([0, d3.max(pts, hx) || 1]).nice().range([m.l, w - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(pts, sy) || 1]).nice().range([h - m.b, m.t]);
    axes(svg, x, y, w, h, m, `Height (${lenUnit()})`, `Speed (${METRICS.speed.unit()})`);
    const ff = d3.range(0, x.domain()[1] + 1, x.domain()[1] / 60).map(hv => {
      const ft = state.units === "metric" ? hv / FT_TO_M : hv, mph = Math.sqrt(2 * 32.174 * ft) * 0.681818;
      return [x(hv), y(METRICS.speed.conv(mph))];
    }).filter(p => p[1] >= m.t);
    svg.append("path").attr("class", "ref").attr("d", d3.line()(ff));
    if (ff.length) svg.append("text").attr("class", "ref-label").attr("x", m.l + 8).attr("y", m.t + 4).text("- - - free fall from that height");
    svg.append("g").selectAll("circle").data(pts).join("circle").attr("class", d => "dot" + (d.status === "Closed" ? " closed" : ""))
      .attr("cx", d => x(hx(d))).attr("cy", d => y(sy(d))).attr("r", 4.5).attr("stroke-width", 1).style("fill", d => TYPE_COLOR[d.type])
      .on("mousemove", (e, d) => showTip(e, coasterTip(d, `${fmt("speed", d.speed)} · ${fmt("height", d.height)} tall`)))
      .on("mouseleave", hideTip).on("click", (e, d) => { hideTip(); openDetail(d.id); });
  }

  function renderDecades(list) {
    const withYear = list.filter(c => c.year);
    const svg = d3.select("#decades"), w = svg.node().clientWidth, h = 260, m = { l: 36, r: 8, t: 18, b: 28 };
    svg.attr("height", h).attr("viewBox", `0 0 ${w} ${h}`).selectAll("*").remove();
    if (!withYear.length) return;
    const lo = Math.floor(d3.min(withYear, c => c.year) / 10) * 10, hi = Math.floor(d3.max(withYear, c => c.year) / 10) * 10;
    const decades = d3.range(lo, hi + 10, 10);
    const data = decades.map(dec => {
      const o = { dec };
      TYPES.forEach(t => o[t] = withYear.filter(c => c.type === t && Math.floor(c.year / 10) * 10 === dec).length);
      return o;
    });
    const series = d3.stack().keys(TYPES)(data);
    const x = d3.scaleBand().domain(decades).range([m.l, w - m.r]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(data, d => TYPES.reduce((s, t) => s + d[t], 0)) || 1]).nice().range([h - m.b, m.t]);
    const every = Math.ceil(decades.length / Math.max(2, Math.floor(w / 60)));
    axes(svg, x, y, w, h, m, null, "Coasters opened", d => decades.indexOf(d) % every === 0 ? `${d}s` : "");
    svg.append("g").selectAll("g").data(series).join("g").style("fill", s => TYPE_COLOR[s.key])
      .selectAll("rect").data(s => s.map(v => Object.assign(v, { key: s.key }))).join("rect")
      .attr("x", d => x(d.data.dec)).attr("width", x.bandwidth())
      .attr("y", d => y(d[1])).attr("height", d => Math.max(0, y(d[0]) - y(d[1])))
      .attr("stroke", "var(--surface-1)").attr("stroke-width", d => d[1] > d[0] ? 1 : 0).attr("rx", 2)
      .on("mousemove", (e, d) => showTip(e, `<b>${d.data.dec}s</b><span class="kv">${TYPES.map(t => `${t}: ${d.data[t]}`).join("<br>")}</span>`))
      .on("mouseleave", hideTip);
  }

  function renderProgress(list) {
    const pts = list.filter(c => c.year && c.speed != null).sort((a, b) => a.year - b.year || b.speed - a.speed);
    const svg = d3.select("#progress"), w = svg.node().clientWidth, h = 260, m = { l: 40, r: 16, t: 18, b: 28 };
    svg.attr("height", h).attr("viewBox", `0 0 ${w} ${h}`).selectAll("*").remove();
    if (!pts.length) return;
    const records = [];
    let best = -1;
    for (const c of pts) if (c.speed > best) { best = c.speed; records.push(c); }
    const endYear = d3.max(pts, c => c.year);
    const x = d3.scaleLinear().domain([records[0].year, endYear]).range([m.l, w - m.r]);
    const y = d3.scaleLinear().domain([0, METRICS.speed.conv(best)]).nice().range([h - m.b, m.t]);
    axes(svg, x, y, w, h, m, null, `Speed (${METRICS.speed.unit()})`, d3.format("d"));
    const steps = records.map(c => [c.year, METRICS.speed.conv(c.speed)]).concat([[endYear, METRICS.speed.conv(best)]]);
    svg.append("path").attr("d", d3.line().curve(d3.curveStepAfter).x(d => x(d[0])).y(d => y(d[1]))(steps))
      .attr("fill", "none").attr("stroke", "var(--s1)").attr("stroke-width", 2);
    const g = svg.append("g").selectAll("g").data(records).join("g").attr("transform", c => `translate(${x(c.year)},${y(METRICS.speed.conv(c.speed))})`).style("cursor", "pointer")
      .on("mousemove", (e, c) => showTip(e, coasterTip(c, `New record: ${fmt("speed", c.speed)}`))).on("mouseleave", hideTip)
      .on("click", (e, c) => { hideTip(); openDetail(c.id); });
    g.append("circle").attr("r", 10).attr("class", "hit");
    g.append("circle").attr("r", 4).style("fill", "var(--s1)").attr("stroke", "var(--surface-1)").attr("stroke-width", 2);
    const labelled = records.slice(-3);
    svg.append("g").selectAll("text").data(labelled).join("text")
      .attr("x", c => x(c.year) - 6).attr("y", c => y(METRICS.speed.conv(c.speed)) - 8).attr("text-anchor", "end").text(c => c.name);
  }

  function renderGeo(list) {
    let items, title, onClick;
    if (state.country === "all") {
      title = "Coasters by country";
      items = d3.rollups(list.filter(c => c.country), v => v.length, c => c.country);
      onClick = d => setCountry(d[0]);
    } else if (state.country === "United States" && state.usState === "all") {
      title = "Coasters by US state";
      items = d3.rollups(list.filter(c => c.state), v => v.length, c => c.state);
      onClick = d => setCountry("United States", d[0]);
    } else {
      title = "Coasters by park";
      items = d3.rollups(list.filter(c => c.park && c.park !== "Other"), v => v.length, c => c.park);
      onClick = d => { state.search = d[0].toLowerCase(); $("#f-search").value = d[0]; update(); zoomToRows(); };
    }
    $("#geo-title").textContent = title;
    barChart("#geo-bars", items.sort((a, b) => b[1] - a[1]).slice(0, 12), {
      value: d => d[1], label: d => d[0], valueText: d => d[1], onClick, labelW: 150,
      tipHtml: d => `<b>${esc(d[0])}</b><span class="kv">${d[1]} coasters · click to filter</span>`,
    });
  }

  function renderMakers(list) {
    const items = d3.rollups(list.filter(c => c.manufacturer), v => v.length, c => c.manufacturer).sort((a, b) => b[1] - a[1]).slice(0, 12);
    barChart("#maker-bars", items, {
      value: d => d[1], label: d => d[0], valueText: d => d[1], labelW: 170,
      onClick: d => { state.search = d[0].toLowerCase(); $("#f-search").value = d[0]; update(); },
      tipHtml: d => `<b>${esc(d[0])}</b><span class="kv">${d[1]} coasters · click to filter</span>`,
    });
  }

  const COLS = [
    { k: "name", label: "Coaster", text: true }, { k: "country", label: "Country", text: true }, { k: "type", label: "Type", text: true },
    { k: "status", label: "Status", text: true }, { k: "year", label: "Opened" }, { k: "speed", label: "Speed" }, { k: "height", label: "Height" },
    { k: "drop", label: "Drop" }, { k: "length", label: "Length" }, { k: "inversions", label: "Inv." },
  ];

  function statusBadge(s) {
    const cls = { Operating: "good", Closed: "", Upcoming: "accent", Unknown: "" }[s];
    return `<span class="badge ${cls}">${s}</span>`;
  }

  function renderTable(list) {
    const { sortKey: k, sortDir: dir } = state, col = COLS.find(c => c.k === k);
    const sorted = list.slice().sort((a, b) => {
      const av = a[k], bv = b[k];
      if (av == null) return bv == null ? 0 : 1;
      if (bv == null) return -1;
      return (col.text ? String(av).localeCompare(String(bv)) : av - bv) * dir;
    });
    $("#tbl thead").innerHTML = "<tr>" + COLS.map(c => `<th data-k="${c.k}" class="${c.text ? "" : "num"} ${c.k === k ? "sorted" : ""}" aria-sort="${c.k === k ? (dir > 0 ? "ascending" : "descending") : "none"}">${c.label}${c.k === k ? (dir > 0 ? " ↑" : " ↓") : ""}</th>`).join("") + "</tr>";
    $("#tbl tbody").innerHTML = sorted.slice(0, state.tableLimit).map(c => `<tr data-id="${c.id}">
      <td class="name"><b>${esc(c.name)}</b><span>${esc(c.park || "")}${c.state ? ", " + esc(c.state) : ""}</span></td>
      <td>${esc(c.country || "–")}</td><td><i class="swatch" style="background:${TYPE_COLOR[c.type]}"></i>${c.type}</td><td>${statusBadge(c.status)}</td>
      <td class="num">${c.year || "–"}</td><td class="num">${fmt("speed", c.speed)}</td><td class="num">${fmt("height", c.height)}</td>
      <td class="num">${fmt("drop", c.drop)}</td><td class="num">${fmt("length", c.length)}</td><td class="num">${c.inversions ?? "–"}</td></tr>`).join("");
    $("#tbl-count").textContent = `${Math.min(state.tableLimit, sorted.length)} of ${sorted.length} shown`;
    $("#tbl-more").parentElement.hidden = sorted.length <= state.tableLimit;
  }

  function setupTable() {
    $("#tbl thead").addEventListener("click", e => {
      const th = e.target.closest("th[data-k]"); if (!th) return;
      const k = th.dataset.k;
      state.sortDir = state.sortKey === k ? -state.sortDir : (COLS.find(c => c.k === k).text ? 1 : -1);
      state.sortKey = k; renderTable(rows());
    });
    $("#tbl tbody").addEventListener("click", e => { const tr = e.target.closest("tr[data-id]"); if (tr) openDetail(+tr.dataset.id); });
    $("#tbl-more").addEventListener("click", () => { state.tableLimit += 100; renderTable(rows()); });
  }

  function percentile(key, v) {
    const vals = ALL.map(c => c[key]).filter(x => x != null);
    return { pct: vals.filter(x => x <= v).length / vals.length, rank: vals.filter(x => x > v).length + 1, n: vals.length };
  }

  function openDetail(id) {
    const c = ALL[id], dlg = $("#detail");
    $("#d-name").textContent = c.name;
    const specs = [
      ["Status", c.statusRaw && c.statusRaw !== c.status ? `${c.status} (${c.statusRaw})` : c.status], ["Type", c.typeRaw || c.type],
      ["Opened", c.opened || c.year], ["Manufacturer", c.manufacturer], ["Model", c.model], ["Designer", c.designer],
      ["Launch / lift", c.launch], ["Speed", c.speed != null && fmt("speed", c.speed)], ["Height", c.height != null && fmt("height", c.height)],
      ["Drop", c.drop != null && fmt("drop", c.drop)], ["Length", c.length != null && fmt("length", c.length)], ["Inversions", c.inversions],
      ["Max angle", c.angle != null && fmt("angle", c.angle)], ["G-force", c.gforce != null && fmt("gforce", c.gforce)],
      ["Duration", c.duration != null && secs(c.duration)], ["Capacity", c.capacity && `${fmtNum(c.capacity)} riders/hr`],
      ["Height req.", c.heightReq], ["Cost", c.cost],
    ].filter(([, v]) => v != null && v !== false && v !== "");
    const compare = ["speed", "height", "drop", "length", "inversions", "duration"].filter(k => c[k] != null && (k !== "inversions" || c[k] > 0)).map(k => {
      const p = percentile(k, c[k]);
      return `<div class="pct-row"><span class="lbl">${METRICS[k].label}</span><span class="track"><span class="fill" style="width:${(p.pct * 100).toFixed(1)}%"></span></span><span class="num">#${p.rank} of ${p.n}</span></div>`;
    }).join("");
    const siblings = c.park && c.park !== "Other" ? ALL.filter(o => o.park === c.park && o.id !== c.id) : [];
    const photo = c.img
      ? `<img class="photo" src="${esc(c.img)}" alt="${esc(c.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=nophoto>Photo unavailable</div>'"><div class="credit">Photo via Wikipedia / Wikimedia Commons</div>`
      : `<div class="nophoto">No photo on Wikipedia</div>`;
    const osm = c.lat != null ? `<a class="btn" href="https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=16/${c.lat}/${c.lon}" target="_blank" rel="noopener"><svg data-icon="external" class="icon sm"></svg>Map</a>` : "";
    $("#d-body").innerHTML = `
      <div>${photo}
        <h3>How it compares worldwide</h3>${compare || '<p class="small muted">No figures to compare.</p>'}
        ${siblings.length ? `<h3>Also at ${esc(c.park)}</h3><div class="siblings">${siblings.map(o => `<button data-id="${o.id}">${esc(o.name)}</button>`).join("")}</div>` : ""}
      </div>
      <div>
        <div class="where">${esc(where(c)) || "Location unknown"}</div>
        ${c.blurb ? `<div class="small muted">${esc(c.blurb)}</div>` : ""}
        ${c.summary ? `<p class="summary">${esc(c.summary)}</p>` : ""}
        <dl class="specs">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd title="${esc(v)}">${esc(v)}</dd></div>`).join("")}</dl>
        <div class="links"><a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener"><svg data-icon="book" class="icon sm"></svg>Wikipedia</a>${osm}</div>
      </div>`;
    dlg.querySelectorAll("#d-body svg[data-icon]").forEach(s => { s.innerHTML = AppShell.icons[s.dataset.icon]; });
    dlg.querySelectorAll(".siblings button").forEach(b => b.addEventListener("click", () => openDetail(+b.dataset.id)));
    dlg.querySelector(".modal-body").scrollTop = 0;
    if (!dlg.open) dlg.showModal();
    history.replaceState(null, "", "#coaster=" + id);
  }

  function openFromHash() {
    const m = location.hash.match(/^#coaster=(\d+)$/);
    if (m && ALL[+m[1]]) openDetail(+m[1]);
  }

  function setupDetail() {
    const dlg = $("#detail");
    dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => { if (location.hash.startsWith("#coaster=")) history.replaceState(null, "", location.pathname + location.search); });
    addEventListener("hashchange", openFromHash);
  }

  function update() {
    const list = rows();
    $("#f-state").hidden = state.country !== "United States";
    $("#f-count").textContent = `${list.length} of ${ALL.length}`;
    state.tableLimit = 50;
    renderStats(list); renderMap(list); renderLeaderboard(list); renderScatter(list);
    renderDecades(list); renderProgress(list); renderGeo(list); renderMakers(list); renderTable(list);
  }

  function init() {
    $("#sb-status").textContent = `${ALL.length} coasters`;
    document.querySelectorAll(".type-legend").forEach(el => el.innerHTML = TYPES.map(t => `<span><i style="background:${TYPE_COLOR[t]}"></i>${t}</span>`).join(""));
    setupFilters(); setupMap(); setupLeaderboard(); setupTable(); setupDetail();
    update();
    openFromHash();
    let t;
    addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { drawMapBase(); update(); }, 150); });
  }

  init();
})();
