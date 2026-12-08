/* Market Research page: pooled regression, set regressions, distribution of card slopes, multiple testing. */
(function () {
  const { getJSON, fmt, fmtP, int, esc, isNum, plot, quantile, tableHTML } = PM;
  PM.pages.market = async function (app) {
    const [pooled, sets, idx, pts, meta] = await Promise.all(["pooled", "sets", "index", "pooled_points", "meta"].map(n => getJSON(`data/${n}.json`)));
    const M = pooled.models, c = pooled.contrast;
    const modelRow = (name, m, extra) => [name, int(m.n), fmt(m.slope, 4), fmt(m.slope_se, 4), fmt(m.t_stat, 2), fmtP(m.p_value), `[${fmt(m.slope_ci_low, 3)}, ${fmt(m.slope_ci_high, 3)}]`, fmt(m.r_squared, 4), extra];
    app.innerHTML = `<h1>Market Research: pooled and set-level results</h1>
    <p class="lede">All cards together, then each set, then the distribution of individual card slopes. Slope = change in premium (percentage points) per additional PSA 10 copy. Associations, not causal effects.</p>

    <h2>1. Pooled regression</h2>
    <div class="card"><div class="controls"><label><input type="checkbox" id="mLog"> log scale for premium</label><label><input type="checkbox" id="mLines" checked> show fitted lines</label></div>
    <div id="mScatter" class="plot tall"></div>
    <p class="small muted">${int(pts.n)} card-months. Coral diamonds = Cook's-distance flagged observations (influence). Lines: baseline (all observations) and sensitivity (flagged observations removed).</p></div>
    <h3>Pooled models</h3>
    ${tableHTML([modelRow("Baseline OLS", M.baseline, "Ordinary least squares, all usable card-months"), modelRow("Sensitivity (without Cook's-flagged)", M.sensitivity, "Removes high-influence observations"), modelRow("Cluster-robust SE", M.cluster_robust, `HC1 clustered by card (${M.cluster_robust.n_clusters} clusters); same slope, adjusted SE`)],
      ["Model", "n", "Slope", "SE", "t", "p", "95% CI", "R²", "Note"])}
    <p>The pooled slope is negative in all three specifications and remains significant when standard errors are clustered by card. The pooled R² is small (${fmt(M.baseline.r_squared, 3)}), so population explains little of the variation in premium across card-months. The slope is statistically distinguishable from zero but the ranges of individual cards are far wider than the pooled line suggests.</p>
    <h3>Sensitivity to influential observations</h3>
    <p>Removing the ${int(M.baseline.n - M.sensitivity.n)} observations with Cook's distance above 4/n moves the slope from ${fmt(M.baseline.slope, 3)} to ${fmt(M.sensitivity.slope, 3)} and raises R² to ${fmt(M.sensitivity.r_squared, 3)}; the sign does not change.</p>

    <h2>2. Set-level regressions (release order)</h2>
    <div class="card"><div id="mSets" class="plot tall"></div><p class="small muted">Pooled slope within each set with 95% cluster-robust interval (error bars). Amber = negative, coral = positive point estimate.</p></div>
    <div id="mSetTable"></div>

    <h2>3. Distribution of individual card slopes</h2>
    <div class="card"><div id="mDist" class="plot"></div>
    <p class="small muted">${c.n_eligible_cards} fitted cards (display clipped to the 2nd–98th percentile). Coral line: pooled slope ${fmt(c.pooled_slope, 3)}.</p></div>

    <h2>4. Multiple testing across ${c.n_eligible_cards} card regressions</h2>
    ${tableHTML([["Unadjusted p < 0.05", c.n_significant_raw, c.n_significant_positive_raw, c.n_significant_negative_raw], ["Benjamini–Hochberg adjusted (FDR 5%)", c.n_significant_bh, c.n_significant_positive_bh, c.n_significant_negative_bh]], ["Criterion", "Significant cards", "Positive slope", "Negative slope"])}
    <p class="small muted">Running ${c.n_eligible_cards} tests produces false positives by chance alone; adjusted p-values are shown for every card on the Card Explorer.</p>

    <h2>5. Pooled versus individual: the reversal</h2>
    <div class="card"><div class="grid g3">
      <div class="kpi"><b>${fmt(c.pooled_slope, 3)}</b><span>pooled slope (negative)</span></div>
      <div class="kpi"><b>${fmt(c.median_slope, 2)}</b><span>median individual slope (positive)</span></div>
      <div class="kpi"><b>${c.n_positive_slope} / ${c.n_negative_slope}</b><span>positive / negative card slopes</span></div></div>
    <p>The pooled line and most individual lines point in opposite directions. Both are correct descriptions of different things: the pooled slope summarises how premium differs <i>across</i> cards with different populations, while each card's slope describes how its premium moved with its own population <i>over twelve months</i>.</p>
    <div class="note"><b>Interpretation (hypothesis, not established).</b> One possibility is that cards with large populations are cheaper, lower-premium cards, which drives the negative pooled slope, while within a card both population and premium tend to rise together over this period. The data here cannot separate between-card from within-card effects or rule out other explanations (time trends in the market, grading-cost changes, printing mismatches). Card fixed-effects models would be the appropriate next test.</div></div>`;

    // 1. pooled scatter
    const drawScatter = () => {
      const log = document.getElementById("mLog").checked, lines = document.getElementById("mLines").checked;
      const ok = pts.x.map((x, i) => i).filter(i => isNum(pts.y[i]) && (!log || pts.y[i] > 0));
      const norm = ok.filter(i => !pts.cooks_flag[i]), flag = ok.filter(i => pts.cooks_flag[i]);
      const mk = (ids, name, color, sym, size) => ({ x: ids.map(i => pts.x[i]), y: ids.map(i => pts.y[i]), mode: "markers", name, marker: { color, symbol: sym, size, opacity: sym === "circle" ? 0.45 : 0.9 }, text: ids.map(i => pts.card_id[i] + " · " + pts.month[i]), hovertemplate: "%{text}<br>population %{x}<br>premium %{y:,.0f}%<extra></extra>" });
      const xs = [Math.min(...pts.x), Math.max(...pts.x)], tr = [mk(norm, "Card-months", "#FFC04A", "circle", 5), mk(flag, "Cook's-flagged", "#E87A5D", "diamond", 8)];
      if (lines) { tr.push({ x: xs, y: xs.map(x => M.baseline.intercept + M.baseline.slope * x), mode: "lines", name: "Baseline OLS", line: { color: "#ff5f56", width: 3 } }, { x: xs, y: xs.map(x => M.sensitivity.intercept + M.sensitivity.slope * x), mode: "lines", name: "Sensitivity", line: { color: "#E8D7AE", width: 2, dash: "dash" } }); }
      plot("mScatter", tr, { title: { text: "Premium vs PSA 10 population, all cards", font: { size: 14 } }, xaxis: { title: { text: "Mean PSA 10 population (copies)" }, type: "linear" }, yaxis: { title: { text: "Premium (%)" }, type: log ? "log" : "linear", tickformat: ",.0f" } });
    };
    drawScatter(); document.getElementById("mLog").onchange = drawScatter; document.getElementById("mLines").onchange = drawScatter;

    // 2. sets
    const S = sets.sets, est = S.filter(s => s.pooled_in_set && isNum(s.pooled_in_set.slope));
    plot("mSets", [{ y: est.map(s => s.set_order + ". " + s.set_name), x: est.map(s => s.pooled_in_set.slope), type: "bar", orientation: "h", marker: { color: est.map(s => s.pooled_in_set.slope < 0 ? "#FFC04A" : "#E87A5D") },
      error_x: { type: "data", symmetric: false, array: est.map(s => (s.pooled_in_set.robust && isNum(s.pooled_in_set.robust.slope_ci_high)) ? s.pooled_in_set.robust.slope_ci_high - s.pooled_in_set.slope : 0), arrayminus: est.map(s => (s.pooled_in_set.robust && isNum(s.pooled_in_set.robust.slope_ci_low)) ? s.pooled_in_set.slope - s.pooled_in_set.robust.slope_ci_low : 0), color: "#555", thickness: 1.2 },
      hovertemplate: "%{y}<br>slope %{x:.3f}<extra></extra>" }], { title: { text: "Pooled slope within each set", font: { size: 14 } }, xaxis: { title: { text: "Slope (premium % pts per extra PSA 10 copy)" } }, yaxis: { autorange: "reversed", automargin: true }, margin: { l: 170 }, showlegend: false });
    document.getElementById("mSetTable").innerHTML = tableHTML(S.map(s => { const p = s.pooled_in_set || {}, r = p.robust || {}, cl = s.card_level || {}; return [`${s.set_order}. ${esc(s.set_name)}`, s.n_cards, s.status_counts.eligible, int(s.n_observations), isNum(p.slope) ? fmt(p.slope, 3) : "—", fmtP(p.p_value), fmtP(r.p_value), isNum(p.r_squared) ? fmt(p.r_squared, 3) : "—", `${cl.n_positive_slope ?? "—"} / ${cl.n_negative_slope ?? "—"}`, isNum(cl.median_slope) ? fmt(cl.median_slope, 2) : "—"]; }),
      ["Set", "Cards", "Fitted", "n", "Pooled slope", "p (OLS)", "p (cluster)", "R²", "Card slopes + / −", "Median card slope"]);

    // 3. distribution
    const sl = idx.sets.flatMap(s => s.cards).filter(x => x.status === "eligible" && isNum(x.slope)).map(x => x.slope), lo = quantile(sl, 0.02), hi = quantile(sl, 0.98);
    plot("mDist", [{ x: sl.filter(v => v >= lo && v <= hi), type: "histogram", nbinsx: 50, marker: { color: "#FFC04A" }, name: "Card slopes" }], { xaxis: { title: { text: "Individual card slope" } }, yaxis: { title: { text: "Cards" } }, showlegend: false,
      shapes: [{ type: "line", x0: c.pooled_slope, x1: c.pooled_slope, yref: "paper", y0: 0, y1: 1, line: { color: "#E87A5D", width: 3 } }, { type: "line", x0: c.median_slope, x1: c.median_slope, yref: "paper", y0: 0, y1: 1, line: { color: "#58D5E8", width: 2, dash: "dash" } }],
      annotations: [{ x: c.pooled_slope, yref: "paper", y: 1, text: "pooled", showarrow: false, xanchor: "right", font: { color: "#E87A5D" } }, { x: c.median_slope, yref: "paper", y: 0.92, text: "median", showarrow: false, xanchor: "left", font: { color: "#58D5E8" } }] });
  };
})();
