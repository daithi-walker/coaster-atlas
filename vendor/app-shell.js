/* vendored: app-shell 2.1.0 @ 5fc641a (2026-12-10), app-shell.js. Do not edit here; re-copy from ~/git/app-shell. */
// app-shell 2.1.0: theme (auto / light / dark), collapsible sidebar, mobile drawer, icons, sidebar tooltips.
// Plain script, no build. Include it at the end of <body>; put the pre-paint snippet from README in <head>.
(function () {
  "use strict";
  const html = document.documentElement;
  const app = html.dataset.app || "app";                // <html data-app="physics"> namespaces localStorage
  const KEY_THEME = app + ".theme", KEY_SB = app + ".sidebar";
  const mq = matchMedia("(prefers-color-scheme: dark)");

  // ---- icons: 24px grid, 1.75 stroke. Use <svg class="icon" data-icon="name"></svg> or AppShell.icon("name").
  const P = {
    home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z",
    menu: "M4 7h16M4 12h16M4 17h16",
    panel: "M4 5h16v14H4zM9.5 5v14",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.3-4.3",
    settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v2.5M12 18.5V21M4.2 7.5l2.2 1.2M17.6 15.3l2.2 1.2M4.2 16.5l2.2-1.2M17.6 8.7l2.2-1.2",
    sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4",
    moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
    monitor: "M4 5h16v11H4zM9 20h6M12 16v4",
    chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8",
    line: "M4 20h16M4 16l5-5 4 3 7-8",
    gauge: "M4.5 17a8 8 0 1 1 15 0M12 13l4-5",
    beam: "M3 9h18v6H3zM3 9l-1-2M21 9l1-2M7 15v3M17 15v3",
    column: "M7 3h10M7 21h10M12 3c3.5 4.5 3.5 13.5 0 18",
    ring: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    cube: "M12 3 4 7.5v9L12 21l8-4.5v-9L12 3zm0 0v18M4 7.5l8 4.5 8-4.5",
    gear: "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10.5 3h3l.5 2.5 2 1 2.3-1.2 2.1 2.1-1.2 2.3 1 2 2.5.5v3l-2.5.5-1 2 1.2 2.3-2.1 2.1-2.3-1.2-2 1-.5 2.5h-3l-.5-2.5-2-1-2.3 1.2-2.1-2.1 1.2-2.3-1-2L3 13.5v-3l2.5-.5 1-2-1.2-2.3 2.1-2.1 2.3 1.2 2-1z",
    flask: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 14h9",
    layers: "M12 4 3 8.5l9 4.5 9-4.5L12 4zM3 13l9 4.5 9-4.5",
    table: "M4 5h16v14H4zM4 10h16M4 15h16M10 5v14",
    note: "M5 4h10l4 4v12H5zM15 4v4h4M8 12h8M8 16h5",
    book: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11",
    graph: "M6 6a2 2 0 1 0 0 .1M18 6a2 2 0 1 0 0 .1M12 18a2 2 0 1 0 0 .1M7.5 7.5l3.5 9M16.5 7.5l-3.5 9M8 6h8",
    clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4v4.5l3 2",
    history: "M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4M12 8v4.5l3 2",
    user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20a7.5 7.5 0 0 1 15 0",
    chat: "M4 5h16v11H9l-5 4V5zM8 9.5h8M8 12.5h5",
    bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
    task: "M5 5h14v14H5zm3.5 7 2.5 2.5 4.5-5",
    plus: "M12 5v14M5 12h14",
    x: "M6 6l12 12M18 6 6 18",
    check: "m5 12.5 4.5 4.5L19 7",
    alert: "M12 4 2.8 19.5h18.4L12 4zm0 6v4.5m0 2.8v.2",
    info: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 7v5m0-8v.2",
    play: "M7 5v14l11-7z",
    download: "M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14",
    upload: "M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19h14",
    refresh: "M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5",
    edit: "M4 20h4L19 9l-4-4L4 16v4zm9-13 4 4",
    trash: "M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13M10 11v6M14 11v6",
    link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
    chevL: "m15 6-6 6 6 6", chevR: "m9 6 6 6-6 6", chevD: "m6 9 6 6 6-6",
    lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    spark: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8",
  };
  const NS = "http://www.w3.org/2000/svg";
  function icon(name, cls) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "icon" + (cls ? " " + cls : "")); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", P[name] || ""); s.appendChild(p);
    return s;
  }
  function hydrateIcons(root) {
    (root || document).querySelectorAll("svg[data-icon]").forEach(s => {
      if (s.firstChild) return;
      s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
      if (!s.classList.contains("icon")) s.classList.add("icon");
      const p = document.createElementNS(NS, "path"); p.setAttribute("d", P[s.dataset.icon] || ""); s.appendChild(p);
    });
  }

  // ---- theme
  // html[data-theme-default="dark|light"] (1.1.0) picks the default when nothing is stored; "auto" otherwise
  const pref = () => localStorage.getItem(KEY_THEME) || html.dataset.themeDefault || "auto";
  const resolved = (p = pref()) => (p === "auto" ? (mq.matches ? "dark" : "light") : p);
  function applyTheme() {
    const t = resolved();
    if (html.dataset.theme !== t) { html.dataset.theme = t; document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: t } })); }
    document.querySelectorAll("[data-theme-set]").forEach(b => b.classList.toggle("on", b.dataset.themeSet === pref()));
    document.querySelectorAll(".theme-cycle").forEach(b => {
      const p = pref(); b.replaceChildren(icon(p === "auto" ? "monitor" : p === "light" ? "sun" : "moon"));
      b.dataset.tip = "Theme: " + p + " (click to change)";
    });
  }
  function setTheme(p) { localStorage.setItem(KEY_THEME, p); applyTheme(); }
  mq.addEventListener("change", () => pref() === "auto" && applyTheme());

  // ---- sidebar
  const shell = () => document.querySelector(".shell");
  const narrow = () => matchMedia("(max-width: 860px)").matches;
  function setCollapsed(c, save = true) {
    const s = shell(); if (!s) return;
    s.classList.toggle("collapsed", c); if (save) localStorage.setItem(KEY_SB, c ? "collapsed" : "open");
    document.querySelectorAll(".sb-toggle").forEach(b => { b.dataset.tip = c ? "Expand sidebar  [" : "Collapse sidebar  ["; b.setAttribute("aria-expanded", String(!c)); });
    document.dispatchEvent(new CustomEvent("sidebarchange", { detail: { collapsed: c } }));
  }
  const toggleSidebar = () => narrow() ? shell().classList.toggle("drawer-open") : setCollapsed(!shell().classList.contains("collapsed"));

  // tooltips for collapsed items and icon buttons with data-tip
  let tipEl = null;
  function showTip(el) {
    const s = shell(), inSidebar = el.closest(".sidebar");
    if (inSidebar && !(s && s.classList.contains("collapsed")) && !el.matches(".sb-toggle, .theme-cycle, [data-theme-set]")) return;
    const lab = el.querySelector(".sb-text");   // labelled rail: no tip unless the label is cut off
    if (inSidebar && s && s.classList.contains("rail-labels") && lab && lab.scrollWidth <= lab.clientWidth) return;
    const text = el.dataset.tip || (el.querySelector(".sb-text") || {}).textContent; if (!text) return;
    tipEl = tipEl || Object.assign(document.createElement("div"), { className: "sb-tip" });
    tipEl.textContent = text; document.body.appendChild(tipEl);
    const r = el.getBoundingClientRect();
    if (el.matches("[data-theme-set]")) { tipEl.style.left = r.left + r.width / 2 - tipEl.offsetWidth / 2 + "px"; tipEl.style.top = r.top - tipEl.offsetHeight - 6 + "px"; }
    else if (inSidebar) { tipEl.style.left = r.right + 8 + "px"; tipEl.style.top = r.top + r.height / 2 - tipEl.offsetHeight / 2 + "px"; }
    else { tipEl.style.left = Math.max(8, r.left + r.width / 2 - tipEl.offsetWidth / 2) + "px"; tipEl.style.top = r.bottom + 6 + "px"; }
  }
  const hideTip = () => tipEl && tipEl.remove();

  // ---- nav: mark the active item from data-route against location (hash or path)
  function markActive() {
    const here = location.hash || location.pathname;
    let best = null;
    document.querySelectorAll(".sb-item[href]").forEach(a => {
      const h = a.getAttribute("href");
      if (here === h || (h.length > 1 && here.startsWith(h))) if (!best || h.length > best.getAttribute("href").length) best = a;
    });
    if (best) document.querySelectorAll(".sb-item").forEach(a => a.classList.toggle("active", a === best));
  }

  // URL overrides for screenshots and tests: ?theme=dark&sidebar=collapsed
  const q = new URLSearchParams(location.search);
  if (q.has("theme")) localStorage.setItem(KEY_THEME, q.get("theme"));
  if (q.has("sidebar")) localStorage.setItem(KEY_SB, q.get("sidebar"));
  // 2.1.0: ?embed=1 when another app frames this one (the hub): no sidebar of our own, just the page
  if (q.get("embed") === "1") html.dataset.embedded = "";

  function init() {
    hydrateIcons();
    applyTheme();
    // html[data-sidebar-default="collapsed"] (1.1.0) starts on the rail when nothing is stored; not saved until toggled
    if (shell()) setCollapsed((localStorage.getItem(KEY_SB) || html.dataset.sidebarDefault) === "collapsed", false);
    document.addEventListener("click", e => {
      const t = e.target.closest("[data-theme-set], .theme-cycle, .sb-toggle, .menu-btn, .scrim, .sb-item");
      if (!t) return;
      if (t.dataset.themeSet) setTheme(t.dataset.themeSet);
      else if (t.matches(".theme-cycle")) setTheme({ auto: "light", light: "dark", dark: "auto" }[pref()]);
      else if (t.matches(".sb-toggle, .menu-btn")) toggleSidebar();
      else if (t.matches(".scrim")) shell().classList.remove("drawer-open");
      else if (t.matches(".sb-item") && narrow()) shell().classList.remove("drawer-open");
      hideTip();
    });
    document.addEventListener("keydown", e => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if (e.key === "[" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); toggleSidebar(); }
      if (e.key === "Escape" && shell()) shell().classList.remove("drawer-open");
    });
    document.addEventListener("mouseover", e => { const t = e.target.closest(".sb-item, [data-tip]"); if (t) showTip(t); });
    document.addEventListener("mouseout", e => { if (e.target.closest(".sb-item, [data-tip]")) hideTip(); });
    window.addEventListener("hashchange", markActive);
    markActive();
  }

  // read a token at runtime, for canvas and WebGL drawing (redraw on "themechange")
  const token = name => getComputedStyle(html).getPropertyValue(name).trim();

  window.AppShell = { icon, hydrateIcons, setTheme, theme: resolved, themePref: pref, setCollapsed, toggleSidebar, token, markActive, icons: Object.keys(P) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
