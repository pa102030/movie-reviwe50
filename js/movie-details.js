/* MOVIES WORLD - Movie details page (movie.html?id=) */
"use strict";
document.addEventListener("mw:ready", async () => {
  const id = new URLSearchParams(location.search).get("id");
  const root = document.getElementById("detail-root");
  if (!id || !/^\d+$/.test(id)) { setMeta("robots", "noindex, nofollow"); root.innerHTML = errorBox("No valid movie was selected."); return; }

  let m;
  try { m = await MW_API.getMovie(id); }
  catch (e) { setMeta("robots", "noindex, nofollow"); root.innerHTML = errorBox("Movie not found or unavailable."); return; }
  document.title = `${m.title} (${m.year}) | MOVIES WORLD Review & Where to Watch`;
  let canonicalLink = document.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement("link");
    canonicalLink.rel = "canonical";
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.href = window.location.origin + window.location.pathname + "?id=" + encodeURIComponent(id);
  const desc = (m.title + " (" + (m.year || "") + ") — movie synopsis, cast, rating, trailer and legal streaming availability. " + (m.overview || "")).slice(0, 300);
  setMeta("description", desc); setMeta("robots", "noindex, follow");
  setPropertyMeta("og:title", document.title); setPropertyMeta("og:description", desc); setPropertyMeta("og:url", canonicalLink.href); setPropertyMeta("og:type", "video.movie");
  if (m.poster) { setPropertyMeta("og:image", m.poster); setPropertyMeta("og:image:alt", m.title + " movie poster"); setMeta("twitter:card", "summary_large_image"); setMeta("twitter:image", m.poster); }
  setMeta("twitter:title", document.title); setMeta("twitter:description", desc);
  injectMovieSchema(m, canonicalLink.href);
  const inW = MWStore.inWatchlist(m.id), inF = MWStore.inFavorites(m.id);
  const cast = m.cast || [];
  const facts = [
    ["Director", m.director], ["Release Date", m.releaseDate],
    ["Runtime", m.runtime ? m.runtime + " min" : null], ["Language", m.language],
    ["Country", (m.country || []).join(", ")], ["Age Rating", m.ageRating],
    ["Votes", m.votes ? m.votes.toLocaleString() : null]
  ].filter(([, v]) => v);

  /* ---------- hero ---------- */
  const heroBg = document.getElementById("detail-bg");
  if (m.backdrop) heroBg.innerHTML = `<img src="${m.backdrop}" alt="">`;
  else heroBg.innerHTML = `<div class="hero-ph" style="position:absolute;inset:0;background:linear-gradient(120deg,#141e30,#243b55 45%,#0f0c29);"></div>`;

  document.getElementById("detail-grid").innerHTML = `
    <div class="detail-poster">${posterHTML(m)}</div>
    <div class="detail-main">
      <h1>${esc(m.title)}</h1>
      <p class="tagline">${esc(m.tagline || "")}</p>
      <div class="detail-meta">
        <span class="rate"><i class="fa-solid fa-star"></i> ${m.rating ? m.rating.toFixed(1) : "—"}<span style="color:var(--text-3);font-weight:500">/10</span></span>
        ${m.year ? `<span class="pill">${m.year}</span>` : ""}
        ${m.runtime ? `<span class="pill">${m.runtime} min</span>` : ""}
        ${m.ageRating ? `<span class="pill">${esc(m.ageRating)}</span>` : ""}
      </div>
      <div class="genre-tags">${(m.genres || []).map(g => `<a href="genres.html?genre=${encodeURIComponent(g)}">${esc(g)}</a>`).join("")}</div>
      <div class="detail-actions">
        <button class="btn btn-red" data-trailer="${m.id}"><i class="fa-solid fa-play"></i> Watch Trailer</button>
        <button class="btn btn-glass ${inW ? "active" : ""}" data-watchlist="${m.id}"><i class="fa-solid fa-plus"></i> Add to Watchlist</button>
        <button class="btn btn-glass ${inF ? "active" : ""}" data-fav="${m.id}"><i class="fa-solid fa-heart"></i> Favorite</button>
        <button class="btn btn-gold" type="button" data-open-movie-player><i class="fa-solid fa-play"></i> Watch Now</button>
      </div>
    </div>`;
  bindCardButtons(document.getElementById("detail-grid"));

  /* ---------- embedded movie player (provider can be added later) ---------- */
  const MOVIE_PLAYER_CONFIG = {
    // Add an authorized provider URL later. {tmdbId} is replaced automatically
    // with the TMDB ID of the movie currently open on this details page.
    // Example: movieUrl: "https://YOUR-VIDEO-PROVIDER.com/embed/movie/{tmdbId}"
    movieUrl: "https://vidlink.pro/embed1/movie/{tmdbId}"
  };
  const playerPanel = document.createElement("section");
  playerPanel.className = "movie-player-panel";
  playerPanel.id = "movie-player-panel";
  playerPanel.hidden = true;
  playerPanel.innerHTML = `
    <div class="movie-player-heading">
      <div><h2><i class="fa-solid fa-circle-play"></i> Watch ${esc(m.title)}</h2>
      <p>Movie player</p></div>
      <button class="movie-player-close" type="button" aria-label="Close player"><i class="fa-solid fa-xmark"></i></button>
    </div>
    <div class="movie-player-stage" id="movie-player-stage">
      <div class="movie-player-placeholder">
        <span class="movie-player-icon"><i class="fa-solid fa-play"></i></span>
        <strong>Ready to play</strong>
        <span class="movie-player-hint">Press play to load the movie stream.</span>
        <button class="btn btn-red movie-player-start" type="button" data-start-movie><i class="fa-solid fa-play"></i> PLAY MOVIE</button>
      </div>
    </div>`;
  document.querySelector(".detail-hero").insertAdjacentElement("afterend", playerPanel);

  document.querySelector("[data-open-movie-player]")?.addEventListener("click", async () => {
    playerPanel.hidden = false;
    playerPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    // Enter browser full-screen directly from the user's Watch Now click.
    try {
      if (playerPanel.requestFullscreen) await playerPanel.requestFullscreen();
      else playerPanel.classList.add("movie-player-fullscreen-fallback");
      // Prefer portrait orientation on phones; browsers that do not support
      // orientation locking simply keep the device's current orientation.
      if (window.matchMedia("(max-width: 767px)").matches &&
          screen.orientation && typeof screen.orientation.lock === "function") {
        try { await screen.orientation.lock("portrait"); } catch (orientationError) {}
      }
    } catch (error) {
      playerPanel.classList.add("movie-player-fullscreen-fallback");
    }
  });
  playerPanel.querySelector(".movie-player-close")?.addEventListener("click", async () => {
    const frame = playerPanel.querySelector("iframe");
    if (frame) frame.src = "about:blank";
    if (document.fullscreenElement === playerPanel && document.exitFullscreen) {
      try { await document.exitFullscreen(); } catch (error) {}
    }
    playerPanel.classList.remove("movie-player-fullscreen-fallback");
    playerPanel.hidden = true;
  });
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement !== playerPanel) {
      playerPanel.classList.remove("movie-player-fullscreen-fallback");
    }
  });
  playerPanel.querySelector("[data-start-movie]")?.addEventListener("click", () => {
    const template = String(MOVIE_PLAYER_CONFIG.movieUrl || "").trim();
    if (!template) {
      toast("Movie provider is not connected yet. Add an authorized embed URL in MOVIE_PLAYER_CONFIG.", "fa-circle-info");
      return;
    }
    const embedUrl = template.replaceAll("{tmdbId}", encodeURIComponent(String(m.id)));
    let parsedUrl;
    try { parsedUrl = new URL(embedUrl); } catch (error) { parsedUrl = null; }
    if (!parsedUrl || parsedUrl.protocol !== "https:") {
      toast("The movie provider URL must be a valid HTTPS embed URL.", "fa-circle-exclamation");
      return;
    }
    const stage = playerPanel.querySelector("#movie-player-stage");
    stage.innerHTML = "";
    const frame = document.createElement("iframe");
    frame.className = "movie-player-iframe";
    frame.src = parsedUrl.href;
    frame.title = "Watch " + m.title;
    frame.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    stage.appendChild(frame);
  });

  /* ---------- review score ---------- */
  const scorePanel = document.getElementById("review-panel");
  const rv = m.review;
  const hasEditorialReview = !!(rv && rv.body && rv.verdict);
  const overall = hasEditorialReview ? ((rv.story + rv.acting + rv.direction + rv.cinematography + rv.music + rv.vfx + rv.entertainment) / 7) : (m.rating || 0);
  const stars = n => "★".repeat(Math.round(n / 2)) + "☆".repeat(5 - Math.round(n / 2));
  scorePanel.innerHTML = `
    <h2><i class="fa-solid fa-star-half-stroke"></i> ${hasEditorialReview ? "MOVIES WORLD Editorial Review" : "TMDB Community Rating"}</h2>
    <div class="score-ring">
      <div class="ring" style="--p:${(overall * 10).toFixed(0)}"><span>${overall.toFixed(1)}</span></div>
      <div>
        <div class="stars-lg" aria-hidden="true">${stars(overall)}</div>
        <div class="score-note"><b style="color:var(--text)">${hasEditorialReview ? "EDITORIAL SCORE" : "TMDB RATING"} ${overall.toFixed(1)}/10</b> · ${hasEditorialReview ? "MOVIES WORLD editorial assessment" : (m.votes ? "based on " + m.votes.toLocaleString() + " TMDB votes" : "community rating supplied by TMDB")}</div>
      </div>
    </div>
    ${hasEditorialReview ? `<div class="score-bars">
      ${[["Story", rv.story], ["Acting", rv.acting], ["Direction", rv.direction], ["Cinematography", rv.cinematography], ["Music", rv.music], ["Visual Effects", rv.vfx], ["Entertainment", rv.entertainment]].map(([k, v]) =>
        `<div class="sbar"><span>${k}</span><div class="track"><div class="fill" data-w="${v * 10}"></div></div><b>${v.toFixed(1)}</b></div>`).join("")}
    </div>` : `<p class="story">This is the TMDB community rating, not an independent MOVIES WORLD editorial score. Selected film-specific analyses are available in the <a href="reviews.html">Reviews section</a>.</p>`}
    ${hasEditorialReview ? `<p class="story" style="margin-top:16px">${esc(rv.body)}</p>` : ""}
    ${hasEditorialReview ? `<div class="verdict"><h4><i class="fa-solid fa-gavel"></i> MOVIES WORLD Verdict</h4><p>${esc(rv.verdict)}</p></div>` : ""}`;
  requestAnimationFrame(() => setTimeout(() =>
    scorePanel.querySelectorAll(".fill").forEach(f => f.style.width = f.dataset.w + "%"), 120));

  /* ---------- facts + cast ---------- */
  document.getElementById("facts-panel").innerHTML = `
    <h2><i class="fa-solid fa-circle-info"></i> Movie Details</h2>
    <dl class="facts">${facts.map(([k, v]) => `<div class="fact"><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;

  // Render cast list with photos and character names
  const topCast = cast.slice(0, 10);
  let castHTML = `<h2><i class="fa-solid fa-users"></i> Cast & Crew</h2>`;
  if (topCast.length > 0) {
    castHTML += `<div class="cast-grid">`;
    topCast.forEach(c => {
      const name = typeof c === "object" ? (c.name || c.original_name || "") : c;
      const character = typeof c === "object" ? (c.character || "") : "";
      const profilePath = typeof c === "object" ? (c.profile_path || c.image || c.poster) : null;
      
      const profileImg = profilePath 
        ? (profilePath.startsWith("http") ? profilePath : `https://image.tmdb.org/t/p/w185${profilePath}`) 
        : `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150" viewBox="0 0 100 150"><rect width="100" height="150" fill="%23222"/><text x="50" y="75" fill="%23aaa" font-size="14" text-anchor="middle">${encodeURIComponent(name ? name[0] : "C")}</text></svg>`;

      castHTML += `
        <div class="cast-card">
          <div class="cast-img-wrap">
            <img src="${profileImg}" alt="${esc(name)}" loading="lazy">
          </div>
          <div class="cast-info">
            <span class="cast-name">${esc(name)}</span>
            ${character ? `<span class="cast-character">${esc(character)}</span>` : ""}
          </div>
        </div>`;
    });
    castHTML += `</div>`;
  } else {
    castHTML += `<p class="story">Cast information unavailable.</p>`;
  }
  document.getElementById("cast-panel").innerHTML = castHTML;

  /* ---------- story ---------- */
  document.getElementById("story-panel").innerHTML = `
    <h2><i class="fa-solid fa-book-open"></i> Story</h2><p class="story">${esc(m.overview || "Story unavailable.")}</p>`;

  /* ---------- where to watch ---------- */
  const watchPanel = document.getElementById("watch-panel");
  const LOGO_COLORS = { "netflix": "#e50914", "prime": "#00a8e1", "disney": "#113ccf", "max": "#8a2be2", "apple": "#333", "google": "#4285f4", "peacock": "#000", "paramount": "#0064ff", "hulu": "#1ce783" };
  const logoColor = name => { const k = Object.keys(LOGO_COLORS).find(k => name.toLowerCase().includes(k)); return LOGO_COLORS[k] || "#5b6472"; };
  let watchHTML = `<h2 id="watch"><i class="fa-solid fa-ticket"></i> Where to Watch</h2>`;
  const regionCodes = ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW").split(" ");
  const regionNames = new Intl.DisplayNames([navigator.language || "en"], { type: "region" });
  const regionOptions = regionCodes.map(code => [code, regionNames.of(code)]).filter(x => x[1]).sort((a, b) => a[1].localeCompare(b[1]));
  const storedRegion = localStorage.getItem("mw_watch_region");
  const savedRegion = regionOptions.some(([code]) => code === storedRegion) ? storedRegion : (regionOptions.some(([code]) => code === MW_CONFIG.REGION) ? MW_CONFIG.REGION : "US");
  const regionSelect = '<label class="watch-region-label" for="watch-region">Streaming country</label><select id="watch-region" class="watch-region-select">' +
    regionOptions.map(([code,label]) => '<option value="' + code + '"' + (code === savedRegion ? ' selected' : '') + '>' + label + '</option>').join("") +
    '</select><p class="story" id="watch-region-status" aria-live="polite">Showing services available in the selected country.</p>';
  let watchList = (await MW_API.getWatchProviders(m.id, savedRegion)).filter(w => w && w.type === "stream");
  watchHTML += regionSelect;
  if (watchList.length) {
    watchHTML += `<div class="watch-list">${watchList.map(w => `
      <div class="watch-item">
        <span class="wname"><span class="wlogo" style="background:${logoColor(w.name)}">${esc(w.name[0])}</span>${esc(w.name)}</span>
        <button class="wbtn ${w.type === "stream" ? "stream" : "rentbuy"}" data-provider="${esc(w.name)}" data-movie="${esc(m.title)}">WATCH NOW</button>
      </div>`).join("")}</div>`;
  } else {
    watchHTML += `<p class="story" id="watch-empty">No providers are listed for this title in the selected country. Try another country or check the provider directly.</p>`;
  }
  watchHTML += `<p class="legal-note"><i class="fa-solid fa-shield-halved" style="color:var(--green)"></i> MOVIES WORLD never hosts pirated content. Buttons open licensed platforms or availability guides.</p>`;
  watchPanel.innerHTML = watchHTML;
  const regionControl = watchPanel.querySelector("#watch-region");
  if (regionControl) regionControl.addEventListener("change", async () => {
    const selectedRegion = regionControl.value;
    localStorage.setItem("mw_watch_region", selectedRegion);
    const status = watchPanel.querySelector("#watch-region-status");
    const listBox = watchPanel.querySelector(".watch-list");
    const emptyBox = watchPanel.querySelector("#watch-empty");
    if (status) status.textContent = "Updating streaming services…";
    if (listBox) listBox.remove();
    if (emptyBox) emptyBox.remove();
    try {
      const providers = (await MW_API.getWatchProviders(m.id, selectedRegion)).filter(w => w && w.type === "stream");
      const markup = providers.length
        ? '<div class="watch-list">' + providers.map(w => '<div class="watch-item"><span class="wname"><span class="wlogo" style="background:' + logoColor(w.name) + '">' + esc(w.name[0]) + '</span>' + esc(w.name) + '</span><button class="wbtn ' + (w.type === "stream" ? "stream" : "rentbuy") + '" data-provider="' + esc(w.name) + '" data-movie="' + esc(m.title) + '">' + "WATCH NOW" + '</button></div>').join("") + '</div>'
        : '<p class="story" id="watch-empty">No providers are listed for this title in the selected country. Try another country or check the provider directly.</p>';
      if (status) status.insertAdjacentHTML("afterend", markup);
      const selectedCountry = regionOptions.find(x => x[0] === selectedRegion);
      if (status) status.textContent = "Showing services available in " + (selectedCountry ? selectedCountry[1] : selectedRegion) + ".";
      bindProviderButtons(providers);
    } catch (error) {
      if (status) status.textContent = "Could not update availability. Please try again.";
    }
  });
  function bindProviderButtons(currentProviders = watchList) {
    watchPanel.querySelectorAll("[data-provider]").forEach(b => b.addEventListener("click", () => {
    const q = encodeURIComponent(b.dataset.movie);
    const urls = {
      "netflix": `https://www.netflix.com/search?q=${q}`,
      "prime video": `https://www.primevideo.com/search?phrase=${q}`,
      "apple": `https://tv.apple.com/search?term=${q}`,
      "google": `https://play.google.com/store/search?q=${q}&c=movies`,
      "disney": `https://www.disneyplus.com/search?q=${q}`,
      "max": `https://www.max.com/search?q=${q}`,
      "hulu": `https://www.hulu.com/search?q=${q}`,
      "peacock": `https://www.peacocktv.com/search?q=${q}`,
      "paramount": `https://www.paramountplus.com/search/?query=${q}`
    };
    const k = Object.keys(urls).find(k => b.dataset.provider.toLowerCase().includes(k));
    const provider = currentProviders.find(item => item.name === b.dataset.provider);
    const destination = urls[k] || provider?.link;
    if (!destination) { toast("No verified provider link is available for this title.", "fa-circle-info"); return; }
    window.open(destination, "_blank", "noopener,noreferrer");
    toast("Opening official platform…", "fa-arrow-up-right-from-square");
    }));
  }
  bindProviderButtons(watchList);

  /* ---------- similar ---------- */
  try {
    const sim = await MW_API.similar(m.id, 12);
    if (sim.length) {
      const sec = document.getElementById("similar-section");
      sec.innerHTML = `<div class="section-head"><h2 class="section-title">More Like This</h2></div><div class="movie-grid"></div>`;
      renderGrid(sec.querySelector(".movie-grid"), sim);
    }
  } catch (e) {}

  function errorBox(msg) {
    return `<div class="page-hero"><div class="empty-state"><i class="fa-solid fa-film"></i><h3>${esc(msg)}</h3><p><a href="movies.html" style="color:var(--accent-2);font-weight:600">Browse all movies →</a></p></div></div>`;
  }
  function setMeta(name, content) { let el=document.querySelector('meta[name="' + name + '"]'); if(!el){el=document.createElement("meta");el.name=name;document.head.appendChild(el);} el.content=content; }
  function setPropertyMeta(property, content) { let el=document.querySelector('meta[property="' + property + '"]'); if(!el){el=document.createElement("meta");el.setAttribute("property",property);document.head.appendChild(el);} el.content=content; }
  function injectMovieSchema(m, canonicalUrl) {
    const old=document.getElementById("mw-movie-schema"); if(old)old.remove();
    const schema={"@context":"https://schema.org","@graph":[
      {"@type":"Movie","@id":canonicalUrl+"#movie","url":canonicalUrl,"name":m.title,"datePublished":m.releaseDate||(m.year?String(m.year):undefined),"description":m.overview||undefined,"image":m.poster||undefined,"genre":Array.isArray(m.genres)?m.genres:undefined,"duration":m.runtime?"PT"+Number(m.runtime)+"M":undefined,"director":m.director?{"@type":"Person","name":m.director}:undefined,"actor":(m.cast||[]).slice(0,10).map(p=>({"@type":"Person","name":typeof p==="string"?p:(p.name||p.original_name)})).filter(p=>p.name)},
      {"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://themoviesworld.com/"},{"@type":"ListItem","position":2,"name":"Movies","item":"https://themoviesworld.com/movies.html"},{"@type":"ListItem","position":3,"name":m.title,"item":canonicalUrl}]}
    ]};
    const s=document.createElement("script");s.id="mw-movie-schema";s.type="application/ld+json";s.textContent=JSON.stringify(schema);document.head.appendChild(s);
  }
});
