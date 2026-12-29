// Écoute → « S'exercer » : listen to one sentence of a track, type the hidden words, get a score per track and level.
// Layout follows the app's drill card and Duolingo's "type what you hear" (replay button on top, one check button).
// js/listen.js owns the audio and the saved scores; this file owns the exercise.
window.ListenPractice = (function () {
  const LEVELS = [
    { name: "Facile", ratio: 0.2 }, { name: "Moyen", ratio: 0.4 },
    { name: "Difficile", ratio: 0.6 }, { name: "Natif", ratio: 1 }
  ];
  const PASS = 80; // a level counts as mastered from this score
  const LABEL = /^\s*((?:[A-Za-z]|\d{1,2})[.)])(?=\s|$)\s*/; // "A." or "3." announces an item, it is not part of the sentence
  const LONE = /^\s*(?:[A-Za-z]|\d{1,2})[.)]?\s*$/;
  const WORD = /\d+(?:[.,]\d+)*(?:[a-z]+\d*)?|[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*['’]?/gu;
  const ARTICLE = /^(?:un|une|le|la|les|des)$/i;
  const ACCENTS = ["é", "è", "ê", "à", "â", "ù", "û", "ç", "î", "ï", "ô", "œ"];

  const norm = s => String(s).toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFC").replace(/[^\p{L}\p{N}]/gu, "");
  const strip = s => norm(s).normalize("NFD").replace(/\p{M}/gu, "");
  const check = (typed, word) => !norm(typed) ? "bad" : norm(typed) === norm(word) ? "ok" : strip(typed) === strip(word) ? "near" : "bad";

  function parse(text) {
    const m = LABEL.exec(text), label = m ? m[1] : "", body = m ? text.slice(m[0].length) : text;
    const parts = []; let at = 0;
    for (const w of body.matchAll(WORD)) {
      if (w.index > at) parts.push({ t: body.slice(at, w.index) });
      parts.push({ t: w[0], word: true }); at = w.index + w[0].length;
    }
    if (at < body.length) parts.push({ t: body.slice(at) });
    return { label, parts, words: parts.filter(p => p.word) };
  }
  // A single word, with or without its article, is always hidden completely.
  const isSingle = words => words.length === 1 || (words.length === 2 && ARTICLE.test(words[0].t));
  const blankCount = (words, ratio) => isSingle(words) ? words.length : Math.min(words.length, Math.max(1, Math.round(words.length * ratio)));
  function pick(n, k) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
    return new Set(a.slice(0, k));
  }
  // Lines worth practising: no announcement, no lone item letter.
  const usable = c => !c.h && !LONE.test(c.t) && parse(c.t).words.length > 0;
  const allSingle = cues => cues.filter(usable).every(c => isSingle(parse(c.t).words));

  function newRun(cues, level) {
    return { pos: 0, items: cues.map((c, i) => ({ c, i })).filter(x => usable(x.c)).map(({ c, i }) => {
      const p = parse(c.t), hidden = pick(p.words.length, blankCount(p.words, LEVELS[level].ratio));
      p.words.forEach((w, k) => { w.hidden = hidden.has(k) });
      return { i, en: c.en, label: p.label, parts: p.parts, blanks: p.words.filter(w => w.hidden).map(w => ({ word: w.t, typed: "", res: null })), done: false };
    }) };
  }
  const score = run => {
    const all = run.items.flatMap(x => x.blanks), right = all.filter(b => b.res === "ok" || b.res === "near").length;
    return { right, total: all.length, pct: all.length ? Math.round(right / all.length * 100) : 0 };
  };

  function create(ctx) {
    const { esc } = ctx, runs = {};
    let el = null, n = 0, cues = null, level = 0, single = false, run = null;
    const q = s => el.querySelector(s);
    const item = () => run.items[run.pos];

    function mount(node, track, trackCues) {
      el = node; n = track; cues = trackCues;
      if (!cues) { el.innerHTML = `<section class="drill lsp"><div class="ls-empty"><span>Chargement de la transcription…</span></div></section>`; return }
      if (!cues.some(usable)) { el.innerHTML = `<section class="drill lsp"><div class="ls-empty"><b>Rien à compléter</b><span>Cette piste ne contient pas de phrase.</span></div></section>`; return }
      single = allSingle(cues);
      level = single ? LEVELS.length - 1 : ctx.level();
      open();
    }
    function open(fresh) {
      const key = n + ":" + level;
      if (fresh || !runs[key]) runs[key] = newRun(cues, level);
      run = runs[key]; draw();
    }
    function levelsHtml() {
      if (single) return `<p class="lsp-note"><b>Mots isolés</b> : toujours masqués à 100 %, sans niveau.${ctx.best(n)[level] != null ? ` Record : ${ctx.best(n)[level]} %.` : ""}</p>`;
      const best = ctx.best(n);
      return `<div class="lsp-levels" role="group" aria-label="Niveau">${LEVELS.map((l, i) => `
        <button data-lv="${i}" aria-pressed="${i === level}"><b>${l.name}</b><span class="lsp-ratio">${l.ratio * 100} % masqué</span><span class="lsp-best${best[i] >= PASS ? " ok" : ""}">${best[i] != null ? `<span class="lsp-rec">Record </span>${best[i]} %` : "À faire"}</span></button>`).join("")}</div>`;
    }
    function draw() {
      const end = run.pos >= run.items.length;
      el.innerHTML = `<section class="drill lsp" aria-label="Exercice">${levelsHtml()}${end ? endHtml() : itemHtml()}</section>`;
      el.querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { ctx.stop(); level = +b.dataset.lv; ctx.setLevel(level); open() });
      if (end) wireEnd(); else wireItem();
    }

    function itemHtml() {
      const x = item(); let b = 0;
      const body = x.parts.map(p => {
        if (!p.word) return esc(p.t);
        if (!p.hidden) return `<span>${esc(p.t)}</span>`;
        const k = b++, v = x.blanks[k];
        if (!x.done) return `<input class="lsp-in" data-k="${k}" value="${esc(v.typed)}" aria-label="Mot ${k + 1} sur ${x.blanks.length}" ${/\d/.test(v.word) ? `placeholder="0–9"` : ""} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">`;
        return `<span class="lsp-w ${v.res}">${v.res === "ok" || !v.typed.trim() ? "" : `<s>${esc(v.typed.trim())}</s> `}${esc(v.word)}</span>`;
      }).join("");
      const right = x.blanks.filter(v => v.res !== "bad").length, near = x.blanks.some(v => v.res === "near");
      const cls = right < x.blanks.length ? "bad" : near ? "near" : "ok";
      return `
        <div class="drill-top"><div class="meter"><span style="width:${run.pos / run.items.length * 100}%"></span></div><span class="count">Phrase ${run.pos + 1}/${run.items.length}</span></div>
        <div class="lsp-audio">
          <button class="ls-play" data-seg="${n}-${x.i}" aria-label="Écouter la phrase" title="Écouter la phrase (↑)">${ctx.icon.play}</button>
          <div class="ls-opts">${ctx.optsHtml()}</div>
        </div>
        <div class="lsp-line"><p class="lsp-q" lang="fr">${x.label ? `<span class="lsp-label">${esc(x.label)}</span> ` : ""}${body}</p>${ctx.starHtml(n, x.i)}</div>
        ${x.en ? `<p class="ls-en${x.done ? " show" : ""}" lang="en">${esc(x.en)}</p>` : ""}
        ${x.done ? `<div class="fb ${cls}" role="status"><strong>${cls === "ok" ? "Correct !" : cls === "near" ? "Correct. Vérifie les accents." : "Pas tout à fait."}</strong><span class="why">${right}/${x.blanks.length} ${x.blanks.length > 1 ? "mots justes" : "mot juste"}</span></div>`
          : `<div class="accents">${ACCENTS.map(c => `<button type="button" tabindex="-1" data-c="${c}">${c}</button>`).join("")}</div>`}
        <div class="actions"><button class="primary" id="lspGo">${x.done ? (run.pos + 1 < run.items.length ? "Phrase suivante" : "Voir le score") : "Vérifier"}</button></div>
        <p class="hint lsp-hint">Espace : mot suivant · Entrée : vérifier · ↑ : réécouter</p>`;
    }
    function wireItem() {
      const x = item(), ins = [...el.querySelectorAll(".lsp-in")];
      let last = ins[0];
      ctx.wireOpts(el); ctx.wireStars(el);
      q("[data-seg]").onclick = () => { ctx.toggleSeg(n, x.i, cues); if (last && ctx.mouse()) last.focus() };
      q("#lspGo").onclick = x.done ? next : verify;
      const fit = i => { i.style.width = Math.max(5, i.value.length + 2) + "ch" };
      const put = (k, v) => { ins[k].value = v; x.blanks[k].typed = v; fit(ins[k]) };
      ins.forEach((inp, k) => {
        fit(inp);
        inp.onfocus = () => { last = inp };
        inp.oninput = e => {
          if (e.isComposing) { x.blanks[k].typed = inp.value; return fit(inp) }
          const word = x.blanks[k].word;
          if (/\d/.test(word)) { // numbers may be typed in groups: "07 07 75"
            put(k, inp.value.replace(/\s+/g, ""));
            return;
          }
          if (!/\s/.test(inp.value)) return put(k, inp.value);
          // A space moves on; several typed or pasted words fill the next blanks.
          let words = inp.value.split(/\s+/), j = k;
          if (k === 0 && x.label && words.length > 1 && norm(words[0]) === norm(x.label) && norm(word) !== norm(x.label)) words = words.slice(1);
          words = words.filter((w, i) => w || (i === words.length - 1 && i > 0));
          if (!words.length) return put(k, "");
          words.forEach((w, i) => { if (k + i < ins.length) { j = k + i; if (w || i === 0) put(j, w) } });
          ins[j].focus();
        };
        inp.onkeydown = e => {
          if (e.isComposing) return;
          if (e.key === "Enter") { e.preventDefault(); verify() }
          else if (e.key === "ArrowUp") { e.preventDefault(); ctx.playSeg(n, x.i, cues) }
          else if (e.key === "Backspace" && !inp.value && k) { e.preventDefault(); ins[k - 1].focus() }
          else if (e.key === " " && /\d/.test(x.blanks[k].word) && check(inp.value, x.blanks[k].word) === "ok" && ins[k + 1]) { e.preventDefault(); ins[k + 1].focus() }
        };
      });
      el.querySelectorAll(".accents button").forEach(b => {
        b.onpointerdown = e => e.preventDefault(); // keep the field focused and the phone keyboard open
        b.onclick = () => {
          const i = last; i.focus();
          i.setRangeText(b.dataset.c, i.selectionStart, i.selectionEnd, "end");
          put(+i.dataset.k, i.value);
        };
      });
    }
    function verify() {
      const x = item(); if (x.done) return;
      x.blanks.forEach(b => { b.res = check(b.typed, b.word) });
      x.done = true; draw(); q("#lspGo").focus({ preventScroll: true });
    }
    function next() {
      ctx.stop(); run.pos++;
      if (run.pos >= run.items.length) { ctx.onScore(n, level, score(run).pct); draw(); return }
      draw();
      ctx.playSeg(n, item().i, cues);
      q(".lsp-in").focus({ preventScroll: true });
    }

    function endHtml() {
      const s = score(run), missed = run.items.filter(x => x.blanks.some(b => b.res === "bad"));
      return `<div class="summary" role="status">
        <span class="label">Piste ${ctx.no(n)} · ${single ? "Mots isolés" : LEVELS[level].name}</span>
        <span class="big">${s.pct} %</span>
        <span>${s.right} ${s.right > 1 ? "mots justes" : "mot juste"} sur ${s.total}${s.pct >= PASS ? ". Niveau réussi !" : `. Il faut ${PASS} % pour réussir le niveau.`}</span>
        ${missed.length ? `<div class="missed"><span class="label">À revoir</span>${missed.map(x => { let k = 0; return `<div lang="fr">${x.parts.map(p => p.word && p.hidden && x.blanks[k++].res === "bad" ? `<b>${esc(p.t)}</b>` : esc(p.t)).join("")}</div>` }).join("")}</div>` : ""}
        <div class="actions">
          ${!single && s.pct >= PASS && level < LEVELS.length - 1 ? `<button class="primary" id="lspUp">Niveau ${LEVELS[level + 1].name.toLowerCase()}</button>` : ""}
          <button class="${s.pct >= PASS ? "ghost" : "primary"}" id="lspAgain">Recommencer</button>
          ${ctx.hasNext(n) ? `<button class="${s.pct >= PASS && (single || level === LEVELS.length - 1) ? "primary" : "ghost"}" id="lspNext">Piste suivante</button>` : ""}
        </div></div>`;
    }
    function wireEnd() {
      const up = q("#lspUp"), nx = q("#lspNext");
      if (up) up.onclick = () => { level++; ctx.setLevel(level); open(true) };
      if (nx) nx.onclick = () => ctx.nextTrack();
      q("#lspAgain").onclick = () => open(true);
    }
    return { mount, replay: () => { if (run && el && el.isConnected && run.pos < run.items.length) ctx.playSeg(n, item().i, cues) } };
  }

  return { LEVELS, PASS, create, check, parse, blankCount, usable, allSingle, newRun, norm, strip };
})();
