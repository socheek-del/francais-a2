// Versioned glossary records. Built-in entries are fixtures; user edits and
// review dates are stored separately so an updated fixture keeps its history.
const VocabStore = (() => {
  const key = "francais-a2-vocab-v1";
  const day = 86_400_000;
  const intervals = [1, 3, 7, 14, 30, 60, 120];
  const fold = value => String(value).normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[’‘]/g, "'").replace(/œ/g, "oe").replace(/\s+/g, " ").trim();
  const slug = value => fold(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const validId = value => typeof value === "string" && /^[a-z0-9][a-z0-9_-]{0,239}$/.test(value) &&
    !Object.hasOwn(Object.prototype, value);
  const field = (value, limit, label, required = false) => {
    if (value == null) value = "";
    if (typeof value !== "string" || value.trim().length > limit || (required && !value.trim())) {
      throw new Error(label + " doit contenir " + (required ? "entre 1 et " : "au plus ") + limit + " caractères.");
    }
    return value.trim();
  };
  const sessionKey = value => value.match(/^\d+$/) ? value : slug(value);
  function normalize(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Entrée invalide.");
    const fr = field(raw.fr, 200, "Français", true);
    const en = field(raw.en, 300, "Anglais", true);
    const session = field(raw.session, 80, "Session", true);
    const image = field(raw.image, 1800, "URL de l’image");
    const localImage = /^assets\/vocab\/[a-z0-9_-]+\.(webp|jpe?g|png)$/i;
    if (image && !localImage.test(image)) {
      let url;
      try { url = new URL(image); } catch { throw new Error("Utilise une URL d’image HTTPS."); }
      if (url.protocol !== "https:" || url.username || url.password) throw new Error("Utilise une URL d’image HTTPS.");
    }
    const id = raw.id ?? (sessionKey(session) + "--" + slug(fr.replace(/^(?:(?:un|une|des|le|la|les|du|de la) |l['’])/i, "")).slice(0, 150));
    if (!validId(id) || id.endsWith("--")) throw new Error("Identifiant de carte invalide.");
    return { id, fr, en, session, category: field(raw.category, 80, "Catégorie"),
      emoji: field(raw.emoji, 24, "Repère visuel"), image, example: field(raw.example, 480, "Exemple"),
      exampleEn: field(raw.exampleEn, 480, "Traduction de l’exemple") };
  }
  const normalizeReview = value => {
    if (!value || !Number.isInteger(value.stage) || value.stage < 0 || value.stage > intervals.length ||
        !Number.isSafeInteger(value.dueAt) || value.dueAt < 0) throw new Error("Date ou niveau de révision invalide.");
    return { stage: value.stage, dueAt: value.dueAt };
  };
  const blank = () => ({ entries: {}, reviews: {} });
  let account = "";
  const storageKey = uid => uid ? key + "/" + uid : key;
  function load(uid) {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey(uid)));
      return parsed?.entries && parsed?.reviews ? parsed : blank();
    } catch { return blank(); }
  }
  let state = load(account);
  const seed = Object.fromEntries(VOCAB_SEED.map(raw => {
    const entry = normalize(raw);
    return [entry.id, entry];
  }));
  function notify(source) {
    window.dispatchEvent(new CustomEvent("vocabchange", { detail: source }));
  }
  function replace(next, source) {
    const cached = load(account);
    const combined = {
      entries: merge(cached.entries, next.entries, true),
      reviews: merge(cached.reviews, next.reviews, true)
    };
    localStorage.setItem(storageKey(account), JSON.stringify(combined));
    state = combined;
    notify(source);
  }
  function records() {
    return Object.values({ ...seed, ...Object.fromEntries(Object.entries(state.entries).map(([id, item]) => [id, item.value])) });
  }
  function merge(left, right, preferIncomingOnTie = false) {
    const next = { ...left };
    for (const [id, record] of Object.entries(right)) {
      const previousTime = next[id]?.updatedAt ?? -1;
      if (record.updatedAt > previousTime || (preferIncomingOnTie && record.updatedAt === previousTime)) next[id] = record;
    }
    return next;
  }
  const currentEntry = id => state.entries[id]?.value ?? (Object.hasOwn(seed, id) ? seed[id] : undefined);
  const stamp = previous => Math.max(Date.now(), (previous?.updatedAt ?? 0) + 1);
  function put(entries, reviews = {}) {
    const next = { entries: { ...state.entries }, reviews: { ...state.reviews } };
    let changed = 0;
    for (const entry of entries) {
      if (JSON.stringify(currentEntry(entry.id)) === JSON.stringify(entry)) continue;
      next.entries[entry.id] = { updatedAt: stamp(next.entries[entry.id]), value: entry };
      changed++;
    }
    let restored = 0;
    for (const [id, review] of Object.entries(reviews)) {
      if (Object.hasOwn(next.reviews, id)) continue;
      next.reviews[id] = { updatedAt: stamp(), value: review };
      restored++;
    }
    if (changed || restored) replace(next, "local");
    return { changed, restored };
  }
  function importData(input, write = false) {
    let data;
    try { data = JSON.parse(input); } catch { throw new Error("Le fichier doit contenir du JSON valide."); }
    const rows = Array.isArray(data) ? data : data?.version === 1 ? data.entries : null;
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 5000) {
      throw new Error("Choisis un export version 1 ou une liste JSON de 1 à 5 000 cartes.");
    }
    const seen = new Set();
    const entries = rows.map((row, i) => {
      try {
        const previous = currentEntry(normalize(row).id);
        const entry = normalize({ ...previous, ...row });
        if (seen.has(entry.id)) throw new Error("Identifiant en double : " + entry.id);
        seen.add(entry.id);
        return entry;
      } catch (error) { throw new Error("Carte " + (i + 1) + " : " + error.message); }
    });
    const reviews = Object.fromEntries(Object.entries(data.reviews ?? {}).map(([id, value]) => {
      if (!seen.has(id)) throw new Error("Révision sans carte : " + id);
      return [id, normalizeReview(value)];
    }));
    const additions = entries.filter(entry => !currentEntry(entry.id)).length;
    const updates = entries.filter(entry => currentEntry(entry.id) && JSON.stringify(currentEntry(entry.id)) !== JSON.stringify(entry)).length;
    return { additions, updates, unchanged: entries.length - additions - updates, ...(write ? put(entries, reviews) : {}) };
  }
  function rate(id, known, now = Date.now()) {
    const previous = state.reviews[id];
    if (known && previous?.value.stage && previous.value.dueAt > now) return;
    const stage = known ? Math.min((previous?.value.stage ?? 0) + 1, intervals.length) : 0;
    const dueAt = now + (known ? intervals[stage - 1] * day : 10 * 60_000);
    replace({ ...state, reviews: { ...state.reviews, [id]: { updatedAt: stamp(previous), value: { stage, dueAt } } } }, "local");
  }
  function connect(uid) {
    if (account === (uid || "")) return;
    const guest = account ? blank() : state;
    const nextAccount = uid || "";
    const cached = load(nextAccount);
    const next = { entries: merge(cached.entries, guest.entries), reviews: merge(cached.reviews, guest.reviews) };
    if (uid) {
      localStorage.setItem(storageKey(nextAccount), JSON.stringify(next));
      localStorage.removeItem(storageKey(""));
    }
    account = nextAccount;
    state = next;
    notify("account");
  }
  function applyRemote(remote) {
    const validated = blank();
    for (const kind of ["entries", "reviews"]) {
      for (const [id, record] of Object.entries(remote[kind])) {
        if (!validId(id) || !Number.isSafeInteger(record?.updatedAt) || record.updatedAt < 0) continue;
        try {
          const value = kind === "entries" ? normalize({ ...record.value, id }) : normalizeReview(record.value);
          validated[kind][id] = { ...record, value };
        } catch { /* Ignore malformed remote records. */ }
      }
    }
    const next = {
      entries: merge(state.entries, validated.entries, true),
      reviews: merge(state.reviews, validated.reviews, true)
    };
    if (JSON.stringify(next) !== JSON.stringify(state)) replace(next, "remote");
    return validated;
  }
  window.addEventListener("storage", event => {
    if (event.key !== storageKey(account)) return;
    state = load(account);
    notify("browser");
  });
  return { fold, sessionKey, records, get: currentEntry, normalize, put, importData, rate, connect, applyRemote,
    review: id => state.reviews[id]?.value, syncRecords: () => state,
    backup: () => ({ version: 1, entries: records(), reviews: Object.fromEntries(
      Object.entries(state.reviews).filter(([id]) => currentEntry(id)).map(([id, item]) => [id, item.value])) }) };
})();
