# Grammaire A1–A2

French grammar practice for levels A1 and A2: a rulebook for every topic and 1,158 exercises, with progress saved in the browser (`localStorage`) and, after Google sign-in, in Firebase so it follows you across devices.

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8765
```

## Files

| File | Contents |
|---|---|
| `index.html` | Layout and styles |
| `js/grammar.js` | Chapters, short rule recaps and the core exercises |
| `js/verbs.js` | Irregular, regular and pronominal verbs with example sentences |
| `js/book.js` | The full rulebook, one page per chapter |
| `js/basics.js` | A1–A2 fundamentals (23 chapters: present tense, articles, pronouns, futur, impératif, conditionnel, subjonctif, questions…) |
| `js/sets.js` | Extra exercise sets (passé composé, imparfait, y/en, negation in 6 sets, passive voice in 6 sets, relatives, possessives, demonstratives) |
| `js/app.js` | The app: exercises, rulebook, search, progress |
| `js/vocab-data.js` | Vocabulary: 566 words in 29 themes (27 from the textbook's multilingual lexicon, 2 A1 supplements) |
| `js/vocab.js` | Vocabulary flashcards: spaced repetition (FSRS-5, 90 % retention), learning steps, mixed mode, text-to-speech |
| `js/sync.js` | Google sign-in and progress sync with Firestore (Firebase project `grammaire-a1-a2`) |
| `firestore.rules` | Each user can read and write only `users/{uid}` and below |

## Exercise types

- `mc`: multiple choice
- `fill`: fill in the blank (`___`)
- `tr`: write the whole sentence (transform)
- `ord`: put the words in order
- `match`: match pairs

In the rulebook (`js/book.js`, `js/basics.js`, rule recaps in `js/grammar.js`), square brackets mark the part of a word that follows the pattern, usually the ending: `parl[ons]`, `finir[ai]`, `mien[ne]`. It is shown highlighted and ignored by search.

To add exercises to a chapter, add a set to `EXTRA_SETS` in `js/sets.js`, keyed by the chapter id.

## Vocabulary

The **Vocabulaire** tab turns the lexicon into flashcards. A session puts due reviews first and mixes in new words (10–50 per session, your choice). You recall the answer, flip the card, then grade it: À revoir / Difficile / Bien / Facile (keys 1–4, Space to flip, A to hear the word).

- New and forgotten words go through same-session steps (1 min, 10 min) until you recall them.
- After that, FSRS-5 (Anki's scheduler, default parameters) spaces reviews for 90 % recall: about 4 days, then 2 weeks, 6 weeks…
- A word counts as **memorised** once its stability reaches 7 days, i.e. you recalled it after a real gap. Easy on a word you already know schedules it 2 weeks out, so known words leave the queue fast.
- *Tout mélanger* interleaves all themes; a theme on its own keeps the lexicon order.

Card state lives in `progress.v.c` (keyed by a hash of the French word) and syncs like the rest of the progress.

## Sync

Progress lives in `localStorage` first. When you sign in, the app merges local progress with your account (`users/{uid}` in Firestore, field `progress`) and keeps them in sync; changes from another device replace local progress. The Firebase web config in `js/sync.js` is public by design; the Firestore rules protect the data.

Deploy rule changes with:

```bash
firebase deploy --only firestore:rules
```

### Sign-in helper files

`__/auth/*` are Firebase's sign-in helper pages, copied from `https://grammaire-a1-a2.firebaseapp.com/__/auth/` (`handler` and `iframe` saved as `.html` so GitHub Pages serves them as pages). `__/firebase/init.json` holds the web config they read. With `authDomain: "fr.beanroti.com"`, sign-in never leaves the site, so browsers that block third-party storage (Safari, mobile) don't fail with "missing initial state". The Google OAuth client lists `https://fr.beanroti.com/__/auth/handler` as a redirect URI. Refresh the copies if the Firebase JS SDK gets a major upgrade.
