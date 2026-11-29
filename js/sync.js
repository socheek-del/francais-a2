// Synchronisation de la progression avec Firebase (Google + Firestore).
// Sans connexion, l'app marche comme avant avec localStorage seulement.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";

// La config web Firebase n'est pas secrète : les règles Firestore protègent les données.
const app = initializeApp({
  apiKey: "AIzaSyBjSKM2qKQxgmzXusZNNhTGqIMe-Fu3sLM",
  authDomain: "grammaire-a1-a2.firebaseapp.com",
  projectId: "grammaire-a1-a2",
  storageBucket: "grammaire-a1-a2.firebasestorage.app",
  messagingSenderId: "250418801314",
  appId: "1:250418801314:web:62fb4d1621ec652e8205fb"
});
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
let user = null, ref = null, unsub = null, timer = null;

function show(state) {
  btn.hidden = false;
  btn.dataset.state = state;
  if (!user) {
    btn.innerHTML = `<span class="g" aria-hidden="true">G</span><span>Se connecter</span>`;
    btn.title = "Connecte-toi avec Google pour garder ta progression sur tous tes appareils.";
    note.textContent = "Ta progression reste dans ce navigateur. Connecte-toi pour la sauvegarder.";
    return;
  }
  const label = { saving: "Enregistrement…", saved: "Synchronisé", offline: "Hors ligne", error: "Erreur de synchro" }[state] || "Synchronisé";
  const pic = user.photoURL ? `<img src="${user.photoURL}" alt="" referrerpolicy="no-referrer">` : `<span class="g" aria-hidden="true">${(user.displayName || "?")[0]}</span>`;
  btn.innerHTML = `${pic}<span>${label}</span>`;
  btn.title = `Connecté : ${user.email}. Clique pour te déconnecter.`;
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
  return out;
}

const clean = v => JSON.parse(JSON.stringify(v));

async function push() {
  if (!ref) return;
  show(navigator.onLine ? "saving" : "offline");
  try {
    await setDoc(ref, { progress: clean(window.progress.get()), device: DEVICE, updatedAt: serverTimestamp() });
    show(navigator.onLine ? "saved" : "offline");
  } catch (e) { console.error(e); show("error") }
}
window.onProgressSave = () => { if (!ref) return; clearTimeout(timer); timer = setTimeout(push, 800) };

onAuthStateChanged(auth, async u => {
  user = u;
  if (unsub) { unsub(); unsub = null }
  ref = u ? doc(db, "users", u.uid) : null;
  if (!u) return show();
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
    window.progress.replace({ ...cur, t: d.progress.t || {} });
    show("saved");
  });
});

btn.onclick = async () => {
  if (user) {
    if (confirm(`Te déconnecter (${user.email}) ? Ta progression reste dans ce navigateur et dans ton compte.`)) await signOut(auth);
    return;
  }
  const provider = new GoogleAuthProvider();
  try { await signInWithPopup(auth, provider) }
  catch (e) {
    if (e.code === "auth/popup-blocked") return signInWithRedirect(auth, provider);
    if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") { console.error(e); alert("Connexion impossible : " + e.code) }
  }
};
window.addEventListener("online", () => user && push());
window.addEventListener("offline", () => user && show("offline"));
