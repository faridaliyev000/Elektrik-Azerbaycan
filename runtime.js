// Kiçik runtime: dashboard kodunun istifadə etdiyi dash.* funksiyalarını brauzerdə təmin edir.
// Data data/data.js faylından (window.AE_DATA) oxunur.
window.dash = (function () {
  const D = window.AE_DATA || {};
  const calcs = {}, cache = {}, draws = {};
  const colors = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)", "var(--s7)", "var(--s8)"];
  function data(id) {
    if (D[id] && Array.isArray(D[id].rows)) return { status: "ok", data: D[id].rows };
    if (calcs[id]) {
      if (!(id in cache)) { const c = calcs[id]; cache[id] = c.fn.apply(null, c.inputs.map((i) => data(i).data)); }
      return { status: "ok", data: cache[id] };
    }
    return { status: D.__error ? "error" : "missing", data: [] };
  }
  function run(name) {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      if (el.closest("[hidden]")) return;
      try { draws[name](el); } catch (e) { console.error("Çəkiliş xətası:", name, e); }
    });
  }
  function draw(name, fn) { if (fn) { draws[name] = fn; return; } run(name); }
  function runAll() { Object.keys(draws).forEach(run); }
  let t = null, lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth; clearTimeout(t); t = setTimeout(runAll, 120);
  });
  return { colors, data, draw, runAll, calc: (id, def) => { calcs[id] = def; },
           onData: (fn) => fn(), params: () => ({}), setParams() {}, resetParams() {}, setLink() {} };
})();
