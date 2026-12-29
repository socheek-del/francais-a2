// Écoute : the audio tracks of the two course books in LISTEN.books, grouped by lesson.
// Audio and transcripts live in the Cloudflare R2 bucket behind LISTEN.base and load on demand; the lesson index is in
// listen-data.js and listen-communication.js. Track and lesson ids are unique across books; `no` is the number shown.
// Listened tracks, practice scores and favourites sync to the Google account through js/sync.js; speed, level,
// subtitles and the English translation stay per device. The fill-in exercise is in listen-practice.js.
// Transcript layout follows Apple Podcasts / Brink (current line bright, others dim, tap a line to seek)
// and ElevenReader (word highlight, "back to current" pill when the reader scrolls away).
// The book switch above the lesson list follows Duolingo's course menu: one course listed at a time, its progress kept.
// Favourites follow Speak's "Saved Lines": one searchable list, French over English, original audio on each line.
(function () {
  const KEY = "listen.v1";
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch {} }
  };
  const S = Object.assign({ subs: true, en: false, rate: 1, level: 0, done: {}, best: {}, favs: {}, last: null, open: {}, book: null }, store.get());
  const save = () => store.set(S);
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const pad = n => String(n).padStart(2, "0");
  const fmt = t => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ":" + pad(t % 60) };
  const DONE_AT = 0.9; // share of a track after which it counts as listened
  const RATES = [0.75, 0.9, 1, 1.25];

  const lessons = LISTEN.lessons;
  const trackOf = n => { for (const l of lessons) for (const t of l.tracks) if (t.n === n) return { lesson: l, track: t }; return null };
  const books = LISTEN.books;
  const bookOf = l => books.find(b => b.id === l.book) || books[0];
  const inBook = b => lessons.filter(l => bookOf(l) === b);
  const no = x => x.no != null ? x.no : x.n != null ? x.n : x.id; // number shown for a track or a lesson
  const lessonName = l => no(l) ? `${bookOf(l).unit} ${no(l)} · ` : "";
  // Tracks of the same book, in order: previous and next never cross into the other book.
  const siblings = n => { const ref = trackOf(n); return ref ? inBook(bookOf(ref.lesson)).flatMap(l => l.tracks.map(t => t.n)) : [] };
  const cache = {};
  async function loadCues(n) {
    if (cache[n]) return cache[n];
    const r = await fetch(`${LISTEN.base}/transcripts/${pad(n)}.json?v=${LISTEN.v}`);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return (cache[n] = (await r.json()).cues);
  }

  // view: "track" (a lesson) or "favs". mode: "listen" or "practice", inside a lesson.
  // seg: one sentence being played alone, { n, i, s, e }. srcN: track loaded in the player.
  let view = null, mode = "listen", seg = null, srcN = null, practice, query = "";
  let root, audio, cur = null, cues = [], failed = false, active = -1, activeW = -1, follow = true, autoScrolling = 0;

  function lessonDone(l) { return l.tracks.filter(t => S.done[t.n]).length }

  // Lists one book. Opening a lesson shows its book; the switch only browses, so playback goes on.
  function renderRail(selId, browse) {
    const sel = lessons.find(l => l.id === selId);
    if (sel && !browse) { S.book = bookOf(sel).id; save() }
    const book = books.find(b => b.id === S.book) || books[0], units = [];
    for (const l of inBook(book)) {
      let u = units[units.length - 1];
      if (!u || u.name !== l.unit) units.push(u = { name: l.unit, items: [] });
      u.items.push(l);
    }
    const nf = favList().length;
    $("lsRail").innerHTML = `<div class="ls-favnav"><button class="topic" id="lsFavNav" aria-current="${selId === "favs"}">
      <span class="num">${ICON.star}</span><span class="name">Phrases favorites</span><span class="score">${nf}</span></button></div>
      <div class="ls-books" role="group" aria-label="Livre">${books.map(b => {
        const all = inBook(b), d = all.reduce((k, l) => k + lessonDone(l), 0), n = all.reduce((k, l) => k + l.tracks.length, 0);
        return `<button data-book="${b.id}" aria-pressed="${b === book}" title="${esc(b.title)}"><b>${esc(b.name)}</b><span>${b.level} · ${d}/${n}</span></button>`;
      }).join("")}</div>` + units.map(u => `
      <div class="grp"><div class="grp-head static"><span class="grp-name">${esc(u.name)}</span></div>
      <div class="grp-body">${u.items.map(l => {
        const d = lessonDone(l), n = l.tracks.length;
        return `<button class="topic" data-l="${l.id}" aria-current="${l.id === selId}">
          <span class="num">${no(l) || "—"}</span><span class="name">${esc(l.title)}</span>
          <span class="score">${d}/${n}</span>
          <span class="meter"><span style="width:${n ? d / n * 100 : 0}%"></span></span></button>`;
      }).join("")}</div></div>`).join("");
    $("lsFavNav").onclick = () => { location.hash = "ecoute-favoris" };
    $("lsRail").querySelectorAll("[data-book]").forEach(b => b.onclick = () => {
      S.book = b.dataset.book; save(); renderRail(selId, true);
      $("lsRail").querySelector(`[data-book="${S.book}"]`).focus({ preventScroll: true });
    });
    $("lsRail").querySelectorAll("[data-l]").forEach(b => b.onclick = () => { location.hash = "ecoute-" + b.dataset.l });
  }

  // Four bars per track, one per level: full once mastered, half once tried.
  function barsHtml(n) {
    const b = S.best[n]; if (!b) return "";
    const L = ListenPractice.LEVELS, txt = L.map((l, i) => b[i] != null ? `${l.name} ${b[i]} %` : "").filter(Boolean).join(", ");
    return `<span class="ls-bars" role="img" aria-label="Exercice : ${txt}" title="${txt}">${L.map((l, i) => `<i class="${b[i] >= ListenPractice.PASS ? "ok" : b[i] != null ? "try" : ""}"></i>`).join("")}</span>`;
  }
  const chipMarks = n => `${S.done[n] ? `<span class="ls-tick" aria-label="écoutée">✓</span>` : ""}${barsHtml(n)}`;
  const optsHtml = () => `
    <div class="seg" role="group" aria-label="Vitesse">${RATES.map(r => `<button data-rate="${r}" aria-pressed="${r === S.rate}">${String(r).replace(".", ",")}×</button>`).join("")}</div>
    <div class="ls-langs">
      ${view === "track" && mode === "listen" ? `<button class="ls-cc" id="lsCC" aria-pressed="${S.subs}" title="Sous-titres (C)">${ICON.cc}<span>Sous-titres</span></button>` : ""}
      <button class="ls-cc" id="lsEN" aria-pressed="${S.en}" aria-label="Traduction en anglais" title="Traduction en anglais (E)">EN</button>
    </div>`;
  function wireOpts(el) {
    el.querySelectorAll("[data-rate]").forEach(b => b.onclick = () => setRate(+b.dataset.rate));
    $("lsEN").onclick = toggleEn;
    if ($("lsCC")) $("lsCC").onclick = toggleSubs;
  }

  function renderLesson(l, trackN) {
    document.body.classList.add("ls-in");
    view = "track";
    const t = l.tracks.find(x => x.n === trackN) || l.tracks.find(x => !S.done[x.n]) || l.tracks[0];
    $("lsMain").innerHTML = `
      <button class="back" id="lsBack">← Leçons</button>
      <div class="chap-head"><span class="label">${lessonName(l)}${esc(l.unit)}</span><h2>${esc(l.title)}</h2></div>
      <div class="ls-tracks" role="tablist" aria-label="Pistes">${l.tracks.map(x => `
        <button class="ls-chip" role="tab" data-n="${x.n}" aria-selected="${x.n === t.n}">
          <span class="ls-chip-n">Piste ${no(x)}</span><span class="ls-chip-t">${esc(x.label)}</span><span class="ls-marks">${chipMarks(x.n)}</span></button>`).join("")}
      </div>
      <div class="viewtabs ls-mode" role="group" aria-label="Activité">
        <button data-mode="listen">Écouter</button><button data-mode="practice">S'exercer</button>
      </div>
      <div id="lsBody"></div>
      <span class="ls-sr" id="lsSaid" role="status"></span>`;
    $("lsBack").onclick = () => { location.hash = "ecoute" };
    $("lsMain").querySelectorAll(".ls-chip").forEach(b => b.onclick = () => select(+b.dataset.n, mode === "listen"));
    $("lsMain").querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { if (mode !== b.dataset.mode) { stop(); mode = b.dataset.mode; renderBody() } });
    select(t.n, false);
  }

  // Player and transcript, or the exercise, for the current track.
  function renderBody() {
    const body = $("lsBody"), { track } = cur, n = track.n;
    $("lsMain").querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    active = -1; activeW = -1; follow = true;
    if (mode === "practice") {
      if (failed) body.innerHTML = `<section class="drill"><div class="ls-empty"><b>Transcription indisponible</b><span>Vérifie ta connexion puis réessaie.</span></div></section>`;
      else practice.mount(body, n, cues.length ? cues : null);
      return;
    }
    body.innerHTML = `
      <section class="ls-player" aria-label="Lecteur">
        <div class="ls-now"><b>Piste ${no(track)}</b><span>${esc(track.label)}${track.page ? ` · page ${track.page}` : ""}</span><button class="ls-follow" id="lsFollow" hidden>Revenir à la lecture</button></div>
        <div class="ls-scrub">
          <span id="lsCur">0:00</span>
          <input type="range" id="lsSeek" min="0" max="100" step="0.1" value="0" aria-label="Position">
          <span id="lsDur">${fmt(track.d)}</span>
        </div>
        <div class="ls-ctrls">
          <button class="ls-ic" id="lsPrev" aria-label="Piste précédente" title="Piste précédente">${ICON.prev}</button>
          <button class="ls-ic" id="lsBackS" aria-label="Reculer de 5 secondes" title="−5 s (←)">${ICON.back}</button>
          <button class="ls-play" id="lsPlay" aria-label="Lecture" title="Lecture / pause (Espace)">${ICON.play}</button>
          <button class="ls-ic" id="lsFwd" aria-label="Avancer de 5 secondes" title="+5 s (→)">${ICON.fwd}</button>
          <button class="ls-ic" id="lsNext" aria-label="Piste suivante" title="Piste suivante">${ICON.next}</button>
        </div>
        <div class="ls-opts">${optsHtml()}</div>
      </section>
      <section class="ls-script" id="lsScript" aria-label="Transcription" aria-live="off"></section>
      <p class="hint">Espace : lecture / pause · ← → : 5 secondes · C : sous-titres · E : anglais · touche une ligne pour la réécouter. Transcription automatique, vérifiée avec le livre.</p>`;
    $("lsPlay").onclick = toggle;
    $("lsBackS").onclick = () => skip(-5);
    $("lsFwd").onclick = () => skip(5);
    $("lsPrev").onclick = () => step(-1);
    $("lsNext").onclick = () => step(1);
    const flat = siblings(n), i = flat.indexOf(n);
    $("lsPrev").disabled = i <= 0; $("lsNext").disabled = i >= flat.length - 1;
    wireOpts(body);
    const seek = $("lsSeek");
    seek.oninput = () => { if (audio.duration) audio.currentTime = seek.value / 100 * audio.duration };
    $("lsScript").addEventListener("scroll", userScrolled, { passive: true });
    $("lsFollow").onclick = () => { follow = true; $("lsFollow").hidden = true; scrollToActive(true) };
    renderScript(failed ? "error" : cues.length ? undefined : null);
  }

  function load(n) {
    srcN = n;
    audio.src = `${LISTEN.base}/audio/${pad(n)}.mp3`;
    audio.playbackRate = S.rate;
  }

  function select(n, autoplay) {
    const ref = trackOf(n); if (!ref) return;
    stop();
    cur = ref; S.last = n; save();
    $("lsMain").querySelectorAll(".ls-chip").forEach(b => b.setAttribute("aria-selected", String(+b.dataset.n === n)));
    const row = $("lsMain").querySelector(".ls-tracks"), chip = row.querySelector('[aria-selected="true"]');
    if (chip) row.scrollLeft += chip.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - chip.offsetWidth) / 2;
    load(n);
    cues = cache[n] || []; failed = false;
    renderBody();
    if (!cues.length) loadCues(n).then(c => { if (view === "track" && cur.track.n === n) { cues = c; renderBody() } })
      .catch(() => { if (view === "track" && cur.track.n === n) { failed = true; renderBody() } });
    if (autoplay) audio.play().catch(() => {});
    if (history.replaceState) history.replaceState(null, "", `#ecoute-${ref.lesson.id}-${n}`);
  }

  // ---------- one sentence alone (exercise and favourites) ----------
  // Word times from Whisper are tight, so play a little before and after without reaching the next line.
  function bounds(list, i) {
    const c = list[i], prev = list[i - 1], next = list[i + 1];
    return { s: Math.max(0, prev ? Math.min(c.s, Math.max(prev.e, c.s - 0.15)) : c.s - 0.15), e: next ? Math.max(c.e, Math.min(next.s, c.e + 0.35)) : c.e + 0.35 };
  }
  function playSeg(n, i, b) {
    stop();
    if (srcN !== n) load(n);
    const mine = seg = { n, i, s: b.s, e: b.e };
    const start = () => { if (seg === mine) audio.currentTime = mine.s };
    if (audio.readyState >= 1) start(); else audio.addEventListener("loadedmetadata", start, { once: true });
    audio.play().catch(() => { if (seg === mine) { seg = null; paintSeg() } });
    paintSeg();
  }
  function toggleSeg(n, i, b) { if (seg && seg.n === n && seg.i === i && !audio.paused) stop(); else playSeg(n, i, b) }
  function stop() { seg = null; if (!audio.paused) audio.pause(); paintSeg() }
  function paintSeg() {
    if (!root) return;
    root.querySelectorAll("[data-seg]").forEach(b => {
      const on = !!seg && b.dataset.seg === seg.n + "-" + seg.i;
      if (b.classList.contains("on") === on) return;
      b.classList.toggle("on", on);
      b.innerHTML = on ? ICON.pause : ICON.play;
      b.setAttribute("aria-label", on ? "Pause" : "Écouter la phrase");
    });
  }
  function segTime() {
    if (!seg || audio.seeking || audio.readyState < 1) return;
    if (audio.currentTime >= seg.e) return stop();
    if (view !== "favs") return;
    const row = $("lsFavs") && $("lsFavs").querySelector(`[data-key="${seg.n}-${seg.i}"]`), c = cache[seg.n] && cache[seg.n][seg.i];
    if (row && c && c.w) row.querySelectorAll(".w").forEach((el, k) => el.classList.toggle("on", !!c.w[k] && c.w[k][0] <= audio.currentTime + 0.03));
  }

  // ---------- favourites ----------
  // S.favs["85-3"] = { on, at, t, en, s, e } : track 85, line 3. Removed ones stay as { on: 0, at } so the removal syncs too.
  const isFav = key => !!(S.favs[key] && S.favs[key].on);
  function favList() {
    return Object.entries(S.favs).filter(([, f]) => f.on && f.t).map(([key, f]) => { const [n, i] = key.split("-").map(Number); return { key, n, i, ...f } })
      .filter(f => trackOf(f.n)).sort((a, b) => b.at - a.at);
  }
  const starHtml = (n, i) => {
    const on = isFav(n + "-" + i), t = on ? "Retirer des favoris" : "Ajouter aux favoris";
    return `<button class="ls-star" data-fav="${n}-${i}" aria-pressed="${on}" aria-label="${t}" title="${t}">${ICON.star}</button>`;
  };
  function wireStars(el) {
    el.querySelectorAll("[data-fav]").forEach(b => b.onclick = e => { e.stopPropagation(); toggleFav(b.dataset.fav) }); // the line itself seeks and plays
  }
  function toggleFav(key) {
    const on = !isFav(key), [n, i] = key.split("-").map(Number), at = Math.max(Date.now(), ((S.favs[key] || {}).at || 0) + 1);
    if (on) {
      const list = cache[n], c = list && list[i], old = S.favs[key];
      if (c) S.favs[key] = { on: 1, at, t: c.t, en: c.en || "", ...bounds(list, i) };
      else if (old && old.t) S.favs[key] = { ...old, on: 1, at };
      else return;
    } else S.favs[key] = { ...S.favs[key], on: 0, at };
    save(); push({ favs: { [key]: S.favs[key] } });
    paintFavs();
    if ($("lsSaid")) $("lsSaid").textContent = on ? "Ajoutée aux favoris" : "Retirée des favoris";
  }
  // Stars and counters after a local or synced change; the list itself keeps a removed line until it is drawn again, so a slip can be undone.
  function paintFavs() {
    if (!root) return;
    root.querySelectorAll("[data-fav]").forEach(b => {
      const on = isFav(b.dataset.fav), t = on ? "Retirer des favoris" : "Ajouter aux favoris";
      b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", t); b.title = t;
    });
    const count = root.querySelector("#lsFavNav .score"); if (count) count.textContent = favList().length;
  }

  const fold = s => String(s).toLowerCase().replace(/œ/g, "oe").replace(/[’]/g, "'").normalize("NFD").replace(/\p{M}/gu, "");
  function renderFavs() {
    document.body.classList.add("ls-in");
    stop(); view = "favs"; query = "";
    $("lsMain").innerHTML = `
      <button class="back" id="lsBack">← Leçons</button>
      <div class="chap-head"><span class="label">Écoute</span><h2>Phrases favorites</h2></div>
      <div class="ls-favbar">
        <input type="search" id="lsFavQ" placeholder="Chercher en français ou en anglais" aria-label="Chercher dans les favoris" autocomplete="off">
        <div class="ls-opts">${optsHtml()}</div>
      </div>
      <section id="lsFavs" class="ls-favs" aria-label="Phrases favorites"></section>
      <span class="ls-sr" id="lsSaid" role="status"></span>`;
    $("lsBack").onclick = () => { location.hash = "ecoute" };
    wireOpts($("lsMain"));
    $("lsFavQ").oninput = e => { query = e.target.value; drawFavs() };
    drawFavs();
  }
  function drawFavs() {
    const all = favList(), terms = fold(query).split(/\s+/).filter(Boolean);
    const hits = all.filter(f => {
      const { lesson, track } = trackOf(f.n), text = fold([f.t, f.en, lesson.title, lesson.unit, bookOf(lesson).title, track.label, "piste " + no(track)].join(" "));
      return terms.every(t => text.includes(t));
    });
    const box = $("lsFavs");
    if (!hits.length) {
      box.innerHTML = all.length ? `<div class="ls-empty"><b>Aucun résultat</b><span>Essaie un autre mot. Les accents ne comptent pas.</span></div>`
        : `<div class="ls-empty"><b>Aucune phrase favorite</b><span>Touche l'étoile à côté d'une phrase, dans une piste, pour la retrouver ici.</span></div>`;
      return;
    }
    box.innerHTML = hits.map(f => {
      const { lesson, track } = trackOf(f.n), c = cache[f.n] && cache[f.n][f.i];
      return `<div class="ls-fav" data-key="${f.key}">
        <button class="ls-fplay" data-seg="${f.key}" aria-label="Écouter la phrase">${ICON.play}</button>
        <div class="ls-tx"><p lang="fr">${c && c.w ? c.w.map(w => `<span class="w">${esc(w[2])}</span>`).join("") : esc(f.t)}</p>${f.en ? `<span class="ls-en" lang="en">${esc(f.en)}</span>` : ""}
          <a class="ls-from" href="#ecoute-${lesson.id}-${f.n}">${esc(bookOf(lesson).name)} · ${lessonName(lesson)}${esc(lesson.title)} · Piste ${no(track)}</a></div>
        ${starHtml(f.n, f.i)}</div>`;
    }).join("");
    wireStars(box);
    box.querySelectorAll(".ls-fav").forEach(row => {
      const f = hits.find(x => x.key === row.dataset.key), play = () => {
        toggleSeg(f.n, f.i, f);
        if (!cache[f.n]) loadCues(f.n).then(c => { // word times, for the highlight
          const p = row.querySelector("p"), line = c[f.i];
          if (row.isConnected && line && line.w && line.t === f.t) p.innerHTML = line.w.map(w => `<span class="w">${esc(w[2])}</span>`).join("");
        }).catch(() => {});
      };
      row.querySelector("[data-seg]").onclick = play;
      row.querySelector("p").onclick = play;
    });
    paintSeg();
  }

  function renderScript(state) {
    const sc = $("lsScript");
    sc.classList.toggle("off", !S.subs);
    $("lsEN").disabled = !S.subs;
    if (!S.subs) {
      sc.innerHTML = `<div class="ls-empty"><b>Sous-titres masqués</b><span>Écoute d'abord sans lire, puis active les sous-titres pour vérifier.</span><button class="ghost" id="lsOn">Afficher les sous-titres</button></div>`;
      $("lsOn").onclick = toggleSubs; return;
    }
    if (state === "error") { sc.innerHTML = `<div class="ls-empty"><b>Transcription indisponible</b><span>Vérifie ta connexion puis réessaie.</span></div>`; return }
    if (state === null || !cues.length) { sc.innerHTML = `<div class="ls-empty"><span>Chargement de la transcription…</span></div>`; return }
    sc.innerHTML = cues.map((c, i) => `
      <p class="ls-line${c.h ? " decl" : ""}" data-i="${i}"><button class="ls-ts" tabindex="-1" aria-label="Écouter à ${fmt(c.s)}">${fmt(c.s)}</button><span class="ls-tx">${
        c.w && c.w.length ? c.w.map((w, j) => `<span class="w" data-j="${j}">${esc(w[2])}</span>`).join("") : esc(c.t)}${c.en ? `<span class="ls-en" lang="en">${esc(c.en)}</span>` : ""}</span>${ListenPractice.usable(c) ? starHtml(cur.track.n, i) : ""}</p>`).join("");
    sc.querySelectorAll(".ls-line").forEach(p => p.onclick = () => {
      const c = cues[+p.dataset.i]; audio.currentTime = c.s + 0.01; follow = true; $("lsFollow").hidden = true; audio.play().catch(() => {});
    });
    wireStars(sc);
    active = -1; activeW = -1; sync();
  }

  function sync() {
    if (seg) segTime();
    if (view !== "track" || mode !== "listen" || !$("lsSeek")) return;
    const t = audio.currentTime;
    if (audio.duration) { $("lsSeek").value = t / audio.duration * 100; $("lsDur").textContent = fmt(audio.duration) }
    $("lsCur").textContent = fmt(t);
    if (!S.subs || !cues.length) return;
    let i = -1;
    for (let k = 0; k < cues.length; k++) { if (cues[k].s <= t + 0.05) i = k; else break }
    const sc = $("lsScript");
    if (i !== active) {
      const prev = sc.querySelector(".ls-line.on"); if (prev) { prev.classList.remove("on"); prev.querySelectorAll(".w.on").forEach(w => w.classList.remove("on")) }
      sc.querySelectorAll(".ls-line.past").forEach(p => { if (+p.dataset.i >= i) p.classList.remove("past") });
      for (let k = 0; k < i; k++) sc.children[k] && sc.children[k].classList.add("past");
      active = i; activeW = -1;
      if (i >= 0) { sc.children[i].classList.add("on"); if (follow) scrollToActive(); else showFollow() }
    }
    if (i >= 0) {
      const ws = cues[i].w || [];
      let j = -1; for (let k = 0; k < ws.length; k++) { if (ws[k][0] <= t + 0.03) j = k; else break }
      if (j !== activeW) {
        const line = sc.children[i];
        line.querySelectorAll(".w").forEach((el, k) => el.classList.toggle("on", k <= j));
        activeW = j;
      }
    }
  }

  function scrollToActive(smooth) {
    const sc = $("lsScript"), el = sc.children[active]; if (!el) return;
    autoScrolling++;
    const behavior = smooth === false || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (pageScrolls()) {
      // Phone: the page scrolls and the player sticks to the top; keep the line just under it.
      const player = $("lsMain").querySelector(".ls-player");
      const below = player ? player.getBoundingClientRect().bottom : 0;
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - below - 24, behavior });
    } else sc.scrollTo({ top: el.offsetTop - sc.clientHeight * 0.3, behavior });
    setTimeout(() => autoScrolling--, 700);
  }

  function pageScrolls() { const sc = $("lsScript"); return !!sc && getComputedStyle(sc).overflowY === "visible" }
  // Reader scrolled the transcript by hand while it plays: stop following, offer a way back.
  function userScrolled() {
    if (autoScrolling || active < 0 || !$("lsFollow")) return;
    if (follow) { if (audio.paused) return; follow = false }
    showFollow();
  }
  // The way back is only useful while the current line is out of sight.
  function showFollow() {
    const sc = $("lsScript"), el = sc.children[active]; if (!el) return;
    const r = el.getBoundingClientRect(), box = sc.getBoundingClientRect(), page = pageScrolls();
    const top = page ? $("lsMain").querySelector(".ls-player").getBoundingClientRect().bottom : box.top;
    const bottom = page ? window.innerHeight : box.bottom;
    $("lsFollow").hidden = r.top >= top - 1 && r.bottom <= bottom + 1;
  }

  function toggle() { if (audio.paused) audio.play().catch(() => {}); else audio.pause() }
  function skip(d) { audio.currentTime = Math.max(0, Math.min((audio.duration || 0), audio.currentTime + d)) }
  function step(d) { const flat = siblings(cur.track.n), i = flat.indexOf(cur.track.n) + d; if (i < 0 || i >= flat.length) return; go(flat[i], true) }
  function go(n, autoplay) {
    const ref = trackOf(n);
    if (ref.lesson !== cur.lesson) { stop(); history.replaceState(null, "", `#ecoute-${ref.lesson.id}-${n}`); renderRail(ref.lesson.id); renderLesson(ref.lesson, n); if (autoplay) audio.play().catch(() => {}) }
    else select(n, autoplay);
  }
  function setRate(r) { S.rate = r; save(); audio.playbackRate = r; $("lsMain").querySelectorAll("[data-rate]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.rate === r))) }
  function toggleSubs() { S.subs = !S.subs; save(); $("lsCC").setAttribute("aria-pressed", String(S.subs)); active = -1; activeW = -1; follow = true; $("lsFollow").hidden = true; renderScript(failed ? "error" : cues.length ? undefined : null) }
  function toggleEn() {
    const b = $("lsEN"); if (!b || b.disabled) return;
    S.en = !S.en; save();
    b.setAttribute("aria-pressed", String(S.en));
    root.classList.toggle("en", S.en);
    if (view === "track" && mode === "listen" && follow && !audio.paused) scrollToActive(); // line heights changed
  }

  const push = part => { if (window.onListenChange) window.onListenChange(part) };
  function markDone() {
    if (!cur || seg || srcN !== cur.track.n || S.done[srcN]) return; // a sentence played alone is not the whole track
    S.done[srcN] = 1; save(); push({ done: { [srcN]: 1 } });
    showDone();
  }
  function onScore(n, level, pct) {
    const b = S.best[n] || (S.best[n] = {});
    if (b[level] == null || pct > b[level]) { b[level] = pct; save(); push({ best: { [n]: { [level]: pct } } }); showDone() }
  }
  // Marks on the track chips and lesson counts in the rail, after a local or synced change.
  function showDone() {
    if (!root || root.hidden) return;
    $("lsMain").querySelectorAll(".ls-chip[data-n]").forEach(chip => { chip.querySelector(".ls-marks").innerHTML = chipMarks(+chip.dataset.n) });
    renderRail(view === "favs" ? "favs" : cur && view === "track" ? cur.lesson.id : null, true);
  }

  const ICON = {
    star: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="m12 3.6 2.6 5.3 5.8.85-4.2 4.1 1 5.8-5.2-2.75-5.2 2.75 1-5.8-4.2-4.1 5.8-.85Z"/></svg>`,
    play: `<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>`,
    pause: `<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.2" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2" fill="currentColor"/></svg>`,
    back: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/><text x="12" y="15.5" font-size="7.5" font-weight="700" text-anchor="middle" fill="currentColor" font-family="sans-serif">5</text></svg>`,
    fwd: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4"/><text x="12" y="15.5" font-size="7.5" font-weight="700" text-anchor="middle" fill="currentColor" font-family="sans-serif">5</text></svg>`,
    prev: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M6 5h2v14H6zM20 5.9v12.2a.9.9 0 0 1-1.37.77L9.8 13.27a1.5 1.5 0 0 1 0-2.54l8.83-5.6A.9.9 0 0 1 20 5.9Z"/></svg>`,
    next: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16 5h2v14h-2zM4 5.9v12.2a.9.9 0 0 0 1.37.77l8.83-5.6a1.5 1.5 0 0 0 0-2.54L5.37 5.13A.9.9 0 0 0 4 5.9Z"/></svg>`,
    cc: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17 10.2a2.3 2.3 0 1 0 0 3.6"/></svg>`
  };

  function init() {
    root = $("listen");
    root.innerHTML = `<div class="grid ls-grid"><nav class="rail" id="lsRail" aria-label="Leçons"></nav><main class="main" id="lsMain"></main></div>`;
    root.classList.toggle("en", S.en);
    audio = new Audio(); audio.preload = "metadata";
    practice = ListenPractice.create({
      esc, icon: ICON, optsHtml, wireOpts, starHtml, wireStars, stop, onScore,
      best: n => S.best[n] || {},
      level: () => S.level, setLevel: v => { S.level = v; save() },
      playSeg: (n, i, list) => playSeg(n, i, bounds(list, i)),
      toggleSeg: (n, i, list) => toggleSeg(n, i, bounds(list, i)),
      mouse: () => matchMedia("(hover: hover) and (pointer: fine)").matches,
      no: n => no(trackOf(n).track),
      hasNext: n => siblings(n).pop() !== n,
      nextTrack: () => step(1)
    });
    audio.addEventListener("timeupdate", sync);
    audio.addEventListener("seeked", sync);
    audio.addEventListener("loadedmetadata", sync);
    audio.addEventListener("play", () => { const b = $("lsPlay"); if (b) { b.innerHTML = ICON.pause; b.setAttribute("aria-label", "Pause") } tick() });
    audio.addEventListener("pause", () => { const b = $("lsPlay"); if (b) { b.innerHTML = ICON.play; b.setAttribute("aria-label", "Lecture") } if (seg && !audio.seeking) { seg = null; paintSeg() } });
    audio.addEventListener("timeupdate", () => { if (!audio.paused && !audio.seeking && audio.currentTime >= audio.duration * DONE_AT) markDone() });
    audio.addEventListener("ended", markDone);
    window.addEventListener("scroll", () => { if (!root.hidden && pageScrolls()) userScrolled() }, { passive: true });
    document.addEventListener("keydown", e => {
      if (root.hidden || !view || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range") return;
      if (e.key === "e" || e.key === "E") return toggleEn();
      if (view !== "track") return;
      if (mode === "practice") { if (e.key === "ArrowUp" || (e.key === " " && e.target.tagName !== "BUTTON")) { e.preventDefault(); practice.replay() } return }
      if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); toggle() }
      else if (e.key === "ArrowLeft" && e.target.type !== "range") { e.preventDefault(); skip(-5) }
      else if (e.key === "ArrowRight" && e.target.type !== "range") { e.preventDefault(); skip(5) }
      else if (e.key === "c" || e.key === "C") toggleSubs();
    });
    window.addEventListener("storage", e => { if (e.key === KEY && e.newValue) try { merge(JSON.parse(e.newValue)) } catch {} }); // another tab
  }
  // timeupdate fires ~4×/s; a rAF loop while playing keeps word highlighting tight.
  function tick() { if (audio.paused) return; sync(); requestAnimationFrame(tick) }

  // Adds what a remote copy knows (listened tracks, best scores, latest favourite changes) and returns what it lacks, or null.
  function merge(remote) {
    const r = remote || {}, done = r.done || {}, best = r.best || {}, favs = r.favs || {}, out = { done: {}, best: {}, favs: {} };
    let marks = false, stars = false;
    for (const n in done) if (done[n] && !S.done[n]) { S.done[n] = 1; marks = true }
    for (const n in S.done) if (!done[n]) out.done[n] = 1;
    for (const n in best) for (const l in best[n]) if (!(((S.best[n] || {})[l] ?? -1) >= best[n][l])) { (S.best[n] = S.best[n] || {})[l] = best[n][l]; marks = true }
    for (const n in S.best) for (const l in S.best[n]) if (!(((best[n] || {})[l] ?? -1) >= S.best[n][l])) (out.best[n] = out.best[n] || {})[l] = S.best[n][l];
    for (const k in favs) if (favs[k].at > ((S.favs[k] || {}).at || 0)) { S.favs[k] = favs[k]; stars = true }
    for (const k in S.favs) if (S.favs[k].at > ((favs[k] || {}).at || 0)) out.favs[k] = S.favs[k];
    if (marks || stars) save();
    if (marks) showDone();
    if (stars) { paintFavs(); if (view === "favs" && !root.hidden) drawFavs() }
    for (const k in out) if (!Object.keys(out[k]).length) delete out[k];
    return Object.keys(out).length ? out : null;
  }

  window.Listen = {
    // For js/sync.js: users/{uid}/listen/progress holds { done: { "12": 1 }, best: { "12": { "0": 85 } } }
    // and users/{uid}/listen/favourites holds { favs: { "85-3": { on, at, t, en, s, e } } }.
    merge,
    show(arg) {
      if (!root) init();
      root.hidden = false;
      const m = String(arg || "").match(/^(\d+)(?:-(\d+))?$/);
      const l = m ? lessons.find(x => x.id === +m[1]) : null;
      if (arg === "favoris") { if (view !== "favs" || !$("lsFavs")) { renderRail("favs"); renderFavs() } document.body.classList.add("ls-in"); return }
      if (!l) {
        document.body.classList.remove("ls-in");
        renderRail(null);
        if (matchMedia("(min-width: 821px)").matches) {
          const last = S.last && trackOf(S.last);
          const pick = last ? last.lesson : lessons[1] || lessons[0];
          renderRail(pick.id); if (view !== "track" || cur.lesson !== pick) renderLesson(pick, last ? last.track.n : null);
        } else { stop(); view = null; $("lsMain").innerHTML = "" }
        return;
      }
      renderRail(l.id);
      const n = m[2] ? +m[2] : null;
      if (view === "track" && cur.lesson === l) { if (n && n !== cur.track.n) select(n, false); document.body.classList.add("ls-in"); return }
      renderLesson(l, n);
    },
    hide() {
      if (!root) return;
      root.hidden = true; document.body.classList.remove("ls-in");
      stop();
    }
  };
})();
