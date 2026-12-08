/* Hash router: #/route?param=value. Each page module registers PM.pages[route] = async (container, params).
   After a page renders, its h1 + lede are wrapped in the terminal "hero" header (with the Pikachu preview frame). */
(function () {
  const routes = ["overview", "explorer", "market", "compare", "methodology", "extras", "downloads"];
  const HERO = {
    overview: ["01", "Overview", "hero_overview.jpg", "Pikachu Statistical Research", "PSA 10 TELEMETRY"],
    explorer: ["02", "Card Explorer", "hero_explorer.jpg", "Pikachu Card Explorer", "318 CARD INDEX"],
    market: ["03", "Market Research", "hero_market.jpg", "Pikachu Market Research", "POOLED OLS"],
    compare: ["04", "Card Comparison", "hero_compare.jpg", "Pikachu PSA 10 Slab Comparison", "SLAB COMPARE"],
    methodology: ["05", "Methodology", "hero_methodology.jpg", "Pikachu Methodology", "PROTOCOL"],
    extras: ["06", "Extras: Advanced", "hero_extras.jpg", "Pikachu Statistical Forecasting", "EXPLORATORY"],
    downloads: ["07", "Download Data", null, "", ""]
  };
  const CMD = { overview: "./analyze_sm_era --cards=318 --months=12 --mode=ols", explorer: "./card_scan --index=318 --model=ols --diagnostics=on", market: "./pooled_fit --cluster=card --sensitivity=cooks --sets=16",
    compare: "./slab_compare --max=6 --metric=price,pop,premium", methodology: "./cat protocol.md --sources=gemrate,pricecharting,tcgdex", extras: "./advanced --bootstrap=5000 --ar=1 --forecast=3 --exploratory", downloads: "./export --format=csv --dictionary=on" };
  const app = document.getElementById("app");

  function decorate(r) {
    const h1 = app.querySelector("h1"); if (!h1 || app.querySelector(".hero")) return;
    const lede = h1.nextElementSibling && h1.nextElementSibling.classList.contains("lede") ? h1.nextElementSibling : null;
    const [num, name, img, title, tag] = HERO[r];
    const hero = document.createElement("header"); hero.className = "hero" + (img ? "" : " noimg");
    hero.innerHTML = `<div class="hero-l"><div class="hero-tag"><span class="pix">Module ${num} // ${name}</span><span class="rng">2025-11 → 2026-10</span></div></div>` +
      (img ? `<div class="frame"><div class="frame-top"><span>DEX-SCAN // ${PM.esc(title.replace("Pikachu ", "").toUpperCase())}</span><span>${tag}</span></div><img src="assets/${img}" alt="${PM.esc(title)}: pixel-art Pikachu in a lab coat at a retro research terminal" loading="lazy" width="840" height="627"></div>` : "");
    h1.parentNode.insertBefore(hero, h1); const left = hero.querySelector(".hero-l"); left.appendChild(h1); if (lede) left.appendChild(lede);
  }

  async function render() {
    let r = (location.hash.replace(/^#\//, "").split("?")[0]) || "overview";
    if (!routes.includes(r)) r = "overview";
    document.querySelectorAll("nav a").forEach(a => a.classList.toggle("active", a.dataset.r === r));
    document.getElementById("nav").classList.remove("open"); document.getElementById("menuBtn").setAttribute("aria-expanded", "false");
    document.getElementById("cmdText").textContent = CMD[r];
    app.innerHTML = '<p class="muted">Loading…</p>';
    try { await PM.pages[r](app, PM.hashParams()); decorate(r); }
    catch (e) { console.error(e); app.innerHTML = `<div class="note"><b>This page could not load its data.</b> ${PM.esc(e.message)}<br>If you opened <code>index.html</code> directly from your computer, browsers block local data files — use the published website, or run <code>python -m http.server</code> in this folder.</div>`; }
    document.title = HERO[r][1] + " – Pokémon Market Research V2";
  }
  window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
  document.getElementById("menuBtn").onclick = () => { const n = document.getElementById("nav"); const o = n.classList.toggle("open"); document.getElementById("menuBtn").setAttribute("aria-expanded", o); };
  PM.getJSON("data/meta.json").then(m => { document.getElementById("tCards").textContent = m.n_cards; document.getElementById("tObs").textContent = PM.int(m.n_usable_rows); }).catch(() => {});
  render();
})();
