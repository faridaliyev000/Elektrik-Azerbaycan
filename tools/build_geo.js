// Xəritə sərhədlərini hazırlayır: Natural Earth (world-atlas paketi) -> data/geo.js
// İşlətmək: npm install world-atlas@2 topojson-client@3 i18n-iso-countries@7 && node tools/build_geo.js
const fs = require("fs"), path = require("path");
const topo = require("topojson-client");
const iso = require("i18n-iso-countries");
iso.registerLocale(require("i18n-iso-countries/langs/az.json"));
const W = (f) => require("world-atlas/" + f);

const round = (g, d) => JSON.parse(JSON.stringify(g, (k, v) => typeof v === "number" ? +v.toFixed(d) : v));
const bboxHit = (geom, [x0, y0, x1, y1]) => {
  let hit = false;
  const walk = (c) => { if (typeof c[0] === "number") { if (c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1) hit = true; } else c.forEach(walk); };
  walk(geom.coordinates); return hit;
};
// Düzbucaqlı kəsmə (Sutherland–Hodgman): xəritədən kənar hissələri atır, faylı kiçildir
function clipRing(ring, [x0, y0, x1, y1]) {
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
                 [(p) => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
                 [(p) => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
                 [(p) => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  let pts = ring.slice(0, -1);
  for (const [inside, cut] of edges) {
    const res = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (inside(a)) { res.push(a); if (!inside(b)) res.push(cut(a, b)); }
      else if (inside(b)) res.push(cut(a, b));
    }
    pts = res; if (!pts.length) return null;
  }
  return pts.length >= 3 ? [...pts, pts[0]] : null;
}
function clipGeom(g, box) {
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  const out = polys.map((p) => p.map((r) => clipRing(r, box))).filter((p) => p[0]).map((p) => p.filter(Boolean));
  return out.length ? { type: "MultiPolygon", coordinates: out } : null;
}
function pick(file, box, digits, extraIds = []) {
  const t = W(file);
  return topo.feature(t, t.objects.countries).features
    .filter((f) => f.geometry && (bboxHit(f.geometry, box) || extraIds.includes(f.id)))
    .map((f) => {
      let a3 = iso.numericToAlpha3(f.id) || null;
      if (!a3 && f.properties.name === "N. Cyprus") a3 = "CYP";
      const geom = clipGeom(f.geometry, box);
      return a3 && geom ? { type: "Feature", properties: { iso3: a3, ad: iso.getName(a3, "az") }, geometry: round(geom, digits) } : null;
    }).filter(Boolean);
}
const region = pick("countries-50m.json", [8, 12, 96, 64], 2);
const az = pick("countries-10m.json", [43.8, 37.8, 51.6, 42.4], 3);
const out = { menbe: "Natural Earth sərhədləri, world-atlas@2 paketi (https://github.com/topojson/world-atlas)", region: { type: "FeatureCollection", features: region }, az: { type: "FeatureCollection", features: az } };
fs.writeFileSync(path.join(__dirname, "..", "data", "geo.js"), "// tools/build_geo.js tərəfindən yaradılıb.\nwindow.AE_GEO = " + JSON.stringify(out) + ";\n");
console.log("region:", region.length, "ölkə |", "az xəritəsi:", az.map((f) => f.properties.ad).join(", "));
