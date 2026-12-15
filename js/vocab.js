// ---------- vocabulaire : cartes de mémorisation (répétition espacée) ----------
// Méthode : rappel actif (on cherche la réponse avant de la voir), réapprentissage dans la séance
// (étapes de 1 et 10 min jusqu'au rappel réussi), puis espacement FSRS (l'algorithme d'Anki)
// réglé pour 90 % de rétention. « Tout mélanger » entrelace les thèmes.
// État dans P.v : { c: { id: carte }, o: options, last: thème }. Carte : { st, s, d, l, due, k, r, x }.
//   st 0 nouveau · 1 apprentissage · 2 révision · 3 réapprentissage ; s stabilité (jours) ; d difficulté (1–10) ;
//   l dernière révision (ms) ; due prochaine révision (ms) ; k étape ; r révisions ; x oublis.

const VOC = (() => {
  const MIN = 60e3, DAY = 864e5;
  const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621]; // FSRS-5, paramètres par défaut
  const DECAY = -0.5, FACTOR = 19 / 81, RETENTION = 0.9, MAX_IVL = 365;
  const STEPS = [1 * MIN, 10 * MIN], RELEARN = [10 * MIN];
  const MEMO = 7; // « mémorisé » : stabilité ≥ 7 jours (rappel réussi après un vrai délai)

  const hash = s => { let x = 5381; for (const c of new TextEncoder().encode(s)) x = (Math.imul(x, 33) ^ c) >>> 0; return x.toString(16) };
  const DECKS = VOCAB.map(d => ({ ...d, words: d.words.map(([fr, en]) => ({ id: hash(fr), fr, en, deck: d.id })) }));
  const WORDS = DECKS.flatMap(d => d.words);
  const byWord = Object.fromEntries(WORDS.map(w => [w.id, w]));
  const deckOf = id => id === "all" ? { id: "all", title: "Tout mélanger", words: WORDS } : DECKS.find(d => d.id === id);

  // ----- état -----
  const V = () => { P.v = P.v || {}; P.v.c = P.v.c || {}; P.v.o = { n: 20, dir: "fr", audio: true, ...(P.v.o || {}) }; return P.v };
  const card = id => V().c[id] || { st: 0 };
  const isMemo = c => c.st === 2 && c.s >= MEMO;
  const isLearning = c => c.st > 0 && !isMemo(c);
  const isDue = (c, now = Date.now()) => c.st > 0 && c.due <= now;
  function stats(words) {
    const now = Date.now(); let memo = 0, learn = 0, due = 0;
    for (const w of words) { const c = card(w.id); if (isMemo(c)) memo++; else if (c.st) learn++; if (isDue(c, now)) due++ }
    return { n: words.length, memo, learn, fresh: words.length - memo - learn, due };
  }

  // ----- FSRS-5 -----
  const clampD = d => Math.min(10, Math.max(1, d));
  const R = (t, s) => Math.pow(1 + FACTOR * t / s, DECAY);
  const ivlDays = s => Math.min(MAX_IVL, Math.max(1, Math.round(s / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1))));
  const D0 = g => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
  const nextD = (d, g) => { const dd = d - W[6] * (g - 3) * (10 - d) / 9; return clampD(W[7] * D0(4) + (1 - W[7]) * dd) };
  const sRecall = (d, s, r, g) => s * (Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1) + 1);
  const sForget = (d, s, r) => Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
  const sShort = (s, g) => s * Math.exp(W[17] * (g - 3 + W[18]));
  // Échéance « en jours » : à 4 h du matin, comme Anki, pour qu'une révision du soir compte pour le lendemain.
  const dayDue = (now, days) => { const d = new Date(now - 4 * 36e5); d.setHours(4, 0, 0, 0); return d.getTime() + days * DAY };

  // Applique une note (1 À revoir · 2 Difficile · 3 Bien · 4 Facile) ; renvoie une nouvelle carte.
  function grade(c0, g, now = Date.now()) {
    const c = { ...c0, r: (c0.r || 0) + 1, x: c0.x || 0 };
    const graduate = () => { c.st = 2; c.k = 0; c.due = dayDue(now, ivlDays(c.s)) };
    if (!c0.st) {
      c.s = W[g - 1]; c.d = D0(g);
      if (g === 4) graduate();
      else { c.st = 1; c.k = g === 3 ? 1 : 0; c.due = now + (g === 1 ? STEPS[0] : g === 2 ? (STEPS[0] + STEPS[1]) / 2 : STEPS[1]) }
    } else if (c0.st === 1 || c0.st === 3) {
      c.s = sShort(c0.s, g); c.d = nextD(c0.d, g);
      const steps = c0.st === 1 ? STEPS : RELEARN;
      if (g === 4) graduate();
      else if (g === 1) { c.k = 0; c.due = now + steps[0] }
      else if (g === 2) c.due = now + steps[c0.k || 0];
      else if ((c0.k || 0) + 1 >= steps.length) graduate();
      else { c.k = (c0.k || 0) + 1; c.due = now + steps[c.k] }
    } else {
      const t = Math.max(0, (now - c0.l) / DAY), r = R(t, c0.s);
      c.d = nextD(c0.d, g);
      if (g === 1) { c.s = sForget(c0.d, c0.s, r); c.x++; c.st = 3; c.k = 0; c.due = now + RELEARN[0] }
      else { c.s = t < 1 ? sShort(c0.s, g) : sRecall(c0.d, c0.s, r, g); graduate() }
    }
    c.l = now;
    return c;
  }
  const fmt = ms => ms < 60 * MIN ? `${Math.max(1, Math.round(ms / MIN))} min` : ms < DAY ? `${Math.round(ms / 36e5)} h`
    : ms < 30 * DAY ? `${Math.round(ms / DAY)} j` : ms < 365 * DAY ? `${Math.round(ms / (30 * DAY))} mois` : `${(ms / (365 * DAY)).toFixed(1)} an`;

  // ----- audio (codage double : on entend le mot en le lisant) -----
  let voice = null;
  const pickVoice = () => { const vs = speechSynthesis.getVoices().filter(v => /^fr(-|_|$)/i.test(v.lang)); voice = vs.find(v => /fr-FR/i.test(v.lang) && v.localService) || vs.find(v => /fr-FR/i.test(v.lang)) || vs[0] || null };
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.addEventListener?.("voiceschanged", pickVoice) }
  const spoken = fr => fr.replace(/\((e|ne|le|se|ve|s)\)/g, "").replace(/\s*\([^)]*\)/g, "").replace(/\s*\/\s*/g, ", ");
  function say(fr) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(spoken(fr));
    u.lang = "fr-FR"; u.rate = 0.9; if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  const speakBtn = fr => "speechSynthesis" in window ? `<button class="say" data-say="${esc(fr)}" aria-label="Écouter « ${esc(fr)} »" title="Écouter (A)"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>` : "";

  // ----- séance -----
  let sess = null;
  const sessions = {}; // séances en cours par thème, reprises au retour (comme les exercices)
  function buildSession(deck) {
    const o = V().o, now = Date.now();
    const due = shuffle(deck.words.filter(w => isDue(card(w.id), now)));
    let fresh = deck.words.filter(w => !card(w.id).st);
    fresh = deck.id === "all" ? shuffle(fresh) : fresh; // dans un thème : l'ordre du lexique ; mélangé : entrelacement
    fresh = fresh.slice(0, o.n);
    // Les nouveaux mots sont glissés entre les révisions (un sur deux).
    const queue = [];
    const reviews = due.filter(w => card(w.id).st === 2), learning = due.filter(w => card(w.id).st !== 2);
    let i = 0, j = 0;
    while (i < reviews.length || j < fresh.length) {
      if (i < reviews.length) queue.push(reviews[i++].id);
      if (j < fresh.length && (queue.length % 2 === 1 || i >= reviews.length)) queue.push(fresh[j++].id);
    }
    return { deck: deck.id, queue, learn: learning.map(w => ({ id: w.id, due: card(w.id).due })), cur: null, shown: false, dir: "fr",
      done: 0, again: 0, seen: new Set(), newIds: new Set(fresh.map(w => w.id)), start: now };
  }
  function nextCard() {
    const now = Date.now();
    sess.learn.sort((a, b) => a.due - b.due);
    let id;
    if (sess.learn.length && sess.learn[0].due <= now) id = sess.learn.shift().id;
    else if (sess.queue.length) id = sess.queue.shift();
    else if (sess.learn.length) id = sess.learn.shift().id; // plus rien d'autre : on revoit tout de suite
    sess.cur = id || null; sess.shown = false;
    const d = V().o.dir;
    sess.dir = d === "mix" ? (Math.random() < 0.5 ? "fr" : "en") : d;
  }
  const left = () => sess.queue.length + sess.learn.length + (sess.cur ? 1 : 0);

  function rate(g) {
    if (!sess || !sess.cur || !sess.shown) return;
    const id = sess.cur, c = grade(card(id), g);
    V().c[id] = c; save();
    sess.done++; if (g === 1) sess.again++; sess.seen.add(id);
    track("vocab_rate", { deck: sess.deck, grade: g });
    if (c.st === 1 || c.st === 3) sess.learn.push({ id, due: c.due });
    nextCard();
    renderCard();
    renderRail(sess.deck);
  }
  function reveal() {
    if (!sess || !sess.cur || sess.shown) return;
    sess.shown = true;
    renderCard();
    if (V().o.audio && sess.dir === "en") say(byWord[sess.cur].fr);
  }

  // ----- rendu -----
  function trackerHTML(s, big) {
    const pct = x => (x / s.n * 100).toFixed(2) + "%";
    return `<div class="vtrack${big ? " big" : ""}">
      <div class="vnums">
        <div><b>${s.memo}</b><span class="label">mémorisés</span></div>
        <div><b>${s.learn}</b><span class="label">en cours</span></div>
        <div><b>${s.fresh}</b><span class="label">nouveaux</span></div>
        <div><b>${s.due}</b><span class="label">à réviser</span></div>
      </div>
      <div class="vbar" role="img" aria-label="${s.memo} mémorisés, ${s.learn} en cours, ${s.fresh} nouveaux sur ${s.n}">
        <span class="m" style="width:${pct(s.memo)}"></span><span class="l" style="width:${pct(s.learn)}"></span></div>
    </div>`;
  }
  const seg = (name, val, opts) => `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l]) => `<button data-opt="${name}" data-v="${v}" aria-pressed="${String(val) === String(v)}">${l}</button>`).join("")}</div>`;

  function openDeck(id) {
    const deck = deckOf(id) || deckOf("all");
    V().last = deck.id; save();
    track("view_vocab", { deck: deck.id });
    document.body.classList.add("in-topic");
    cur = null;
    renderRail(deck.id);
    sess = sessions[deck.id] || null;
    if (sess) { renderSession(); return }
    renderDeck(deck);
    window.scrollTo({ top: 0 });
  }

  function renderDeck(deck) {
    const s = stats(deck.words), o = V().o;
    const newN = Math.min(o.n, s.fresh);
    const all = deck.id === "all";
    const label = all ? `Vocabulaire · ${DECKS.length} thèmes` : `Vocabulaire · Thème ${deck.id}${deck.extra ? " · complément A1" : ""}`;
    const nothing = !s.due && !newN;
    main.innerHTML = `<button class="back" id="back">← Thèmes</button>
      <div class="chap-head"><span class="label">${label}</span><h2>${esc(deck.title)}</h2></div>
      <section class="vcard">
        ${trackerHTML(s, true)}
        <div class="vstart">
          <button class="primary" id="vgo"${nothing ? " disabled" : ""}>${nothing ? (s.memo + s.learn === s.n ? "Rien à réviser pour l'instant" : "Tout est à jour") : `Commencer : ${[s.due ? `${s.due} révision${s.due > 1 ? "s" : ""}` : "", newN ? `${newN} nouveau${newN > 1 ? "x" : ""} mot${newN > 1 ? "s" : ""}` : ""].filter(Boolean).join(" + ")}`}</button>
          ${nothing && s.memo + s.learn === s.n ? `<span class="hint">Prochaine révision : ${nextDueText(deck.words)}.</span>` : ""}
        </div>
        <div class="vopts">
          <label><span class="label">Nouveaux mots par séance</span>${seg("n", o.n, [[10, "10"], [20, "20"], [30, "30"], [50, "50"]])}</label>
          <label><span class="label">Sens</span>${seg("dir", o.dir, [["fr", "Français → anglais"], ["en", "Anglais → français"], ["mix", "Les deux"]])}</label>
          <label><span class="label">Prononciation</span>${seg("audio", o.audio, [[true, "Auto"], [false, "Sur demande"]])}</label>
        </div>
      </section>
      ${all ? `<details class="rule vhow"><summary>Comment ça marche</summary><div class="rule-body">
        <p><b>Rappel actif.</b> Cherche la réponse dans ta tête avant de retourner la carte : c'est l'effort de rappel qui fixe le mot.</p>
        <p><b>Répétition espacée.</b> Chaque mot revient juste avant que tu l'oublies (algorithme FSRS, celui d'Anki, réglé pour 90 % de réussite). Les intervalles grandissent : 1 min, 10 min, 3 jours, 2 semaines…</p>
        <p><b>Réapprentissage.</b> Un mot raté revient dans la même séance jusqu'à ce que tu le retrouves.</p>
        <p><b>Entrelacement.</b> « Tout mélanger » mélange les thèmes : plus difficile, mais on retient mieux.</p>
        <p><b>Pour aller vite :</b> fais tes révisions chaque jour avant les nouveaux mots, et choisis <b>Facile</b> pour un mot que tu connais déjà : il ne reviendra pas avant deux semaines.</p>
        <p>Un mot est <b>mémorisé</b> quand tu l'as retrouvé après plusieurs jours (stabilité d'au moins ${MEMO} jours).</p></div></details>` : ""}
      <details class="rule vlist"${all ? "" : " open"}><summary>${all ? `Les ${s.n} mots` : `Les ${s.n} mots du thème`}</summary><div class="rule-body">${wordTable(deck)}</div></details>
      ${all ? "" : pagerV(deck)}
      <div class="chap-foot"><button class="danger-link" id="vreset">Effacer ${all ? "tout le vocabulaire" : "ce thème"}</button></div>`;
    document.getElementById("back").onclick = () => { location.hash = "v" };
    const go = document.getElementById("vgo");
    if (go && !go.disabled) go.onclick = () => { sess = sessions[deck.id] = buildSession(deck); track("vocab_start", { deck: deck.id }); nextCard(); renderSession() };
    main.querySelectorAll("[data-opt]").forEach(b => b.onclick = () => {
      const k = b.dataset.opt, v = b.dataset.v;
      V().o[k] = k === "n" ? +v : k === "audio" ? v === "true" : v; save();
      renderDeck(deck);
    });
    wireSay(main);
    document.getElementById("vreset").onclick = async () => {
      const x = stats(deck.words);
      if (!await confirmClear(all ? "Effacer tout le vocabulaire ?" : `Effacer le thème « ${deck.title} » ?`, `Les ${x.memo + x.learn} mots commencés ${all ? "" : "dans ce thème "}repartent de zéro. Impossible d'annuler.`, "Effacer")) return;
      deck.words.forEach(w => delete V().c[w.id]); delete sessions[deck.id]; if (all) for (const k in sessions) delete sessions[k];
      save(); track("clear_progress", { scope: "vocab", deck: deck.id });
      renderRail(deck.id); renderDeck(deck);
    };
  }
  function nextDueText(words) {
    const next = Math.min(...words.map(w => card(w.id)).filter(c => c.st).map(c => c.due));
    if (!isFinite(next)) return "—";
    const days = Math.round((dayDue(next, 0) - dayDue(Date.now(), 0)) / DAY);
    return days <= 0 ? "aujourd'hui" : days === 1 ? "demain" : `dans ${days} jours`;
  }
  function wordTable(deck) {
    const groups = deck.id === "all" ? DECKS : [deck];
    return groups.map(d => `${deck.id === "all" ? `<h4>${esc(d.id)}. ${esc(d.title)}</h4>` : ""}<div class="tbl"><table class="vwords">${d.words.map(w => {
      const c = card(w.id), st = isMemo(c) ? 2 : c.st ? 1 : 0;
      return `<tr><td><span class="state s${st}" title="${["Nouveau", "En cours", "Mémorisé"][st]}"></span>${esc(w.fr)}</td><td class="en">${esc(w.en)}</td><td>${speakBtn(w.fr)}</td></tr>`;
    }).join("")}</table></div>`).join("");
  }
  function pagerV(deck) {
    const i = DECKS.indexOf(deck), prev = DECKS[i - 1], next = DECKS[i + 1];
    return `<div class="pager">${prev ? `<a class="ghost" href="#v-${prev.id}">← ${esc(prev.id)}. ${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a class="ghost" href="#v-${next.id}">${esc(next.id)}. ${esc(next.title)} →</a>` : ""}</div>`;
  }
  const wireSay = el => el.querySelectorAll("[data-say]").forEach(b => b.onclick = e => { e.stopPropagation(); say(b.dataset.say) });

  function renderSession() {
    const deck = deckOf(sess.deck);
    main.innerHTML = `<button class="back" id="back">← Thèmes</button>
      <div class="chap-head"><span class="label">Vocabulaire · ${sess.deck === "all" ? "tous les thèmes" : `Thème ${esc(deck.id)}`}</span><h2>${esc(deck.title)}</h2></div>
      <section class="drill vdrill" id="vdrill" aria-live="polite"></section>
      <div class="chap-foot"><button class="danger-link" id="vstop">Arrêter la séance</button></div>`;
    document.getElementById("back").onclick = () => { location.hash = "v" };
    document.getElementById("vstop").onclick = () => { delete sessions[sess.deck]; const d = deckOf(sess.deck); sess = null; renderDeck(d) };
    renderCard();
  }

  function renderCard() {
    const el = document.getElementById("vdrill");
    if (!el) return;
    if (!sess.cur) return renderEnd(el);
    const w = byWord[sess.cur], c = card(w.id);
    const tag = !c.st ? "Nouveau mot" : c.st === 2 ? "Révision" : "À revoir";
    const total = sess.done + left();
    const front = sess.dir === "fr" ? `<div class="vword">${esc(w.fr)}</div>${speakBtn(w.fr)}` : `<div class="vword en">${esc(w.en)}</div>`;
    const back = sess.dir === "fr" ? `<div class="vans">${esc(w.en)}</div>` : `<div class="vans fr">${esc(w.fr)} ${speakBtn(w.fr)}</div>`;
    const now = Date.now();
    const btns = [[1, "À revoir", "again"], [2, "Difficile", "hard"], [3, "Bien", "good"], [4, "Facile", "easy"]].map(([g, l, cls]) =>
      `<button class="rate ${cls}" data-g="${g}"><kbd>${g}</kbd><span>${l}</span><small>${fmt(grade(c, g, now).due - now)}</small></button>`).join("");
    el.innerHTML = `<div class="drill-top"><div class="meter"><span style="width:${sess.done / total * 100}%"></span></div><span class="count">${left()} restante${left() > 1 ? "s" : ""}</span></div>
      <div class="kind">${tag} · ${esc(deckOf(w.deck).title)}</div>
      <div class="flash${sess.shown ? " shown" : ""}">
        <div class="vfront">${front}</div>
        ${sess.shown ? `<div class="vsep"></div>${back}` : ""}
      </div>
      ${sess.shown ? `<div class="rates">${btns}</div>` : `<div class="actions vreveal"><button class="primary" id="vshow">Afficher la réponse</button><span class="hint">Espace pour retourner · 1–4 pour noter · A pour écouter</span></div>`}`;
    const sb = document.getElementById("vshow");
    if (sb) { sb.onclick = reveal; sb.focus({ preventScroll: true }) }
    el.querySelectorAll(".rate").forEach(b => b.onclick = () => rate(+b.dataset.g));
    const good = el.querySelector(".rate.good"); if (good) good.focus({ preventScroll: true });
    wireSay(el);
    if (!sess.shown && sess.dir === "fr" && V().o.audio) say(w.fr);
  }

  function renderEnd(el) {
    const deck = deckOf(sess.deck), s = stats(deck.words);
    const learned = [...sess.newIds].filter(id => card(id).st).length;
    track("vocab_complete", { deck: sess.deck, cards: sess.done, again: sess.again });
    delete sessions[sess.deck];
    const stop = document.getElementById("vstop"); if (stop) stop.hidden = true;
    const ok = sess.done ? Math.round((sess.done - sess.again) / sess.done * 100) : 0;
    el.innerHTML = `<div class="summary">
      <span class="label">Séance terminée</span>
      <span class="big">${sess.seen.size} mot${sess.seen.size > 1 ? "s" : ""}</span>
      <span class="kind">${learned ? `${learned} nouveau${learned > 1 ? "x" : ""} · ` : ""}${ok} % de bonnes réponses du premier coup · ${Math.max(1, Math.round((Date.now() - sess.start) / MIN))} min</span>
      ${trackerHTML(s)}
      <span class="hint">Prochaine révision : ${nextDueText(deck.words)}.</span>
      <div class="actions">
        ${s.fresh ? `<button class="primary" id="vmore">${Math.min(V().o.n, s.fresh)} nouveaux mots de plus</button>` : ""}
        <button class="ghost" id="vback">Retour au thème</button>
      </div></div>`;
    const more = document.getElementById("vmore");
    if (more) { more.onclick = () => { sess = sessions[deck.id] = buildSession(deck); nextCard(); renderSession() }; more.focus({ preventScroll: true }) }
    document.getElementById("vback").onclick = () => { sess = null; renderDeck(deck) };
    renderRail(deck.id);
  }

  document.addEventListener("keydown", e => {
    if (location.hash === "#vocabulaire" || view !== "voc" || !sess || !document.getElementById("vdrill") || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if ((e.key === " " || e.key === "Enter") && !sess.shown && sess.cur) { e.preventDefault(); reveal() }
    else if (sess.shown && /^[1-4]$/.test(e.key)) { e.preventDefault(); rate(+e.key) }
    else if (e.key === " " && sess.shown) { e.preventDefault(); rate(3) }
    else if ((e.key === "a" || e.key === "A") && sess.cur) { e.preventDefault(); say(byWord[sess.cur].fr) }
  });

  // ----- colonne -----
  function railHTML(current) {
    const all = stats(WORDS);
    const row = d => {
      const s = stats(d.words);
      return `<button class="topic vtopic" data-v="${d.id}" aria-current="${d.id === current}">
        <span class="num">${esc(d.id)}</span>
        <span class="name"><span class="state s${s.memo === s.n ? 2 : s.memo + s.learn ? 1 : 0}"></span>${esc(d.title)}</span>
        <span class="score">${s.due ? `<b class="due">${s.due}</b> · ` : ""}${s.memo}/${s.n}</span>
        <span class="meter vmeter"><span class="m" style="width:${s.memo / s.n * 100}%"></span><span class="l" style="width:${s.learn / s.n * 100}%"></span></span></button>`;
    };
    const book = DECKS.filter(d => !d.extra), extra = DECKS.filter(d => d.extra);
    return `<div class="vmix-wrap"><button class="topic vtopic vmix" data-v="all" aria-current="${current === "all"}">
        <span class="num">∞</span><span class="name">Tout mélanger</span>
        <span class="score">${all.due ? `<b class="due">${all.due}</b> · ` : ""}${all.memo}/${all.n}</span>
        <span class="meter vmeter"><span class="m" style="width:${all.memo / all.n * 100}%"></span><span class="l" style="width:${all.learn / all.n * 100}%"></span></span></button></div>
      <section class="grp"><div class="grp-head static"><span class="grp-name">Lexique par thème</span><span class="grp-count">${book.length} thèmes</span></div>${book.map(row).join("")}</section>
      <section class="grp"><div class="grp-head static"><span class="grp-name">Compléments A1</span><span class="grp-count">${extra.length} thèmes</span></div>${extra.map(row).join("")}</section>`;
  }
  function renderRailV(current) {
    rail.innerHTML = `<div id="railList">${railHTML(current)}</div>`;
    rail.querySelectorAll(".vtopic").forEach(b => b.onclick = () => { location.hash = "v-" + b.dataset.v });
    const s = stats(WORDS);
    document.getElementById("statTopics").textContent = `${s.memo}/${s.n}`;
    document.getElementById("statEx").textContent = String(s.due);
    document.getElementById("statTopicsL").textContent = "mots mémorisés";
    document.getElementById("statExL").textContent = "à réviser";
    document.getElementById("overallBar").style.width = (s.memo / s.n * 100) + "%";
  }

  return {
    open(id) { if (id) return openDeck(id); if (window.matchMedia("(min-width: 821px)").matches) return openDeck(V().last || "all"); document.body.classList.remove("in-topic"); renderRailV(null) },
    renderRail: renderRailV,
    has: id => !!deckOf(id),
    count: WORDS.length,
    _grade: grade, _ivl: ivlDays // pour les tests
  };
})();
