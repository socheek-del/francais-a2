// Vérifie js/present.js : node tools/check-present.js [--forms]
// Contrôle que chaque verbe de l'application a toutes ses personnes et que les réponses concordent avec les autres chapitres.
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = ["grammar", "verbs", "book", "sets", "basics", "present"].map(f => fs.readFileSync(path.join(__dirname, "../js", f + ".js"), "utf8")).join("\n");
const A = vm.runInNewContext(src + "\n;({ TOPICS, BOOK, EXTRA_SETS, IRREG, REG, PRO, ETRE14, ETRE_DERIV, REG_EXTRA, PRESENT, PRESENT_TOPICS, presentForms })", { console });
const errors = [], bad = m => errors.push(m);

// 1. verbes × personnes réellement posés
const seen = {};
const own = A.PRESENT_TOPICS.flatMap(t => t.sets.filter(s => s.id !== "mix").flatMap(s => s.items));
const PERSON = { "j'": 0, je: 0, tu: 1, il: 2, elle: 2, on: 2, nous: 3, vous: 4, ils: 5, elles: 5 };
for (const it of own) {
  const m = it.q.match(/^(J'|\S+) ?.*?\(([^)]+)\)/);
  const p = PERSON[m[1].toLowerCase()];
  (seen[m[2]] = seen[m[2]] || new Set()).add(p === undefined ? 2 : p);
}
// Verbes sans toutes les personnes, avec la raison.
const PARTIAL = new Set(["falloir", "pleuvoir", "neiger", "geler", "s'agir", "luire", "suffire", "se parler", "se téléphoner", "se dire"]);
for (const [v, ps] of Object.entries(seen)) if (!PARTIAL.has(v) && ps.size !== 6) bad(`${v} : ${ps.size} personnes sur 6`);

// 2. tous les verbes employés ailleurs dans l'application
const used = new Set([...A.IRREG, ...A.REG, ...A.PRO, ...A.REG_EXTRA].map(r => r[0]).concat(A.ETRE14, A.ETRE_DERIV));
const others = A.TOPICS.filter(t => !A.PRESENT_TOPICS.includes(t));
const items = others.flatMap(t => (t.items || []).concat(...(A.EXTRA_SETS[t.id] || []).map(s => s.items)));
for (const it of items) for (const m of it.q.matchAll(/\(((?:se |s'|s'en )?[a-zà-ÿœ]+(?:er|ir|re))\)/g)) used.add(m[1]);
// Mots anglais entre parenthèses dans les questions, et verbes présents sous une autre forme.
const ENGLISH = new Set(["her", "under", "more", "somewhere", "nowhere", "either", "never", "anywhere"]);
const ALIAS = { "asseoir": "s'asseoir", "se mettre à": "se mettre", "se rendre compte": "se rendre" };
const missing = [...used].filter(v => !ENGLISH.has(v) && !seen[ALIAS[v] || v]);
if (missing.length) bad("Verbes absents : " + missing.join(", "));

// 3. concordance avec les questions au présent déjà écrites
let compared = 0;
for (const id of ["f8", "f9"]) for (const it of others.find(t => t.id === id).items.concat(...(A.EXTRA_SETS[id] || []).map(s => s.items))) {
  const m = it.t === "fill" && it.q.match(/(J'|\S+) ___ \(([^)]+)\)|^(J')___ \(([^)]+)\)/);
  if (!m) continue;
  const p = PERSON[(m[1] || m[3]).toLowerCase()], v = m[2] || m[4];
  if (p === undefined) continue;
  compared++;
  const f = A.presentForms(v)[p];
  if (!it.a.every(a => f.includes(a))) bad(`${v} : ${it.a} ≠ ${f}`);
}

// 4. séries
for (const t of A.PRESENT_TOPICS) for (const s of t.sets) {
  const qs = s.items.map(i => i.q);
  if (new Set(qs).size !== qs.length) bad(`${t.id}/${s.id} : question en double`);
  for (const i of s.items) if (!i.a.length || i.a.some(a => !a || /undefined/.test(a)) || !i.en || !i.x) bad(`${t.id}/${s.id} : ${i.q}`);
}
if (process.argv.includes("--forms")) for (const v of Object.keys(seen).sort()) console.log(v + " : " + A.presentForms(v).map(f => f.join("/") || "-").join(", "));
const total = A.TOPICS.reduce((n, t) => n + (t.items || []).length + (A.EXTRA_SETS[t.id] || []).reduce((k, s) => k + s.items.length, 0), 0);
console.log(`${Object.keys(seen).length} verbes, ${A.PRESENT_TOPICS.flatMap(t => t.sets).reduce((n, s) => n + s.items.length, 0)} questions, ${compared} comparées aux chapitres F8 et F9 ; ${total} exercices en tout, ${A.TOPICS.length} chapitres.`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1) }
