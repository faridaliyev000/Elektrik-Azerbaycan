// Səhifənin məntiqi: hesablamalar, qrafiklər, ssenari simulyatoru.
(function () {
  const ORDER = ["Azərbaycan", "Gürcüstan", "Türkiyə", "Qazaxıstan", "Özbəkistan", "İran", "BƏƏ", "Dünya"];
  const colorOf = (c) => c === "Dünya" ? "var(--color-fg-muted)" : dash.colors[ORDER.indexOf(c) % dash.colors.length];
  const L = d3.formatLocale({ decimal: ",", thousands: "\u00a0", grouping: [3], currency: ["", ""], minus: "−" });
  const F = {
    pct: (v) => L.format(",.1f")(v) + "%",
    pct0: (v) => L.format(",.0f")(v) + "%",
    int: (v) => L.format(",.0f")(v),
    num1: (v) => L.format(",.1f")(v),
  };
  const METRIC = {
    qaz_payi: { unit: "%", fmt: F.pct, label: "Qazın payı" },
    neft_payi: { unit: "%", fmt: F.pct, label: "Neftin payı" },
    berpa_payi: { unit: "%", fmt: F.pct, label: "Bərpa olunan pay" },
    gunes_kulek_payi: { unit: "%", fmt: F.pct, label: "Günəş və külək" },
    karbon_intensivliyi: { unit: "q", fmt: (v) => F.int(v) + " q", label: "Karbon intensivliyi" },
  };
  const ok = (id) => { const d = dash.data(id); return d.status === "ok" && Array.isArray(d.data) ? d.data : null; };
  const setState = (el, status) => {
    el.classList.toggle("dash-skeleton", status === "loading");
  };

  // ---------- Hesablanmış rəqəmlər ----------
  dash.calc("hesab", {
    title: "Tapıntılardakı hesablanmış rəqəmlər",
    description: "Nisbətlər və dəyişmələr OWID və rəsmi datadan hesablanır.",
    inputs: ["owid", "resmi", "bosluq"],
    fn: (owid, resmi, bosluq) => {
      const v = (olke, il, f) => { const r = owid.find((x) => x.olke === olke && +x.il === il); return r ? +r[f] : NaN; };
      const round = (x, d) => Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
      const azalma = (olke) => round((v(olke, 2015, "karbon_intensivliyi") - v(olke, 2024, "karbon_intensivliyi")) / v(olke, 2015, "karbon_intensivliyi") * 100, 1);
      const az = v("Azərbaycan", 2024, "karbon_intensivliyi");
      const sw = bosluq.find((x) => String(x.il) === "2024" && x.menbe_novu === "Günəş + külək");
      const r25 = resmi.find((x) => String(x.dovr).indexOf("2025") === 0);
      return [
        { acar: "karbon_dunyadan_cox_pct", deyer: round((az / v("Dünya", 2024, "karbon_intensivliyi") - 1) * 100, 0) },
        { acar: "karbon_gurcustandan_qat", deyer: round(az / v("Gürcüstan", 2024, "karbon_intensivliyi"), 1) },
        { acar: "karbon_azalma_az", deyer: azalma("Azərbaycan") },
        { acar: "karbon_azalma_bae", deyer: azalma("BƏƏ") },
        { acar: "karbon_azalma_dunya", deyer: azalma("Dünya") },
        { acar: "bosluq_2024_qat", deyer: sw ? round(+sw.resmi_gwh / +sw.owid_gwh, 1) : null },
        { acar: "gunes_kulek_resmi_2025_pct", deyer: r25 ? round((+r25.gunes_gwh + +r25.kulek_gwh) / +r25.umumi_gwh * 100, 1) : null },
      ];
    },
  });

  dash.calc("bosluq_ferq", {
    title: "Rəsmi və OWID rəqəmlərinin fərqi",
    description: "Hər sətir üçün rəsmi GWh minus OWID GWh.",
    inputs: ["bosluq"],
    fn: (bosluq) => bosluq.map((r) => ({ il: r.il, menbe_novu: r.menbe_novu, ferq_gwh: Math.round((+r.resmi_gwh - +r.owid_gwh) * 10) / 10 })),
  });

  dash.calc("guc_baza", {
    title: "Güc: dəyişmə və ssenari bazası",
    description: "2023–2025 güc artımı və 2026-nın oktyabrındakı bərpa olunmayan güc (bərpa gücü və payından).",
    inputs: ["guc"],
    fn: (guc) => {
      const t = (k) => guc.find((x) => x.tarix === k);
      const a = t("2023-11"), b = t("2025-10"), c = t("2026-10");
      const berpa = +c.berpa_mw, pay = +c.berpa_payi / 100;
      return [
        { acar: "istilik_artim_mw", deyer: Math.round((+b.istilik_mw - +a.istilik_mw) * 10) / 10 },
        { acar: "berpa_artim_mw", deyer: Math.round((+b.berpa_mw - +a.berpa_mw) * 10) / 10 },
        { acar: "berpa_mw", deyer: berpa },
        { acar: "qeyri_berpa_mw", deyer: Math.round(berpa / pay - berpa) },
      ];
    },
  });

  // ---------- Mətndəki rəqəmlər ----------
  const findRow = (rows, el) => {
    if (el.dataset.row != null) return rows[+el.dataset.row];
    const w = (el.dataset.where || "").split("&").filter(Boolean).map((p) => p.split("=").map(decodeURIComponent));
    return rows.find((r) => w.every(([k, v]) => String(r[k]) === v));
  };
  dash.draw("val", (el) => {
    const d = dash.data(el.dataset.source);
    setState(el, d.status);
    if (d.status !== "ok" || !Array.isArray(d.data)) { el.textContent = "—"; return; }
    const row = findRow(d.data, el);
    const v = row ? row[el.dataset.field] : null;
    el.textContent = v === null || v === undefined || v === "" || !isFinite(+v) ? "—" : (F[el.dataset.fmt] || F.num1)(+v);
  });

  // ---------- Nəzarət elementləri ----------
  document.querySelectorAll(".ae-olke").forEach((lab) => {
    const inp = lab.querySelector("input"), sw = lab.querySelector(".ae-sw");
    if (inp && sw) sw.style.background = colorOf(inp.value);
  });
  document.querySelectorAll(".ae-key-resmi").forEach((k) => { k.style.background = dash.colors[0]; });
  const metricSel = document.getElementById("ae-metrik");
  const syncDefs = () => {
    const m = metricSel ? metricSel.value : "qaz_payi";
    document.querySelectorAll(".ae-def").forEach((p) => { p.hidden = p.dataset.metric !== m; });
  };
  if (metricSel) metricSel.addEventListener("change", () => { syncDefs(); dash.draw("xett"); });
  document.querySelectorAll(".ae-olke input").forEach((i) => i.addEventListener("change", () => dash.draw("xett")));
  syncDefs();

  // ---------- Xətt qrafiki ----------
  dash.draw("xett", (el) => {
    const d = dash.data("owid");
    setState(el, d.status);
    if (d.status !== "ok") { el.replaceChildren(document.createTextNode(d.status === "error" ? "Data yüklənmədi." : "—")); return; }
    const metric = metricSel ? metricSel.value : "qaz_payi";
    const M = METRIC[metric];
    const chosen = [...document.querySelectorAll(".ae-olke input")].filter((i) => i.checked).map((i) => i.value);
    const series = ORDER.filter((c) => chosen.includes(c)).map((c) => ({
      c, pts: d.data.filter((r) => r.olke === c).map((r) => ({ il: +r.il, v: r[metric] === null || r[metric] === "" ? NaN : +r[metric] })).sort((a, b) => a.il - b.il),
    }));
    el.replaceChildren();
    if (!series.length) { const p = document.createElement("p"); p.className = "ae-note"; p.textContent = "Ən azı bir ölkə seç."; el.append(p); return; }
    const W = Math.max(280, el.clientWidth || 600), H = 340;
    const all = series.flatMap((s) => s.pts.map((p) => p.v)).filter(isFinite);
    const y = d3.scaleLinear().domain([0, d3.max(all) || 1]).nice().range([H - 28, 12]);
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", `${M.label}: ${series.map((s) => s.c).join(", ")}, 2000–2025`);
    const yAxis = svg.append("g").call(d3.axisLeft(y).ticks(5).tickSize(0).tickFormat((v) => L.format(",")(v)));
    let ml = 36;
    try { yAxis.selectAll("text").each(function () { ml = Math.max(ml, this.getComputedTextLength() + 14); }); } catch (e) {}
    const mr = 84;
    const x = d3.scaleLinear().domain([2000, 2025]).range([ml, W - mr]);
    yAxis.attr("transform", `translate(${ml - 6},0)`).call((g) => g.select(".domain").remove());
    svg.insert("g", ":first-child").selectAll("line").data(y.ticks(5)).join("line")
      .attr("x1", ml).attr("x2", W - mr).attr("y1", y).attr("y2", y).style("stroke", "var(--cds-chart-grid)");
    svg.append("g").attr("transform", `translate(0,${H - 28})`)
      .call(d3.axisBottom(x).ticks(W < 420 ? 3 : 6).tickFormat(d3.format("d")).tickSizeOuter(0))
      .call((g) => g.select(".domain").style("stroke", "var(--cds-chart-axis)"))
      .call((g) => g.selectAll("line").style("stroke", "var(--cds-chart-axis)"));
    const line = d3.line().defined((p) => isFinite(p.v)).x((p) => x(p.il)).y((p) => y(p.v));
    svg.append("g").selectAll("path").data(series).join("path")
      .attr("d", (s) => line(s.pts)).attr("fill", "none")
      .style("stroke", (s) => colorOf(s.c))
      .style("stroke-width", (s) => s.c === "Azərbaycan" ? 3 : 1.6)
      .style("stroke-dasharray", (s) => s.c === "Dünya" ? "5 4" : null);
    // Son nöqtə etiketləri: yalnız Azərbaycan və Dünya
    const ends = series.filter((s) => s.c === "Azərbaycan" || s.c === "Dünya").map((s) => {
      const last = s.pts.filter((p) => isFinite(p.v)).slice(-1)[0];
      return last ? { c: s.c, il: last.il, v: last.v, y: y(last.v) } : null;
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 26) ends[i].y = ends[i - 1].y + 26;
    const eg = svg.append("g").selectAll("text").data(ends).join("text").attr("class", "ae-endlabel")
      .attr("x", (e) => x(e.il) + 6).attr("y", (e) => e.y);
    eg.append("tspan").attr("x", (e) => x(e.il) + 6).attr("dy", "-0.2em").text((e) => e.c);
    eg.append("tspan").attr("x", (e) => x(e.il) + 6).attr("dy", "1.15em").text((e) => M.fmt(e.v));
    // Tooltip
    const rule = svg.append("line").attr("y1", 12).attr("y2", H - 28).style("stroke", "var(--cds-chart-reference)").style("opacity", 0);
    const dots = svg.append("g");
    const tip = document.createElement("div"); tip.className = "ae-tip"; tip.hidden = true; el.append(tip);
    const hide = () => { tip.hidden = true; rule.style("opacity", 0); dots.selectAll("*").remove(); };
    svg.append("rect").attr("x", ml).attr("y", 0).attr("width", Math.max(0, W - mr - ml)).attr("height", H).style("fill", "transparent")
      .on("pointermove", (ev) => {
        const [mx] = d3.pointer(ev);
        const il = Math.max(2000, Math.min(2025, Math.round(x.invert(mx))));
        const rows = series.map((s) => ({ c: s.c, p: s.pts.find((p) => p.il === il) })).filter((r) => r.p && isFinite(r.p.v)).sort((a, b) => b.p.v - a.p.v);
        rule.attr("x1", x(il)).attr("x2", x(il)).style("opacity", 1);
        dots.selectAll("circle").data(rows).join("circle").attr("cx", x(il)).attr("cy", (r) => y(r.p.v)).attr("r", 3.5).style("fill", (r) => colorOf(r.c));
        tip.replaceChildren();
        const h = document.createElement("div"); h.className = "ae-tip-h"; h.textContent = String(il); tip.append(h);
        rows.forEach((r) => {
          const row = document.createElement("div"); row.className = "ae-tip-r";
          const a = document.createElement("span"); a.textContent = r.c;
          const b = document.createElement("span"); b.textContent = M.fmt(r.p.v);
          row.append(a, b); tip.append(row);
        });
        if (!rows.length) { const n = document.createElement("div"); n.textContent = "Bu il üçün data yoxdur"; tip.append(n); }
        tip.hidden = false;
        const scale = (el.clientWidth || W) / W;
        const px = x(il) * scale, tw = tip.offsetWidth || 170;
        tip.style.left = (px + tw + 16 > (el.clientWidth || W) ? px - tw - 12 : px + 12) + "px";
        tip.style.top = "8px";
      })
      .on("pointerleave", hide);
  });

  // ---------- Boşluq: bar qrafik və cədvəl ----------
  dash.draw("bosluq_bar", (el) => {
    const d = dash.data("bosluq");
    setState(el, d.status);
    if (d.status !== "ok") { el.replaceChildren(document.createTextNode(d.status === "error" ? "Data yüklənmədi." : "—")); return; }
    const rows = d.data.filter((r) => r.menbe_novu !== "Su (HES)");
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth || 600), bh = 16, gap = 30, ml = W < 420 ? 110 : 150, mr = 64;
    const H = rows.length * (2 * bh + gap) + 6;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(+r.owid_gwh, +r.resmi_gwh)) || 1]).range([0, W - ml - mr]);
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", "OWID və Energetika Nazirliyinin günəş və külək rəqəmlərinin müqayisəsi, GWh");
    const g = svg.selectAll("g").data(rows).join("g").attr("transform", (r, i) => `translate(0,${i * (2 * bh + gap) + 4})`);
    g.append("text").attr("x", 0).attr("y", bh + 4).text((r) => `${r.menbe_novu}, ${r.il}`);
    [["owid_gwh", "var(--cds-chart-muted)", 0], ["resmi_gwh", dash.colors[0], bh + 2]].forEach(([f, col, off]) => {
      g.append("rect").attr("x", ml).attr("y", off).attr("height", bh).attr("width", (r) => Math.max(1, x(+r[f]))).style("fill", col).attr("rx", 2);
      g.append("text").attr("x", (r) => ml + Math.max(1, x(+r[f])) + 6).attr("y", off + bh - 3).text((r) => F.num1(+r[f]));
    });
  });

  dash.draw("bosluq_cedvel", (tb) => {
    const d = dash.data("bosluq"), f = dash.data("bosluq_ferq");
    if (d.status !== "ok") { tb.replaceChildren(); return; }
    const fr = f.status === "ok" && Array.isArray(f.data) ? f.data : [];
    tb.replaceChildren(...d.data.map((r) => {
      const tr = document.createElement("tr");
      const ff = fr.find((x) => String(x.il) === String(r.il) && x.menbe_novu === r.menbe_novu);
      [[String(r.il), ""], [r.menbe_novu, ""], [F.num1(+r.owid_gwh), "r"], [F.num1(+r.resmi_gwh), "r"], [ff ? F.num1(+ff.ferq_gwh) : "—", "r"]].forEach(([t, c]) => {
        const td = document.createElement("td"); td.textContent = t; if (c) td.className = c; tr.append(td);
      });
      return tr;
    }));
  });

  // ---------- Ssenari ----------
  const rIn = document.getElementById("ae-r"), tIn = document.getElementById("ae-t");
  const rOut = document.getElementById("ae-r-out"), tOut = document.getElementById("ae-t-out");
  const kv = (id) => { const rows = ok(id) || []; const o = {}; rows.forEach((r) => { o[r.acar] = +r.deyer; }); return o; };
  const sim = () => {
    const b = kv("guc_baza"), f = kv("faktlar");
    if (!isFinite(b.berpa_mw) || !isFinite(b.qeyri_berpa_mw) || !isFinite(f.hedef_2030)) return null;
    const a = rIn ? +rIn.value : 0, t = tIn ? +tIn.value : 0, h = f.hedef_2030 / 100;
    const R = b.berpa_mw + a, T = b.qeyri_berpa_mw + t;
    const pay = R / (R + T) * 100;
    const lazim = Math.max(0, (h * (R + T) - R) / (1 - h));
    return { pay, lazim, hedef: f.hedef_2030, catir: pay >= f.hedef_2030 - 1e-9 };
  };
  const redrawSim = () => {
    if (rOut && rIn) rOut.value = F.int(+rIn.value) + " MW";
    if (tOut && tIn) tOut.value = F.int(+tIn.value) + " MW";
    ["sim_pay", "sim_lazim", "sim_status", "hedef_qrafik"].forEach((n) => dash.draw(n));
  };
  [rIn, tIn].forEach((i) => i && i.addEventListener("input", redrawSim));
  document.querySelectorAll(".ae-btn[data-preset]").forEach((btn) => btn.addEventListener("click", () => {
    const f = kv("faktlar"), b = kv("guc_baza"), p = btn.dataset.preset;
    if (rIn) rIn.value = p === "sifir" ? 0 : (isFinite(f.plan_2027) ? f.plan_2027 : 0);
    if (tIn) tIn.value = p === "plan-istilik" && isFinite(b.istilik_artim_mw) ? Math.round(b.istilik_artim_mw / 10) * 10 : 0;
    redrawSim();
  }));

  dash.draw("sim_pay", (el) => { const s = sim(); el.textContent = s ? F.pct(s.pay) : "—"; });
  dash.draw("sim_lazim", (el) => { const s = sim(); el.textContent = s && !s.catir ? F.int(Math.ceil(s.lazim / 10) * 10) : ""; });
  dash.draw("sim_status", () => {
    const s = sim();
    document.querySelectorAll("[data-sim]").forEach((n) => { n.hidden = !s || (n.dataset.sim === "ok") !== s.catir; });
  });

  dash.draw("hedef_qrafik", (el) => {
    const d = dash.data("guc"), s = sim(), f = kv("faktlar");
    setState(el, d.status);
    if (d.status !== "ok") { el.replaceChildren(document.createTextNode(d.status === "error" ? "Data yüklənmədi." : "—")); return; }
    const ay = (el.clientWidth || 600) < 420 ? { "2023-11": "11.2023", "2025-10": "10.2025", "2026-10": "10.2026" } : { "2023-11": "Noy 2023", "2025-10": "Okt 2025", "2026-10": "Okt 2026" };
    const bars = d.data.map((r) => ({ k: ay[r.tarix] || r.tarix, v: +r.berpa_payi, sim: false }));
    if (s) bars.push({ k: "Ssenari", v: s.pay, sim: true });
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth || 600), H = 220, ml = 46, mr = 10, mt = 18, mb = 26;
    const top = Math.max(40, d3.max(bars, (b) => b.v) + 6);
    const y = d3.scaleLinear().domain([0, top]).range([H - mb, mt]);
    const x = d3.scaleBand().domain(bars.map((b) => b.k)).range([ml, W - mr]).padding(0.35);
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", "Bərpa olunan mənbələrin quraşdırılmış gücdə payı, 2030 hədəfi ilə");
    svg.append("g").attr("transform", `translate(${ml - 6},0)`).call(d3.axisLeft(y).ticks(4).tickSize(0).tickFormat((v) => v + "%")).call((g) => g.select(".domain").remove());
    svg.append("g").attr("transform", `translate(0,${H - mb})`).call(d3.axisBottom(x).tickSize(0)).call((g) => g.select(".domain").style("stroke", "var(--cds-chart-axis)"));
    svg.selectAll("rect.b").data(bars).join("rect").attr("class", "b").attr("x", (b) => x(b.k)).attr("width", x.bandwidth())
      .attr("y", (b) => y(b.v)).attr("height", (b) => y(0) - y(b.v)).attr("rx", 2)
      .style("fill", (b) => b.sim ? (s && s.catir ? "var(--color-ok)" : "var(--color-warn)") : dash.colors[0])
      .style("opacity", (b) => b.sim ? 0.85 : 1);
    svg.selectAll("text.v").data(bars).join("text").attr("class", "v").attr("text-anchor", "middle")
      .attr("x", (b) => x(b.k) + x.bandwidth() / 2).attr("y", (b) => y(b.v) - 5).text((b) => F.pct(b.v));
    if (isFinite(f.hedef_2030)) {
      svg.append("line").attr("x1", ml).attr("x2", W - mr).attr("y1", y(f.hedef_2030)).attr("y2", y(f.hedef_2030))
        .style("stroke", "var(--cds-chart-reference)").style("stroke-dasharray", "4 3");
      svg.append("text").attr("x", ml + 4).attr("y", y(f.hedef_2030) - 5).attr("text-anchor", "start").text("2030 hədəfi: " + F.pct0(f.hedef_2030));
    }
  });

  // ---------- Mənbələr siyahısı (yalnız sayt versiyası) ----------
  dash.draw("menbeler", (ol) => {
    const items = new Map();
    const add = (url, label) => {
      if (!/^https?:\/\//.test(url || "")) return;
      if (!items.has(url)) items.set(url, new Set());
      items.get(url).add(label);
    };
    add("https://github.com/owid/energy-data", "Our World in Data, Energy dataset (Ember və Energy Institute əsasında): 8 ölkə, 2000–2025");
    (ok("resmi") || []).forEach((r) => add(r.menbe, "Energetika Nazirliyi, istehsal: " + r.dovr));
    (ok("guc") || []).forEach((r) => add(r.menbe, "Quraşdırılmış güc: " + r.tarix));
    (ok("faktlar") || []).forEach((r) => add(r.menbe, r.izah));
    (ok("bosluq") || []).forEach((r) => add(r.menbe, "OWID ilə müqayisə: " + r.menbe_novu + ", " + r.il));
    add("https://www.iea.org/reports/azerbaijan-energy-profile/energy-security", "IEA, Azerbaijan energy profile: istilik stansiyalarının qaza keçirilməsi");
    add("https://en.trend.az/business/energy/1215133.html", "Trend (2008): mazutdan imtina və Şahdəniz qazı");
    add("https://www.trend.az/business/green-economy/4194175.html", "Trend (2026): Qaradağ GES-də şəbəkəyə ötürmə limiti");
    ol.replaceChildren(...[...items].map(([url, labels]) => {
      const li = document.createElement("li");
      li.append(document.createTextNode([...labels].join("; ") + ". "));
      const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; a.textContent = url;
      li.append(a); return li;
    }));
  });
  dash.draw("tarix", (el) => {
    const t = (window.AE_DATA || {})._yaradilib;
    el.textContent = t ? t.split("-").reverse().join(".") : "—";
  });

  dash.runAll();
})();
