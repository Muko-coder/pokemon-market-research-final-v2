/* Shared helpers: data loading, formatting, plotting, card picker. No external dependencies except Plotly. */
window.PM = (function () {
  const cache = {};
  const getJSON = p => cache[p] || (cache[p] = fetch(p).then(r => { if (!r.ok) throw new Error(p + " → HTTP " + r.status); return r.json(); }));
  const getText = p => cache["t:" + p] || (cache["t:" + p] = fetch(p).then(r => { if (!r.ok) throw new Error(p + " → HTTP " + r.status); return r.text(); }));
  const bundleCache = {};
  const getBundle = setId => bundleCache[setId] || (bundleCache[setId] = getJSON("data/bundles/" + setId + ".json"));
  async function getCard(cardId) { const idx = await getJSON("data/index.json"); for (const s of idx.sets) for (const c of s.cards) if (c.card_id === cardId) return (await getBundle(s.set_id))[cardId]; return null; }
  async function allCards() { const idx = await getJSON("data/index.json"); const out = []; for (const s of idx.sets) for (const c of s.cards) out.push(Object.assign({ set_id: s.set_id, set_name: s.set_name, set_order: s.set_order }, c)); return out; }

  const isNum = v => typeof v === "number" && isFinite(v);
  const fmt = (v, d = 2) => isNum(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—";
  const fmtP = p => !isNum(p) ? "—" : p < 0.001 ? (p < 1e-6 ? p.toExponential(1) : "<0.001") : p.toFixed(3);
  const usd = v => isNum(v) ? "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";
  const int = v => isNum(v) ? Math.round(v).toLocaleString("en-US") : "—";
  const pct = (v, d = 1) => isNum(v) ? fmt(v, d) + "%" : "—";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const monthLabel = m => { const [y, mo] = m.split("-"); return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+mo - 1] + " " + y; };
  const quantile = (arr, q) => { const a = arr.filter(isNum).sort((x, y) => x - y); if (!a.length) return NaN; const pos = (a.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos); return a[lo] + (a[hi] - a[lo]) * (pos - lo); };

  const STATUS = {
    eligible: ["Regression fitted", "ok", "Enough valid months and distinct population values to fit a line."],
    insufficient_variation: ["Not fitted: no variation", "wn", "Population (or premium) barely changes, so a slope cannot be estimated."],
    insufficient_observations: ["Not fitted: too few months", "wn", "Fewer than 4 valid months."],
    no_data: ["Not fitted: no data", "no", "No month has a valid premium."]
  };
  const VERIF = {
    reference_compatible: ["Printing consistent with reference", "ok", "GemRate and PriceCharting listings are consistent with the reference list."],
    needs_variant_review: ["Printing unverified", "wn", "PriceCharting printing could not be automatically confirmed; flagged for review, not shown to be wrong."]
  };
  const badge = (map, key) => { const m = map[key] || [key, "", ""]; return `<span class="badge ${m[1]}" title="${esc(m[2])}">${esc(m[0])}</span>`; };

  function theme() {
    const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
    return { ink: g("--ink"), muted: g("--muted"), line: g("--line"), pri: g("--pri"), acc: g("--acc"), good: g("--good"), bad: g("--bad"), card: g("--card") };
  }
  const SERIES_COLORS = ["#FFC04A", "#58D5E8", "#E87A5D", "#8BD87A", "#E8D7AE", "#C77DFF", "#F2E94E", "#B8A57E"];
  function layout(extra) {
    const t = theme();
    const base = { margin: { l: 62, r: 20, t: 36, b: 52 }, paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: "JetBrains Mono,ui-monospace,Menlo,Consolas,monospace", size: 12.5, color: t.ink },
      xaxis: { gridcolor: t.line, zerolinecolor: t.line, automargin: true, title: { standoff: 8 } }, yaxis: { gridcolor: t.line, zerolinecolor: t.line, automargin: true, title: { standoff: 8 } },
      legend: { orientation: "h", y: -0.22 }, hoverlabel: { font: { size: 12 } } };
    return deepMerge(base, extra || {});
  }
  function deepMerge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object") deepMerge(a[k], b[k]); else a[k] = b[k]; } return a; }
  function plot(el, traces, lay) { if (typeof el === "string") el = document.getElementById(el); if (!el) return; Plotly.react(el, traces, layout(lay), { responsive: true, displaylogo: false, modeBarButtonsToRemove: ["lasso2d", "select2d"] }); }
  const empty = (el, msg) => { if (typeof el === "string") el = document.getElementById(el); if (el) { try { Plotly.purge(el); } catch (e) {} el.innerHTML = `<p class="muted" style="padding:30px 10px">${msg}</p>`; } };
  const clearEmpty = el => { if (typeof el === "string") el = document.getElementById(el); if (el && el.querySelector(":scope > p.muted")) el.innerHTML = ""; };

  function parseCSV(text) {
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) { const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; }
    if (f.length || row.length) { row.push(f); rows.push(row); }
    const head = rows.shift(); return { head, rows: rows.filter(r => r.length === head.length) };
  }
  function hashParams() { const q = (location.hash.split("?")[1] || ""); const o = {}; q.split("&").forEach(p => { if (p) { const [k, v] = p.split("="); o[decodeURIComponent(k)] = decodeURIComponent(v || ""); } }); return o; }
  function setParam(route, params) { const q = Object.keys(params).filter(k => params[k]).map(k => k + "=" + encodeURIComponent(params[k])).join("&"); history.replaceState(null, "", "#/" + route + (q ? "?" + q : "")); }

  /* Card picker: set select + card select + search + prev/next. */
  async function cardPicker(container, onChange, initialId) {
    const cards = await allCards(); const idx = await getJSON("data/index.json");
    const byId = Object.fromEntries(cards.map(c => [c.card_id, c]));
    let cur = byId[initialId] ? initialId : cards[0].card_id;
    container.innerHTML = `<div class="controls">
      <label>Set (release order)<select id="cpSet">${idx.sets.map(s => `<option value="${s.set_id}">${s.set_order}. ${esc(s.set_name)} (${s.cards.length})</option>`).join("")}</select></label>
      <label>Card<select id="cpCard"></select></label>
      <label>Search all 318<input type="search" id="cpSearch" list="cpList" placeholder="type a name…"></label>
      <button class="btn sec" id="cpPrev" title="Previous card">◀</button><button class="btn sec" id="cpNext" title="Next card">▶</button></div>
      <datalist id="cpList">${cards.map(c => `<option value="${esc(c.display_name + " — " + c.set_name)}"></option>`).join("")}</datalist>`;
    const $ = id => container.querySelector("#" + id);
    const mark = c => c.status === "eligible" ? "" : " ◦";
    function fillCards() { const sid = $("cpSet").value; $("cpCard").innerHTML = cards.filter(c => c.set_id === sid).map(c => `<option value="${c.card_id}">${esc(c.display_name)}${mark(c)}</option>`).join(""); }
    function select(id, fire = true) { cur = id; $("cpSet").value = byId[id].set_id; fillCards(); $("cpCard").value = id; if (fire) onChange(id, byId[id]); }
    $("cpSet").onchange = () => { fillCards(); select($("cpCard").value); };
    $("cpCard").onchange = () => select($("cpCard").value);
    $("cpPrev").onclick = () => { const i = cards.findIndex(c => c.card_id === cur); if (i > 0) select(cards[i - 1].card_id); };
    $("cpNext").onclick = () => { const i = cards.findIndex(c => c.card_id === cur); if (i < cards.length - 1) select(cards[i + 1].card_id); };
    $("cpSearch").onchange = e => { const c = cards.find(c => (c.display_name + " — " + c.set_name) === e.target.value); if (c) { select(c.card_id); e.target.value = ""; } };
    select(cur, true);
    return { select, current: () => cur, cards, byId };
  }

  function statsRows(reg, diag) {
    return [["Slope (premium % points per extra PSA 10 copy)", fmt(reg.slope, 3)], ["Standard error", fmt(reg.slope_se, 3)], ["t statistic", fmt(reg.t_stat, 2)],
      ["p-value (unadjusted)", fmtP(reg.p_value)], ["p-value (Benjamini–Hochberg adjusted)", fmtP(reg.p_adj_bh)],
      ["95% confidence interval for slope", `[${fmt(reg.slope_ci_low, 3)}, ${fmt(reg.slope_ci_high, 3)}]`], ["Intercept", fmt(reg.intercept, 1)],
      ["R²", fmt(reg.r_squared, 3)], ["Adjusted R²", fmt(reg.adj_r_squared, 3)], ["Observations / residual df", `${reg.n} / ${reg.df_resid}`],
      ["Durbin–Watson", fmt(diag.durbin_watson, 2)], ["Cook's-distance flags (> 4/n)", diag.n_cooks_flagged], ["|standardized residual| > 2", diag.n_resid_gt2]];
  }
  const tableHTML = (rows, head) => `<div class="tw nomax"><table>${head ? `<thead><tr>${head.map((h, i) => `<th class="${i ? "" : "l"}">${h}</th>`).join("")}</tr></thead>` : ""}<tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? "" : "l"}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

  return { getJSON, getText, getBundle, getCard, allCards, isNum, fmt, fmtP, usd, int, pct, esc, monthLabel, quantile, STATUS, VERIF, badge, theme, SERIES_COLORS, layout, plot, empty, clearEmpty, parseCSV, hashParams, setParam, cardPicker, statsRows, tableHTML, pages: {} };
})();
