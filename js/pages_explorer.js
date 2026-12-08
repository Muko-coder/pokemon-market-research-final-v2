/* Card Explorer and Card Comparison pages. */
(function () {
  const { getCard, allCards, fmt, fmtP, usd, int, esc, isNum, plot, empty, badge, STATUS, VERIF, statsRows, tableHTML, monthLabel, setParam, SERIES_COLORS } = PM;

  PM.pages.explorer = async function (app, params) {
    app.innerHTML = `<h1>Card Explorer</h1>
    <p class="lede">Choose any of the 318 cards. Cards without a fitted regression are included, with the reason, and their history is still shown. Slope = change in premium (percentage points) per additional PSA 10 copy; associations only.</p>
    <div id="picker" class="card"></div><div id="cardOut"></div>`;
    const picker = await PM.cardPicker(document.getElementById("picker"), async (id) => { setParam("explorer", { card: id }); await drawCard(id); }, params.card);
  };

  async function drawCard(id) {
    const out = document.getElementById("cardOut"); const c = await getCard(id); if (!c) { out.innerHTML = `<div class="note">Card not found.</div>`; return; }
    const reg = c.regression || {}, diag = c.diagnostics || {}, fitted = c.status === "eligible" && isNum(reg.slope);
    const s = c.series, months = s.map(r => monthLabel(r.month));
    out.innerHTML = `
    <div class="card"><h2 style="margin-top:0">${esc(c.display_name)} <span class="muted small">· ${esc(c.set_name)} (set ${c.set_order}) · ${esc(c.variant)}</span></h2>
      <p>${badge(STATUS, c.status)} ${badge(VERIF, c.verification_status)} <span class="small muted">${int(c.counts.n_valid)} valid months · ${int(c.counts.n_distinct_population)} distinct population values</span></p>
      ${fitted ? "" : `<div class="note"><b>No regression fitted for this card.</b> ${esc(c.status_reason || "")} The monthly history below is still shown.</div>`}
      ${c.verification_status === "needs_variant_review" ? `<p class="small muted">Printing unverified: the PriceCharting listing has not been automatically confirmed as the same printing as the GemRate record (flagged for review, not shown to be wrong).</p>` : ""}
    </div>
    <div class="grid g2">
      <div class="card"><h3 style="margin-top:0">Regression: premium % ~ PSA 10 population</h3>
        ${fitted ? tableHTML(statsRows(reg, diag)) : `<p class="muted">Population range: ${int(c.ranges.population_min)}–${int(c.ranges.population_max)}. Premium range: ${fmt(c.ranges.premium_min, 0)}%–${fmt(c.ranges.premium_max, 0)}%.</p>`}
        ${fitted && (reg.n < 12 || diag.durbin_watson < 1.0) ? `<p class="small muted">Caution: ${diag.durbin_watson < 1.0 ? "strong residual autocorrelation (Durbin–Watson below 1) means the p-value is optimistic. " : ""}${reg.n} observations only.</p>` : ""}
        ${fitted ? `<p class="small"><a href="#/extras?card=${encodeURIComponent(id)}">Advanced analysis for this card (bootstrap, AR, forecast) →</a></p>` : `<p class="small"><a href="#/extras?card=${encodeURIComponent(id)}">See which advanced analyses apply →</a></p>`}</div>
      <div class="card"><div class="controls" style="margin-top:0"><label><input type="checkbox" id="optPI"> show 95% prediction band</label></div><div id="pScatter" class="plot tall"></div></div>
    </div>
    <div class="grid g2"><div class="card"><div id="pPrice" class="plot"></div></div><div class="card"><div id="pPop" class="plot"></div></div></div>
    <div class="grid g2"><div class="card"><div id="pPrem" class="plot"></div></div><div class="card"><div id="pDiag" class="plot"></div><p class="small muted">Left: standardized residuals; right: Cook's distance with the 4/n flag line.</p></div></div>
    <h3>Monthly data</h3><div id="pTable"></div>`;

    const drawScatter = () => {
      const pi = document.getElementById("optPI").checked, tr = [], v = s.filter(r => isNum(r.premium_pct) && isNum(r.mean_population));
      if (fitted && c.fit_line) {
        const fl = c.fit_line, x = fl.map(p => p.population);
        if (pi) tr.push({ x: x.concat([...x].reverse()), y: fl.map(p => p.pi_high).concat([...fl].reverse().map(p => p.pi_low)), mode: "lines", fill: "toself", fillcolor: "rgba(232,122,93,0.16)", line: { width: 0 }, hoverinfo: "skip", name: "95% prediction band" });
        tr.push({ x: x.concat([...x].reverse()), y: fl.map(p => p.ci_high).concat([...fl].reverse().map(p => p.ci_low)), mode: "lines", fill: "toself", fillcolor: "rgba(88,213,232,0.18)", line: { width: 0 }, hoverinfo: "skip", name: "95% confidence band" });
        tr.push({ x, y: fl.map(p => p.fitted), mode: "lines", line: { color: "#58D5E8", width: 2.5 }, name: "Fitted line" });
      }
      tr.push({ x: v.map(r => r.mean_population), y: v.map(r => r.premium_pct), mode: "markers", name: "Months", text: v.map(r => monthLabel(r.month)),
        marker: { size: v.map(r => r.flag_cooks ? 12 : 8), color: v.map(r => r.flag_cooks ? "#E87A5D" : r.flag_resid ? "#ff5f56" : "#FFC04A"), symbol: v.map(r => r.flag_cooks ? "diamond" : "circle"), line: { width: 1, color: "#fff" } },
        hovertemplate: "%{text}<br>population %{x}<br>premium %{y:,.0f}%<extra></extra>" });
      plot("pScatter", tr, { title: { text: "Premium vs PSA 10 population", font: { size: 14 } }, xaxis: { title: { text: "Mean PSA 10 population (copies)" } }, yaxis: { title: { text: "Premium (%)" }, tickformat: ",.0f" } });
    };
    drawScatter(); document.getElementById("optPI").onchange = drawScatter;
    plot("pPrice", [{ x: months, y: s.map(r => r.psa10_price), name: "PSA 10 price", mode: "lines+markers", line: { color: "#FFC04A" } }, { x: months, y: s.map(r => r.raw_price), name: "Raw price (right axis)", mode: "lines+markers", yaxis: "y2", line: { color: "#E87A5D" } }],
      { title: { text: "Prices over time (USD)", font: { size: 14 } }, yaxis: { title: { text: "PSA 10 (USD)" }, tickprefix: "$" }, yaxis2: { overlaying: "y", side: "right", title: { text: "Raw (USD)" }, tickprefix: "$", showgrid: false }, margin: { r: 62 } });
    plot("pPop", [{ x: months, y: s.map(r => r.mean_population), mode: "lines+markers", line: { color: "#58D5E8" }, name: "PSA 10 population" }], { title: { text: "PSA 10 population over time", font: { size: 14 } }, yaxis: { title: { text: "Copies" } }, showlegend: false });
    plot("pPrem", [{ x: months, y: s.map(r => r.premium_pct), mode: "lines+markers", line: { color: "#E87A5D" }, name: "Premium" }].concat(fitted ? [{ x: months, y: s.map(r => isNum(r.fitted) ? r.fitted : null), mode: "lines", line: { dash: "dash", color: "#58D5E8" }, name: "Fitted" }] : []),
      { title: { text: "Premium over time (%)", font: { size: 14 } }, yaxis: { title: { text: "Premium (%)" }, tickformat: ",.0f" } });
    if (fitted) {
      const cut = 4 / reg.n;
      plot("pDiag", [{ x: s.map(r => r.fitted), y: s.map(r => r.std_resid), mode: "markers", name: "Std. residual", marker: { color: s.map(r => r.flag_resid ? "#ff5f56" : "#FFC04A") }, text: months, hovertemplate: "%{text}<br>fitted %{x:,.0f}<br>resid %{y:.2f}<extra></extra>", xaxis: "x", yaxis: "y" },
        { x: months, y: s.map(r => r.cooks_d), type: "bar", name: "Cook's D", marker: { color: s.map(r => r.flag_cooks ? "#E87A5D" : "#42361F") }, xaxis: "x2", yaxis: "y2" }],
        { grid: { rows: 1, columns: 2, pattern: "independent" }, xaxis: { title: { text: "Fitted premium" }, domain: [0, 0.44] }, yaxis: { title: { text: "Std. residual" }, range: [Math.min(-2.4, Math.min(...s.map(r => r.std_resid).filter(isNum)) - 0.3), Math.max(2.4, Math.max(...s.map(r => r.std_resid).filter(isNum)) + 0.3)] }, xaxis2: { domain: [0.56, 1], tickangle: -45 }, yaxis2: { title: { text: "Cook's D" }, anchor: "x2" }, showlegend: false,
          shapes: [{ type: "line", xref: "x", yref: "y", x0: 0, x1: 1, xsizing: "scaled", y0: 2, y1: 2, line: { dash: "dot", color: "#E87A5D" } }, { type: "line", xref: "x", yref: "y", x0: 0, x1: 1, y0: -2, y1: -2, line: { dash: "dot", color: "#E87A5D" } }, { type: "line", xref: "x2", yref: "y2", x0: 0, x1: 1, y0: cut, y1: cut, line: { dash: "dot", color: "#E87A5D" } }].map(sh => { if (sh.xref === "x") { sh.xref = "paper"; sh.x0 = 0; sh.x1 = 0.44; } else { sh.xref = "paper"; sh.x0 = 0.56; sh.x1 = 1; } return sh; }) });
    } else empty("pDiag", "Diagnostics need a fitted regression.");
    document.getElementById("pTable").innerHTML = tableHTML(s.map(r => [monthLabel(r.month), usd(r.raw_price), usd(r.psa9_price), usd(r.psa10_price), int(r.mean_population), isNum(r.premium_pct) ? fmt(r.premium_pct, 1) + "%" : "—", isNum(r.fitted) ? fmt(r.fitted, 1) + "%" : "—", isNum(r.std_resid) ? fmt(r.std_resid, 2) : "—", isNum(r.cooks_d) ? fmt(r.cooks_d, 3) : "—", (r.flag_cooks ? "Cook " : "") + (r.flag_resid ? "|resid|>2" : "")]),
      ["Month", "Raw", "PSA 9", "PSA 10", "Population", "Premium", "Fitted", "Std resid", "Cook's D", "Flags"]);
  }

  /* ---------- Card Comparison ---------- */
  PM.pages.compare = async function (app, params) {
    const cards = await allCards(); const byId = Object.fromEntries(cards.map(c => [c.card_id, c]));
    let sel = (params.cards || "").split(",").filter(id => byId[id]);
    if (!sel.length) { const el = cards.filter(c => c.status === "eligible" && isNum(c.p_value)).sort((a, b) => a.p_value - b.p_value); const pos = el.find(c => c.slope > 0), neg = el.find(c => c.slope < 0); sel = [pos, neg, cards[0]].filter(Boolean).map(c => c.card_id); sel = [...new Set(sel)]; }
    let pending = null;
    app.innerHTML = `<h1>Card Comparison</h1><p class="lede">Select up to 6 cards (any set) to compare prices, populations, premiums and regression statistics.</p>
    <div class="card"><div id="cmpPicker"></div><button class="btn" id="cmpAdd">Add card to comparison</button> <span class="small muted" id="cmpMsg"></span><div class="chips" id="cmpChips"></div></div>
    <div class="controls"><label>Metric over time<select id="cmpMetric"><option value="psa10_price">PSA 10 price (USD)</option><option value="raw_price">Raw price (USD)</option><option value="mean_population">PSA 10 population</option><option value="premium_pct">Premium (%)</option></select></label>
    <label><input type="checkbox" id="cmpIdx"> index to first month = 100</label></div>
    <div class="grid g2"><div class="card"><div id="cmpTime" class="plot tall"></div></div><div class="card"><div id="cmpScatter" class="plot tall"></div></div></div>
    <h3>Summary</h3><div id="cmpTable"></div>`;
    await PM.cardPicker(document.getElementById("cmpPicker"), id => { pending = id; }, sel[0]);
    const chips = () => { document.getElementById("cmpChips").innerHTML = sel.map(id => `<span class="chip">${esc(byId[id].display_name)} · ${esc(byId[id].set_name)} <button data-id="${id}" aria-label="Remove">×</button></span>`).join(""); document.querySelectorAll("#cmpChips button").forEach(b => b.onclick = () => { sel = sel.filter(x => x !== b.dataset.id); draw(); }); };
    document.getElementById("cmpAdd").onclick = () => { const msg = document.getElementById("cmpMsg"); if (!pending) return; if (sel.includes(pending)) msg.textContent = "Already selected."; else if (sel.length >= 6) msg.textContent = "Maximum of 6 cards."; else { sel.push(pending); msg.textContent = ""; draw(); } };
    document.getElementById("cmpMetric").onchange = draw; document.getElementById("cmpIdx").onchange = draw;
    async function draw() {
      setParam("compare", { cards: sel.join(",") }); chips();
      if (!sel.length) { empty("cmpTime", "Add at least one card."); empty("cmpScatter", ""); document.getElementById("cmpTable").innerHTML = ""; return; }
      const data = await Promise.all(sel.map(getCard)), metric = document.getElementById("cmpMetric").value, idx = document.getElementById("cmpIdx").checked;
      const label = { psa10_price: "PSA 10 price (USD)", raw_price: "Raw price (USD)", mean_population: "PSA 10 population", premium_pct: "Premium (%)" }[metric];
      PM.clearEmpty("cmpTime"); PM.clearEmpty("cmpScatter");
      plot("cmpTime", data.map((c, i) => { const base = c.series.find(r => isNum(r[metric])); const b0 = base ? base[metric] : 1; return { x: c.series.map(r => monthLabel(r.month)), y: c.series.map(r => isNum(r[metric]) ? (idx ? 100 * r[metric] / b0 : r[metric]) : null), name: c.display_name, mode: "lines+markers", line: { color: SERIES_COLORS[i] } }; }),
        { title: { text: label + (idx ? " – indexed" : ""), font: { size: 14 } }, yaxis: { title: { text: idx ? "Index (first month = 100)" : label } }, legend: { orientation: "h", y: -0.3 } });
      plot("cmpScatter", data.flatMap((c, i) => { const v = c.series.filter(r => isNum(r.premium_pct) && isNum(r.mean_population)); const t = [{ x: v.map(r => r.mean_population), y: v.map(r => r.premium_pct), mode: "markers", name: c.display_name, marker: { color: SERIES_COLORS[i] }, text: v.map(r => monthLabel(r.month)), hovertemplate: "%{text}<br>pop %{x}<br>premium %{y:,.0f}%<extra></extra>" }];
        if (c.status === "eligible" && c.fit_line) t.push({ x: c.fit_line.map(p => p.population), y: c.fit_line.map(p => p.fitted), mode: "lines", line: { color: SERIES_COLORS[i], width: 2 }, showlegend: false, hoverinfo: "skip" }); return t; }),
        { title: { text: "Premium vs population (with fitted lines)", font: { size: 14 } }, xaxis: { title: { text: "PSA 10 population" } }, yaxis: { title: { text: "Premium (%)" }, tickformat: ",.0f" }, legend: { orientation: "h", y: -0.3 } });
      document.getElementById("cmpTable").innerHTML = tableHTML(data.map(c => { const r = c.regression || {}, last = c.series[c.series.length - 1] || {}, ok = c.status === "eligible" && isNum(r.slope);
        return [`<a href="#/explorer?card=${encodeURIComponent(c.card_id)}">${esc(c.display_name)}</a><div class="small muted">${esc(c.set_name)}</div>`, PM.badge(STATUS, c.status), usd(last.psa10_price), usd(last.raw_price), int(last.mean_population), isNum(last.premium_pct) ? fmt(last.premium_pct, 0) + "%" : "—", ok ? fmt(r.slope, 2) : "—", ok ? `[${fmt(r.slope_ci_low, 2)}, ${fmt(r.slope_ci_high, 2)}]` : "—", ok ? fmtP(r.p_value) : "—", ok ? fmt(r.r_squared, 3) : "—"]; }),
        ["Card", "Regression", "PSA 10 (Oct 26)", "Raw (Oct 26)", "Population (Oct 26)", "Premium (Oct 26)", "Slope", "95% CI", "p", "R²"]);
    }
    draw();
  };
})();
