/* Extras: Advanced Statistical Analysis (bootstrap, autoregression, forecasting). Exploratory; precomputed. */
(function () {
  const { getJSON, getCard, fmt, fmtP, int, esc, isNum, plot, empty, tableHTML, monthLabel, setParam } = PM;
  const SER = { psa10_population: ["PSA 10 population", "mean_population", ""], psa10_price: ["PSA 10 price", "psa10_price", "$"], raw_price: ["Raw price", "raw_price", "$"], premium_pct: ["Premium %", "premium_pct", ""] };
  const state = { tab: "boot", scope: "pooled", series: "psa10_price", method: "" };

  PM.pages.extras = async function (app, params) {
    if (params.card) { state.scope = "card"; }
    app.innerHTML = `<h1>Extras: Advanced Statistical Analysis</h1>
    <div class="note"><b>Exploratory analysis, kept separate from the main results.</b> These tools supplement the completed regressions. With only 12 monthly observations per card, models are fitted only where the data can support them; otherwise the page says why. All results are precomputed (seed 20261207; 5,000 bootstrap resamples) and describe associations, not causes.</div>
    <div class="controls"><label>Scope<select id="xScope"><option value="pooled">Pooled / market-wide</option><option value="card">Individual card</option></select></label></div>
    <div id="xPicker" class="card" style="display:none"></div>
    <div class="tabs" id="xTabs"><button data-t="boot">Bootstrapping</button><button data-t="ar">Autoregression</button><button data-t="fc">Forecasting</button></div>
    <div id="xBody"></div>`;
    const scope = document.getElementById("xScope"); scope.value = state.scope;
    let picker = null, cardId = params.card || null;
    const pickerEl = document.getElementById("xPicker");
    const draw = () => { document.querySelectorAll("#xTabs button").forEach(b => b.classList.toggle("on", b.dataset.t === state.tab)); return ({ boot: drawBoot, ar: drawAR, fc: drawFC })[state.tab](document.getElementById("xBody"), cardId); };
    const ensurePicker = async () => { pickerEl.style.display = state.scope === "card" ? "block" : "none"; if (state.scope === "card" && !picker) picker = await PM.cardPicker(pickerEl, id => { cardId = id; setParam("extras", { card: id }); draw(); }, cardId); };
    scope.onchange = async () => { state.scope = scope.value; await ensurePicker(); if (state.scope === "pooled") setParam("extras", {}); draw(); };
    document.querySelectorAll("#xTabs button").forEach(b => b.onclick = () => { state.tab = b.dataset.t; draw(); });
    await ensurePicker(); if (state.scope !== "card") await draw();
  };

  const histBars = (h, color) => ({ x: h.edges.slice(0, -1).map((e, i) => (e + h.edges[i + 1]) / 2), y: h.counts, width: h.edges.slice(1).map((e, i) => e - h.edges[i]), type: "bar", marker: { color }, hovertemplate: "%{x:.3f}<br>%{y} resamples<extra></extra>", name: "Bootstrap slopes" });
  const vline = (x, color, dash, w = 2) => ({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color, dash, width: w } });

  async function drawBoot(el, cardId) {
    if (state.scope === "pooled") {
      const [bp, bs] = await Promise.all([getJSON("data/extras/bootstrap_pooled.json"), getJSON("data/extras/bootstrap_summary.json")]), s = bp.summary.slope, cmp = bp.comparison;
      el.innerHTML = `<h2>Pooled cluster bootstrap</h2>
      <p>Whole cards (all 12 months together) are resampled with replacement ${int(bp.B)} times and the pooled regression is refitted each time. Resampling cards respects the dependence between months of the same card. Percentile intervals; seed ${bp.seed}.</p>
      <div class="grid g4"><div class="kpi"><b>${fmt(s.observed, 3)}</b><span>observed pooled slope</span></div><div class="kpi"><b>${fmt(s.boot_se, 3)}</b><span>bootstrap SE (OLS SE ${fmt(cmp.ols_se, 3)}; cluster-robust ${fmt(cmp.cluster_robust_se, 3)})</span></div>
      <div class="kpi"><b>[${fmt(s.ci_low, 3)}, ${fmt(s.ci_high, 3)}]</b><span>95% percentile interval</span></div><div class="kpi"><b>${fmt(100 * bp.share_slope_negative, 1)}%</b><span>of resamples with negative slope</span></div></div>
      <div class="card"><div id="bPlot" class="plot tall"></div></div>
      ${tableHTML(["slope", "intercept", "r_squared"].map(k => { const r = bp.summary[k]; return [k, fmt(r.observed, 4), fmt(r.boot_mean, 4), fmt(r.bias, 4), fmt(r.boot_se, 4), `[${fmt(r.ci_low, 4)}, ${fmt(r.ci_high, 4)}]`]; }), ["Parameter", "Observed", "Bootstrap mean", "Bias", "Bootstrap SE", "95% interval"])}
      <h3>Comparison of intervals for the pooled slope</h3>
      ${tableHTML([["OLS (naive)", `[${fmt(cmp.ols_slope_ci[0], 3)}, ${fmt(cmp.ols_slope_ci[1], 3)}]`], ["Cluster-robust SE", `[${fmt(cmp.cluster_robust_slope_ci[0], 3)}, ${fmt(cmp.cluster_robust_slope_ci[1], 3)}]`], ["Cluster bootstrap", `[${fmt(s.ci_low, 3)}, ${fmt(s.ci_high, 3)}]`]], ["Method", "95% interval"])}
      <p>All three intervals lie below zero, so the negative pooled association does not depend on the choice of standard-error method.</p>
      <div class="note"><b>Limits.</b> The bootstrap resamples the 317 cards that have data; it quantifies sampling variability of the pooled slope but cannot address between-card versus within-card confounding. It does not explain the reversal.</div>
      <h3>Individual-card bootstrap coverage</h3><p>${bs.n_bootstrapped} of ${bs.n_cards_total} cards met the rules for a block bootstrap (12 valid months, ≥ ${bs.min_distinct_population} distinct population values, slope defined in ≥ 95% of resamples). ${bs.n_not_bootstrapped} were not bootstrapped; select “Individual card” above to see the reason for any card. Bootstrap intervals exclude zero for ${bs.n_boot_ci_excludes_zero} cards versus ${bs.n_ols_ci_excludes_zero} for OLS intervals (block bootstrap SEs are about ${fmt(bs.median_se_ratio_boot_over_ols, 1)}× OLS SEs on median).</p>`;
      const sh = [vline(s.observed, "#E8D7AE", "solid", 3), vline(s.ci_low, "#E87A5D", "dash"), vline(s.ci_high, "#E87A5D", "dash"), vline(0, "#888", "dot", 1)];
      plot("bPlot", [histBars(bp.histogram, "#FFC04A")], { title: { text: "Bootstrap distribution of the pooled slope", font: { size: 14 } }, xaxis: { title: { text: "Slope (premium % pts per extra PSA 10 copy)" } }, yaxis: { title: { text: "Resamples" } }, shapes: sh, showlegend: false, bargap: 0.02 });
    } else {
      if (!cardId) return; const [bc, card] = await Promise.all([getJSON("data/extras/bootstrap_cards.json"), getCard(cardId)]), r = bc[cardId];
      el.innerHTML = `<h2>Block bootstrap: ${esc(card.display_name)}</h2>`;
      if (!r || r.bootstrap_status !== "bootstrapped") { el.innerHTML += `<div class="note"><b>Not bootstrapped.</b> ${esc(r ? r.reason : "No result.")} Forcing a bootstrap here would give unreliable intervals, so none is shown.</div>`; return; }
      el.innerHTML += `<p>Moving-block bootstrap (blocks of 3 consecutive months, 5,000 resamples): months are resampled in short runs so month-to-month dependence is partly preserved. With 12 months there are only 10 possible block starts, so the distribution is coarse.</p>
      <div class="grid g4"><div class="kpi"><b>${fmt(r.ols_slope, 3)}</b><span>OLS slope</span></div><div class="kpi"><b>${fmt(r.boot_se, 3)}</b><span>bootstrap SE (OLS SE ${fmt(r.ols_se, 3)})</span></div>
      <div class="kpi"><b>[${fmt(r.ci_low, 2)}, ${fmt(r.ci_high, 2)}]</b><span>bootstrap 95% interval (OLS [${fmt(r.ols_ci_low, 2)}, ${fmt(r.ols_ci_high, 2)}])</span></div><div class="kpi"><b>${fmt(100 * r.share_negative, 1)}%</b><span>of resamples negative</span></div></div>
      <div class="card"><div id="bPlot" class="plot tall"></div><p class="small muted">Display range covers the central 98% of resamples${r.histogram.n_outside_display_range ? `; ${r.histogram.n_outside_display_range} extreme resamples not shown` : ""}.</p></div>
      <p>${r.ci_excludes_zero ? "The bootstrap interval excludes zero" : "The bootstrap interval includes zero"}; the OLS interval ${r.ols_ci_excludes_zero ? "excludes" : "includes"} zero. ${r.ci_excludes_zero !== r.ols_ci_excludes_zero ? "The two methods disagree for this card, which is common with 12 observations." : ""}</p>`;
      plot("bPlot", [histBars(r.histogram, "#FFC04A")], { title: { text: "Bootstrap distribution of the card slope", font: { size: 14 } }, xaxis: { title: { text: "Slope" } }, yaxis: { title: { text: "Resamples" } }, shapes: [vline(r.ols_slope, "#E8D7AE", "solid", 3), vline(r.ci_low, "#E87A5D", "dash"), vline(r.ci_high, "#E87A5D", "dash"), vline(0, "#888", "dot", 1)], showlegend: false, bargap: 0.02 });
    }
  }

  const arRow = (name, f) => f.status === "fitted" ? [name, fmt(f.phi, 3), `[${fmt(f.phi_ci_low, 2)}, ${fmt(f.phi_ci_high, 2)}]`, fmtP(f.phi_p), fmt(f.r_squared, 3), fmt(f.durbin_watson, 2), f.stationary_flag ? "|φ| < 1" : "|φ| ≥ 1: trend-like", f.bias_adj_phi != null ? fmt(f.bias_adj_phi, 2) : "—"] : [name, `<span class="muted" style="white-space:normal">Not fitted: ${esc(f.reason)}</span>`, "", "", "", "", "", ""];
  const AR_HEAD = ["Series", "φ (AR(1))", "95% CI", "p", "R²", "Durbin–Watson", "Stationarity check", "Rough bias-adj. φ"];
  const AR_NOTE = `<div class="note"><b>How to read.</b> φ near 0 = little month-to-month persistence; φ near 1 = values persist (random-walk-like); φ ≥ 1 = trending, so a level AR(1) is descriptive only. OLS φ is biased downward with 12 points, and p-values rest on 9 degrees of freedom. Only order 1 is estimable; seasonality, higher orders and unit-root tests are not estimated.</div>`;

  async function drawAR(el, cardId) {
    if (state.scope === "pooled") {
      const [m, sm] = await Promise.all([getJSON("data/extras/ar_market.json"), getJSON("data/extras/ar_summary.json")]);
      el.innerHTML = `<h2>Autoregression: market series (median across cards)</h2><p>For each month the median across cards of each series is computed, then an AR(1) is fitted in levels and in first differences. Median series are smoother than single cards but have only 12 points.</p>${AR_NOTE}
      ${tableHTML(Object.values(m.fits).map(f => arRow(`${SER[f.series][0]} (${f.transform === "levels" ? "levels" : "monthly change"})`, f)), AR_HEAD)}
      <div class="card"><div class="controls"><label>Series<select id="arSer">${Object.keys(SER).map(k => `<option value="${k}">${SER[k][0]}</option>`).join("")}</select></label></div><div id="arPlot" class="plot"></div></div>
      <h3>Card-level coverage</h3>${tableHTML(Object.keys(SER).map(k => { const s = sm.by_series[k]; return [SER[k][0], s.n_fitted, s.n_not_fitted, fmt(s.median_phi, 2), s.n_nonstationary, fmt(s.median_dw, 2)]; }), ["Series", "Cards fitted", "Not fitted", "Median φ", "Cards with |φ| ≥ 1", "Median DW"])}
      <p class="small muted">Cards are not fitted when a series is constant or has fewer than ${sm.min_distinct} distinct values (e.g. population that never changes). Select “Individual card” for details.</p>`;
      const sel = document.getElementById("arSer"), d = () => { const k = sel.value, s = m.series[k]; plot("arPlot", [{ x: s.months.map(monthLabel), y: s.median, mode: "lines+markers", line: { color: "#FFC04A" } }], { title: { text: "Market median: " + SER[k][0], font: { size: 14 } }, yaxis: { title: { text: SER[k][0] } }, showlegend: false }); }; sel.onchange = d; d();
    } else {
      if (!cardId) return; const [ar, card] = await Promise.all([getJSON("data/extras/ar_cards.json"), getCard(cardId)]), r = ar[cardId];
      el.innerHTML = `<h2>Autoregression: ${esc(card.display_name)}</h2>${AR_NOTE}${tableHTML(Object.keys(SER).map(k => arRow(SER[k][0], r[k])), AR_HEAD)}
      <h3>Monthly series used</h3><div class="grid g2 serGrid">${Object.keys(SER).map(k => `<div class="card serCard"><div id="ser_${k}" class="plot serPlot"></div></div>`).join("")}</div>`;
      const s = card.series, lab = { psa10_population: "PSA 10 population (copies)", psa10_price: "PSA 10 price (USD)", raw_price: "Raw price (USD)", premium_pct: "Price premium (%)" }, ttl = { psa10_population: "PSA 10 Population", psa10_price: "PSA 10 Price (USD)", raw_price: "Raw Price (USD)", premium_pct: "Price Premium (%)" };
      Object.keys(SER).forEach((k, i) => plot("ser_" + k, [{ x: s.map(p => p.month + "-01"), y: s.map(p => p[SER[k][1]]), mode: "lines+markers", name: ttl[k], line: { color: PM.SERIES_COLORS[i], width: 2.5 }, marker: { size: 7 }, connectgaps: false,
        hovertemplate: "%{x|%b %Y}<br>" + ttl[k] + ": " + (SER[k][2] === "$" ? "$%{y:,.2f}" : k === "premium_pct" ? "%{y:,.1f}%" : "%{y:,.0f}") + "<extra></extra>" }],
        { title: { text: ttl[k], font: { size: 14 } }, showlegend: false, height: 300, margin: { l: 72, r: 16, t: 40, b: 64 },
          xaxis: { type: "date", tickformat: "%b %y", dtick: "M1", tickangle: -45, range: [new Date(Date.parse(s[0].month + "-01") - 12 * 864e5).toISOString().slice(0, 10), new Date(Date.parse(s[s.length - 1].month + "-01") + 12 * 864e5).toISOString().slice(0, 10)], title: { text: "Month" }, gridcolor: "rgba(66,54,31,0.55)" },
          yaxis: { title: { text: lab[k] }, tickprefix: SER[k][2] === "$" ? "$" : "", ticksuffix: k === "premium_pct" ? "%" : "", tickformat: k === "premium_pct" ? ",.0f" : SER[k][2] === "$" ? ",.0f" : ",.0f", gridcolor: "rgba(66,54,31,0.55)", rangemode: k === "premium_pct" ? "normal" : "tozero" } }));
    }
  }

  const METHOD_NAMES = { naive: "Naive (last value)", drift: "Drift (average change)", ar1: "AR(1)" };
  async function drawFC(el, cardId) {
    const scopePooled = state.scope === "pooled"; if (!scopePooled && !cardId) return;
    const [fcFile, summ] = await Promise.all([getJSON(scopePooled ? "data/extras/forecast_market.json" : "data/extras/forecast_cards.json"), getJSON("data/extras/forecast_summary.json")]);
    let card = null, base; if (!scopePooled) card = await getCard(cardId);
    const histMonths = fcFile.history_months, futMonths = fcFile.future_months;
    el.innerHTML = `<h2>Exploratory forecasts: ${scopePooled ? "market medians" : esc(card.display_name)}</h2>
    <div class="note"><b>Exploratory, not predictive advice.</b> Three-month-ahead statistical extrapolations from 12 observations, with 95% prediction intervals. A method is preferred over the naive “no change” baseline only if its one-step backtest error (6 rolling origins) is below 90% of naive error; otherwise the naive forecast is shown as primary. Intervals are likely too narrow, and lower limits are floored at zero for prices and populations.</div>
    <div class="controls"><label>Series<select id="fcSer">${Object.keys(SER).map(k => `<option value="${k}"${k === state.series ? " selected" : ""}>${SER[k][0]}</option>`).join("")}</select></label><label>Method<select id="fcMethod"></select></label></div>
    <div id="fcInfo"></div><div class="card"><div id="fcPlot" class="plot tall"></div></div><h3>Backtest accuracy (one-step-ahead mean absolute error)</h3><div id="fcBT"></div><div id="fcVals"></div>`;
    const selS = document.getElementById("fcSer"), selM = document.getElementById("fcMethod");
    const draw = () => {
      state.series = selS.value; const k = state.series, f = scopePooled ? fcFile.series[k] : fcFile.cards[cardId][k], unit = SER[k][2];
      if (f.status !== "forecast") { selM.innerHTML = ""; empty("fcPlot", `No forecast: ${esc(f.reason)} A forecast would be meaningless for this series.`); document.getElementById("fcInfo").innerHTML = ""; document.getElementById("fcBT").innerHTML = ""; document.getElementById("fcVals").innerHTML = ""; return; }
      PM.clearEmpty("fcPlot"); const avail = Object.keys(f.methods); const prev = selM.value;
      selM.innerHTML = avail.map(m => `<option value="${m}">${METHOD_NAMES[m]}${m === f.primary_method ? " (primary)" : ""}</option>`).join(""); selM.value = avail.includes(prev) ? prev : f.primary_method;
      const m = selM.value, fm = f.methods[m], hist = scopePooled ? f.history : card.series.map(r => r[SER[k][1]]);
      const x = histMonths.concat(futMonths).map(monthLabel), nh = histMonths.length;
      const tr = [{ x: x.slice(0, nh), y: hist, name: "History", mode: "lines+markers", line: { color: "#FFC04A" } },
        { x: [x[nh - 1]].concat(x.slice(nh), x.slice(nh).reverse(), [x[nh - 1]]), y: [hist[nh - 1]].concat(fm.hi, [...fm.lo].reverse(), [hist[nh - 1]]), mode: "lines", fill: "toself", fillcolor: "rgba(232,122,93,0.16)", line: { width: 0 }, hoverinfo: "skip", name: "95% prediction interval" },
        { x: [x[nh - 1]].concat(x.slice(nh)), y: [hist[nh - 1]].concat(fm.point), name: METHOD_NAMES[m] + " forecast", mode: "lines+markers", line: { color: "#E87A5D", width: 2.5 } }];
      if (m !== "naive") tr.push({ x: [x[nh - 1]].concat(x.slice(nh)), y: [hist[nh - 1]].concat(f.methods.naive.point), name: "Naive baseline", mode: "lines", line: { color: "#777", dash: "dash" } });
      plot("fcPlot", tr, { title: { text: `${SER[k][0]}: history and 3-month forecast`, font: { size: 14 } }, yaxis: { title: { text: SER[k][0] }, tickprefix: unit, tickformat: k === "premium_pct" ? ",.0f" : ",.2~f" }, legend: { orientation: "h", y: -0.25 }, shapes: [{ type: "line", xref: "x", x0: x[nh - 1], x1: x[nh - 1], yref: "paper", y0: 0, y1: 1, line: { color: "#999", dash: "dot" } }] });
      document.getElementById("fcInfo").innerHTML = f.beats_baseline ? `<p><span class="badge ok">Beats naive baseline in backtest</span> ${METHOD_NAMES[f.primary_method]} MAE is ${fmt(100 * f.mae_ratio_vs_naive, 0)}% of naive MAE (6 backtest points only).</p>` : `<p><span class="badge wn">Did not beat naive baseline</span> No candidate method had a backtest error below 90% of the naive error, so the naive forecast is primary.</p>`;
      const bt = f.backtest_mae; document.getElementById("fcBT").innerHTML = tableHTML([Object.keys(bt).filter(q => bt[q] != null).map(q => `<b>${METHOD_NAMES[q]}</b>: ${fmt(bt[q], 2)}`)].map(r => r), null).replace(/<td class="">/g, "<td>");
      document.getElementById("fcVals").innerHTML = `<h3>Forecast values (${METHOD_NAMES[m]})</h3>` + tableHTML(futMonths.map((mo, i) => [monthLabel(mo), unit + fmt(fm.point[i], 2), unit + fmt(fm.lo[i], 2), unit + fmt(fm.hi[i], 2)]), ["Month", "Forecast", "Lower 95%", "Upper 95%"]);
    };
    selS.onchange = () => { selM.value = ""; draw(); }; selM.onchange = draw; draw();
  }
})();
