# Grammaire A1–A2

French grammar practice for levels A1 and A2: a rulebook for every topic and 2,736 exercises, with progress saved in the browser (`localStorage`) and, after Google sign-in, in Firebase so it follows you across devices.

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
| `js/present.js` | Present tense drills (chapters F8a–F8c): about 250 verbs, each in every person, generated from verb lists |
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

### Present tense drills

`js/present.js` builds the questions of chapters F8a, F8b and F8c. Each row in `PRESENT` is a verb, the rest of the sentence and its English meaning; `conjugate()` produces the forms. Impersonal verbs (*il faut, il pleut*) only have the persons that exist, and reciprocal verbs (*se parler*) only the plural.

Progress is stored by position, so add new verbs only at the end of a list. Then run the check, which fails if a verb used elsewhere in the app is missing, if a person is missing, or if a form disagrees with chapters F8 and F9:

```bash
node tools/check-present.js
```

Add `--forms` to print every conjugation.

## Vocabulary

The **Vocabulaire** tab turns the lexicon into flashcards. A session puts due reviews first and mixes in new words (10–50 per session, your choice). You recall the answer, flip the card, then grade it: À revoir / Difficile / Bien / Facile (keys 1–4, Space to flip, A to hear the word).

- New and forgotten words go through same-session steps (1 min, 10 min) until you recall them.
- After that, FSRS-5 (Anki's scheduler, default parameters) spaces reviews for 90 % recall: about 4 days, then 2 weeks, 6 weeks…
- A word counts as **memorised** once its stability reaches 7 days, i.e. you recalled it after a real gap. Easy on a word you already know schedules it 2 weeks out, so known words leave the queue fast.
- *Tout mélanger* interleaves all themes; a theme on its own keeps the lexicon order.

Card state lives in `progress.v.c` (keyed by a hash of the French word) and syncs like the rest of the progress.

## Carnet de mots
Open **Carnet de mots** to choose a session, study cards that are due or unreviewed, or browse the searchable **Glossaire**. Flip a study card before rating it. Swipe left to mark it **À revoir** or right for **Je connais**. The rating buttons and arrow keys work too.

Known cards advance through review intervals of 1, 3, 7, 14, 30, 60 and 120 days. A missed card returns once later in the current round when another card remains and is due again after 10 minutes if still missed. Practicing a known card before its due date preserves its scheduled review unless it is missed.

Use **Ajouter** or **Modifier** for individual cards. **Importer / Exporter** accepts a file or pasted JSON, previews the changes, and exports the glossary with review dates. This example adds a card to the food session:

```json
[
  {
    "session": "1",
    "category": "Les fruits",
    "fr": "une mangue",
    "en": "a mango",
    "emoji": "🥭",
    "example": "Je mange une mangue.",
    "exampleEn": "I’m eating a mango."
  }
]
```

Only `session`, `fr` and `en` are required. Use session numbers `1`–`5` for the built-in decks or give a new session a name. Include an HTTPS `image` URL to display a picture. Built-in cards use bundled illustrations or emoji cues. Keep the exported `id` when changing a card's spelling or session in a file, so the import updates the same card and preserves its history. Imports add or update records and restore review dates only for cards without local review history. For changes shared by everyone, edit the fixtures in `js/vocab-seed.js`.

The initial glossary was transcribed from the shared French A1 study conversation and its accessible card records. The food, dining and shopping sessions have 48, 40 and 40 cards. The recovered clothing and city lists have 77 and 93 cards. Previous ChatGPT flashcard ratings are separate from this app.

## Sync

Progress lives in `localStorage` first. When you sign in, the app merges local progress with your account (`users/{uid}` in Firestore, field `progress`) and keeps them in sync; changes from another device replace local progress. The Firebase web config in `js/sync.js` is public by design; the Firestore rules protect the data.

Carnet de mots uses browser storage and syncs per-card records under `users/{uid}/vocabulary` when signed in. The existing Firestore rules cover that collection.

Deploy rule changes with:

```bash
firebase deploy --only firestore:rules
```

### Sign-in helper files

`__/auth/*` are Firebase's sign-in helper pages, copied from `https://grammaire-a1-a2.firebaseapp.com/__/auth/` (`handler` and `iframe` saved as `.html` so GitHub Pages serves them as pages). `__/firebase/init.json` holds the web config they read. With `authDomain: "fr.beanroti.com"`, sign-in never leaves the site, so browsers that block third-party storage (Safari, mobile) don't fail with "missing initial state". The Google OAuth client lists `https://fr.beanroti.com/__/auth/handler` as a redirect URI. Refresh the copies if the Firebase JS SDK gets a major upgrade.

## Écoute

The **Écoute** tab plays the audio of two books, grouped by lesson: the 88 CD tracks of *Vocabulaire essentiel du français A1/A2* and the 152 dialogues of *Communication progressive du français, niveau intermédiaire* (A2–B1). The switch above the lesson list changes book; favourites cover both. In the first book, each track opens with its announcement (« Leçon 3, page 23. Observez. »), which sets the lesson, page and label. The transcript scrolls with the audio and highlights each word as it is spoken. Tap a line to replay it. Turn the transcript off with **Sous-titres** (or `C`) to listen first and read afterwards. Turn on **EN** (or `E`) to show an English translation under each line; it is off by default. Keys: Space plays and pauses, ← and → move 5 seconds. A track counts as finished when playback reaches 90 % of its length. A sentence played alone, in the exercise or the favourites, never marks its track as finished.

**S'exercer** hides random words in each sentence and asks you to type them. Facile hides 20 % of the words, Moyen 40 %, Difficile 60 % and Natif 100 %, with at least one word per sentence. A single word, with or without its article (« Le collège »), is always hidden completely, so tracks made only of single words have no level. Item letters and numbers (« A. », « 3. ») stay visible and are never checked. Case, apostrophes and hyphens don't count; a missing accent is accepted and pointed out. Each track keeps its best score per level, shown as four bars on the track; a level is mastered from 80 %. An unfinished exercise is lost on reload.

The star beside a sentence adds it to **Phrases favorites**, at the top of the lesson list (`#ecoute-favoris`). Search there covers the French, the English, the lesson and the track, without accents.

The app saves finished tracks, scores, favourites, speed, level and display settings in this browser (`listen.v1`). After sign-in, two documents sync to the account:

- `users/{uid}/listen/progress`: `done: { "<track>": 1 }` and `best: { "<track>": { "<level 0-3>": <percent> } }`. The highest score wins.
- `users/{uid}/listen/favourites`: `favs: { "<track>-<line>": { on, at, t, en, s, e } }`. The latest change wins; a removed favourite stays with `on: 0` so other devices remove it too.

Favourites point to a line number, so a transcript rebuild that adds or removes lines shifts them. Speed, level, subtitles and translation stay per device.

Audio and transcripts are in the Cloudflare R2 bucket `francais-a2-audio`, served from `https://audio-fr.beanroti.com` (`audio/NN.mp3`, `transcripts/NN.json`), and the app fetches a track only when it is opened. No audio or transcript is in this repository. The bucket's CORS rule allows `fr.beanroti.com` and `localhost:8765`. `js/listen-data.js` and `js/listen-communication.js` hold the lesson index. Track and lesson ids are shared by progress, favourites and links, so they are unique across books: the second book uses tracks 101–252 and lessons 101–143, and shows its own numbers (`no`).

To rebuild the transcripts of the first book, use the scripts in `tools/listen`. They need `mlx-whisper`, `pypdf` and `ffmpeg`, and the `LISTEN_SRC` variable must point to the folder of `NN Piste NN.mp3` files.

1. `transcribe.py` transcribes every track with Whisper large-v3-turbo and word timestamps.
2. `clip.py` transcribes again, from the end of the announcement, the tracks where Whisper skipped the first 30 seconds.
3. `build.py` splits the tracks into lines, applies `fixes.json` and writes `out/`.
4. `align.py` compares each transcript with the book's own transcriptions.

`fixes.json` holds the corrections checked against the book.

The second book has its own scripts in `tools/listen/communication`, with `LISTEN_SRC` pointing to the folder of `pNNN_chNN_dialNN.mp3` files:

1. `transcribe.py` transcribes every track; `--second` redoes the ones where Whisper skipped a passage.
2. `ocr.swift` reads the scanned book on macOS: `swift ocr.swift BOOK.pdf ocr` (create `ocr/` first).
3. `build.py` takes the words from the book and the times from the voice, applies `fixes.json`, adds `en.json` and writes `out/` and `js/listen-communication.js`. `--report` lists every place where book and voice differ.
4. `upload.sh` sends `out/` to R2.

`en.json` holds the English translations, one per line of each track. `build.py` adds them to the transcripts and stops if the number of lines no longer matches. To change translations without a rebuild, run `python3 english.py <transcripts folder> <output folder>`, upload the result to R2 and raise `v` in `js/listen-data.js` (the transcripts are cached by version).
