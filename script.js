

const API_KEY = "4ceafaa3ac91228356ed3832d3cee19c"; // ← put your TMDB v3 key here
const IMG_BASE = "https://image.tmdb.org/t/p/";

// --- Element refs (IDs/classes used in the HTML/CSS we built) ---
const el = {
  // Hero
  hero: document.getElementById("hero"),
  heroLogo: document.getElementById("heroLogo"),
  heroQuery: document.getElementById("heroQuery"),
  heroSearchBtn: document.getElementById("heroSearchBtn"),

  // Header small search
  headerSearchWrap: document.getElementById("headerSearchWrap"),
  headerQuery: document.getElementById("headerQuery"),
  headerSearchBtn: document.getElementById("headerSearchBtn"),

  // Main / results
  movieCard: document.getElementById("movieCard"),
  poster: document.getElementById("poster"),
  title: document.getElementById("title"),
  meta: document.getElementById("meta"),
  overview: document.getElementById("overview"),
  rating: document.getElementById("rating"),
  runtime: document.getElementById("runtime"),
  genres: document.getElementById("genres"),
  trailerBtn: document.getElementById("trailerBtn"),
  tmdbBtn: document.getElementById("tmdbBtn"),
  castList: document.getElementById("castList"),
  castSection: document.getElementById("castSection"),
  message: document.getElementById("message"),

  // Overlay
  overlayBg: document.getElementById("overlayBg"),
  overlay: document.getElementById("overlay"),
  overlayClose: document.getElementById("overlayClose"),
  overlayPhoto: document.getElementById("overlayPhoto"),
  overlayName: document.getElementById("overlayName"),
  overlayCharacter: document.getElementById("overlayCharacter"),
  overlayAge: document.getElementById("overlayAge"),
  overlayExp: document.getElementById("overlayExp"),
  overlayKnown: document.getElementById("overlayKnown"),
  overlayCharText: document.getElementById("overlayCharText"),
  overlayBio: document.getElementById("overlayBio"),
  overlayInsta: document.getElementById("overlayInsta")
};

// header clickable logo (small top-left). We expect a .logo element in header.
const headerLogo = document.querySelector(".logo");

// placeholders (SVG data URLs) to avoid broken images
const PLACEHOLDER_POSTER = "data:image/svg+xml;utf8," +
  "<svg xmlns='http://www.w3.org/2000/svg' width='500' height='750'>" +
  "<rect width='100%' height='100%' fill='#071018'/>" +
  "<text x='50%' y='50%' fill='#9aa6b2' font-size='22' font-family='Arial' text-anchor='middle'>No Poster</text>" +
  "</svg>";

const PLACEHOLDER_PROFILE = "data:image/svg+xml;utf8," +
  "<svg xmlns='http://www.w3.org/2000/svg' width='260' height='360'>" +
  "<rect width='100%' height='100%' fill='#071018'/>" +
  "<text x='50%' y='50%' fill='#9aa6b2' font-size='20' font-family='Arial' text-anchor='middle'>No Photo</text>" +
  "</svg>";

// -------------------- Utilities --------------------
function img(path, size = "w500") {
  return path ? `${IMG_BASE}${size}${path}` : "";
}
function showMsg(t) {
  if (!el.message) return;
  el.message.textContent = t;
  el.message.classList.remove("hidden");
  setTimeout(() => el.message.classList.add("hidden"), 2000);
}
async function apiGET(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    return await r.json();
  } catch (err) {
    console.error("API error:", err);
    return null;
  }
}

// -------------------- TMDB calls --------------------
async function searchMovie(q) {
  return apiGET(`https://api.themoviedb.org/3/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(q)}`);
}
async function getMovie(id) {
  return apiGET(`https://api.themoviedb.org/3/movie/${id}?api_key=${API_KEY}&append_to_response=videos,credits`);
}
async function getPersonFull(id) {
  return apiGET(`https://api.themoviedb.org/3/person/${id}?api_key=${API_KEY}&append_to_response=external_ids,combined_credits`);
}

// -------------------- Render movie --------------------
function renderMovie(m) {
  el.poster.src = m.poster_path ? img(m.poster_path, "w500") : PLACEHOLDER_POSTER;
  el.poster.alt = m.title || "Poster";
  el.title.textContent = m.title || "Untitled";
  el.meta.textContent = `${(m.release_date || "").slice(0, 4) || "—"} • ${m.tagline || ""}`;
  el.overview.textContent = m.overview || "No overview available.";
  el.rating.textContent = m.vote_average ?? "N/A";
  el.runtime.textContent = m.runtime ? `${m.runtime} min` : "N/A";
  el.genres.textContent = (m.genres && m.genres.length) ? m.genres.map(g => g.name).join(", ") : "N/A";
  el.tmdbBtn.href = `https://www.themoviedb.org/movie/${m.id}`;

  // trailer: show/hide
  if (m.videos?.results?.length) {
    const vids = m.videos.results;
    const yt = vids.find(v => v.site === "YouTube" && v.type === "Trailer") || vids[0];
    if (yt) {
      el.trailerBtn.dataset.trailer = `https://www.youtube.com/watch?v=${yt.key}`;
      el.trailerBtn.classList.remove("hidden");
    } else {
      el.trailerBtn.classList.add("hidden");
    }
  } else {
    el.trailerBtn.classList.add("hidden");
  }

  el.movieCard.classList.remove("hidden");
}

// -------------------- Render cast + hover-intent --------------------
const personCache = new Map();
let hoverTimer = null;
let lastRequested = null;

function renderCast(list, movieOverview = "") {
  el.castList.innerHTML = "";
  if (!list || !list.length) {
    el.castSection.classList.add("hidden");
    return;
  }

  list.slice(0, 18).forEach(actor => {
    const node = document.createElement("div");
    node.className = "cast-item";
    node.dataset.id = actor.id;
    node.dataset.char = actor.character || "";

    node.innerHTML = `
      <img src="${actor.profile_path ? img(actor.profile_path, "w185") : PLACEHOLDER_PROFILE}" alt="${actor.name}">
      <div>
        <div class="cast-name">${actor.name}</div>
        <div class="cast-char">${actor.character || ""}</div>
      </div>
    `;

    // hover-intent (open after short delay)
    node.addEventListener("mouseenter", () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        lastRequested = actor.id;
        openOverlaySafe(actor, movieOverview);
      }, 180);
    });

    node.addEventListener("mouseleave", () => {
      clearTimeout(hoverTimer);
      // we DO NOT close overlay on mouseleave to avoid flicker
      // overlay closes on backdrop or ✕ click only
    });

    // click to open immediately
    node.addEventListener("click", () => {
      clearTimeout(hoverTimer);
      lastRequested = actor.id;
      openOverlaySafe(actor, movieOverview);
    });

    el.castList.appendChild(node);
  });

  el.castSection.classList.remove("hidden");
}

// -------------------- Overlay helpers --------------------
function calcAge(dob) {
  if (!dob) return "—";
  const diff = Date.now() - new Date(dob).getTime();
  return Math.abs(new Date(diff).getUTCFullYear() - 1970);
}
function calcExperience(credits) {
  if (!credits?.length) return "—";
  const years = credits
    .map(c => c.release_date?.slice(0, 4))
    .filter(Boolean)
    .map(Number);
  if (!years.length) return "—";
  const start = Math.min(...years);
  return `${new Date().getFullYear() - start} years`;
}
function charSummary(name, ch, overview = "") {
  const s = (overview || "").slice(0, 140).trim();
  return `${name} plays ${ch}. ${s}${s ? "..." : ""}`;
}

let openOverlayController = { id: null, running: false };

async function openOverlaySafe(actor, movieOverview) {
  const pid = actor.id;
  if (!pid) return;

  if (personCache.has(pid)) {
    applyOverlay(personCache.get(pid), actor, movieOverview);
    return;
  }

  // prevent overlapping fetches
  if (openOverlayController.running) {
    openOverlayController.id = pid;
    return;
  }
  openOverlayController.running = true;
  openOverlayController.id = pid;

  const data = await getPersonFull(pid);
  openOverlayController.running = false;
  if (!data) return;

  personCache.set(pid, data);

  // If user hovered another actor during fetch, open that instead
  if (openOverlayController.id && openOverlayController.id !== pid) {
    const next = openOverlayController.id;
    if (personCache.has(next)) applyOverlay(personCache.get(next), { id: next, character: "" }, movieOverview);
    return;
  }

  applyOverlay(data, actor, movieOverview);
}

function applyOverlay(personData, actor, movieOverview) {
  const p = personData;
  el.overlayPhoto.src = p.profile_path ? img(p.profile_path, "w500") : PLACEHOLDER_PROFILE;
  el.overlayName.textContent = p.name || actor.name || "Unknown";
  el.overlayCharacter.textContent = actor.character ? `Character: ${actor.character}` : "Character: —";
  el.overlayAge.textContent = calcAge(p.birthday);
  el.overlayKnown.textContent = p.known_for_department || "—";
  el.overlayExp.textContent = calcExperience(p.combined_credits?.cast);
  el.overlayCharText.textContent = charSummary(p.name || actor.name, actor.character || "—", movieOverview);
  el.overlayBio.textContent = p.biography ? p.biography.slice(0, 800) : "No biography available.";

  const insta = p.external_ids?.instagram_id ? `https://instagram.com/${p.external_ids.instagram_id}` : null;
  if (insta) {
    el.overlayInsta.href = insta;
    el.overlayInsta.classList.remove("hidden");
  } else {
    el.overlayInsta.classList.add("hidden");
  }

  // show overlay/backdrop
  el.overlayBg.classList.remove("hidden");
  el.overlay.classList.remove("hidden");
  // animate show
  setTimeout(() => el.overlay.classList.add("show"), 16);
}

function closeOverlay() {
  el.overlay.classList.remove("show");
  setTimeout(() => {
    el.overlay.classList.add("hidden");
    el.overlayBg.classList.add("hidden");
  }, 160);
}

// -------------------- UI flow: hero -> results and logo movement --------------------
function showResultsUI(query) {
  // hide hero and reveal header small search
  if (el.hero) el.hero.classList.add("hidden");
  if (el.headerSearchWrap) el.headerSearchWrap.classList.remove("hidden");
  if (el.headerQuery) el.headerQuery.value = query || "";
  // move logo
  moveLogoToNavbar();
  // scroll to top
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* Move the big hero logo into the header and shrink it.
   This expects heroLogo element exists and header has an element with class .logo or .site-header to attach into.
*/
function moveLogoToNavbar() {
  const heroLogo = el.heroLogo;
  if (!heroLogo) return;

  // If header has an element `.logo` we will append to its parent (the header bar)
  const header = document.querySelector(".site-header") || document.querySelector("header") || document.querySelector(".header");
  if (!header) return;

  // Make shrink classname and move
  heroLogo.classList.add("shrink");
  // append into header (end). We place before header search wrap if exists for nicer position
  if (el.headerSearchWrap && header.contains(el.headerSearchWrap)) {
    header.insertBefore(heroLogo, el.headerSearchWrap);
  } else {
    header.appendChild(heroLogo);
  }
}

/* Reset the hero logo back to hero section (big) */
function resetLogoToHero() {
  const heroLogo = el.heroLogo;
  if (!heroLogo) return;
  heroLogo.classList.remove("shrink");
  // move back to hero container at top
  if (el.hero) el.hero.prepend(heroLogo);
}

// -------------------- Search logic --------------------
async function doSearch(q) {
  if (!q) return showMsg("Type movie name");
  // hide previous results
  el.movieCard.classList.add("hidden");
  el.castSection.classList.add("hidden");
  el.castList.innerHTML = "";
  el.poster.src = PLACEHOLDER_POSTER;

  // switch UI to results header & move logo
  showResultsUI(q);

  // perform search
  const s = await searchMovie(q);
  if (!s || !s.results || s.results.length === 0) {
    return showMsg("Movie not found");
  }

  // take best matched
  const movieSummary = s.results[0];
  const m = await getMovie(movieSummary.id);
  if (!m) return showMsg("Error loading movie details");

  // render and show
  renderMovie(m);
  renderCast(m.credits?.cast || [], m.overview || "");
}

// -------------------- Wiring events --------------------

// hero search
if (el.heroSearchBtn) {
  el.heroSearchBtn.addEventListener("click", () => doSearch(el.heroQuery.value.trim()));
}
if (el.heroQuery) {
  el.heroQuery.addEventListener("keydown", e => { if (e.key === "Enter") doSearch(el.heroQuery.value.trim()); });
}

// header small search
if (el.headerSearchBtn) {
  el.headerSearchBtn.addEventListener("click", () => doSearch(el.headerQuery.value.trim()));
}
if (el.headerQuery) {
  el.headerQuery.addEventListener("keydown", e => { if (e.key === "Enter") doSearch(el.headerQuery.value.trim()); });
}

// trailer button (open youtube or results)
if (el.trailerBtn) {
  el.trailerBtn.addEventListener("click", () => {
    const url = el.trailerBtn.dataset.trailer || (`https://www.youtube.com/results?search_query=${encodeURIComponent(el.title.textContent + " official trailer")}`);
    window.open(url, "_blank");
  });
}

// overlay close & backdrop
if (el.overlayClose) el.overlayClose.addEventListener("click", closeOverlay);
if (el.overlayBg) el.overlayBg.addEventListener("click", closeOverlay);

// clicking top-left header logo to reset hero/home
if (headerLogo) {
  headerLogo.style.cursor = "pointer";
  headerLogo.addEventListener("click", () => {
    // hide results & overlay
    el.movieCard.classList.add("hidden");
    el.castSection.classList.add("hidden");
    closeOverlay();

    // show hero
    if (el.hero) el.hero.classList.remove("hidden");

    // hide header small search
    if (el.headerSearchWrap) el.headerSearchWrap.classList.add("hidden");

    // clear inputs
    if (el.heroQuery) el.heroQuery.value = "";
    if (el.headerQuery) el.headerQuery.value = "";

    // move logo back
    resetLogoToHero();

    // scroll to top
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

// -------------------- Footer typing animation (if footer exists) --------------------
(function footerTyping() {
  const footerEl = document.getElementById("footerType");
  const footerText = "Website created by Deepansh Bhargav";
  if (!footerEl) return;
  let i = 0;
  function typeStep() {
    if (i < footerText.length) {
      footerEl.textContent += footerText.charAt(i);
      i++;
      setTimeout(typeStep, 55);
    }
  }
  // run on window load when assets likely ready
  window.addEventListener("load", () => setTimeout(typeStep, 200));
})();

// -------------------- small UX polish: show hero logo click resets too  --------------------
if (el.heroLogo) {
  el.heroLogo.style.cursor = "pointer";
  el.heroLogo.addEventListener("click", () => {
    // act like headerLogo click (reset)
    if (headerLogo) headerLogo.click();
  });
}

// End of file
