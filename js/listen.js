// Écoute : the CD tracks of « Vocabulaire essentiel du français A1/A2 », grouped by lesson.
// Audio and transcripts live in the Cloudflare R2 bucket behind LISTEN.base; the lesson index is in listen-data.js.
// Listened tracks sync to the Google account through js/sync.js; speed, subtitles and the English translation stay per device.
// Transcript layout follows Apple Podcasts / Brink (current line bright, others dim, tap a line to seek)
// and ElevenReader (word highlight, "back to current" pill when the reader scrolls away).
(function () {
  const KEY = "listen.v1";
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch {} }
  };
  const S = Object.assign({ subs: true, en: false, rate: 1, done: {}, last: null, open: {} }, store.get());
  const save = () => store.set(S);
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const pad = n => String(n).padStart(2, "0");
  const fmt = t => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ":" + pad(t % 60) };
  const DONE_AT = 0.9; // share of a track after which it counts as listened
  const RATES = [0.75, 0.9, 1, 1.25];

  const lessons = LISTEN.lessons;
  const trackOf = n => { for (const l of lessons) for (const t of l.tracks) if (t.n === n) return { lesson: l, track: t }; return null };
  const flat = lessons.flatMap(l => l.tracks.map(t => t.n));
  const cache = {};
  async function loadCues(n) {
    if (cache[n]) return cache[n];
    const r = await fetch(`${LISTEN.base}/transcripts/${pad(n)}.json?v=${LISTEN.v}`);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return (cache[n] = (await r.json()).cues);
  }

  let root, audio, cur = null, cues = [], active = -1, activeW = -1, follow = true, autoScrolling = 0;

  function lessonDone(l) { return l.tracks.filter(t => S.done[t.n]).length }

  function renderRail(selId) {
    const units = [];
    for (const l of lessons) {
      let u = units[units.length - 1];
      if (!u || u.name !== l.unit) units.push(u = { name: l.unit, items: [] });
      u.items.push(l);
    }
    $("lsRail").innerHTML = units.map(u => `
      <div class="grp"><div class="grp-head static"><span class="grp-name">${esc(u.name)}</span></div>
      <div class="grp-body">${u.items.map(l => {
        const d = lessonDone(l), n = l.tracks.length;
        return `<button class="topic" data-l="${l.id}" aria-current="${l.id === selId}">
          <span class="num">${l.id === 0 ? "—" : l.id}</span><span class="name">${esc(l.title)}</span>
          <span class="score">${d}/${n}</span>
          <span class="meter"><span style="width:${n ? d / n * 100 : 0}%"></span></span></button>`;
      }).join("")}</div></div>`).join("");
    $("lsRail").querySelectorAll("[data-l]").forEach(b => b.onclick = () => { location.hash = "ecoute-" + b.dataset.l });
  }

  function renderLesson(l, trackN) {
    document.body.classList.add("ls-in");
    const t = l.tracks.find(x => x.n === trackN) || l.tracks.find(x => !S.done[x.n]) || l.tracks[0];
    $("lsMain").innerHTML = `
      <button class="back" id="lsBack">← Leçons</button>
      <div class="chap-head"><span class="label">${l.id ? "Leçon " + l.id + " · " : ""}${esc(l.unit)}</span><h2>${esc(l.title)}</h2></div>
      <div class="ls-tracks" role="tablist" aria-label="Pistes">${l.tracks.map(x => `
        <button class="ls-chip" role="tab" data-n="${x.n}" aria-selected="${x.n === t.n}">
          <span class="ls-chip-n">Piste ${x.n}</span><span class="ls-chip-t">${esc(x.label)}</span>${S.done[x.n] ? `<span class="ls-tick" aria-label="écoutée">✓</span>` : ""}</button>`).join("")}
      </div>
      <section class="ls-player" aria-label="Lecteur">
        <div class="ls-now"><b id="lsTitle"></b><span id="lsSub"></span></div>
        <div class="ls-scrub">
          <span id="lsCur">0:00</span>
          <input type="range" id="lsSeek" min="0" max="100" step="0.1" value="0" aria-label="Position">
          <span id="lsDur">0:00</span>
        </div>
        <div class="ls-ctrls">
          <button class="ls-ic" id="lsPrev" aria-label="Piste précédente" title="Piste précédente">${ICON.prev}</button>
          <button class="ls-ic" id="lsBackS" aria-label="Reculer de 5 secondes" title="−5 s (←)">${ICON.back}</button>
          <button class="ls-play" id="lsPlay" aria-label="Lecture" title="Lecture / pause (Espace)">${ICON.play}</button>
          <button class="ls-ic" id="lsFwd" aria-label="Avancer de 5 secondes" title="+5 s (→)">${ICON.fwd}</button>
          <button class="ls-ic" id="lsNext" aria-label="Piste suivante" title="Piste suivante">${ICON.next}</button>
        </div>
        <div class="ls-opts">
          <div class="seg" role="group" aria-label="Vitesse">${RATES.map(r => `<button data-rate="${r}" aria-pressed="${r === S.rate}">${String(r).replace(".", ",")}×</button>`).join("")}</div>
          <div class="ls-langs">
            <button class="ls-cc" id="lsCC" aria-pressed="${S.subs}" title="Sous-titres (C)">${ICON.cc}<span>Sous-titres</span></button>
            <button class="ls-cc" id="lsEN" aria-pressed="${S.en}" aria-label="Traduction en anglais" title="Traduction en anglais (E)">EN</button>
          </div>
        </div>
      </section>
      <section class="ls-script" id="lsScript" aria-label="Transcription" aria-live="off"></section>
      <span class="ls-sr" id="lsCopied" role="status"></span>
      <button class="ls-follow" id="lsFollow" hidden>Revenir à la lecture</button>
      <p class="hint">Espace : lecture / pause · ← → : 5 secondes · C : sous-titres · E : anglais · touche une ligne pour la réécouter. Transcription automatique, vérifiée avec le livre.</p>`;
    $("lsBack").onclick = () => { location.hash = "ecoute" };
    $("lsMain").querySelectorAll(".ls-chip").forEach(b => b.onclick = () => select(+b.dataset.n, true));
    $("lsPlay").onclick = toggle;
    $("lsBackS").onclick = () => skip(-5);
    $("lsFwd").onclick = () => skip(5);
    $("lsPrev").onclick = () => step(-1);
    $("lsNext").onclick = () => step(1);
    $("lsCC").onclick = toggleSubs;
    $("lsEN").onclick = toggleEn;
    $("lsMain").querySelectorAll("[data-rate]").forEach(b => b.onclick = () => setRate(+b.dataset.rate));
    const seek = $("lsSeek");
    seek.oninput = () => { if (audio.duration) audio.currentTime = seek.value / 100 * audio.duration };
    const sc = $("lsScript");
    sc.addEventListener("scroll", userScrolled, { passive: true });
    $("lsFollow").onclick = () => { follow = true; $("lsFollow").hidden = true; scrollToActive(true) };
    select(t.n, false);
  }

  function select(n, autoplay) {
    const ref = trackOf(n); if (!ref) return;
    cur = ref; S.last = n; save();
    $("lsMain").querySelectorAll(".ls-chip").forEach(b => b.setAttribute("aria-selected", String(+b.dataset.n === n)));
    $("lsTitle").textContent = `Piste ${n}`;
    $("lsSub").textContent = ref.track.label + (ref.track.page ? ` · page ${ref.track.page}` : "");
    const i = flat.indexOf(n);
    $("lsPrev").disabled = i <= 0; $("lsNext").disabled = i >= flat.length - 1;
    audio.src = `${LISTEN.base}/audio/${pad(n)}.mp3`;
    audio.playbackRate = S.rate;
    $("lsSeek").value = 0; $("lsCur").textContent = "0:00"; $("lsDur").textContent = fmt(ref.track.d);
    cues = []; active = -1; activeW = -1; follow = true; $("lsFollow").hidden = true;
    renderScript(null);
    loadCues(n).then(c => { if (cur && cur.track.n === n) { cues = c; renderScript() } })
      .catch(() => { if (cur && cur.track.n === n) renderScript("error") });
    if (autoplay) audio.play().catch(() => {});
    if (history.replaceState) history.replaceState(null, "", `#ecoute-${ref.lesson.id}-${n}`);
  }

  function renderScript(state) {
    const sc = $("lsScript");
    sc.classList.toggle("off", !S.subs);
    sc.classList.toggle("en", S.en);
    $("lsEN").disabled = !S.subs;
    if (!S.subs) {
      sc.innerHTML = `<div class="ls-empty"><b>Sous-titres masqués</b><span>Écoute d'abord sans lire, puis active les sous-titres pour vérifier.</span><button class="ghost" id="lsOn">Afficher les sous-titres</button></div>`;
      $("lsOn").onclick = toggleSubs; return;
    }
    if (state === "error") { sc.innerHTML = `<div class="ls-empty"><b>Transcription indisponible</b><span>Vérifie ta connexion puis réessaie.</span></div>`; return }
    if (state === null || !cues.length) { sc.innerHTML = `<div class="ls-empty"><span>Chargement de la transcription…</span></div>`; return }
    sc.innerHTML = cues.map((c, i) => `
      <p class="ls-line${c.h ? " decl" : ""}" data-i="${i}"><button class="ls-ts" tabindex="-1" aria-label="Écouter à ${fmt(c.s)}">${fmt(c.s)}</button><span class="ls-tx">${
        c.w && c.w.length ? c.w.map((w, j) => `<span class="w" data-j="${j}">${esc(w[2])}</span>`).join("") : esc(c.t)}${c.en ? `<span class="ls-en" lang="en">${esc(c.en)}</span>` : ""}</span><button class="ls-copy" aria-label="Copier la phrase" title="Copier">${ICON.copy}</button></p>`).join("");
    sc.querySelectorAll(".ls-line").forEach(p => p.onclick = () => {
      const c = cues[+p.dataset.i]; audio.currentTime = c.s + 0.01; follow = true; $("lsFollow").hidden = true; audio.play().catch(() => {});
    });
    sc.querySelectorAll(".ls-copy").forEach(b => b.onclick = e => {
      e.stopPropagation(); // the line itself seeks and plays
      copyLine(b, cues[+b.parentNode.dataset.i].t);
    });
    active = -1; activeW = -1; sync();
  }

  async function copyLine(b, text) {
    let ok = true;
    try { await navigator.clipboard.writeText(text) } catch { ok = false }
    b.innerHTML = ok ? ICON.check : ICON.fail;
    b.classList.remove("ok", "bad"); b.classList.add(ok ? "ok" : "bad");
    b.title = ok ? "Copié" : "Copie impossible";
    const st = $("lsCopied"); if (st) st.textContent = b.title;
    clearTimeout(b._t);
    b._t = setTimeout(() => { b.innerHTML = ICON.copy; b.classList.remove("ok", "bad"); b.title = "Copier"; if (st) st.textContent = "" }, 1500);
  }

  function sync() {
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
      if (i >= 0) { sc.children[i].classList.add("on"); if (follow) scrollToActive() }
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
    if (autoScrolling || !follow || active < 0 || audio.paused || !$("lsFollow")) return;
    follow = false; $("lsFollow").hidden = false;
  }

  function toggle() { if (audio.paused) audio.play().catch(() => {}); else audio.pause() }
  function skip(d) { audio.currentTime = Math.max(0, Math.min((audio.duration || 0), audio.currentTime + d)) }
  function step(d) { const i = flat.indexOf(cur.track.n) + d; if (i < 0 || i >= flat.length) return; go(flat[i], true) }
  function go(n, autoplay) {
    const ref = trackOf(n);
    if (ref.lesson !== cur.lesson) { history.replaceState(null, "", `#ecoute-${ref.lesson.id}-${n}`); renderRail(ref.lesson.id); renderLesson(ref.lesson, n); if (autoplay) audio.play().catch(() => {}) }
    else select(n, autoplay);
  }
  function setRate(r) { S.rate = r; save(); audio.playbackRate = r; $("lsMain").querySelectorAll("[data-rate]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.rate === r))) }
  function toggleSubs() { S.subs = !S.subs; save(); $("lsCC").setAttribute("aria-pressed", String(S.subs)); active = -1; activeW = -1; follow = true; $("lsFollow").hidden = true; renderScript(cues.length ? undefined : null); if (S.subs && cur && !cues.length) loadCues(cur.track.n).then(c => { cues = c; renderScript() }).catch(() => renderScript("error")) }
  function toggleEn() {
    if (!S.subs) return;
    S.en = !S.en; save();
    $("lsEN").setAttribute("aria-pressed", String(S.en));
    $("lsScript").classList.toggle("en", S.en);
    if (follow && !audio.paused) scrollToActive(); // line heights changed
  }

  function markDone() {
    if (!cur || S.done[cur.track.n]) return;
    S.done[cur.track.n] = 1; save();
    if (window.onListenDone) window.onListenDone(cur.track.n);
    showDone();
  }
  // Ticks on the track chips and lesson counts in the rail, after a local or synced change.
  function showDone() {
    if (!root || root.hidden) return;
    $("lsMain").querySelectorAll(".ls-chip[data-n]").forEach(chip => {
      if (S.done[chip.dataset.n] && !chip.querySelector(".ls-tick")) chip.insertAdjacentHTML("beforeend", `<span class="ls-tick" aria-label="écoutée">✓</span>`);
    });
    const sel = $("lsRail").querySelector('[aria-current="true"]');
    renderRail(sel ? +sel.dataset.l : null);
  }

  const ICON = {
    copy: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M10.5 9h8A1.5 1.5 0 0 1 20 10.5v8a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5v-8A1.5 1.5 0 0 1 10.5 9ZM5.5 15A1.5 1.5 0 0 1 4 13.5v-8A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5"/></svg>`,
    check: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>`,
    fail: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>`,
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
    audio = new Audio(); audio.preload = "metadata";
    audio.addEventListener("timeupdate", sync);
    audio.addEventListener("seeked", sync);
    audio.addEventListener("loadedmetadata", sync);
    audio.addEventListener("play", () => { const b = $("lsPlay"); if (b) { b.innerHTML = ICON.pause; b.setAttribute("aria-label", "Pause") } tick() });
    audio.addEventListener("pause", () => { const b = $("lsPlay"); if (b) { b.innerHTML = ICON.play; b.setAttribute("aria-label", "Lecture") } });
    audio.addEventListener("timeupdate", () => { if (!audio.paused && !audio.seeking && audio.currentTime >= audio.duration * DONE_AT) markDone() });
    audio.addEventListener("ended", markDone);
    window.addEventListener("scroll", () => { if (!root.hidden && pageScrolls()) userScrolled() }, { passive: true });
    document.addEventListener("keydown", e => {
      if (root.hidden || !cur || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range") return;
      if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); toggle() }
      else if (e.key === "ArrowLeft" && e.target.type !== "range") { e.preventDefault(); skip(-5) }
      else if (e.key === "ArrowRight" && e.target.type !== "range") { e.preventDefault(); skip(5) }
      else if (e.key === "c" || e.key === "C") toggleSubs();
      else if (e.key === "e" || e.key === "E") toggleEn();
    });
  }
  // timeupdate fires ~4×/s; a rAF loop while playing keeps word highlighting tight.
  function tick() { if (audio.paused) return; sync(); requestAnimationFrame(tick) }

  window.Listen = {
    // Listened tracks for js/sync.js: users/{uid}/listen/progress holds { done: { "12": 1, ... } }.
    // A track never goes back to unlistened, so syncing is a union of both sides.
    done: () => ({ ...S.done }),
    mergeDone(remote) {
      let changed = false;
      for (const n of Object.keys(remote || {})) if (remote[n] && !S.done[n]) { S.done[n] = 1; changed = true }
      if (changed) { save(); showDone() }
    },
    show(arg) {
      if (!root) init();
      root.hidden = false;
      const m = String(arg || "").match(/^(\d+)(?:-(\d+))?$/);
      const l = m ? lessons.find(x => x.id === +m[1]) : null;
      if (!l) {
        document.body.classList.remove("ls-in");
        renderRail(null);
        if (matchMedia("(min-width: 821px)").matches) {
          const last = S.last && trackOf(S.last);
          const pick = last ? last.lesson : lessons[1] || lessons[0];
          renderRail(pick.id); if (!cur || cur.lesson !== pick) renderLesson(pick, last ? last.track.n : null);
        } else $("lsMain").innerHTML = "";
        return;
      }
      renderRail(l.id);
      const n = m[2] ? +m[2] : null;
      if (cur && cur.lesson === l && $("lsScript")) { if (n && n !== cur.track.n) select(n, false); document.body.classList.add("ls-in"); return }
      renderLesson(l, n);
    },
    hide() {
      if (!root) return;
      root.hidden = true; document.body.classList.remove("ls-in");
      if (audio && !audio.paused) audio.pause();
    }
  };
})();
