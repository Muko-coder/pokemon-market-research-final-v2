/* Overview, Methodology, Download Data pages. */
(function () {
  const { getJSON, getText, fmt, fmtP, int, esc, isNum, plot, quantile, tableHTML, parseCSV } = PM;

  PM.pages.overview = async function (app) {
    const [meta, pooled, idx, bsum, arsum, fsum] = await Promise.all(["meta", "pooled", "index"].map(n => getJSON(`data/${n}.json`)).concat(["bootstrap_summary", "ar_summary", "forecast_summary"].map(n => getJSON(`data/extras/${n}.json`))));
    const c = pooled.contrast, b = pooled.models.baseline, cr = pooled.models.cluster_robust, sn = pooled.models.sensitivity, sc = meta.status_counts, vc = meta.verification_counts;
    app.innerHTML = `
    <h1>PSA 10's population and price premium in the Pokémon card market</h1>
    <p class="lede">An empirical study of ${meta.n_cards} Pokémon cards from the Sun &amp; Moon era (${meta.n_cards ? "16" : ""} sets), tracked monthly from Nov 2025 to Oct 2026, relating the number of PSA 10 copies in circulation to the price premium of a PSA 10 over the same card ungraded.</p>
    <div class="grid g4">
      <div class="kpi"><b>${meta.n_cards}</b><span>cards in study (all retained)</span></div>
      <div class="kpi"><b>16</b><span>Sun &amp; Moon era sets</span></div>
      <div class="kpi"><b>${meta.n_months}</b><span>months (Nov 2025 – Oct 2026)</span></div>
      <div class="kpi"><b>${int(meta.n_usable_rows)}</b><span>usable card-month observations (of ${int(meta.n_rows)})</span></div>
    </div>

    <h2>Research question and hypothesis</h2>
    <div class="card">
      <p><b>Research question.</b> Is the PSA 10 population associated with the percentage price premium over ungraded cards?​</p>
      <p><b>Null hypothesis.</b> There is no relationship between PSA 10's population rate of a Pokémon card and its percentage price premium over its (ungraded) raw price.</p>
      <p><b>Alternative hypothesis.</b> There is a negative slope relationship between PSA 10's population rate of a Pokémon card and its percentage price premium over its (ungraded) raw price.</p>
      <p><b>Working hypothesis.</b> A larger PSA 10 population is associated with a <i>smaller</i> premium (a scarcity effect: the more PSA 10 copies exist, the less extra collectors pay).</p>
      <p class="small muted">Premium % = (PSA 10 price − raw price) ÷ raw price × 100. The hypothesis is stated as a statistical expectation about association; this study does not test causation.</p>
    </div>
    <h3>Objectives</h3>
    <ul class="tight"><li>Estimate the pooled relationship across all cards and months.</li><li>Estimate the relationship separately for each card and each set, keeping cards that cannot be fitted visible with the reason.</li><li>Compare pooled and individual results, and check them with robustness, multiple-testing and (exploratory) bootstrap, autoregressive and forecasting analyses.</li></ul>

    <h2>Data and coverage</h2>
    <div class="grid g2">
      <div class="card"><h3 style="margin-top:0">Sources</h3><ul class="tight"><li><b>GemRate</b> – PSA 10 population counts (monthly mean).</li><li><b>PriceCharting</b> – (Ungraded)raw, and PSA 10 prices.</li><li><b>TCGdex</b> – card metadata (names, numbers, sets).</li></ul><p class="small muted">Collected by automated scripts; period ${esc(meta.period_start)} to ${esc(meta.period_end)}. Details on the Methodology page.</p></div>
      <div class="card"><h3 style="margin-top:0">Regression eligibility (all ${meta.n_cards} cards stay in the study)</h3>
        ${tableHTML([["Regression fitted", sc.eligible], ["Not fitted: insufficient variation", sc.insufficient_variation], ["Not fitted: insufficient observations", sc.insufficient_observations], ["Not fitted: no PSA 10 price data", sc.no_data]])}
        <p class="small muted">Printing check: ${vc.reference_compatible} consistent with reference, ${vc.needs_variant_review} unverified (flagged for review; kept in all results).</p></div>
    </div>

    <h2>Key findings</h2>
    <div class="grid g3">
      <div class="kpi"><b>${fmt(b.slope, 3)}</b><span>pooled slope (premium % pts per extra PSA 10 copy); 95% CI [${fmt(b.slope_ci_low, 3)}, ${fmt(b.slope_ci_high, 3)}]</span></div>
      <div class="kpi"><b>${c.n_positive_slope} vs ${c.n_negative_slope}</b><span>fitted cards with a positive vs negative own slope (of ${c.n_eligible_cards})</span></div>
      <div class="kpi"><b>${c.n_significant_bh}</b><span>cards significant after Benjamini–Hochberg (${c.n_significant_positive_bh} positive, ${c.n_significant_negative_bh} negative)</span></div>
    </div>
    <p>Pooled across all cards, the slope is negative (p ${fmtP(b.p_value)}; cluster-robust p ${fmtP(cr.p_value)}; sensitivity slope ${fmt(sn.slope, 3)} after removing ${int(b.n - sn.n)} influential observations). The pooled model explains little variation (R² = ${fmt(b.r_squared, 3)}).</p>

    <h2>The pooled-versus-individual reversal</h2>
    <div class="card">
      <p>The pooled slope is negative, yet most individual cards have a <b>positive</b> slope (median ${fmt(c.median_slope, 2)}; middle half of cards ${fmt(c.slope_q1, 2)} to ${fmt(c.slope_q3, 2)}). Only ${fmt(100 * c.share_negative, 1)}% of fitted cards have a negative slope.</p>
      <div id="revPlot" class="plot"></div>
      <p class="small muted">Histogram of the ${c.n_eligible_cards} individual card slopes (display clipped to the 2nd–98th percentile). The coral line is the pooled slope.</p>
      <div class="note"><b>Possible explanation (hypothesis, not established).</b> The pooled model mixes differences <i>between</i> cards with changes <i>within</i> cards over time. Cards with large populations tend to be cheaper, lower-premium cards, which can produce a negative pooled slope, while within a single card both population and premium may drift together over the 12 months. This study does not test that explanation directly; fixed-effects models would be the natural next step.</div>
    </div>

    <h2>Advanced (exploratory) findings</h2>
    <div class="card">
      <ul class="tight">
        <li><b>Bootstrap.</b> Resampling whole cards gives the pooled slope a 95% percentile interval of [${fmt(bsum.pooled_slope.ci_low, 3)}, ${fmt(bsum.pooled_slope.ci_high, 3)}]; ${fmt(100 * bsum.pooled_share_negative, 1)}% of resamples are negative. Block bootstrap was run for ${bsum.n_bootstrapped} of ${bsum.n_cards_total} cards; intervals are on median ${fmt(bsum.median_se_ratio_boot_over_ols, 1)}× wider than OLS, so fewer cards stay clearly different from zero (${bsum.n_boot_ci_excludes_zero} vs ${bsum.n_ols_ci_excludes_zero}).</li>
        <li><b>Autoregression.</b> AR(1) models were fitted only where 12 months of varying data exist (e.g. ${arsum.by_series.psa10_price.n_fitted} of ${arsum.by_series.psa10_price.n_cards} cards for PSA 10 price). Many series have AR coefficients near or above 1, i.e. trending behaviour.</li>
        <li><b>Forecasting.</b> Three-month forecasts were produced, but for most price and premium series a naive "no change" forecast was not beaten in backtests.</li>
      </ul>
      <p><a class="btn" href="#/extras">Open the Extras: Advanced Statistical Analysis tab</a> <span class="small muted">Exploratory; separate from the main results.</span></p>
    </div>

    <h2>Important limitations</h2>
    <ul class="tight"><li>Associations only: nothing here shows that population <i>causes</i> a change in premium.</li><li>Only 12 monthly observations per card; consecutive months are correlated (median Durbin–Watson 1.27 for fitted cards), so unadjusted p-values are optimistic.</li><li>93 cards have a printing that could not be automatically verified.</li><li>Large premiums on cheap cards make percentage premiums highly variable.</li></ul>
    <p>
      <a class="btn sec" href="#/explorer">Explore a card</a> <a class="btn sec" href="#/market">Market research</a> <a class="btn sec" href="#/methodology">Methodology</a>
    </p>`;
    const slopes = idx.sets.flatMap(s => s.cards).filter(x => x.status === "eligible" && isNum(x.slope)).map(x => x.slope);
    const lo = quantile(slopes, 0.02), hi = quantile(slopes, 0.98), clipped = slopes.filter(v => v >= lo && v <= hi);
    plot("revPlot", [{ x: clipped, type: "histogram", nbinsx: 45, marker: { color: "#FFC04A" }, name: "Card slopes", hovertemplate: "slope %{x}<br>%{y} cards<extra></extra>" }],
      { xaxis: { title: { text: "Individual card slope (premium % points per additional PSA 10 copy)" } }, yaxis: { title: { text: "Cards" } },
        shapes: [{ type: "line", x0: b.slope, x1: b.slope, yref: "paper", y0: 0, y1: 1, line: { color: "#E87A5D", width: 3 } }, { type: "line", x0: 0, x1: 0, yref: "paper", y0: 0, y1: 1, line: { color: "#888", dash: "dot" } }],
        annotations: [{ x: b.slope, yref: "paper", y: 1, text: "pooled slope " + fmt(b.slope, 2), showarrow: false, xanchor: "left", font: { color: "#E87A5D" } }], showlegend: false });
  };

  PM.pages.methodology = async function (app) {
    const meta = await getJSON("data/meta.json");
    app.innerHTML = `
    <h1>Methodology</h1>
    <p class="lede">How the data were collected, processed and analysed, and what the methods can and cannot show.</p>
    <h2>1. Data sources and collection</h2>
    <p>PSA 10 population counts come from <b>GemRate</b>; raw, PSA 9 and PSA 10 prices from <b>PriceCharting</b>; card metadata from <b>TCGdex</b>. Scripts 01–04 of the original project collect these automatically; the replication package ships frozen copies of the collected files so results reproduce without re-scraping. No API keys or private configuration are included in the published site.</p>
    <h2>2. Processing and merging</h2>
    <p>Population records and price records are aligned to calendar months (Nov 2025 – Oct 2026), merged by a normalised card identifier, and combined with metadata and a printing verification check. The result is ${int(meta.n_rows)} card-month rows for ${meta.n_cards} cards; ${int(meta.n_usable_rows)} have both a valid population and a valid premium. Missing values are left missing, never imputed.</p>
    <h2>3. Variables</h2>
    ${tableHTML([["Mean PSA 10 population", "Monthly mean of the GemRate PSA 10 population count", "copies"], ["Raw price", "PriceCharting ungraded price", "USD"], ["PSA 10 price", "PriceCharting PSA 10 price", "USD"], ["Premium %", "(PSA 10 price − raw price) ÷ raw price × 100", "percent"], ["Slope", "Change in premium (percentage points) per additional PSA 10 copy", "pct points / copy"]], ["Variable", "Definition", "Unit"])}
    <h2>4. Statistical methods (completed analyses)</h2>
    <ul class="tight">
      <li><b>Pooled regression.</b> OLS: <span class="eq">premium% = α + β · population</span> over all usable card-months.</li>
      <li><b>Outlier / influence diagnostics.</b> Cook's distance (flag if &gt; 4/n) and standardized residuals (flag if |r| &gt; 2). A <i>sensitivity</i> regression re-fits the pooled model without Cook's-flagged observations.</li>
      <li><b>Cluster-robust standard errors.</b> Because months of the same card are not independent, standard errors are recomputed with an HC1 estimator clustered by card.</li>
      <li><b>Individual card regressions.</b> The same model per card, with 95% confidence intervals, R², adjusted R², t and p. A Durbin–Watson statistic checks first-order autocorrelation.</li>
      <li><b>Set-level regressions.</b> The pooled model within each set, with OLS and cluster-robust p-values.</li>
      <li><b>Multiple testing.</b> With ${meta.status_counts.eligible} card-level tests, some "significant" results arise by chance; the Benjamini–Hochberg procedure controls the false discovery rate and adjusted p-values are shown.</li>
    </ul>
    <h2>5. Eligibility screening</h2>
    <p>A card's own regression is fitted only if it has at least <b>${meta.settings.min_obs} valid months</b> and at least <b>${meta.settings.min_distinct_population} distinct population values</b> and its premium varies. Cards failing this stay in the study and on the site with their status and reason: ${meta.status_counts.eligible} fitted, ${meta.status_counts.insufficient_variation} insufficient variation, ${meta.status_counts.no_data} no PSA 10 price. Eligibility rules were fixed before inspecting individual results.</p>
    <h2>6. Printing verification</h2>
    <p>A preliminary automated check compares the PriceCharting listing with the reference card list. ${meta.verification_counts.reference_compatible} cards are consistent; ${meta.verification_counts.needs_variant_review} are flagged <i>needs variant review</i>. Flagged cards may be perfectly correct; they are simply not yet confirmed by a person. <b>Printing verification is a limitation:</b> a price listing for a different print (e.g. holo vs reverse holo) would distort a card's premium.</p>
    <h2>7. Exploratory advanced methods</h2>
    <div class="note info">These supplement, and do not replace, the completed analyses above. They are labelled exploratory throughout.</div>
    <ul class="tight">
      <li><b>Bootstrap (5,000 resamples, seed 20261207).</b> <i>Pooled:</i> whole cards are resampled with replacement (cluster bootstrap), so each card's months stay together. <i>Individual cards:</i> a moving-block bootstrap (blocks of 3 consecutive months) preserves short-range dependence. Percentile intervals are reported. A card is bootstrapped only with 12 valid months, ≥ 5 distinct population values and a defined slope in ≥ 95% of resamples. <b>12-observation limit:</b> there are only 10 possible block starts, so the resampling distribution is coarse and intervals can be too narrow or unstable; the bootstrap cannot add information the sample lacks.</li>
      <li><b>Autoregression.</b> AR(1) by OLS (11 lagged pairs, 9 residual df) for population, PSA 10 price, raw price and premium, per card and for market medians (levels and first differences). Fitted only for complete, non-constant series with ≥ 5 distinct values. AR(2+), seasonality and unit-root tests are not estimated because 12 points cannot support them. OLS phi is biased downward in short samples; |phi| ≥ 1 flags trend-like behaviour.</li>
      <li><b>Forecasting.</b> Three months ahead with naive, drift and AR(1) methods, 95% t-based prediction intervals, and a rolling-origin backtest (origins months 6–11). A method is preferred over the naive baseline only if its backtest MAE is below 90% of naive MAE; otherwise naive is shown. Six backtest points is weak evidence, so all forecasts are exploratory and are not investment advice.</li>
    </ul>
    <h2>8. Limitations</h2>
    <ul class="tight"><li>Observational data: associations, not causal effects. The explanation offered for the pooled-versus-individual reversal is a hypothesis.</li><li>12 months per card; autocorrelated residuals make p-values optimistic (see Durbin–Watson).</li><li>Percentage premiums are unstable for very cheap raw cards.</li><li>Population is a cumulative count and often trends upward, which can mimic or mask effects.</li><li>No fixed-effects, panel or causal models yet; other grading companies are out of scope.</li></ul>
    <h2>9. Reproducibility</h2>
    <p>All scripts are in <code>scripts/replication/</code> (run in order 01 → 08 from the project root; relative paths only). Every number on this site is read from JSON produced by those scripts, and every CSV on the Download Data page is a copy of the corresponding results file.</p>`;
  };

  PM.pages.downloads = async function (app) {
    const man = await getJSON("data/downloads_manifest.json");
    const grp = g => man.filter(m => m.group === g);
    const row = m => [`<a href="downloads/${esc(m.file)}" download><b>${esc(m.title)}</b></a><div class="small muted" style="white-space:normal">${esc(m.description)}</div>`, `<code>${esc(m.file)}</code>`, int(m.rows), (m.bytes / 1024 < 1024 ? Math.round(m.bytes / 1024) + " KB" : (m.bytes / 1048576).toFixed(1) + " MB"), `<a class="btn" href="downloads/${esc(m.file)}" download>Download</a>`];
    app.innerHTML = `<h1>Download Data</h1>
    <p class="lede">Every table behind the site, as CSV. Downloaded numbers are the same files the site reads, so they match what is displayed. Empty cells mean “not applicable / not estimated”; status or reason columns say why.</p>
    <h2>Core results</h2>${tableHTML(grp("Core").map(row), ["Dataset", "File", "Rows", "Size", ""])}
    <h2>Advanced (exploratory) results</h2>${tableHTML(grp("Advanced").map(row), ["Dataset", "File", "Rows", "Size", ""])}
    <h2>Data dictionary</h2><p class="muted">Variables, units, terminology and missing-value rules for every file.</p>
    <div class="controls"><label>File<select id="ddFile"></select></label><label>Search columns<input type="search" id="ddQ" placeholder="e.g. slope"></label></div>
    <div id="ddOut"></div>`;
    const dd = parseCSV(await getText("downloads/data_dictionary.csv")); const files = [...new Set(dd.rows.map(r => r[0]))];
    document.getElementById("ddFile").innerHTML = `<option value="">All files</option>` + files.map(f => `<option>${esc(f)}</option>`).join("");
    const draw = () => { const f = document.getElementById("ddFile").value, q = document.getElementById("ddQ").value.toLowerCase();
      const rows = dd.rows.filter(r => (!f || r[0] === f) && (!q || (r[1] + " " + r[2]).toLowerCase().includes(q)));
      document.getElementById("ddOut").innerHTML = tableHTML(rows.map(r => [esc(r[0]), `<code>${esc(r[1])}</code>`, `<span style="white-space:normal">${esc(r[2])}</span>`, esc(r[3]), `<span style="white-space:normal">${esc(r[4])}</span>`]), ["File", "Column", "Meaning", "Unit / type", "Missing values"]); };
    document.getElementById("ddFile").onchange = draw; document.getElementById("ddQ").oninput = draw; draw();
  };
})();
