// VoltAZ: səhifənin məntiqi. Data: data/data.js (pipeline.py), sərhədlər: data/geo.js (tools/build_geo.js).
(function () {
  "use strict";
  const DATA = window.AE_DATA || {}, GEO = window.AE_GEO || {};
  const rows = (k) => (DATA[k] && DATA[k].rows) || [];
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Formatlama (Azərbaycan: onluq vergül, minlik boşluq) ----------
  const L = d3.formatLocale({ decimal: ",", thousands: "\u00a0", grouping: [3], currency: ["", ""], minus: "−" });
  const F = {
    pct: (v) => L.format(",.1f")(v) + "%",
    pct0: (v) => L.format(",.0f")(v) + "%",
    int: (v) => L.format(",.0f")(v),
    num1: (v) => L.format(",.1f")(v),
  };
  const fmt = (v, f) => (v === null || v === undefined || v === "" || !isFinite(+v)) ? "—" : (F[f] || F.num1)(+v);

  // ---------- Hesablanmış göstəricilər ----------
  const owid = rows("owid");
  const ov = (olke, il, f) => { const r = owid.find((x) => x.olke === olke && +x.il === il); return r ? +r[f] : NaN; };
  const r1 = (x, d) => Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
  const azalma = (c) => r1((ov(c, 2015, "karbon_intensivliyi") - ov(c, 2024, "karbon_intensivliyi")) / ov(c, 2015, "karbon_intensivliyi") * 100, 1);
  const sw24 = rows("bosluq").find((x) => String(x.il) === "2024" && x.menbe_novu === "Günəş + külək");
  const r25 = rows("resmi").find((x) => String(x.dovr).indexOf("2025") === 0);
  const guc = rows("guc"), g = (k) => guc.find((x) => x.tarix === k) || {};
  const plants = rows("stansiyalar");
  const sumMw = (f) => plants.filter(f).reduce((s, p) => s + +p.mw, 0);
  const DERIVED = {
    hesab: [
      { acar: "karbon_dunyadan_cox_pct", deyer: r1((ov("Azərbaycan", 2024, "karbon_intensivliyi") / ov("Dünya", 2024, "karbon_intensivliyi") - 1) * 100, 0) },
      { acar: "karbon_gurcustandan_qat", deyer: r1(ov("Azərbaycan", 2024, "karbon_intensivliyi") / ov("Gürcüstan", 2024, "karbon_intensivliyi"), 1) },
      { acar: "karbon_azalma_az", deyer: azalma("Azərbaycan") },
      { acar: "karbon_azalma_bae", deyer: azalma("BƏƏ") },
      { acar: "karbon_azalma_dunya", deyer: azalma("Dünya") },
      { acar: "bosluq_2024_qat", deyer: sw24 ? r1(+sw24.resmi_gwh / +sw24.owid_gwh, 1) : null },
      { acar: "gunes_kulek_resmi_2025_pct", deyer: r25 ? r1((+r25.gunes_gwh + +r25.kulek_gwh) / +r25.umumi_gwh * 100, 1) : null },
    ],
    guc_baza: [
      { acar: "istilik_artim_mw", deyer: r1(+g("2025-10").istilik_mw - +g("2023-11").istilik_mw, 1) },
      { acar: "berpa_artim_mw", deyer: r1(+g("2025-10").berpa_mw - +g("2023-11").berpa_mw, 1) },
      { acar: "berpa_mw", deyer: +g("2026-10").berpa_mw },
      { acar: "qeyri_berpa_mw", deyer: Math.round(+g("2026-10").berpa_mw / (+g("2026-10").berpa_payi / 100) - +g("2026-10").berpa_mw) },
    ],
    xerite: [{ acar: "istilik_mw", deyer: sumMw((p) => p.novu === "istilik" && p.status === "isleyir") }],
  };
  const source = (k) => DERIVED[k] || rows(k);
  const kv = (k) => Object.fromEntries(source(k).map((r) => [r.acar, +r.deyer]));

  // ---------- Mətndəki rəqəmlər ----------
  function fillNumbers() {
    document.querySelectorAll("[data-src]").forEach((el) => {
      const rs = source(el.dataset.src);
      let row;
      if (el.dataset.row != null) row = rs[+el.dataset.row];
      else {
        const w = (el.dataset.where || "").split("&").filter(Boolean).map((p) => p.split("="));
        row = rs.find((r) => w.every(([k, v]) => String(r[k]) === v));
      }
      el.textContent = fmt(row ? row[el.dataset.field] : null, el.dataset.fmt);
    });
    const t = DATA._yaradilib; const dt = document.getElementById("data-tarix");
    if (dt && t) dt.textContent = t.split("-").reverse().join(".");
  }

  // ---------- Ümumi köməkçilər ----------
  const TYPE = {
    istilik: { ad: "İstilik (qaz)", c: "--gas" }, su: { ad: "Su", c: "--hydro" }, gunes: { ad: "Günəş", c: "--solar" },
    kulek: { ad: "Külək", c: "--wind" }, tullanti: { ad: "Tullantı", c: "--waste" },
  };
  const tipEl = (host) => { let t = host.querySelector(".tip"); if (!t) { t = document.createElement("div"); t.className = "tip"; t.hidden = true; host.append(t); } return t; };
  function showTip(tip, host, x, y, build) {
    tip.replaceChildren(); build(tip); tip.hidden = false;
    const hw = host.clientWidth, hh = host.clientHeight, tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(hw - tw - 6, x + 14 + tw > hw ? x - tw - 14 : x + 14)) + "px";
    tip.style.top = Math.max(6, Math.min(hh - th - 6, y - th / 2)) + "px";
  }
  const line = (tip, a, b, cls) => {
    const r = document.createElement("div"); r.className = cls || "tip-r";
    const s1 = document.createElement("span"); s1.textContent = a; r.append(s1);
    if (b !== undefined) { const s2 = document.createElement("span"); s2.textContent = b; r.append(s2); }
    tip.append(r);
  };
  const safeUrl = (u) => /^https?:\/\//.test(u || "") ? u : null;

  // ---------- 1. Stansiyalar xəritəsi ----------
  const mapState = { nov: new Set(Object.keys(TYPE)), tikilir: true, animated: false };
  function drawPlantMap() {
    const host = document.getElementById("az-map");
    if (!host || !GEO.az) return;
    host.querySelectorAll("svg").forEach((s) => s.remove());
    const W = host.clientWidth || 700, H = host.clientHeight || 480;
    const az = GEO.az.features.find((f) => f.properties.iso3 === "AZE");
    const proj = d3.geoMercator().fitExtent([[18, 18], [W - 18, H - 18]], az);
    const path = d3.geoPath(proj);
    const svg = d3.select(host).insert("svg", ":first-child").attr("viewBox", `0 0 ${W} ${H}`);
    const defs = svg.append("defs");
    const f = defs.append("filter").attr("id", "glow").attr("x", "-100%").attr("y", "-100%").attr("width", "300%").attr("height", "300%");
    f.append("feGaussianBlur").attr("stdDeviation", 7);
    svg.append("g").selectAll("path").data(GEO.az.features).join("path").attr("d", path)
      .style("fill", (d) => d.properties.iso3 === "AZE" ? "var(--land-az)" : "var(--land)")
      .style("stroke", (d) => d.properties.iso3 === "AZE" ? "var(--line-2)" : "var(--land-line)")
      .style("stroke-width", (d) => d.properties.iso3 === "AZE" ? 1.2 : .6);
    const labels = [["Rusiya", 47.6, 41.85], ["Gürcüstan", 45.6, 41.75], ["Ermənistan", 44.75, 40.1], ["İran", 47.0, 38.55], ["Türkiyə", 44.1, 39.55]];
    svg.append("g").selectAll("text").data(labels).join("text").attr("class", "geo-label")
      .attr("x", (d) => proj([d[1], d[2]])[0]).attr("y", (d) => proj([d[1], d[2]])[1]).attr("text-anchor", "middle").text((d) => d[0])
      .style("display", (d) => { const [x, y] = proj([d[1], d[2]]); return x < 20 || x > W - 20 || y < 12 || y > H - 6 ? "none" : null; });
    const sea = proj([50.75, 39.4]);
    const seaEnd = sea[0] + 45 > W;
    svg.append("text").attr("class", "sea-label").attr("x", seaEnd ? W - 8 : sea[0]).attr("y", sea[1]).attr("text-anchor", seaEnd ? "end" : "middle").text("Xəzər dənizi");
    const cities = [["Bakı", 49.87, 40.41], ["Gəncə", 46.36, 40.68], ["Naxçıvan", 45.41, 39.21], ["Lənkəran", 48.85, 38.75], ["Şəki", 47.17, 41.19]];
    const cg = svg.append("g").attr("class", "city").selectAll("g").data(cities).join("g").attr("transform", (d) => `translate(${proj([d[1], d[2]])})`);
    cg.append("circle").attr("r", 1.8).style("fill", "var(--faint)");
    cg.append("text").attr("x", 5).attr("y", -5).text((d) => d[0]);

    const maxMw = d3.max(plants, (p) => +p.mw) || 1;
    const rScale = d3.scaleSqrt().domain([0, maxMw]).range([0, Math.max(14, Math.min(W, H) / 17)]);
    const vis = plants.filter((p) => mapState.nov.has(p.novu) && (p.status === "isleyir" || mapState.tikilir))
      .sort((a, b) => b.mw - a.mw);
    const gGlow = svg.append("g"), gDots = svg.append("g");
    const pos = (p) => proj([+p.lon, +p.lat]);
    const color = (p) => `var(${TYPE[p.novu].c})`;
    const r = (p) => Math.max(3, rScale(+p.mw));
    gGlow.selectAll("circle").data(vis.filter((p) => p.status === "isleyir")).join("circle").attr("class", "plant-glow")
      .attr("cx", (p) => pos(p)[0]).attr("cy", (p) => pos(p)[1]).attr("r", (p) => r(p) * 1.25).style("fill", color);
    const dots = gDots.selectAll("circle").data(vis).join("circle").attr("class", "plant")
      .attr("cx", (p) => pos(p)[0]).attr("cy", (p) => pos(p)[1]).attr("r", r)
      .style("fill", (p) => p.status === "isleyir" ? color(p) : "transparent")
      .style("fill-opacity", .9)
      .style("stroke", (p) => p.status === "isleyir" ? "var(--bg)" : color(p))
      .style("stroke-width", (p) => p.status === "isleyir" ? 1 : 2)
      .style("stroke-dasharray", (p) => p.status === "isleyir" ? null : "3 2.5")
      .attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", (p) => `${p.ad}, ${TYPE[p.novu].ad}, ${F.int(p.mw)} MW, ${p.status === "isleyir" ? "işləyir" : "tikilir"}`);
    if (!mapState.animated && !reduceMotion) {
      mapState.animated = true;
      dots.attr("r", 0).transition().delay((p, i) => 200 + i * 55).duration(500).ease(d3.easeCubicOut).attr("r", r);
      gGlow.selectAll("circle").style("opacity", 0).transition().delay((p, i) => 400 + i * 55).duration(700).style("opacity", null);
    }
    const tip = tipEl(host);
    const show = (ev, p) => {
      const [x, y] = d3.pointer(ev, host);
      showTip(tip, host, x, y, (t) => {
        line(t, p.ad, undefined, "tip-h");
        line(t, TYPE[p.novu].ad, F.int(p.mw) + " MW");
        line(t, p.status === "isleyir" ? "İşləyir" : "Tikilir", p.il ? (p.status === "isleyir" ? "" : "plan: ") + p.il : "");
        if (p.qeyd) line(t, p.qeyd, undefined, "tip-m");
        line(t, "Koordinat: " + p.koordinat, undefined, "tip-m");
      });
    };
    dots.on("pointerenter pointermove", show).on("pointerleave blur", () => { tip.hidden = true; })
      .on("focus", function (ev, p) { const [x, y] = pos(p); showTip(tip, host, x * host.clientWidth / W, y * host.clientHeight / H, (t) => { line(t, p.ad, undefined, "tip-h"); line(t, TYPE[p.novu].ad, F.int(p.mw) + " MW"); }); });
  }
  document.querySelectorAll("#novler .chip").forEach((b) => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on);
    if (b.dataset.nov) on ? mapState.nov.add(b.dataset.nov) : mapState.nov.delete(b.dataset.nov);
    if (b.dataset.status) mapState.tikilir = on;
    drawPlantMap();
  }));

  // Gücün növlərə görə zolaqları
  function drawCapBars() {
    const host = document.getElementById("guc-zolaqlari"); if (!host) return;
    host.replaceChildren();
    const order = ["istilik", "su", "gunes", "kulek", "tullanti"];
    const groups = [["isleyir", "Xəritədə işləyən"], ["tikilir", "Tikilən"]];
    const total = d3.max(groups, ([s]) => sumMw((p) => p.status === s));
    groups.forEach(([s, lbl]) => {
      const tot = sumMw((p) => p.status === s);
      const row = document.createElement("div"); row.className = "capbar-row";
      const l = document.createElement("div"); l.className = "lbl"; l.textContent = `${lbl}: ${F.int(tot)} MW`;
      const bar = document.createElement("div"); bar.className = "capbar";
      bar.style.width = (tot / total * 100) + "%";
      order.forEach((n) => {
        const mw = sumMw((p) => p.status === s && p.novu === n); if (!mw) return;
        const sp = document.createElement("span"); sp.style.flex = mw; sp.style.background = `var(${TYPE[n].c})`;
        sp.title = `${TYPE[n].ad}: ${F.int(mw)} MW`;
        const bw = host.clientWidth - (window.innerWidth > 600 ? 224 : 0);
        if (bw * mw / total > 96) sp.textContent = `${TYPE[n].ad.split(" ")[0]} ${F.int(mw)}`;
        bar.append(sp);
      });
      row.append(l, bar); host.append(row);
    });
  }

  // ---------- 2. Region xəritəsi ----------
  const REG = {
    qaz: { ad: "Qazın payı", unit: "%", max: 100, f: F.pct, ramp: () => [css("--land"), css("--gas")] },
    berpa: { ad: "Bərpa olunanların payı", unit: "%", max: 100, f: F.pct, ramp: () => [css("--land"), css("--wind")] },
    gk: { ad: "Günəş və küləyin payı", unit: "%", max: 40, f: F.pct, ramp: () => [css("--land"), css("--solar")] },
    karbon: { ad: "Karbon izi, q/kWh", unit: "q", max: 900, f: (v) => F.int(v) + " q", ramp: () => [css("--wind"), css("--solar"), css("--gas")] },
  };
  const regState = { m: "qaz", il: 2024, timer: null };
  const regRows = rows("region");
  function regScale() {
    const M = REG[regState.m], cols = M.ramp();
    const interp = cols.length === 2 ? d3.interpolateRgb(cols[0], cols[1]) : d3.interpolateRgbBasis(cols);
    const t = (v) => Math.max(0, Math.min(1, v / M.max));
    return (v) => interp(cols.length === 2 ? .12 + .88 * t(v) : t(v));
  }
  function drawRegion() {
    const host = document.getElementById("reg-map"); if (!host || !GEO.region) return;
    host.querySelectorAll("svg").forEach((s) => s.remove());
    const W = host.clientWidth || 800, H = host.clientHeight || 500;
    // d3-geo xarici halqanı saat əqrəbi istiqamətində gözləyir, ona görə reverse()
    const box = { type: "Polygon", coordinates: [[...d3.range(27, 73.1, 1).map((x) => [x, 26]), ...d3.range(26, 52.1, 1).map((y) => [73, y]), ...d3.range(73, 26.9, -1).map((x) => [x, 52]), ...d3.range(52, 26.9, -1).map((y) => [27, y]), [27, 26]].reverse()] };
    const proj = d3.geoConicConformal().parallels([30, 50]).rotate([-50, 0]).fitExtent([[0, 0], [W, H]], box).clipExtent([[0, 0], [W, H]]);
    const path = d3.geoPath(proj);
    const M = REG[regState.m], col = regScale();
    const vals = new Map(regRows.filter((r) => +r.il === regState.il && r[regState.m] !== null && r[regState.m] !== "").map((r) => [r.iso3, +r[regState.m]]));
    const svg = d3.select(host).insert("svg", ":first-child").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", `${M.ad}, ${regState.il}: region ölkələri xəritəsi`);
    const defs = svg.append("defs");
    const pat = defs.append("pattern").attr("id", "nodata").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
    pat.append("rect").attr("width", 6).attr("height", 6).style("fill", "var(--land)");
    pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).style("stroke", "var(--line-2)").style("stroke-width", 2);
    const feats = GEO.region.features;
    const paths = svg.append("g").selectAll("path").data(feats).join("path").attr("d", path)
      .style("fill", (d) => vals.has(d.properties.iso3) ? col(vals.get(d.properties.iso3)) : "url(#nodata)")
      .style("stroke", "var(--bg-2)").style("stroke-width", .7);
    const azF = feats.filter((f) => f.properties.iso3 === "AZE");
    svg.append("g").selectAll("path").data(azF).join("path").attr("d", path).style("fill", "none").style("stroke", "var(--text)").style("stroke-width", 1.6).style("pointer-events", "none");
    const azC = proj([47.6, 40.3]);
    if (azC) {
      svg.append("line").attr("x1", azC[0] + 4).attr("y1", azC[1] - 4).attr("x2", azC[0] + 34).attr("y2", azC[1] - 34).style("stroke", "var(--text)").style("stroke-width", 1);
      const tg = svg.append("text").attr("x", azC[0] + 37).attr("y", azC[1] - 38).style("fill", "var(--text)").style("font-size", "12.5px").style("font-weight", 600);
      tg.text("Azərbaycan" + (vals.has("AZE") ? ": " + M.f(vals.get("AZE")) : ""));
    }
    const tip = tipEl(host);
    paths.on("pointermove", (ev, d) => {
      const [x, y] = d3.pointer(ev, host);
      const v = vals.get(d.properties.iso3);
      showTip(tip, host, x, y, (t) => { line(t, d.properties.ad, undefined, "tip-h"); line(t, M.ad + ", " + regState.il, v === undefined ? "data yoxdur" : M.f(v)); });
    }).on("pointerleave", () => { tip.hidden = true; });

    // Legenda
    const lg = document.getElementById("reg-legend"); lg.replaceChildren();
    const lo = document.createElement("span"); lo.textContent = M.f(0);
    const ramp = document.createElement("span"); ramp.className = "ramp";
    ramp.style.background = `linear-gradient(90deg, ${d3.range(0, 1.01, .1).map((t) => col(t * M.max)).join(",")})`;
    const hi = document.createElement("span"); hi.textContent = M.f(M.max) + (regState.m === "gk" || regState.m === "karbon" ? " və çox" : "");
    const nd = document.createElement("span"); nd.className = "nod"; nd.append(document.createElement("i"), document.createTextNode("data yoxdur"));
    lg.append(lo, ramp, hi, nd);

    // Sıralama
    const rk = document.getElementById("reg-rank"); rk.replaceChildren();
    document.getElementById("rank-title").textContent = `${M.ad}, ${regState.il}`;
    const names = new Map(feats.map((f) => [f.properties.iso3, f.properties.ad]));
    // Sıralamaya yalnız xəritədə görünən ölkələr daxildir
    const visible = new Set(feats.filter((f) => path.area(f) > 40).map((f) => f.properties.iso3));
    const list = [...vals].filter(([iso]) => visible.has(iso)).map(([iso, v]) => ({ iso, v, ad: names.get(iso) || iso })).sort((a, b) => b.v - a.v);
    const azI = list.findIndex((x) => x.iso === "AZE");
    const show = list.slice(0, 10);
    const add = (x, i) => {
      const li = document.createElement("li"); if (x.iso === "AZE") li.className = "az";
      const n = document.createElement("span"); n.className = "n"; n.textContent = i + 1;
      const b = document.createElement("span"); b.className = "b"; b.textContent = x.ad;
      const bar = document.createElement("i"); bar.style.width = Math.min(100, x.v / M.max * 100) + "%"; bar.style.background = col(x.v); b.append(bar);
      const v = document.createElement("span"); v.className = "x"; v.textContent = M.f(x.v);
      li.append(n, b, v); rk.append(li);
    };
    show.forEach(add);
    if (azI >= 10) { const gap = document.createElement("li"); gap.className = "rank-gap"; gap.textContent = "…"; rk.append(gap); add(list[azI], azI); }
    const foot = document.createElement("li"); foot.className = "rank-gap"; foot.style.borderBottom = "0"; foot.textContent = `${list.length} ölkə arasında`; rk.append(foot);
  }
  document.querySelectorAll("#reg-metrik button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#reg-metrik button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    regState.m = b.dataset.m; drawRegion();
  }));
  const ilIn = document.getElementById("reg-il"), ilOut = document.getElementById("reg-il-out"), playBtn = document.getElementById("reg-play");
  const setYear = (y) => { regState.il = y; ilIn.value = y; ilOut.value = y; drawRegion(); };
  ilIn.addEventListener("input", () => setYear(+ilIn.value));
  playBtn.addEventListener("click", () => {
    if (regState.timer) { clearInterval(regState.timer); regState.timer = null; playBtn.textContent = "▶ Oynat"; return; }
    if (regState.il >= 2024) setYear(2000);
    playBtn.textContent = "❚❚ Dayandır";
    regState.timer = setInterval(() => {
      if (regState.il >= 2025) { clearInterval(regState.timer); regState.timer = null; playBtn.textContent = "▶ Oynat"; return; }
      setYear(regState.il + 1);
    }, reduceMotion ? 1200 : 650);
  });

  // ---------- 3. Qarışıq (stacked area) ----------
  const MIX = [["neft", "Neft (mazut)", "--oil"], ["qaz", "Qaz", "--gas"], ["su", "Su", "--hydro"], ["diger", "Bio və digər", "--waste"], ["kulek", "Külək", "--wind"], ["gunes", "Günəş", "--solar"]];
  (function legend() {
    const lg = document.getElementById("mix-legend"); if (!lg) return;
    MIX.forEach(([, ad, c]) => { const s = document.createElement("span"); const i = document.createElement("i"); i.style.background = `var(${c})`; s.append(i, document.createTextNode(ad)); lg.append(s); });
  })();
  function drawMix() {
    const host = document.getElementById("mix-chart"); if (!host) return;
    host.querySelectorAll("svg").forEach((s) => s.remove());
    const data = rows("qarisiq").map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +v])));
    const W = host.clientWidth || 900, H = Math.max(280, Math.min(420, W * .45)), m = { t: 16, r: 16, b: 30, l: 40 };
    const stack = d3.stack().keys(MIX.map((x) => x[0]))(data);
    const x = d3.scaleLinear().domain(d3.extent(data, (d) => d.il)).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(stack[stack.length - 1], (d) => d[1]) * 1.08]).nice().range([H - m.b, m.t]);
    const svg = d3.select(host).insert("svg", ":first-child").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", "Azərbaycanda elektrik istehsalı mənbələrə görə, 2000–2025, TWh");
    svg.append("g").attr("class", "grid").selectAll("line").data(y.ticks(5)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
    svg.append("g").selectAll("path").data(stack).join("path").style("fill", (s) => `var(${MIX.find((x) => x[0] === s.key)[2]})`).style("fill-opacity", .92)
      .attr("d", d3.area().x((d) => x(d.data.il)).y0((d) => y(d[0])).y1((d) => y(d[1])));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 4 : 8).tickFormat(d3.format("d")).tickSizeOuter(0));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(8)).call((g) => g.select(".domain").remove());
    svg.append("text").attr("x", m.l).attr("y", m.t - 4).style("fill", "var(--muted)").style("font-size", "12px").text("TWh");
    const anns = [[2007, "2007: Şahdəniz qazı daxili bazara"], [2023, "2023: Qaradağ GES"]];
    const ag = svg.append("g").attr("class", "ann").selectAll("g").data(anns).join("g").attr("transform", (d) => `translate(${x(d[0])},0)`);
    ag.append("line").attr("y1", m.t + 4).attr("y2", H - m.b);
    ag.append("text").attr("x", (d) => x(d[0]) > W - 180 ? -6 : 6).attr("y", m.t + 16).attr("text-anchor", (d) => x(d[0]) > W - 180 ? "end" : "start").text((d) => W < 560 ? String(d[0]) : d[1]);
    const rule = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).style("stroke", "var(--text)").style("opacity", 0);
    const tip = tipEl(host);
    svg.append("rect").attr("x", m.l).attr("y", 0).attr("width", W - m.l - m.r).attr("height", H).style("fill", "transparent")
      .on("pointermove", (ev) => {
        const [mx] = d3.pointer(ev); const il = Math.round(x.invert(mx)); const d = data.find((r) => r.il === il); if (!d) return;
        rule.attr("x1", x(il)).attr("x2", x(il)).style("opacity", .5);
        const [hx, hy] = d3.pointer(ev, host);
        const tot = MIX.reduce((s, k) => s + d[k[0]], 0);
        showTip(tip, host, hx, hy, (t) => { line(t, String(il), "TWh", "tip-h"); [...MIX].reverse().forEach(([k, ad]) => line(t, ad, F.num1(d[k]) + "  (" + F.pct0(d[k] / tot * 100) + ")")); });
      }).on("pointerleave", () => { tip.hidden = true; rule.style("opacity", 0); });
  }

  // ---------- 4. Ölkə müqayisəsi (xətt qrafiki) ----------
  const ORDER = ["Azərbaycan", "Gürcüstan", "Türkiyə", "Qazaxıstan", "Özbəkistan", "İran", "BƏƏ", "Dünya"];
  const CMPC = { "Azərbaycan": "--solar", "Gürcüstan": "--hydro", "Türkiyə": "--wind", "Qazaxıstan": "--oil", "Özbəkistan": "--waste", "İran": "--gas", "BƏƏ": "#9fb6c9", "Dünya": "--muted" };
  const cc = (c) => CMPC[c].startsWith("--") ? `var(${CMPC[c]})` : CMPC[c];
  document.querySelectorAll("#cmp-olkeler .olke").forEach((l) => { const i = l.querySelector("input"); l.querySelector(".sw").style.background = cc(i.value); i.addEventListener("change", drawCompare); });
  const cmpSel = document.getElementById("cmp-metrik"); cmpSel.addEventListener("change", drawCompare);
  function drawCompare() {
    const host = document.getElementById("cmp-chart"); if (!host) return;
    host.querySelectorAll("svg, p").forEach((s) => s.remove());
    const metric = cmpSel.value, isPct = metric !== "karbon_intensivliyi";
    const fv = (v) => isPct ? F.pct(v) : F.int(v) + " q";
    const chosen = [...document.querySelectorAll("#cmp-olkeler input:checked")].map((i) => i.value);
    const series = ORDER.filter((c) => chosen.includes(c)).map((c) => ({ c, pts: owid.filter((r) => r.olke === c && r[metric] !== null).map((r) => ({ il: +r.il, v: +r[metric] })).sort((a, b) => a.il - b.il) }));
    if (!series.length) { const p = document.createElement("p"); p.className = "note"; p.textContent = "Ən azı bir ölkə seç."; host.prepend(p); return; }
    const W = host.clientWidth || 900, H = Math.max(280, Math.min(400, W * .42)), m = { t: 14, r: W < 520 ? 70 : 110, b: 30, l: 44 };
    const x = d3.scaleLinear().domain([2000, 2025]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(series, (s) => d3.max(s.pts, (p) => p.v)) || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(host).insert("svg", ":first-child").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", `${cmpSel.selectedOptions[0].text}: ${chosen.join(", ")}`);
    svg.append("g").attr("class", "grid").selectAll("line").data(y.ticks(5)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 4 : 6).tickFormat(d3.format("d")).tickSizeOuter(0));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(8).tickFormat((v) => L.format(",")(v))).call((g) => g.select(".domain").remove());
    const ln = d3.line().x((p) => x(p.il)).y((p) => y(p.v));
    svg.append("g").selectAll("path").data(series).join("path").attr("d", (s) => ln(s.pts)).style("fill", "none").style("stroke", (s) => cc(s.c))
      .style("stroke-width", (s) => s.c === "Azərbaycan" ? 3.2 : 1.7).style("stroke-dasharray", (s) => s.c === "Dünya" ? "5 4" : null);
    const ends = series.map((s) => { const l = s.pts[s.pts.length - 1]; return l && { c: s.c, il: l.il, v: l.v, y: y(l.v) }; }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
    svg.append("g").selectAll("text").data(ends).join("text").attr("x", (e) => x(e.il) + 6).attr("y", (e) => e.y + 4)
      .style("fill", (e) => cc(e.c)).style("font-size", "12px").style("font-weight", (e) => e.c === "Azərbaycan" ? 700 : 500)
      .text((e) => (W < 520 ? "" : e.c + " ") + fv(e.v));
    const rule = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).style("stroke", "var(--faint)").style("opacity", 0);
    const tip = tipEl(host);
    svg.append("rect").attr("x", m.l).attr("width", W - m.l - m.r).attr("height", H).style("fill", "transparent")
      .on("pointermove", (ev) => {
        const il = Math.max(2000, Math.min(2025, Math.round(x.invert(d3.pointer(ev)[0]))));
        rule.attr("x1", x(il)).attr("x2", x(il)).style("opacity", 1);
        const [hx, hy] = d3.pointer(ev, host);
        const list = series.map((s) => ({ c: s.c, p: s.pts.find((p) => p.il === il) })).filter((r) => r.p).sort((a, b) => b.p.v - a.p.v);
        showTip(tip, host, hx, hy, (t) => { line(t, String(il), undefined, "tip-h"); list.forEach((r) => line(t, r.c, fv(r.p.v))); });
      }).on("pointerleave", () => { tip.hidden = true; rule.style("opacity", 0); });
  }

  // ---------- 5. Data boşluğu (dumbbell) ----------
  function drawGap() {
    const host = document.getElementById("gap-chart"); if (!host) return;
    host.querySelectorAll("svg").forEach((s) => s.remove());
    const data = rows("bosluq");
    const W = host.clientWidth || 900, rh = 46, m = { t: 8, r: 70, b: 26, l: W < 520 ? 120 : 170 }, H = m.t + data.length * rh + m.b;
    const x = d3.scaleLinear().domain([0, d3.max(data, (d) => Math.max(+d.owid_gwh, +d.resmi_gwh))]).nice().range([m.l, W - m.r]);
    const svg = d3.select(host).insert("svg", ":first-child").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", "OWID və rəsmi rəqəmlərin müqayisəsi, GWh");
    svg.append("g").attr("class", "grid").selectAll("line").data(x.ticks(5)).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 520 ? 3 : 6).tickFormat((v) => L.format(",")(v)).tickSizeOuter(0)).call((g) => g.select(".domain").remove());
    const gr = svg.append("g").selectAll("g").data(data).join("g").attr("transform", (d, i) => `translate(0,${m.t + i * rh + rh / 2})`);
    gr.append("text").attr("x", 0).attr("y", 4).style("fill", "var(--text)").style("font-size", "13.5px").text((d) => `${d.menbe_novu}, ${d.il}`);
    gr.append("line").attr("x1", (d) => x(+d.owid_gwh)).attr("x2", (d) => x(+d.resmi_gwh)).style("stroke", "var(--line-2)").style("stroke-width", 3);
    gr.append("circle").attr("cx", (d) => x(+d.owid_gwh)).attr("r", 7).style("fill", "var(--faint)");
    gr.append("circle").attr("cx", (d) => x(+d.resmi_gwh)).attr("r", 7).style("fill", "var(--wind)");
    gr.append("text").attr("x", (d) => x(Math.max(+d.owid_gwh, +d.resmi_gwh)) + 12).attr("y", 4).style("fill", "var(--muted)").style("font-size", "12.5px")
      .text((d) => { const df = +d.resmi_gwh - +d.owid_gwh; return (df >= 0 ? "+" : "−") + F.int(Math.abs(df)); });
    const tb = document.getElementById("gap-table"); tb.replaceChildren();
    data.forEach((d) => {
      const tr = document.createElement("tr");
      [[d.il, ""], [d.menbe_novu, ""], [F.num1(d.owid_gwh), "r"], [F.num1(d.resmi_gwh), "r"], [F.num1(+d.resmi_gwh - +d.owid_gwh), "r"]].forEach(([t, c]) => { const td = document.createElement("td"); td.textContent = t; if (c) td.className = c; tr.append(td); });
      tb.append(tr);
    });
  }

  // ---------- 6. 2030 ssenarisi ----------
  const rIn = document.getElementById("sim-r"), tIn = document.getElementById("sim-t");
  const sim = () => {
    const b = kv("guc_baza"), f = kv("faktlar");
    const R = b.berpa_mw + +rIn.value, T = b.qeyri_berpa_mw + +tIn.value, h = f.hedef_2030 / 100;
    const pay = R / (R + T) * 100;
    return { pay, hedef: f.hedef_2030, catir: pay >= f.hedef_2030 - 1e-9, lazim: Math.max(0, (h * (R + T) - R) / (1 - h)) };
  };
  function drawSim() {
    document.getElementById("sim-r-out").value = F.int(+rIn.value) + " MW";
    document.getElementById("sim-t-out").value = F.int(+tIn.value) + " MW";
    const s = sim();
    document.getElementById("sim-pay").textContent = F.pct(s.pay);
    document.getElementById("sim-pay").style.color = s.catir ? "var(--ok)" : "var(--warn)";
    document.getElementById("sim-ok").hidden = !s.catir;
    document.getElementById("sim-no").hidden = s.catir;
    document.getElementById("sim-lazim").textContent = F.int(Math.ceil(s.lazim / 10) * 10);
    const host = document.getElementById("sim-chart"); host.querySelectorAll("svg").forEach((x) => x.remove());
    const W = host.clientWidth || 600, H = 300, m = { t: 26, r: 10, b: 30, l: 46 };
    const ay = W < 420 ? { "2023-11": "11.2023", "2025-10": "10.2025", "2026-10": "10.2026" } : { "2023-11": "Noy 2023", "2025-10": "Okt 2025", "2026-10": "Okt 2026" };
    const bars = guc.map((r) => ({ k: ay[r.tarix] || r.tarix, v: +r.berpa_payi, sim: false })).concat([{ k: "Ssenari", v: s.pay, sim: true }]);
    const y = d3.scaleLinear().domain([0, Math.max(40, d3.max(bars, (b) => b.v) + 6)]).range([H - m.b, m.t]);
    const x = d3.scaleBand().domain(bars.map((b) => b.k)).range([m.l, W - m.r]).padding(.38);
    const svg = d3.select(host).insert("svg", ":first-child").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", "Bərpa olunan mənbələrin gücdəki payı və 2030 hədəfi");
    svg.append("g").attr("class", "grid").selectAll("line").data(y.ticks(4)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(0).tickPadding(8).tickFormat((v) => v + "%")).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickPadding(8)).call((g) => g.select(".domain").remove());
    svg.selectAll("rect.b").data(bars).join("rect").attr("x", (b) => x(b.k)).attr("width", x.bandwidth()).attr("y", (b) => y(b.v)).attr("height", (b) => y(0) - y(b.v)).attr("rx", 5)
      .style("fill", (b) => b.sim ? (s.catir ? "var(--ok)" : "var(--warn)") : "var(--hydro)").style("fill-opacity", (b) => b.sim ? 1 : .75);
    svg.selectAll("text.v").data(bars).join("text").attr("x", (b) => x(b.k) + x.bandwidth() / 2).attr("y", (b) => y(b.v) - 7).attr("text-anchor", "middle")
      .style("fill", "var(--text)").style("font-size", "13px").style("font-weight", 600).text((b) => F.pct(b.v));
    svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(s.hedef)).attr("y2", y(s.hedef)).style("stroke", "var(--text)").style("stroke-dasharray", "5 4").style("opacity", .7);
    svg.append("text").attr("x", m.l + 4).attr("y", y(s.hedef) - 6).style("fill", "var(--text)").style("font-size", "12.5px").text("2030 hədəfi: " + F.pct0(s.hedef));
  }
  [rIn, tIn].forEach((i) => i.addEventListener("input", drawSim));
  document.querySelectorAll(".btn[data-preset]").forEach((b) => b.addEventListener("click", () => {
    const f = kv("faktlar"), gb = kv("guc_baza"), p = b.dataset.preset;
    rIn.value = p === "sifir" ? 0 : f.plan_2027;
    tIn.value = p === "plan-istilik" ? Math.round(gb.istilik_artim_mw / 10) * 10 : 0;
    drawSim();
  }));

  // ---------- 7. Mənbələr ----------
  function drawSources() {
    const ol = document.getElementById("src-list"); if (!ol) return;
    const items = new Map();
    const add = (u, l) => { u = safeUrl(u); if (!u) return; if (!items.has(u)) items.set(u, new Set()); items.get(u).add(l); };
    add("https://github.com/owid/energy-data", "Our World in Data, Energy dataset (Ember və Energy Institute əsasında): ölkələr üzrə elektrik qarışığı və karbon izi, 2000–2025");
    add("https://github.com/wri/global-power-plant-database", "WRI Global Power Plant Database: 14 stansiyanın koordinatı və gücü");
    rows("stansiyalar").forEach((p) => { if (p.menbe && !/wri\/global-power/.test(p.menbe)) add(p.menbe, "Stansiya: " + p.ad); });
    rows("resmi").forEach((r) => add(r.menbe, "Energetika Nazirliyi, istehsal: " + r.dovr));
    rows("guc").forEach((r) => add(r.menbe, "Quraşdırılmış güc: " + r.tarix));
    rows("faktlar").forEach((r) => add(r.menbe, r.izah));
    rows("bosluq").forEach((r) => add(r.menbe, "Rəsmi rəqəm: " + r.menbe_novu + ", " + r.il));
    add("https://www.iea.org/reports/azerbaijan-energy-profile/energy-security", "IEA: istilik stansiyalarının qaza keçirilməsi");
    add("https://en.trend.az/business/energy/1215133.html", "Trend (2008): mazutdan imtina və Şahdəniz qazı");
    add("https://www.trend.az/business/green-economy/4194175.html", "Trend (2026): Qaradağ GES-də şəbəkə limiti");
    add("https://github.com/topojson/world-atlas", "Natural Earth sərhədləri (world-atlas)");
    ol.replaceChildren(...[...items].map(([u, ls]) => {
      const li = document.createElement("li"); li.append(document.createTextNode([...ls].join("; ") + ". "));
      const a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; a.textContent = u.replace(/^https?:\/\/(www\.)?/, "");
      li.append(a); return li;
    }));
  }

  // ---------- Tema və başlatma ----------
  const temaBtn = document.getElementById("tema");
  const syncTema = () => { temaBtn.textContent = document.documentElement.dataset.theme === "light" ? "Qaranlıq rejim" : "İşıqlı rejim"; };
  temaBtn.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = t; try { localStorage.setItem("voltaz-tema", t); } catch (e) {}
    syncTema(); drawRegion();
  });
  function drawAll() { drawPlantMap(); drawCapBars(); drawRegion(); drawMix(); drawCompare(); drawGap(); drawSim(); }
  syncTema(); fillNumbers(); drawSources(); drawAll();
  let lastW = window.innerWidth, rt;
  window.addEventListener("resize", () => { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rt); rt = setTimeout(drawAll, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawMix(); drawCompare(); drawGap(); });
})();
