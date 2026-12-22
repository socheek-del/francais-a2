// Synchronisation de la progression avec Firebase (Google + Firestore).
// Sans connexion, l'app marche comme avant avec localStorage seulement.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import { getAnalytics, logEvent, setUserId, isSupported } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-analytics.js";
import { initializeFirestore, persistentLocalCache, collection, doc, getDoc, setDoc, onSnapshot, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";

// La config web Firebase n'est pas secrète : les règles Firestore protègent les données.
const app = initializeApp({
  apiKey: "AIzaSyBjSKM2qKQxgmzXusZNNhTGqIMe-Fu3sLM",
  authDomain: "fr.beanroti.com", // helpers in __/auth : same-origin sign-in (Safari, mobile)
  projectId: "grammaire-a1-a2",
  storageBucket: "grammaire-a1-a2.firebasestorage.app",
  messagingSenderId: "250418801314",
  appId: "1:250418801314:web:62fb4d1621ec652e8205fb",
  measurementId: "G-Q9WLDZE5HD"
});

// Analytics : pages vues, séries commencées et terminées, erreurs JavaScript (app_error).
let analytics = null;
isSupported().then(ok => {
  if (!ok) return;
  analytics = getAnalytics(app);
  window.analyticsEvent = (name, params) => logEvent(analytics, name, params);
  (window.analyticsQueue || []).splice(0).forEach(([n, p]) => logEvent(analytics, n, p));
}).catch(() => {});
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache() });

const DEVICE = (() => {
  try {
    let id = localStorage.getItem("francais-a2-device");
    if (!id) { id = Math.random().toString(36).slice(2); localStorage.setItem("francais-a2-device", id) }
    return id;
  } catch { return Math.random().toString(36).slice(2) }
})();

const btn = document.getElementById("account");
const note = document.getElementById("syncNote");
const menu = document.getElementById("acctMenu");
let user = null, ref = null, unsub = null, timer = null, lastSync = null;

function show(state) {
  btn.hidden = false;
  btn.dataset.state = state;
  if (!user) {
    btn.innerHTML = `<span class="g" aria-hidden="true"><svg viewBox="0 0 24 24" width="62%" height="62%"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21a8 8 0 0 1 16 0z" fill="currentColor"/></svg></span><span>Se connecter</span>`;
    btn.title = "Connecte-toi avec Google pour garder ta progression sur tous tes appareils.";
    note.textContent = "Ta progression reste dans ce navigateur. Connecte-toi pour la sauvegarder.";
    return;
  }
  const label = { saving: "Enregistrement…", saved: "Synchronisé", offline: "Hors ligne", error: "Erreur de synchro" }[state] || "Synchronisé";
  const pic = user.photoURL ? `<img src="${user.photoURL}" alt="" referrerpolicy="no-referrer">` : `<span class="g" aria-hidden="true">${(user.displayName || "?")[0]}</span>`;
  btn.innerHTML = `${pic}<span>${label}</span>`;
  btn.title = `Connecté : ${user.email}`;
  document.getElementById("acctName").textContent = user.displayName || "";
  document.getElementById("acctEmail").textContent = user.email || "";
  document.getElementById("acctStatus").textContent = state === "saved" && lastSync
    ? `${label} à ${lastSync.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : label;
  note.textContent = "Ta progression est sauvegardée dans ton compte.";
}

// Fusion à la connexion : pour chaque série, garde l'historique le plus long et ajoute les réponses manquantes.
function merge(local, remote) {
  const out = { ...remote, ...local, t: {} };
  const tids = new Set([...Object.keys(local.t || {}), ...Object.keys(remote.t || {})]);
  for (const tid of tids) {
    const a = (local.t || {})[tid] || {}, b = (remote.t || {})[tid] || {};
    out.t[tid] = {};
    for (const sid of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[sid], y = b[sid];
      if (!x || !y) { out.t[tid][sid] = x || y; continue }
      const [hi, lo] = (x.runs || 0) >= (y.runs || 0) ? [x, y] : [y, x];
      out.t[tid][sid] = { r: { ...lo.r, ...hi.r }, best: Math.max(x.best || 0, y.best || 0), runs: Math.max(x.runs || 0, y.runs || 0) };
    }
  }
  // Vocabulaire : pour chaque mot, garder la carte révisée le plus récemment.
  const va = (local.v || {}).c || {}, vb = (remote.v || {}).c || {};
  out.v = { ...(remote.v || {}), ...(local.v || {}), c: { ...vb } };
  for (const [id, c] of Object.entries(va)) if (!vb[id] || (c.l || 0) >= (vb[id].l || 0)) out.v.c[id] = c;
  return out;
}

const clean = v => JSON.parse(JSON.stringify(v));

async function push() {
  if (!ref) return;
  show(navigator.onLine ? "saving" : "offline");
  try {
    await setDoc(ref, { progress: clean(window.progress.get()), device: DEVICE, updatedAt: serverTimestamp() });
    lastSync = new Date();
    show(navigator.onLine ? "saved" : "offline");
  } catch (e) { console.error(e); show("error"); window.analyticsEvent && window.analyticsEvent("app_error", { message: String(e.code || e.message).slice(0, 100), source: "sync" }) }
}
window.onProgressSave = () => { if (!ref) return; clearTimeout(timer); timer = setTimeout(push, 800) };

onAuthStateChanged(auth, async u => {
  user = u;
  if (unsub) { unsub(); unsub = null }
  ref = u ? doc(db, "users", u.uid) : null;
  if (analytics) setUserId(analytics, u ? u.uid : null);
  if (!u) { closeMenu(); return show() }
  show("saving");
  try {
    const snap = await getDoc(ref);
    const remote = snap.exists() ? snap.data().progress || {} : {};
    window.progress.replace(merge(window.progress.get(), remote));
    await push();
  } catch (e) { console.error(e); show("error") }
  // Changements venant d'un autre appareil : la version du compte remplace la progression locale.
  unsub = onSnapshot(ref, s => {
    if (s.metadata.hasPendingWrites || !s.exists()) return;
    const d = s.data();
    if (d.device === DEVICE || !d.progress) return;
    const cur = window.progress.get();
    window.progress.replace({ ...cur, t: d.progress.t || {}, v: d.progress.v || cur.v });
    lastSync = new Date();
    show("saved");
  });
});

function closeMenu() { menu.hidden = true; btn.setAttribute("aria-expanded", "false") }
function openMenu() { menu.hidden = false; btn.setAttribute("aria-expanded", "true"); document.getElementById("acctSync").focus() }
document.addEventListener("click", e => { if (!menu.hidden && !e.target.closest(".acct")) closeMenu() });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !menu.hidden) { closeMenu(); btn.focus() } });
document.getElementById("acctSync").onclick = () => { closeMenu(); clearTimeout(timer); push() };
document.getElementById("acctOut").onclick = async () => { closeMenu(); await signOut(auth) };

btn.onclick = async () => {
  if (user) return menu.hidden ? openMenu() : closeMenu();
  const provider = new GoogleAuthProvider();
  try { await signInWithPopup(auth, provider); window.analyticsEvent && window.analyticsEvent("login", { method: "google" }) }
  catch (e) {
    if (e.code === "auth/popup-blocked") return signInWithRedirect(auth, provider);
    if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") { console.error(e); alert("Connexion impossible : " + e.code) }
  }
};
window.addEventListener("online", () => user && push());
window.addEventListener("offline", () => user && show("offline"));

// Vocabulary uses per-card records so a glossary import and a review on another
// device can sync independently. Transactions preserve newer edits on retry.
let stopVocabSync = () => {};
onAuthStateChanged(auth, account => {
  stopVocabSync();
  try { VocabStore.connect(account?.uid); }
  catch (error) {
    console.error(error);
    window.dispatchEvent(new CustomEvent("vocabsync", { detail: "error" }));
    return;
  }
  if (!account) {
    window.dispatchEvent(new CustomEvent("vocabsync", { detail: "local" }));
    return;
  }

  const ref = collection(db, "users", account.uid, "vocabulary");
  let active = true, remote = null, syncing = false, timer;
  const status = value => window.dispatchEvent(new CustomEvent("vocabsync", { detail: value }));
  const recordKey = (kind, id) => kind + "_" + id;

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(flush, 200);
  }

  async function flush() {
    if (!active || !remote || syncing) return;
    if (!navigator.onLine) return status("offline");
    const pending = [];
    for (const [kind, records] of Object.entries(VocabStore.syncRecords())) {
      for (const [id, record] of Object.entries(records)) {
        if (record.updatedAt > (remote[kind][id]?.updatedAt ?? -1)) pending.push({ kind, id, record });
      }
    }
    if (!pending.length) return status("saved");
    syncing = true;
    status("saving");
    try {
      for (let offset = 0; active && offset < pending.length; offset += 100) {
        const batch = pending.slice(offset, offset + 100);
        const docs = batch.map(({ kind, id }) => doc(ref, recordKey(kind, id)));
        const saved = await runTransaction(db, async transaction => {
          const snapshots = await Promise.all(docs.map(item => transaction.get(item)));
          return snapshots.map((snapshot, i) => {
            const data = batch[i];
            const stored = snapshot.data()?.record;
            if (Number.isSafeInteger(stored?.updatedAt) && stored.updatedAt >= data.record.updatedAt) return stored;
            transaction.set(docs[i], data);
            return data.record;
          });
        });
        if (!active) return;
        const result = { entries: {}, reviews: {} };
        batch.forEach(({ kind, id }, i) => { result[kind][id] = saved[i]; });
        const accepted = VocabStore.applyRemote(result);
        for (const [kind, records] of Object.entries(accepted)) {
          for (const [id, record] of Object.entries(records)) {
            if (record.updatedAt > (remote[kind][id]?.updatedAt ?? -1)) remote[kind][id] = record;
          }
        }
      }
      if (active) schedule();
    } catch (error) {
      if (active) { console.error(error); status(navigator.onLine ? "error" : "offline"); }
    } finally { syncing = false; }
  }

  const changed = event => { if (event.detail === "local" || event.detail === "browser") schedule(); };
  const offline = () => status("offline");
  status(navigator.onLine ? "saving" : "offline");
  const unsubscribe = onSnapshot(ref, { includeMetadataChanges: true }, snapshot => {
    if (!active) return;
    const next = { entries: Object.create(null), reviews: Object.create(null) };
    for (const snapshotDoc of snapshot.docs) {
      const { kind, id, record } = snapshotDoc.data();
      if ((kind === "entries" || kind === "reviews") && snapshotDoc.id === recordKey(kind, id)) {
        next[kind][id] = record;
      }
    }
    try {
      const accepted = VocabStore.applyRemote(next);
      if (!snapshot.metadata.fromCache) { remote = accepted; schedule(); }
    } catch (error) { console.error(error); status("error"); }
  }, error => { console.error(error); status("error"); });
  window.addEventListener("vocabchange", changed);
  window.addEventListener("online", schedule);
  window.addEventListener("offline", offline);
  stopVocabSync = () => {
    active = false;
    unsubscribe();
    clearTimeout(timer);
    window.removeEventListener("vocabchange", changed);
    window.removeEventListener("online", schedule);
    window.removeEventListener("offline", offline);
  };
});

// Écoute: users/{uid}/listen/progress holds listened tracks and best practice scores, listen/favourites the starred
// sentences. Writes use merge, so two devices never erase each other's keys. Listen.merge keeps the best score and the
// latest favourite change, and returns what the account still lacks.
let stopListenSync = () => {};
onAuthStateChanged(auth, account => {
  stopListenSync();
  stopListenSync = () => {};
  window.onListenChange = null;
  if (!account || !window.Listen) return;
  const refs = { progress: doc(db, "users", account.uid, "listen", "progress"), favourites: doc(db, "users", account.uid, "listen", "favourites") };
  const failed = e => { console.error(e); window.analyticsEvent && window.analyticsEvent("app_error", { message: String(e.code || e.message).slice(0, 100), source: "listen-sync" }) };
  const write = (name, data) => setDoc(refs[name], { ...data, updatedAt: serverTimestamp() }, { merge: true }).catch(failed);
  window.onListenChange = part => write(part.favs ? "favourites" : "progress", part);
  const watch = (name, keys) => onSnapshot(refs[name], { includeMetadataChanges: true }, s => {
    const lacks = Listen.merge(s.data()), data = {};
    if (!lacks || s.metadata.fromCache || s.metadata.hasPendingWrites) return; // compare with the server's copy only
    for (const k of keys) if (lacks[k]) data[k] = lacks[k];
    if (Object.keys(data).length) write(name, data);
  }, failed);
  const stops = [watch("progress", ["done", "best"]), watch("favourites", ["favs"])];
  stopListenSync = () => stops.forEach(f => f());
});
