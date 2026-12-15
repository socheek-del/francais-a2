const Vocabulary = (() => {
  const root = document.getElementById("vocab");
  const dialog = document.getElementById("vocabDialog");
  const store = VocabStore;
  const themes = {
    1: { title: "Les aliments", icon: "🍐", color: "peach" },
    2: { title: "La restauration et les repas", icon: "🍽️", color: "sand" },
    3: { title: "Les commerces et les personnes", icon: "🛍️", color: "lilac" },
    4: { title: "Les vêtements et les accessoires", icon: "🧥", color: "rose" },
    5: { title: "La ville et la campagne", icon: "🚲", color: "mint" }
  };
  const dateFormat = new Intl.DateTimeFormat("fr", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const pageSize = 24;
  let selected = "all", tab = "study", query = "", category = "", page = 0;
  let direction = "en", visual = true, round = null, revealed = false;
  let syncStatus = "local", importInput = "", suppressClick = false;

  const theme = session => themes[store.sessionKey(session)] || { title: session, icon: "✦", color: "mint" };
  const currentTheme = () => selected === "all" ? { title: "Toutes les sessions" } :
    theme(store.records().find(item => store.sessionKey(item.session) === selected)?.session || selected);
  const pool = () => store.records().filter(item => selected === "all" || store.sessionKey(item.session) === selected);
  const due = (entry, now) => (store.review(entry.id)?.dueAt ?? 0) <= now;
  const statusLabels = { local: "Stockage sur cet appareil", saving: "Synchronisation…", offline: "Hors ligne",
    saved: "Synchronisé avec ton compte", error: "Synchronisation indisponible" };
  const button = (label, action, type = "outline", extra = "") =>
    `<button type="button" class="voc-btn voc-${type}" data-voc="${action}" ${extra}>${label}</button>`;

  function art(entry, lazy = true) {
    return `<span class="voc-art ${theme(entry.session).color}" aria-hidden="true">
      <span>${esc(entry.emoji || theme(entry.session).icon)}</span>
      ${entry.image ? `<img src="${esc(entry.image)}" alt="" referrerpolicy="no-referrer" draggable="false" ${lazy ? 'loading="lazy"' : ""}>` : ""}
    </span>`;
  }
  function example(entry) {
    return entry.example ? `<span class="voc-example" lang="fr">${esc(entry.example)}
      ${entry.exampleEn ? `<small lang="en">${esc(entry.exampleEn)}</small>` : ""}</span>` : "";
  }
  function deckList() {
    const groups = new Map();
    for (const item of store.records()) {
      const key = store.sessionKey(item.session);
      if (!groups.has(key)) groups.set(key, { label: item.session, count: 0 });
      groups.get(key).count++;
    }
    return `<aside class="voc-rail" aria-label="Sessions de vocabulaire">
      <h3>Mes sessions</h3>
      ${[[ "all", { count: store.records().length } ], ...groups].map(([key, group]) => {
        const info = key === "all" ? { icon: "▤", color: "mint", title: "Toutes les sessions" } : theme(group.label);
        return `<button class="voc-deck" type="button" data-voc="deck" data-key="${esc(key)}" aria-pressed="${key === selected}">
          <span class="voc-deck-icon ${info.color}" aria-hidden="true">${info.icon}</span>
          <span>${esc(info.title)}</span><small>${group.count}</small></button>`;
      }).join("")}
    </aside>`;
  }

  function render() {
    if (root.hidden) return;
    const entries = pool();
    const now = Date.now();
    const waiting = entries.filter(item => store.review(item.id) && due(item, now)).length;
    const fresh = entries.filter(item => !store.review(item.id)).length;
    root.innerHTML = `<div class="voc-hero">
      <div class="voc-hero-copy">
        <p class="voc-kicker"><span></span> Vocabulaire français · A1–A2</p>
        <h2>Carnet de mots<span>.</span></h2>
        <p>Observe, retourne et mémorise les mots du quotidien.</p>
        <div class="voc-hero-actions">
          ${button("Réviser maintenant <span aria-hidden='true'>↗</span>", "review", "solid", waiting + fresh ? "" : "disabled")}
          ${button("Voir le glossaire", "glossary")}
        </div>
      </div>
      <div class="voc-hero-art" aria-hidden="true"></div>
    </div>
    <div class="voc-layout">
      ${deckList()}
      <section class="voc-work" aria-labelledby="vocSession">
        <div class="voc-work-head">
          <div><p class="voc-kicker">${selected === "all" ? "Collection" : /^\d+$/.test(selected) ? "Session " + selected : "Session personnelle"}</p>
          <h3 id="vocSession">${esc(currentTheme().title)}</h3></div>
          <div class="voc-manage">
            ${button("+ Ajouter", "add")}
            ${button("Importer / Exporter", "transfer")}
          </div>
        </div>
        <div class="voc-mode" role="group" aria-label="Activité">
          ${button("Révision", "study", "mode", `aria-pressed="${tab === "study"}"`)}
          ${button("Glossaire", "glossary", "mode", `aria-pressed="${tab === "glossary"}"`)}
        </div>
        ${tab === "study" ? `<div id="vocStudy"></div>` :
          `<div class="voc-filters"><label><span>Rechercher un mot</span><input id="vocQuery" type="search"
            placeholder="Ex. boulangerie, bicycle…" value="${esc(query)}"></label>
            <label><span>Catégorie</span><select id="vocCategory"><option value="">Toutes les catégories</option>
            ${[...new Set(entries.map(item => item.category).filter(Boolean))].sort((a,b) => a.localeCompare(b, "fr"))
              .map(value => `<option ${value === category ? "selected" : ""}>${esc(value)}</option>`).join("")}</select></label></div>
          <div id="vocGlossary"></div>`}
        <p class="voc-storage" id="vocStatus" aria-live="polite">${statusLabels[syncStatus]}</p>
      </section>
    </div>`;
    if (tab === "study") renderStudy(); else renderGlossary();
  }

  function renderGlossary() {
    const terms = store.fold(query).split(" ").filter(Boolean);
    const matches = pool().filter(item => (!category || item.category === category) &&
      terms.every(term => store.fold([item.fr, item.en, item.category, item.example].join(" ")).includes(term)));
    const max = Math.max(1, Math.ceil(matches.length / pageSize));
    page = Math.min(page, max - 1);
    document.getElementById("vocGlossary").innerHTML = `<p class="voc-count" aria-live="polite">${matches.length} ${matches.length === 1 ? "carte" : "cartes"}</p>
      <div class="voc-gallery">${matches.slice(page * pageSize, (page + 1) * pageSize).map(entry =>
        `<article class="voc-tile">${art(entry)}<div class="voc-tile-copy">
          <p class="voc-tile-category">${esc(entry.category || theme(entry.session).title)}</p>
          <h4 lang="fr">${esc(entry.fr)}</h4><p lang="en">${esc(entry.en)}</p>${example(entry)}
          <div class="voc-tile-actions">${button("Écouter", "speak", "text", `data-id="${entry.id}" aria-label="Écouter ${esc(entry.fr)}"`)}
            ${button("Modifier", "edit", "text", `data-id="${entry.id}" aria-label="Modifier ${esc(entry.fr)}"`)}</div>
        </div></article>`).join("")}</div>
      ${!matches.length ? '<p class="voc-empty">Aucun mot ne correspond à cette recherche.</p>' : ""}
      ${max > 1 ? `<div class="voc-pages">${button("← Précédent", "prev", "outline", page ? "" : "disabled")}
        <span>Page ${page + 1} / ${max}</span>${button("Suivant →", "next", "outline", page + 1 < max ? "" : "disabled")}</div>` : ""}`;
  }

  function start(mode) {
    const now = Date.now();
    let entries = pool();
    if (mode === "due") entries = entries.filter(item => due(item, now))
      .sort((a, b) => (store.review(a.id)?.dueAt ?? Infinity) - (store.review(b.id)?.dueAt ?? Infinity));
    if (mode === "new") entries = entries.filter(item => !store.review(item.id));
    if (!entries.length) return;
    tab = "study";
    round = { queue: entries.map(item => item.id), total: entries.length, done: 0, retry: new Set() };
    revealed = false;
    render();
    focusStudy();
  }

  function renderStudy() {
    const area = document.getElementById("vocStudy");
    const entries = pool();
    const now = Date.now();
    const fresh = entries.filter(item => !store.review(item.id)).length;
    const waiting = entries.filter(item => store.review(item.id) && due(item, now)).length;
    if (!round) {
      const next = Math.min(...entries.map(entry => store.review(entry.id)?.dueAt ?? Infinity));
      area.innerHTML = `<div class="voc-ready">
        <div class="voc-ready-copy">
          <div class="voc-stats"><span><b>${waiting}</b> à revoir</span><span><b>${fresh}</b> nouvelles</span></div>
          <h4>${fresh + waiting ? "Une carte à la fois." : "Tu es à jour !"}</h4>
          <p>${fresh + waiting ? "Trouve le mot, retourne la carte, puis glisse à gauche pour le revoir ou à droite si tu le connais." :
            Number.isFinite(next) ? "Prochaine révision le " + dateFormat.format(next) + "." : "Ajoute une carte pour commencer."}</p>
          <div class="voc-ready-actions">
            ${button("Commencer la révision", "review", "solid", fresh + waiting ? "" : "disabled")}
            ${button("Cartes inédites", "new", "outline", fresh ? "" : "disabled")}
            ${button("Toutes les cartes", "all", "outline", entries.length ? "" : "disabled")}
          </div>
        </div>
        <div class="voc-ready-art" aria-hidden="true">
          <span>${entries[0] ? art(entries[0]) : "✦"}</span>
        </div></div>`;
      return;
    }
    const entry = store.get(round.queue[0]);
    const progress = round.done / round.total * 100;
    const progressBar = `<div class="voc-round-progress"><span aria-live="polite">${round.done} / ${round.total} cartes</span>
      <progress aria-label="Progression de la révision" max="100" value="${progress}"></progress></div>`;
    if (!entry) {
      area.innerHTML = `${progressBar}<div class="voc-ready voc-complete"><div>
        <p class="voc-kicker">Révision terminée</p><h4>Bien joué !</h4>
        <p>${round.total} ${round.total === 1 ? "carte révisée" : "cartes révisées"}${round.retry.size ? ` · ${round.retry.size} difficiles` : ""}.</p>
        ${button("Retour aux révisions", "exit", "solid")}</div></div>`;
      return;
    }
    const shown = revealed ? (direction === "en" ? "fr" : "en") : direction;
    area.innerHTML = `<div class="voc-round-controls">
      <label>Direction <select id="vocDirection"><option value="en" ${direction === "en" ? "selected" : ""}>Anglais → Français</option>
        <option value="fr" ${direction === "fr" ? "selected" : ""}>Français → Anglais</option></select></label>
      <label class="voc-toggle"><input id="vocVisual" type="checkbox" ${visual ? "checked" : ""}> Images</label>
      ${button("Quitter", "exit", "text")}
    </div>${progressBar}
    <div class="voc-card-stack">
      <button class="voc-flash" type="button" data-voc="flip" aria-label="${shown === "fr" ? "Français" : "Anglais"} · ${esc(entry[shown])} · Retourner la carte">
        <span class="voc-flash-lang">${shown === "fr" ? "Français" : "Anglais"} · ${esc(entry.category || theme(entry.session).title)}</span>
        ${visual ? art(entry, false) : ""}
        <span class="voc-word" lang="${shown}">${esc(entry[shown])}</span>
        ${revealed ? example(entry) : ""}
        <span class="voc-flip-hint" aria-hidden="true">↻ ${revealed ? "Revoir le mot de départ" : "Retourner la carte"}</span>
      </button>
    </div>
    <div class="voc-rating">
      ${button("← À revoir", "again", "again", revealed ? "" : "disabled")}
      ${button("Écouter", "speak", "outline", `data-id="${entry.id}" ${shown === "en" ? "disabled" : ""}`)}
      ${button("Je connais →", "known", "solid", revealed ? "" : "disabled")}
    </div><p class="voc-gesture">${revealed ? "Glisse la carte ou utilise les flèches du clavier." : "Retourne la carte pour évaluer ta réponse."}</p>
    <p id="vocStudyError" class="voc-error" role="alert"></p>`;
    bindSwipe(area.querySelector(".voc-flash"));
  }

  function focusStudy() {
    (root.querySelector(".voc-flash") || root.querySelector(".voc-complete button") ||
      root.querySelector(".voc-ready button:not(:disabled)"))?.focus({ preventScroll: true });
  }
  function reveal() {
    revealed = !revealed;
    renderStudy();
    focusStudy();
  }
  function rate(known) {
    if (!round?.queue.length || !revealed) return;
    const id = round.queue[0];
    try { store.rate(id, known); }
    catch (error) {
      document.getElementById("vocStudyError").textContent = "Impossible d’enregistrer la révision sur cet appareil.";
      return;
    }
    const reviewButton = root.querySelector('.voc-hero [data-voc="review"]');
    reviewButton.disabled = !pool().some(item => due(item, Date.now()));
    round.queue.shift();
    if (!known && !round.retry.has(id) && round.queue.length) {
      round.retry.add(id);
      round.queue.splice(Math.min(3, round.queue.length), 0, id);
    } else {
      if (!known) round.retry.add(id);
      round.done++;
    }
    revealed = false;
    renderStudy();
    focusStudy();
  }
  function bindSwipe(card) {
    let startX = null, dx = 0;
    card.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick = false;
      if (!revealed) return;
      startX = event.clientX;
      dx = 0;
      card.setPointerCapture(event.pointerId);
    });
    card.addEventListener("pointermove", event => {
      if (startX === null || !event.isPrimary) return;
      dx = event.clientX - startX;
      card.style.setProperty("--drag", `${dx}px`);
      card.style.setProperty("--tilt", `${Math.max(-12, Math.min(dx / 18, 12))}deg`);
      card.dataset.swipe = dx > 36 ? "right" : dx < -36 ? "left" : "";
    });
    function end(event) {
      if (startX === null || !event.isPrimary) return;
      if (event.type === "pointerup" && Math.abs(dx) > 12) suppressClick = true;
      const commit = event.type === "pointerup" && Math.abs(dx) >= 70;
      startX = null;
      card.style.removeProperty("--drag");
      card.style.removeProperty("--tilt");
      delete card.dataset.swipe;
      if (commit) rate(dx > 0);
    }
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
  }

  function speak(id) {
    const item = store.get(id);
    if (!item || !("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(item.fr);
    utterance.lang = "fr-FR";
    utterance.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }
  function openForm(id) {
    const entry = id ? store.get(id) : { session: selected === "all" ? "" : pool()[0]?.session || selected };
    const field = (name, title, limit, required = false) =>
      `<label>${title}<input name="${name}" maxlength="${limit}" value="${esc(entry[name] || "")}" ${required ? "required" : ""}></label>`;
    dialog.innerHTML = `<form id="vocEntryForm">
      <h3 id="vocDialogTitle">${id ? "Modifier la carte" : "Ajouter une carte"}</h3>
      <div class="voc-form-grid">
        ${field("fr", "Mot français avec son article", 200, true)}
        ${field("en", "Traduction anglaise", 300, true)}
        <label>Session<input name="session" value="${esc(entry.session)}" list="vocSessionNames" maxlength="80" required></label>
        <datalist id="vocSessionNames">${[...new Set(store.records().map(item => item.session))]
          .map(session => `<option value="${esc(session)}">${esc(theme(session).title)}</option>`).join("")}</datalist>
        ${field("category", "Catégorie", 80)}
        ${field("emoji", "Emoji", 24)}
        ${field("image", "URL de l’image (HTTPS)", 1800)}
        ${field("example", "Exemple en français", 480)}
        ${field("exampleEn", "Traduction de l’exemple", 480)}
      </div>
      <p class="voc-error" role="alert"></p>
      <div class="voc-dialog-actions">${button("Annuler", "close")}<button class="voc-btn voc-solid">Enregistrer</button></div>
    </form>`;
    dialog.querySelector("form").onsubmit = event => {
      event.preventDefault();
      try {
        const updated = store.normalize({ ...Object.fromEntries(new FormData(event.currentTarget)), id });
        if (!id && store.get(updated.id)) throw new Error("Cette carte existe déjà. Ouvre-la dans le glossaire pour la modifier.");
        store.put([updated]);
        selected = store.sessionKey(updated.session);
        tab = "glossary"; category = ""; page = 0; query = updated.fr;
        dialog.close();
        render();
        document.getElementById("vocQuery").focus({ preventScroll: true });
      } catch (error) { dialog.querySelector(".voc-error").textContent = error.message; }
    };
    dialog.showModal();
  }

  function openTransfer() {
    importInput = "";
    dialog.innerHTML = `<h3 id="vocDialogTitle">Importer / Exporter</h3>
      <p>Importe une liste JSON ou un export de ton carnet. Les cartes existantes sont reconnues par leur identifiant.</p>
      <label>Fichier JSON <input id="vocFile" type="file" accept=".json,application/json"></label>
      <label>Ou colle le JSON<textarea id="vocPaste" rows="5" spellcheck="false" placeholder='[{"fr":"une pomme","en":"an apple","session":"1","emoji":"🍎"}]'></textarea></label>
      <p class="voc-import-status" role="status"></p><p class="voc-error" role="alert"></p>
      <div class="voc-dialog-actions">
        ${button("Fermer", "close")}
        ${button("Exporter le carnet", "export")}
        ${button("Importer les cartes", "import", "solid", "disabled")}
      </div>`;
    dialog.showModal();
  }
  function preview(input) {
    importInput = "";
    dialog.querySelector(".voc-error").textContent = "";
    dialog.querySelector(".voc-import-status").textContent = "";
    const apply = dialog.querySelector('[data-voc="import"]');
    apply.disabled = true;
    if (!input.trim()) return;
    try {
      const result = store.importData(input);
      importInput = input;
      dialog.querySelector(".voc-import-status").textContent =
        `${result.additions} à ajouter · ${result.updates} à modifier · ${result.unchanged} identiques`;
      apply.disabled = false;
    } catch (error) { dialog.querySelector(".voc-error").textContent = error.message; }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(store.backup(), null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = "carnet-de-mots.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  root.addEventListener("error", event => {
    if (event.target.matches("img")) event.target.remove();
  }, true);
  root.addEventListener("click", event => {
    const control = event.target.closest("[data-voc]");
    if (!control) return;
    const { voc, key, id } = control.dataset;
    switch (voc) {
      case "deck":
        selected = key; round = null; category = ""; query = ""; page = 0;
        render();
        root.querySelector('.voc-deck[aria-pressed="true"]').focus({ preventScroll: true });
        break;
      case "study": case "glossary":
        tab = voc; render();
        root.querySelector('.voc-mode [aria-pressed="true"]').focus({ preventScroll: true });
        break;
      case "review": start("due"); break;
      case "all": case "new": start(voc); break;
      case "flip":
        if (!suppressClick || event.detail === 0) reveal();
        suppressClick = false;
        break;
      case "known": case "again": rate(voc === "known"); break;
      case "exit": round = null; renderStudy(); focusStudy(); break;
      case "prev": case "next":
        page += voc === "next" ? 1 : -1;
        renderGlossary();
        (root.querySelector(`[data-voc="${voc}"]:not(:disabled)`) || document.getElementById("vocQuery")).focus();
        break;
      case "speak": speak(id); break;
      case "add": case "edit": openForm(id); break;
      case "transfer": openTransfer(); break;
    }
  });
  root.addEventListener("input", event => {
    if (event.target.id !== "vocQuery") return;
    query = event.target.value; page = 0; renderGlossary();
  });
  root.addEventListener("change", event => {
    if (event.target.id === "vocCategory") { category = event.target.value; page = 0; renderGlossary(); }
    if (event.target.id === "vocDirection") { direction = event.target.value; revealed = false; renderStudy(); document.getElementById("vocDirection").focus(); }
    if (event.target.id === "vocVisual") { visual = event.target.checked; renderStudy(); document.getElementById("vocVisual").focus(); }
  });
  root.addEventListener("keydown", event => {
    if (!round || !revealed || !event.target.closest(".voc-flash, .voc-rating") ||
        event.ctrlKey || event.metaKey || event.altKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    rate(event.key === "ArrowRight");
  });
  dialog.addEventListener("click", event => {
    const action = event.target.closest("[data-voc]")?.dataset.voc;
    if (action === "close") dialog.close();
    if (action === "export") download();
    if (action === "import" && importInput) {
      try {
        const result = store.importData(importInput, true);
        preview(importInput);
        dialog.querySelector(".voc-import-status").textContent =
          `${result.changed} ${result.changed === 1 ? "carte enregistrée" : "cartes enregistrées"} · ${result.restored} révisions restaurées.`;
        dialog.querySelector('[data-voc="import"]').disabled = true;
        selected = "all"; tab = "glossary"; query = ""; category = ""; page = 0;
        render();
      } catch (error) { dialog.querySelector(".voc-error").textContent = error.message; }
    }
  });
  dialog.addEventListener("input", event => {
    if (event.target.id === "vocPaste") preview(event.target.value);
  });
  dialog.addEventListener("change", async event => {
    if (event.target.id !== "vocFile" || !event.target.files[0]) return;
    const file = event.target.files[0];
    const textarea = document.getElementById("vocPaste");
    try {
      if (file.size > 5_000_000) throw new Error("Choisis un fichier de moins de 5 Mo.");
      const input = await file.text();
      if (!textarea.isConnected || !dialog.open || event.target.files[0] !== file) return;
      textarea.value = input;
      preview(input);
    } catch (error) {
      if (!textarea.isConnected || !dialog.open) return;
      preview("");
      dialog.querySelector(".voc-error").textContent = error.message;
    }
  });
  window.addEventListener("vocabchange", event => {
    if (event.detail === "account") round = null;
    if (event.detail !== "local" && (!round || event.detail === "account")) render();
  });
  window.addEventListener("vocabsync", event => {
    syncStatus = event.detail;
    const status = document.getElementById("vocStatus");
    if (status) status.textContent = statusLabels[syncStatus];
  });
  return {
    show() {
      if (!root.hidden) return;
      root.hidden = false;
      render();
    },
    hide() {
      root.hidden = true;
      if (dialog.open) dialog.close();
    }
  };
})();
