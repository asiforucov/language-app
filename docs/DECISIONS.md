# NarEnglish: decisions log

Append-only. One entry per non-obvious decision made without asking the learner.

Format:

## YYYY-MM-DD · Short title
- **Context:** what needed deciding
- **Decision:** what was chosen
- **Why:** reasons (link spec sections)
- **Consequences:** what this affects / how to revert

---

## (pre-build) · Decisions taken during specification
- **Atmosphere:** the learner did not choose; spec chose the "Bakıdan dünyaya" journey with
  passport stamps and a carpet/pomegranate palette (07 §1). Revisit if the learner asks.
- **Content source:** fully local (learner choice "b"); no runtime AI APIs.
- **No microphone, no mascot, no competition:** learner choices.
- **Accents:** both US and UK for all audio (learner choice).
- **Spelling in content:** US by default; UK spelling in London-based written artefacts;
  answers accept both (10 §3).
- **Error colour:** brick orange "Hələ yox" instead of red, because red (nar) is the brand
  colour and mistakes should feel like "not yet" (07 §2.1).

## 2026-11-30 · Owner writing and code rules apply to the whole project
- **Context:** the owner keeps global rules that the spec does not mention.
- **Decision:** no comments in code, CSS or config (only tool directives); no em dash or en
  dash anywhere; no emoji anywhere (UI, code, JSON, copy, docs).
- **Why:** owner standing rules (applies to every project they own).
- **Consequences:** `npm run lint` runs a local ESLint rule (`local/no-comments`) and
  `scripts/lint/hygiene.ts` (dashes and emoji in src, scripts, tests, content, workflows, logs).
  Golden files that use emoji image values are converted to image ids backed by bundled SVG files
  (the golden README already says emoji are placeholders).

## 2026-11-30 · Toolchain versions (phase 0)
- **Context:** latest majors at install time are newer than the spec assumed.
- **Decision:** pinned with `save-exact`: React 19.3.1, Vite 8.4.0, @vitejs/plugin-react 6.3.0,
  TypeScript **6.0.3**, ESLint **9.39.5**, typescript-eslint 8.74.0, Tailwind 4.3.5,
  Vitest 5.1.2, Playwright 1.65.1, react-router 8.5.3, Dexie 4.4.7, Zod 4.6.7, ts-fsrs 5.4.2
  (latest dist-tag), motion 14.14.0, Recharts 3.11.3, lucide-react 1.84.0, radix-ui 1.8.1.
- **Why:** typescript-eslint declares `typescript <6.1.0`, so TypeScript 7 is not usable with
  type-aware lint yet. eslint-plugin-jsx-a11y declares `eslint ^9` at most, so ESLint 10 is out.
- **Consequences:** revisit both when the plugins widen their peer ranges. ESLint 9 prints a
  deprecation notice on install; it is harmless. TypeScript 6 has `types` empty by default, so
  `tsconfig.json` lists `vite/client` and `node` explicitly, and `baseUrl` is not used.

## 2026-11-30 · Design tokens beyond the spec table
- **Context:** the 07 §2.1 table lacks status tints, on-fill colours and a control border, and a
  few pairs fail contrast as written.
- **Decision:** added `--on-indigo/nar/leaf/brick`, `--on-saffron`, `--*-soft` tints (8 percent mix
  in light, 14 percent in dark), and `--line-strong` for control borders (3:1). `--on-saffron` is
  the same dark ink in both themes because `--ink` in dark mode is 1.4:1 on saffron. `--ink-3` is
  slightly darker in light (#655f7c) and lighter in dark (#9692aa) so it holds 4.5:1 on ivory.
- **Why:** WCAG 1.4.3 and 1.4.11, measured by `npm run check:contrast` (70 pairs, both themes).
- **Consequences:** the gate is part of `verify` and CI. Any new colour token must be added to the
  pair list in `scripts/ui/check-contrast.ts`.

## 2026-11-30 · Fonts
- **Context:** 07 §2.2 asks for a glyph check of every bundled font, including IPA.
- **Decision:** Unbounded (display) must cover the Azerbaijani letters; Noto Sans (text, with its
  Greek subset for the theta) must cover the letters and the IPA set. The check reads the actual
  `@fontsource` imports in `src/styles/fonts.ts`, so it cannot drift from what ships.
- **Why:** the display font never renders IPA. Both fonts pass as measured, so no fallback font
  was needed.
- **Consequences:** fontsource CSS also references legacy `.woff` files; the PWA phase should
  precache only `.woff2`.

## 2026-11-30 · Flash-free theme and size
- **Context:** theme, text size and Calm mode must apply before first paint.
- **Decision:** `public/theme-init.js` (a blocking external script, CSP friendly) reads
  `localStorage["narenglish:ui"]` and sets `data-theme`, `data-size`, `data-calm` on the root.
  The Settings store in phase 1 writes the same key as a mirror of the Dexie settings row.
- **Consequences:** two copies of three UI preferences; the Dexie row stays the source of truth
  for backups, the mirror exists only to avoid a flash.

## 2026-11-30 · Dev and test ports
- **Decision:** dev server for the learner runs on port 5180 (5173 is used by other projects of
  the owner); e2e and screenshots use `vite preview` on 4173.

## 2026-11-30 · Shell structure beyond the route list (phase 1)
- **Context:** 07 §3.2 names five phone tabs ("Kəşf et" and "Mən" are hubs) but 08 §8 has no hub routes.
- **Decision:** added `/explore` and `/me` as real hub pages (list rows with a description, not a grid
  of identical cards). Rail items and tabs share one config in `src/app/nav.ts`; active state comes
  from path prefixes, so `/unit/...` keeps the journey item active.
- **Consequences:** every later route must be added to `nav.ts` prefixes if it belongs to a section.

## 2026-11-30 · Dev tools exist only in the e2e build
- **Context:** the `/dev/ui` gallery, `/dev/focus` and `?fixture=demo` must never ship (07 §13).
- **Decision:** `npm run build:e2e` (`vite build --mode e2e`, `.env.e2e` sets `VITE_DEV_TOOLS=1`)
  includes them; the production build drops them. `npm run check:bundle` fails if a chunk named
  fixtures, gallery or focus-demo appears in `dist/assets`, and enforces the 200 KB gzip entry budget.
- **Consequences:** Playwright and the screenshot scripts serve `dist-e2e`, never `dist`.

## 2026-11-30 · UI preferences and the shell bundle
- **Decision:** UI preferences are validated by a 20 line parser, not Zod, so the shell does not
  pull Zod (entry chunk went from 180 KB to 155 KB gzip). Zod stays for content and backups, which
  load later. Preferences live in `localStorage["narenglish:ui"]`; the Dexie settings row mirrors
  them from phase 2 on.

## 2026-11-30 · Overlays return focus themselves
- **Context:** Radix Dialog only restores focus to a `Dialog.Trigger`; our dialogs open from state.
- **Decision:** `src/lib/use-return-focus.ts` remembers the focused element on open and restores it
  on close for Dialog, ConfirmDialog, Sheet and the command palette. Tooltips are disabled on the
  close buttons inside overlays, otherwise the first Escape only closed the tooltip.

## 2026-11-30 · Visual baselines are local
- **Decision:** `tests/e2e/__screenshots__` holds 16 baselines (today, explore, focus, gallery at
  360 and 1280, both themes) with a platform-free path template and 3 percent tolerance. They run in
  `npm run verify` locally; CI runs `--grep-invert @visual` because macOS and Linux anti-aliasing differ.
  Regenerate with `npm run test:e2e -- --grep @visual --update-snapshots` after an intended change.

## 2026-11-30 · Azerbaijani typography choices
- **Decision:** quotation marks are guillemets «» (the golden files use them); the localisation guide
  prefers curly quotes for another product. UI actions use the 07 §7 names (`Keç` for skip, `Yoxla`,
  `Növbəti`). Dates use the project's own month names, never `Intl("az")` (Chrome has no az data).

## 2026-11-30 · Type scale signal
- **Context:** `taste_audit` flags a 30 px page title over 16 px body as a timid type scale.
- **Decision:** utility pages keep the 30 px title from 07 §2.2; the signal is accepted there. The
  big Unbounded display numbers (streak, words known, level) carry the scale on Today, Passport and
  Stats, which are built in later phases and must clear the 2.5x rule.

## 2026-11-30 · Golden files adapted on import (phase 2)
- **Context:** the golden files are the quality bar but break two owner rules and one schema detail.
- **Decision:** emoji image values became Twemoji file names (`"value": "1f6aa"`, ZWJ sequences keep
  `200d`, FE0F dropped); the bare dash option of `ex-a1-01-032` became `"-"` and `3 to 5` ranges use a
  hyphen; `w-think` (A1) moved from the A0 examples file to `content/words/a1/examples.json`; the
  grammar `forms.columns` schema allows a blank header cell; the two grammar points are one file each.
- **Why:** hygiene bans emoji and dashes; the loader enforces folder level equals item level.
- **Consequences:** word pictures are bundled Twemoji SVGs (CC BY 4.0) copied by file name in phase 4.

## 2026-11-30 · Content rules written down (phase 2)
- **Context:** `docs/content-rules.md` was referenced but missing.
- **Decision:** created it. Sentence limits are mine: A0 6/9, A1 9/13, A2 13/18, B1 18/25, B2 25/35,
  C1 32/45 words (soft/hard). `CONTENT_PHASE` in `src/engine/content-rules.ts` gates exercise types
  (dictation, transform, categorize, order-events, shadow wait for phase 9).
- **Consequences:** raise `CONTENT_PHASE` when a phase ships new step types.

## 2026-11-30 · Data layer choices (phase 2)
- IndexedDB cannot index booleans, so `suspended` is `0 | 1` and cards use the index `[suspended+due]`.
- 24 Dexie tables in schema version 1 (`src/data/stores.ts`). Snapshots, audio cache metadata and
  diagnostics are device-local and never exported.
- If IndexedDB fails (private mode) the app opens an in-memory database through `fake-indexeddb`,
  a runtime dependency loaded only on that path.
- Backup: strict by default (any invalid row refuses the file and lists the rows), optional
  skip-invalid mode, unknown tables from newer versions are ignored, `schemaVersion` above the app
  version is refused, older versions run `MIGRATIONS` in order. Merge rules per table live in
  `src/data/tables.ts` (newer wins, local wins, append with content dedupe, union, custom).
- A weekly snapshot (last 4 kept) is taken after the first render; the backup code, which needs Zod,
  loads only when a snapshot is due, so the shell stays under 200 KB gzip (now 187 KB).
- Content is built by `scripts/content/build.ts` (hashed chunks per level and per unit plus a
  manifest) through a Vite plugin that runs it in a child process, so it works in dev and in build.

## 2026-11-30 · Engine core rules (phase 3)
- **Answer checking:** both sides go through one normaliser (case, punctuation, curly quotes,
  contractions expanded the same way, US/UK spelling to US, number words to digits, articles
  dropped only when the item allows it). A single slip in one word of five letters or more is
  `almost` (correct, tagged `spelling`); two slips or short-word slips are wrong. Wrong text answers
  get a token diff (equal, misspelled, wrong, missing, extra) and a partial score. Build, reorder,
  match, categorize and order-events give partial credit capped below a full pass.
- **Ratings:** wrong is Again; hint, typo or slow (over twice the expected time) is Hard; Easy needs a
  fast answer on a card with at least 10 days of stability; a self rating overrides everything.
- **FSRS:** `ts-fsrs` through `src/engine/srs.ts`; the library can return an interval a few days over
  the maximum, so the wrapper clamps it. New cards never enter the review queue; they come from the
  new-card budget. Leech threshold is 6 lapses.
- **Streak:** days are local date keys from an injected clock and an IANA time zone. A short flight
  that skips a calendar day does not break the streak (grace of 36 hours since the last activity),
  travelling west never counts a day twice, a missed day uses a freeze, a planned rest day does not.
  Repair restores the old value after two full missions within three days of the break, once per month.
- **XP:** table from 06 section 1; boss is 50, or 75 on the first try; repeating a lesson inside 24 hours
  gives a quarter; the same game gives nothing after five rounds a day; reviews cap at 300 XP a day.
- **Purity:** `src/engine` may import only types from `@/data`. Enforced by an ESLint rule and by
  `src/engine/purity.test.ts`, which also bans hidden clocks and `Math.random`.
- **Tooling trap:** Prettier rewrites `\uXXXX` escapes into literal characters in strings and regexes,
  which breaks the dash and emoji hygiene check. Build such characters with `String.fromCharCode`.

## 2026-11-30 · Lesson player rules (phase 4)
- **A lesson run is a pure reducer** (`src/engine/lesson-session.ts`) over events (`teach`, `answer`, `skip`).
  The events are stored in `lessonState.results` after every step and replayed on resume; if the stored
  events no longer fit the lesson (content changed), the run restarts instead of guessing.
- **Retry loop:** a missed or skipped exercise returns 3 to 5 items later (the gap is a hash of lesson,
  item and attempt, so a replay gives the same queue), at most twice, never for self rated exercises.
  The retry is a different format: first another bank exercise that targets the same item, then a
  synthesised one (`src/engine/retry-format.ts`: meaning to reverse, listening to typing, cloze choice to
  cloze type, build to reorder, translate to build, correct to spot, spelling to dictation of a word),
  and only then the same exercise again. If the last answer is wrong a closing win (the easiest exercise
  answered cleanly) is appended. The easiest exercise of the trailing run is moved last (peak-end).
- **Hints:** two levels. Choices remove one wrong option per level (never below two); typed answers show
  the first letter then half the word (or the first words of a sentence); tiles mark the next tile, then
  lock the first tile in place; match-pairs marks a pair, then matches it; spot narrows the tokens.
  Self rated exercises and true-false have no hints. Any hint makes the item `Hard`.
- **Cards and XP at the end of a lesson:** each introduced word or chunk gets its cards; the primary card
  (word: recognition, chunk: recall) is reviewed with the item rating from the in-lesson answers
  (`src/engine/lesson-cards.ts`), `Bunu bilirəm` is Easy, other card kinds stay New for the phase 5 session
  builder. XP rows go to the ledger as `step:<id>`, `lesson:<id>`, `boss:<id>`. The boss counts as passed
  at 80 percent first try accuracy; a unit is complete when all nine lessons are done and the boss passed.
- **Audio:** the temporary provider is the browser speech engine (`en-US` and `en-GB`, rate equals the
  chosen speed 1, 0.8, 0.6, 1.2). A timeout resolves the promise when the engine never fires `end`
  (headless browsers have no voices). The prompt autoplays after a user gesture when `sound` is on.
  Keys: Space listen, Shift+Space slow, A accent for this item, H hint, T translation, Enter check or
  continue, 1 to 6 choose, Backspace removes the last tile, Esc asks before leaving.
- **Tiles are click and keyboard in phase 4.** Drag with `@dnd-kit` arrives with the games (phase 10).
- **Dictionaries are lazy per feature.** `shell` and `ui` stay in the entry (budget 200 KB gzip, now 188);
  a feature dictionary registers itself when its route chunk loads (`registerDictionary`), tests use
  `src/i18n/dict/all.ts`. A missing key throws, so a forgotten registration fails loudly.
- **Pictures:** Twemoji `@twemoji/svg` 15.0.0 (graphics CC BY 4.0, list it on the Credits page in phase 13).
  The content build copies only the pictures that content uses to `public/emoji` (gitignored, derived);
  the validator fails on a picture that is not in the set (`image.missing`).
- **Bug found by the first test of Shift+Space:** the shortcut matcher treated Space as a symbol key
  and ignored Shift, so plain Space ran the Shift+Space handler.
- **Tests read a frozen copy of the golden content** (`tests/fixtures/golden-content`), so authoring more
  content never breaks a pipeline test.

## 2026-11-30 · Content authoring in parallel (phase 4)
- Shared files were split so authors never edit the same file: `content/function-words/<unit>.json`,
  `content/proper-names/<unit>.json`, `content/minimal-pairs/<name>.json` are read next to the old single
  files. The A0 seed words moved to the unit that teaches them (`content/words/a0/<unit>.json`).
- Unit u-a1-01 (golden) owns the words name, friend, country, city, job, team, language, morning,
  student, teacher, colleague, new, nice, meet, welcome and eleven chunks (hello, I'm, my name is ...).
  A0 units teach the same goals with different chunks (for example `ch-im-name`, `ch-i-am-from-place`) and
  never redefine those ids. This keeps the golden unit untouched at the price of some spiral review.
- Unit u-a0-02 has its own grammar point `g-a0-consonant-sounds` instead of sharing
  `g-a0-alphabet-sounds` with u-a0-01, so two authors never edit one file.
- Stories and dialogues of an A0 unit may only rely on the unit itself and earlier A0 units, which makes
  the coverage check independent of the order the units were written in.
- Authoring size targets after wave 1 (about 550K tokens per unit): 28 to 34 exercises, 18 to 22
  words, 8 to 12 chunks, 4 story pages, 2 dialogues. A0 unit u-a0-03 teaches 40 internationalisms
  (the spec asks for about 100 across A0; the rest come from the themes of the other units).

## 2026-11-30 · No daily limits (owner's instruction)
- The owner said: do not limit me per day; some days no visit at all, other days three hours. So the
  app has no daily ceiling on study. The daily goal (30 to 90 minutes) only shapes the Today plan.
  After the plan, Today offers more at once, and the review screen offers the next batch.
- Settings keys renamed: `maxReviewsPerDay` became `reviewBatchSize` (default 100, range 20 to 500) and
  `newCardsPerDay` became `newCardsPerBatch`. The planner input `reviewCap` became `batchSize`, the
  mission builder's `reviewCap` became `reviewBatch`, `dailyNewCap` became `newCardsForBatch`.
  Nothing counts "reviews done today" any more.
- Catch-up mode stays, because it is calm rather than a limit: when more than 1.5 batches are due, the
  first batch holds the cards most at risk and new cards are halved, then the next batch is one tap away.
- XP rules stay as they are (diminishing XP for repeating a lesson inside 24 hours, a daily XP cap on
  reviews and on self-reported immersion minutes). They change points only, never access, and the app
  never words them as a limit.
- Spec lines amended: 00 section 2, 01 section 3 load balancing, 04 F02 and F05, 05 rule 2.

## 2026-11-30 · Phase 4 closed: lesson player
- An independent design critic reviewed the player screens; its findings 1 to 9 were applied (scroll cue on
  tall steps, the footer reveals feedback without hiding the answer, lead type on short prompts, large play
  button, summary with one lead number, progress that survives resume).
- Kit gates on the rendered player (light and dark, 320 to 1280 px) are green except two accepted signals:
  `verify_overflow` flags the sticky footer overlapping a tall step at 320 px (a fixed footer is meant to
  overlap scrolling content, the page reserves space at the end) and `taste_audit` type-scale on exercise
  screens (stems are not headings).
- Content to read (doubtful Azerbaijani listed by the authors, the owner decides): unit u-a1-02 «Peşən nədir?»,
  «rekruter», «müdir», «stajçı», «sifarişçi», «tibb bacısı» for a man, the note «iş tərcümeyi-halı», the story
  ending «Nənənin fikri başqadır: əsl müdir odur.»; unit u-a1-04 «siyirmə», «pulqabı / cüzdan», «şarj cihazı»,
  «qulaqlıq», «fincan», «hamam», «mürəkkəb isimlərdə», story lines «Çantandadır?», «Zəng saat doqquzdadır.»,
  «Dinlə!», the example «Mənzilin şəhərdədir?», and the grammar remark «Azərbaycanca «iki stul» tək qalır».
  Unit u-a1-03 reported none beyond the usual.

## 2026-11-30 · Review, Today and onboarding (phase 5)
- **One runner for lessons and reviews.** `SessionRunner` takes a `SessionSource`; a review is a synthetic lesson
  built from due cards (`planReview`) whose plan is saved with the session (lessonState id `rv-session`, meta
  with exercises, card ids and undo entries) so a reload never depends on recomputation.
- **Rating comes from the first attempt only.** Wrong or skipped is Again; a hint, a typo or a slow answer
  (more than twice 8 s for a choice, 15 s for typed) is Hard; fast on a stable card is Easy, else Good. Retries
  and closers never rate. Undo restores the card, the review log, the attempt and the error rows exactly.
- **Review XP:** 1 per correct first attempt, 0.5 per miss, written once at the end as `review:<date>`.
- **Missions are planned once per local day** and stored in `missions`; lesson and boss blocks take their status
  from real unit progress, review and warm-up blocks are ticked by the review route (`?block=<id>`). A warm-up
  with no cards is dropped and its minutes go to the lesson block. The first day has no warm-up and no review.
  `fitLessons` picks one to four lessons whose minutes roughly fill the lesson block.
- **Today never shows a quota.** No empty progress bar and no zero in display type: the first open block leads,
  minutes appear only once above zero, the goal line says "limit yoxdur" when passed. The review badge is capped
  at 99+ and due cards are worded as ready, not as waiting. Streak protection is mentioned only while the streak
  waits for today. An independent critic drove this; the double frame on stage panels stays (house identity).
- **Shell stats come from the database** (`syncShell`): level from the start level and the units reached, due
  cards (not new, not suspended), streak after settling. Run at start, after a lesson, after a review, on Today.
- **Onboarding asks one question per screen** (name, accent with a sample button in each row, daily target,
  reasons, interests, start). Answers are saved after each change in the settings key `onboardingDraft`; the URL
  holds the step. Starting from zero opens `l-a0-01-1` (the hook lesson is the three-minute first win).
  `profile.startUnitId` records where the course starts; the current unit is the first incomplete one from there.
- **Level check:** the bank is `content/placement/a0-a2.json` (71 items). Words and made-up words are yes/no
  items (`true-false`); claiming a made-up word lowers the estimate. "Bilmirəm" is always a visible button and key B.
  The session (answers and seed) is saved in lessonState `placement-session`; the next item is drawn with a
  seed per step, so a reload shows the same item. The result can always be overridden with a unit list.
- **Summary buttons wait for the save.** A lesson or review summary disables its buttons until the results are
  written, so Today never reads stale progress.
- **Dev fixtures write real rows:** `?fixture=demo` (A1, 62 due cards, a 34 day streak, 18 minutes today) and
  `?fixture=onboarded` (profile only). The e2e helper adds the second one to every URL except `/welcome`.
- Journeys 1 (onboarding to the first lesson), 3 (a review leaves nothing due now and everything due two months
  later, with the browser clock moved) and a full first day (three lessons, then "Davam etmək istəyirsən?")
  run as Playwright specs.
- **Phase 5 gates.** The 11 kit gates ran over the phase 5 screens (Today, eight onboarding screens, three level
  check screens, review item, summary and empty state; phone and desktop; light and dark; 440 runs): 438 pass.
  The two others are `verify_keyboard` "dead arrows" on the accent cards, a false positive of the static snapshot
  (scripts are stripped, so Radix cannot run); a real browser test moves and checks the cards with the arrow keys.
  `taste_audit` still reports "timid type scale" on the question screens (the stem is a paragraph, not a heading),
  as in phase 4. The empty review screen got display type after the critic and the audit named it.
- The independent critic's blockers were fixed (a zero or a score in display type, an empty progress bar on
  Today, the no-limit promise hidden under the footer, an accusing level-check sentence) along with most majors.
  Not changed: the double frame on stage panels (house identity), and chips keep the design system height
  (36 px, 44 px on touch) except in onboarding where they are 44 px.


## 2026-11-30 · Audio packs (phase 6)
- **kokoro-js 1.2.1 is a dev dependency** that runs only in `npm run audio:build` (Node, CPU, q8 model, about
  0.85 s per clip). `npm audit` lists advisories in its `sharp` dependency; it never ships to the browser and
  runs only on the author machine, so they are accepted.
- **Pack layout:** one MP3 per unit and accent (`u-a1-03.us.<hash>.mp3`) plus one for the level check, and a
  manifest `public/audio/manifest.json` `{ v, model, packs, clips: { key: [pack, start, duration] } }`. A clip is
  80 ms of silence, the speech and 120 ms of tail, so a seek never clips a word. A text that appears in several
  units is stored once, in the first unit that uses it. Format: 48 kbps mono 24 kHz, `ffmpeg libmp3lame`.
  A clip key is `us-` or `uk-` plus a base36 hash of the normalised text (`src/audio/clip-key.ts`).
- **Voices** are fixed per cast member and accent (`src/audio/voices.ts`), so a character sounds the same in a
  story, a dialogue and a review. The narrator is a calm female US voice and a male UK voice.
- **Runtime:** `createPackPlayer` seeks inside the pack with an `HTMLAudioElement` (`preservesPitch` on, slow
  speed 0.8). A missing clip, a missing manifest or a blocked autoplay never throws: the player falls back to
  the browser speech synthesis or stays silent. A clip the learner flags as bad (`clipFlags`) is skipped
  and the fallback voice is used instead.
- **Not done in this phase:** prefetching the next pack while a unit is open and read-along timing offsets.
  Packs are committed (28 MB for A0 and A1 units 1 to 4, both accents, 3186 clips, 82 minutes). Projection for
  all 144 units: about 290 files and 330 MB, more for the B levels (longer texts). That is far below the 10,000
  file limit and the 1 GB threshold in `14-deploy.md` after which packs move to R2; revisit when B1 is built.
- `npm run audio:verify` is part of `npm run verify`: every clip in the manifest must lie inside its pack and
  every pack must decode.

## 2026-11-30 · Course map, units, stories, handbook (phase 7)
- **Unit status is derived** (`src/engine/unit-status.ts`): done, current (the first unfinished unit from the
  start unit), open, locked or planned. Nothing is locked for good: any unit can be opened, a locked one
  only warns that the units before it are not finished.
- **Skip test:** the boss lesson of a unit opened with `?skip=1` completes the unit as `skipped` when it is
  passed, so a learner who already knows a unit never has to do its lessons.
- **Tappable story words** use a lemmatised lookup (`src/engine/lookup.ts`): declared forms first, then regular
  endings (`-s -es -ed -ing -er -est`, doubled consonants, `y` to `i`), then a small irregular map. A word that is
  not in the lexicon says so plainly instead of guessing.
- **Scene and cast art** is drawn in SVG from data (`src/components/art`): no image files, so the app stays small
  and every picture has an Azerbaijani alt text from the content.
- **Handbook** entries show the grammar diagram kinds the content declares (tense timeline, in-on-at boxes,
  article tree, and so on) as inline SVG, plus the Azerbaijani contrast table and common errors.

## 2026-11-30 · Words, dictionary, lists, error notebook (phase 8)
- **One page for the list and the detail.** `/words/:itemId?` and `/dictionary/:itemId?` render the same
  component. On a desktop the list and the detail sit side by side; on a phone opening a word hides the list
  and "Siyahıya qayıt" brings it back. Filters live in the URL query so the back button restores them;
  the typed search stays in local state (a URL write on every key press makes controlled inputs jump).
- **No virtual list.** The page renders 80 rows and a "Daha çox göstər" button. This keeps native keyboard and
  screen reader behaviour and costs no dependency; when the lexicon reaches thousands of rows the page
  size still bounds the DOM.
- **The dictionary is the authored lexicon** (all words, phrases, own cards). The large generated lexicon
  (`content:sources`, `content:lexicon`, needs real downloads and a licence review) is postponed to the content
  phases; the search index and the page already take any number of entries.
- **Stars are a reserved list.** A star is a row in `listItems` with the list id `starred`, so no schema change.
  The list of lists never shows it.
- **Own cards.** A word or phrase gets the id `cu-<time><salt>`, a sentence `se-<time><salt>`; both live in
  `customItems`. Word cards are recognition and recall, sentence cards are build and cloze. A duplicate is found
  by the folded text (case, punctuation and Azerbaijani diacritics ignored). When the typed word exists in the
  lexicon the form offers the ready-made entry instead of a second card.
- **Sentence mining** splits a story paragraph into sentences (a title such as "Mr." does not end one) and
  pairs them with the Azerbaijani sentences only when both sides have the same count; otherwise the whole
  paragraph is offered when it has at most 25 words. Dialogue lines are not mined yet.
- **Practising a list** (`/review?list=<id>`) adds cards for list items that have none, treats every card as
  due now (the saved schedule is untouched until an answer is given) and has no batch limit. The saved review
  session carries a `scope` so a list session and a normal session never resume each other.
- **Mistake notebook.** Trend compares the last seven days with the seven before, over all rows (understood ones
  included); the count is the open rows. A fix-it drill takes eight checkable exercises (self-rated types are
  excluded) that carry the tag, from units the learner reached: the whole bank of a finished unit, only the
  finished lessons of the current one. Exercises the learner got wrong before come first. A correct first
  attempt marks the matching notebook rows understood; a wrong one keeps them open.
- **The mission offers a fix-it block** only for a tag that has such exercises, and still only when the tag
  has at least five open mistakes in seven days. The block opens `/fixit/<tag>?block=<id>` and is ticked off
  when the drill ends.
- **Dev fixture `?fixture=mistakes`**: the demo learner, the first A1 unit finished and three error tags
  spread over two weeks, for screenshots of the notebook and the Today block.
- **Content wave 4** (A1 units 5 to 8) was written by four parallel authors and read cold by a fifth agent.
  The word for "verb" is `feil` everywhere (three units wrote `fel`; normalised). `w-play` belongs to unit 7;
  unit 8 teaches `w-walk` instead. `w-watch` is still a noun only: unit 8 covers the verb through a chunk and a note.

## 2026-11-30 · Content to read, units 5 to 8 (the owner decides)
- u-a1-05: «Zəngli saatım yeddiyə qurulub.», «Hələ tezdir!», «Get yat!», «Yaxşı komandayıq.», «Gözəl rejimdir.»,
  «gündəlik rejim», the note about oyanmaq and durmaq, «vərdiş olan işləri».
- u-a1-06: «Arxandakı Leyladır?», «musiqi prodüserliyi üzrə təhsil alır», «dərsləri olur» and «Dərsi olmur»,
  «Onun müəllimi musiqi öyrədir», «qaydasız feil», «Azərbaycanca feilin sonu şəxsi özü bildirir».
- u-a1-07: «Rep də Nənənin olsun!», «Caz sənin, rok mənim.», «vurğun olmaq» (love), «dözə bilməmək» (hate),
  «Rəqs etməyi heç sevmirəm!», «Doğrudan?», «gurultulu», «Yayla çalınan simli alətdir».
- u-a1-08: «Amma sən həmişə oynayırsan!», «Müdir həmişə Nənədir», «Kinoya nə qədər tez-tez gedirsən?»,
  «Üstəlik, həmişə popkorn yeyirəm!», «yerimək», «baş çəkmək», «oyun pultu», «şahmat piyadası», and the
  Chess Olympiad note (fact check).
- A cold reader changed 29 Azerbaijani strings in units 5 to 8 (Turkish form «git!», «Axşam yeməyi» to
  «Şam yeməyi», «O cümə günü» to «O, cümə günü», unit wording for «əsas forma», «qoyma» for stress, the year in
  the Chess Olympiad note, and similar). Still open for the owner: «duş qəbul etmək» (unit 5, formal; spoken is
  «duş almaq»), «nə qədər tez-tez» for "how often" (a calque; natives may say «neçə dəfə»), «müdir» for the
  boss in the chess joke, «O evdən işləyir» (can read as "that house"), «tezlik sözü» against the app term «zərf»,
  and the yes/no register: unit 7 dialogues use «Bəli / Xeyr» like units 1 to 4, units 5, 6 and 8 use «Hə».

## 2026-11-30 · Games arcade (phase 10)
- **Only known items.** Every game builds its questions from the learner's own cards (`db.cards`: word and
  phrase cards), never from the whole lexicon. A game is open when its builder yields at least `minItems`
  questions for a fixed probe seed; otherwise the hub row is locked with a reason and the play page explains
  instead of starting an empty round. The minimal pair duel needs no known words, so a new learner always has
  one game to play.
- **The hub has one lead.** The lead card is the first open game the learner has no best score for yet
  (otherwise the first open game); the other seven sit in one quiet list with the best score or a lock.
  Eight equal cards would break the "one thing leads" rule.
- **Scoring.** 10 points times a multiplier of `min(3, 1 + floor(streak / 3) * 0.5)`. A wrong answer resets the
  streak and costs nothing else. Round clocks: 60 s, duel 45 s, sentence train 90 s. The falling game has three
  lives and nine seconds per word. There is no cap on rounds.
- **XP and the anti-grind rule.** A round gives `5 + 10 * accuracy` XP; after five rounds of the same game on
  one local day it gives 0. The results panel only says that this round gave no XP and that playing on is fine;
  nothing is worded as a limit and the next round is one tap away. The round is written to `xpLedger` with the
  source `game:<id>:<date>` and counts as fluency minutes in the day's activity.
- **High scores** live in `settings` under `gameScores`. A record needs a positive score above the old best.
- **Choice games reuse the lesson exercise views** (keys 1 to 4, audio, answer checking). Every answer is
  logged as an attempt, so a missed question also reaches the mistake notebook.
- **The falling game moves in 100 ms steps** (card position from a fall fraction), not with CSS animation or
  `requestAnimationFrame`: it keeps moving with reduced motion, pauses exactly, and is easy to test.
- **Play again** re-reads the cards and builds a new set with a new seed.
- **Game ids and copy** live in `game-core.ts` (`GAMES`, `GAME_COPY`), so the hub, the play page and tests share one list.

## 2026-11-30 · Content wave 5, A1 units 9 to 12
- Four authors wrote the units in parallel (09 cafe, 10 shopping, 11 "I can code", 12 "What are you doing?") and a
  fifth agent read the Azerbaijani cold (68 strings fixed in 22 files, ids and English untouched).
- **Id clashes settled by course order:** `ch-here-you-are` belongs to unit 9 (unit 10 only points at it from a
  dialogue line); `w-type` belongs to unit 12 (unit 11 was rewritten without it).
- **Words held back or chosen on purpose:** `honey` instead of `sugar` (no Twemoji exists for sugar and the validator
  warns on a food noun without a picture), `cafe` without the accent (the tokenizer drops it), US `pants` with
  `trousers` as a synonym, `tourist` is taught by unit 9 so unit 13 can reuse it, `know` is taught in unit 11 because
  the top trap is "bilirəm" = can.
- **Cast:** the fixed cast has no waiter, seller or tourist, so those scenes are role-plays between known characters
  (Leyla runs a pretend cafe and shop at home, Hannah plays the tourist in the English Club).
- **Register:** in unit 9 the waiter and a stranger say `siz` and a note (n-a1-09-3) explains why; everything between
  friends stays `sən`. Yes and no in units 9 to 12 are «Hə» and «Yox», like units 5, 6 and 8 (units 1 to 4 and 7 still
  say «Bəli» and «Xeyr»: the owner decides which one the whole course uses).
- **Grammar words:** «inkar» for negative (never «mənfi»), «işarə əvəzliyi» for demonstratives, «Cəmdə» for plural.
- **Open for later waves:** `w-cook` is a noun only (the verb "I can't cook" is taught through chunks), "Can you hear
  me?" and the word `hear` are not taught yet (they belong after can-ability, in unit 11 or A2), the first video call
  with Hannah already happened in units 1 to 6 so unit 12 never says "first".
- **For the reserved list of the next waves** (regenerate it from the files): clothes words (shirt, pants, jeans,
  dress, tie, suit, clothes, pair), cafe words, would like, some and any, this and these, can, present continuous.

## 2026-11-30 · Content to read, units 9 to 12 (the owner decides)
- u-a1-09: «Hə, olar.», «Menyunu verərsiniz, zəhmət olmasa?», «Başqa nəsə?», «Leylanın kafesinə xoş gəlmisən!», «On manat
  olur.», «Çay kiçik stəkandadır.», «Şam yeməyinə düyümüz var.», «kiçik armudu stəkan» and the tea note (sugar or «qənd»),
  «susamış» and «Kamran susayıb.» (bookish; speech says «Susadım»), «Bir az çay istəyirsən?» (sən) beside the other waiter
  lines (siz).
- u-a1-10: «Bunun mavisi var?», «geyinib baxmaq» (alternative «ölçüb baxmaq»), «Hansı ölçü geyinirsən?» (alternative
  «Hansı ölçüdə geyinirsən?»), «Mənə çox kiçikdir.» for "too small", «başa gəlmək», «Qırx manata başa gəlir.», the story
  gag «Bu köynək deyil, don!», «şort» as the false friend of shorts, «klouz» for the sound of clothes, «ölçü cədvəli».
- u-a1-11: «Eybi yoxdur. Sən tez öyrənə bilirsən. Bunu yaz!», «CV-dir» and «CV-ni göndərir» (a suffix after the
  abbreviation), «Nə bacarırsan?», «Göndərdiyin CV məndədir.», «Oldu! Cümə günü görüşərik.», «sayt hazırlaya bilirəm»,
  «tərcümeyi-hal» for CV (formal; alternative «rezyume»), the UK CV note (no photo, age or marital status), «vebsayt»
  against «veb-sayt», the respelling «əzır-bay-CAA-ni», «Yeni il mübarək!».
- u-a1-12: «Mikrofonun bağlıdır!» (alternatives «qapalıdır», «söndürülüb»), «səssiz rejim» for mute, the false friend
  «əsəbi» (often means angry) with the distractor «hirsli», «O, iş masasının arxasında oturub.» (oturub against
  oturur) and «durub», «İşləyir? O, işləmir, mahnı oxuyur!», «Mahnı yoxdur!» for "No singing!" (a ban would be
  «Mahnı olmaz!»), the tip «like, love, hate hərəkət deyil, hissdir.», the buckets «Adət» and «İndi» at 280 px.
- English or structure the cold reader did not touch: `w-talk` respelling uses the real word «took», `w-honey` respelling
  «ˈhani» is an Azerbaijani word, the boilerplate «Hər birini bir də səsli dinlə.» («səsli» is redundant) in units 4 to 9.
- Games and stats strings (mine, not read by a native yet): all of `src/i18n/dict/games.ts` and `stats.ts`.

## 2026-11-30 · Gamification, statistics, passport and checkpoints (phase 11)
- **One hook after every session.** `syncProgress` (in `shell-sync.ts`) refreshes the shell and then, loaded on demand,
  completes the daily mission, settles quests and awards achievements. Lessons, reviews, drills and labs, games,
  writing and the story quiz all end through it. Each step is wrapped so a failure never blocks saving a session.
- **XP is awarded in one place per event** (`recordXp`): role-play and timed talk 15 once per day, a story 15 once ever
  after its questions, a writing task by length band once per task per day, the daily mission 20 once per day, a quest its
  own reward once per period, a level checkpoint 300 once per level. Games and reviews keep their diminishing rules.
- **Quests are derived, not logged.** Progress is read from the review log, the XP ledger, immersion log, unit progress,
  attempts and cards for the period (day or ISO week). Kinds the app does not record (fix-it, chunks in a role-play, a
  dialogue in the other accent) are rejected by the validator until they are recorded. A finished quest pays at once
  (XP and, for two weekly ones, a streak freeze up to three); there is no claim button and no pressure copy.
- **Achievements are data plus fourteen rule kinds** (`src/engine/achievements.ts`) evaluated on a progress snapshot built
  from the tables. Attempts now carry the exercise `type` (older attempts do not, so type counts start from now);
  per-game right answers live in `settings.gameStats`; sound mastery counts right answers of the lab minimal pairs by
  sound id. The interests group of the spec waits for the toolkits (phase 12) and "all A2 tenses" for A2 content.
- **Statistics** use plain SVG charts with a table fallback (no chart library). A word is "known" at a mastery of 0.8
  or more (45% recall now, 35% card stability, 20% last five answers). True retention counts only reviews of cards that
  were already learned. The level forecast divides the hours left by the last 28 days at half weight for logged
  immersion and shows no date when it would be more than three years away.
- **Checkpoints.** The selection is generated from the unit banks of the level (`npm run content:checkpoint -- A0`), so
  re-run it when more units of a level are written. The session runs in exam mode (no retries, no closing win), is
  saved like a lesson so it can continue another day, weights parts by their minutes, passes at 70 percent overall and
  60 percent in every auto-scored part (writing and speaking are self-rated and not held to the part minimum). A pass
  writes `settings.stamps[level]` (first date kept, best score kept) and the passport shows the stamp, the
  can-dos, the first and latest writing of the level and a printable certificate marked as an internal checkpoint.
- **Quiet mode** is a UI preference (`quiet`): it hides the rank card, the streak panel and the quests. Its switch comes
  with Settings in phase 13.
- **Pictures sit on a light tile** (`--tile`, `--on-tile`) in both themes, so black Twemoji art stays visible in dark mode.
- **Open in phase 11:** unlockable themes and bonus story episodes, the A1 and A2 checkpoints (they appear when the level
  has all its units), and the stamp art per city beyond the shared ring design.

## 2026-11-30 · Content to read, achievements, quests and checkpoints (the owner decides)
- Achievement names built on the pomegranate: «İlk nar», «Beş nar», «On nar», «Nar ağacı», «Nar bağı»; «Zamanla yarış»
  (a timed talk, "yarış" may sound competitive), «Öz səsin», «Cümlə memarı», «Müəllif», «Gecə növbəsi», «Qulaq ovçusu»,
  «Ayıq-sayıq», «Ship və sheep», the stamp lines «pasportunda Bakı, İçərişəhər möhürü var» and «yoxlamasından keçdin»,
  and the long quest title «50 kartı təkrar et və 85 faizinə düzgün cavab ver» (shorter option: «50 kartı təkrar et, 85
  faizi düzgün olsun»). The reader also asked whether achievements («100 söz öyrəndin») and quests («20 kartı təkrar
  et») may differ in accusative.
- My own strings, not read by a native yet: `src/i18n/dict/stats.ts` (rank names Yolçu, Kəşfiyyatçı, Səyyah, Dünya
  vətəndaşı, Natiq, Ustad come from the spec), `gami.ts` and `passport.ts` (checkpoint, passport, certificate).

## 2026-11-30 · Toolkits, media hub, verbs, phrasal verbs, cheat sheets, daily extras (phase 12)
- **Data lives in `content/`.** `toolkits/<theme>.json` (13 sections of at least 6 phrases each), `resources/*.json`
  (195 entries across 10 files, no `url` or `verifiedAt`: links are built from a search or channel pattern at runtime),
  `irregular-verbs.json`, `phrasal-verbs.json`, `facts.json`. Each has a Zod schema in `src/data/schemas/misc.ts`, a
  validator rule set in `scripts/content/lib/rules.ts` and a loader method; `stubContent` must list every new method.
- **Practice reuses the lab runner.** Toolkit phrases, irregular verbs and phrasal verbs practise through `LabRunner`
  with generated exercises (`targets: []`, ids start with `lab-`), so they never touch the card schedule. When a session
  ends the practised items become sentence cards (the example sentence), once, through `mineSentence`.
- **Irregular verbs:** exercises are typed gaps in the example (the form that the sentence shows), a choice among the
  three forms plus the wrong regular form (never for `be`, `see`, `lie`, and never when a second spelling would also be
  right), and the other form in a fixed frame ("I have ..." or "Yesterday she ..."). `be` accepts only the person form
  that fits. Groups use the sound pattern id from the data; `same` and `one-offs` have their own Azerbaijani titles.
- **Phrasal verbs:** the particle gap is found in the example (also two-word particles), the meaning questions draw the
  wrong options from the same particle first. "Meaning maps" are the particle chips with counts plus the grouped list.
- **Numbers trainer (F31)** is already the numbers tool of the listening lab, so no separate page was built.
- **Games** keep their words and chunks; irregular and phrasal verbs are practised through their own sessions.
- **Cheat sheets** are views over existing data (grammar points with their forms table, irregular verbs, phrasal verbs, any
  toolkit section) with print CSS: two columns, A4 margins, light theme forced while printing (`usePrintLight`).
- **Daily extras** are picked by a hash of the local date, so they stay the same all day; word and phrase come from the
  learner's current level, the phrasal verb and fact from one level up at most. They sit on the Explore page, not on Today.
- **Audio:** `npm run audio:build -- --toolkits` and `-- --lexicon` build packs for toolkit phrases, verb triples with
  their examples (`lx-verbs`), phrasal verbs (`lx-phrasal`) and the English line of a fact (`lx-facts`).
- **Open:** travel and music toolkits (the authors hit the account limit), audio for all new packs, the cold read of
  the Azerbaijani in all new files, and the native review by the owner.

## 2026-11-30 · Content to read, phase 12 (the owner decides)
- Resources: every file lists doubtful strings in its author's report; the common ones are «feil birləşmələri» for
  phrasal verbs (the app now uses «frazal fellər»), «nasazlıq» against «insident», «tutuşdur» and «tapmaca» in game notes,
  «məcazi dil», «deyimlər (idioms)», «bənd», «loqoped» against «nitq terapevti», «Şəxsi kompüter» against «fərdi kompüter»,
  and the choice «seriya» for a TV episode against «epizod» for a podcast.
- Business toolkit: «Söz sənindir, Kamran.», «Bunu hələlik kənara qoyaq.», «Gəlin görüləcək işlərə baxaq.», «Sizi
  birləşdirirəm.», «Səsin kəsilir.», «Gəlin orta yol tapaq.», «Səni işindən yayındırmayım.», the agenda word «iclasın
  gündəliyi». Every `siz` line is tagged formal.
- IT toolkit: «tapşırıq» for ticket and issue, «tətbiq çökür», «belə düşünülüb» for works as designed, «qeydlər» for logs,
  «İdarəetmə paneli», «pull request-imə» and «tokenini» (a suffix after a Latin loan word), the title «Gündəlik stand-up».
- Facts: the respellings «kvayr», «tomaato», «bəs», the words «çay pulu», «ofisiant», «zadəgan», «musiqi diski»,
  «sənə bir oyun çıxarırıq», «Selsi». Several facts rest on tradition or memory and say so with «Deyilənə görə»; they are
  listed in the author report for a check.
- My own strings, not read by a native yet: `src/i18n/dict/media.ts`, `toolkits.ts`, `verbs.ts`, `phrasal.ts`,
  `cheats.ts`, `extras.ts`. The legend «V1: əsas forma. V2: keçmiş zaman. V3: «have» ilə işlənən forma.» and the word
  «hissəcik» for particle are mine.

## 2026-11-30 · Settings, backup, reminders, PWA, credits, help (phase 13)
- **Settings is one route** `/settings/:section?` with seven sections (learning, sound, appearance, reminders, data,
  offline, about). Phones get a list and then a detail view, desktops a side list. Every control saves at once through
  `useSettingsStore` (or `useUiStore` for appearance), so there is no save button. The daily goal is worded as a target.
- **Two modes with similar names.** Calm mode (`calm`, label «Sakit rejim») turns animation and sound off. The switch that
  hides XP, streak and quests (`quiet`) is named «Rəqəmləri gizlət», because «Sakit rejim» was already taken.
- **Audio source and speed are real.** `createRoutedPlayer` picks the pack player or the device voice per request from the
  settings and multiplies the speed (clamped to 0.4 to 2). The high-quality voice stays disabled until the worker exists.
- **Backup.** Export, import with a preview (what the file holds against what the device holds), merge or replace, damaged
  rows can be skipped, and a snapshot of the device is taken first. The four automatic weekly snapshots are listed with a
  restore button; this is the undo. A reminder banner on Today appears after `backupReminderDays` (14 by default) counted
  from the last backup, or from the first day when there never was one; "Later" hides it for the session.
- **Anki export** is a CSV with Anki's header directives and the columns front, back, audio, tags. The audio column is
  empty because the clips live inside per-unit packs, not in separate files.
- **Reset** needs the word typed and clears every table, snapshots included, then returns to the start. The interface
  prefs in `localStorage` are cleared too.
- **Reminders.** The `.ics` file has one daily recurring event at the chosen local time (floating time, so it follows the
  calendar's time zone), a display alarm and a fixed UID so importing twice replaces the event. In the app a gentle toast
  appears in the hour after the chosen time, once a day, and only when nothing was studied that day. A browser
  notification is added only while the tab is hidden and permission was granted. Focus screens never show the toast.
- **PWA.** `vite-plugin-pwa` with `registerType: 'prompt'`: the shell is precached, hashed content, audio packs and
  emoji are cached on first use, the two manifests use network first. Audio uses range requests. The update toast is
  shown only in the app layout, so a lesson is never interrupted; the Offline section keeps an update button too.
  Install uses `beforeinstallprompt`, with written steps for iOS and other browsers.
- **Offline downloads** are per level plus a shared set (manifests, toolkits, placement, verbs, resources). They write the
  same caches the service worker reads, skip what is cached, can be stopped and resumed, and sizes come from the content
  manifest (exact) and the audio length (48 kbit/s estimate). By default only the chosen accent's audio is downloaded.
  The `audioCache` table stays unused: the Cache API is the single source of truth.
- **Credits** are generated in the content build (`credits` chunk): outside sources that the content actually cites (from
  the `sources` fields), fixed assets (Kokoro, Twemoji, two fonts, Lucide) and the runtime libraries with their installed
  licences. A share-alike note appears only when a CC BY-SA list is used.
- **Help** has five short method cards, a memory curve diagram (SVG with a text alternative) and twelve questions as native
  `details` elements, and a button for the shortcut overlay.
- **Open in this phase:** notes on grammar and story lines, the journal, the weekly reflection, focus mode with the
  Pomodoro timer, the optional in-browser voice, e2e journeys 9 and 10, and a Lighthouse run.

## 2026-12-01 · Notes, journal, reflection, focus mode, sound effects, high-quality voice, deploy (phase 13 closed)
- **Notes** reuse the `notes` table and the `NoteEditor` of the words feature (`targetId` is the story line id or the grammar
  id), so search, backup and export need nothing new. The story reader has a note button per line, a grammar point a note
  section.
- **Journal** is a plain list (`journal` table: date, text, language az or en, edit in place, delete behind a confirm). No
  word count target and no streak: writing is output practice, not a quota.
- **Weekly reflection** is Dexie v3: a new `reflections` table keyed by ISO week. A card appears on Today only on Sunday and
  only when that week is unanswered (confidence 1 to 5 and one sentence of focus, 300 characters at most); "Later" hides it
  for the rest of the browser session. The history sits on the stats page. Backups made before v3 import without the table.
- **Pomodoro** (settings switch `pomodoro`, off by default) works only in focus layouts: 25 minutes of focus time that counts
  only while the tab is visible, then a break screen of 5 minutes with a 30-second stretch and a skip button. Leaving for
  10 minutes or finishing the break resets the clock. The break is a suggestion; nothing blocks the learner and no limit is
  implied (see "No daily limits"). The update toast never shows in focus layouts.
- **Sound effects** are synthesised with the Web Audio API (no files): correct, not yet, lesson complete and the passport
  stamp. They are on by default, follow Calm mode and the `sound` preference, and are skipped while a recorded sentence is
  playing (`speaking.ts` counts the speech that the routed player starts and ends).
- **Install hint** on Today appears after the first activity, only where the browser offers installation or on iOS (with the
  steps), never inside an installed app; closing it hides it for good on that device.
- **High-quality voice** is optional and lives in the browser: Kokoro (q8, wasm) runs in a module worker
  (`src/workers/hq-tts.worker.ts`), the ONNX runtime is the wasm-only build aliased in `vite.config.ts` and its files are
  copied to `ort/` by `scripts/pwa/ort-plugin.ts`; the worker bundle goes to `hq/`. Neither folder is precached; both are
  cached on first use (`narenglish-hq-v1`). The model (about 88 MB) and the two narrator voices come from huggingface.co
  once (`transformers-cache`, `kokoro-voices`), then the voice works offline. Measured in headless Chrome on 2026-12-01: the
  download took 16 s on a fast line, the first sentence began 4.5 s after the click, a repeat of the same sentence 25 ms
  later (40 clips are kept), and a reload needed no network. It reads every text with the narrator voice of the chosen
  accent. If it is selected but not downloaded, was evicted or fails in the middle of a sentence, the routed player plays the
  recording instead, so a listen button never stays silent. The Settings block downloads, stops, retries and removes (with a
  confirm) and switches the source to it once ready; a flag in `localStorage` plus a check that the `.onnx` file is still in
  the cache decides whether it counts as ready, so an evicted model never starts a silent 90 MB download. This is the only
  place outside external links where the app uses the network by choice.
- **Deploy headers** (`public/_headers`, `_redirects`): a strict CSP (no `unsafe-inline` or `unsafe-eval` for scripts, only
  `wasm-unsafe-eval` for the voice, `connect-src` adds huggingface.co and `*.hf.co` for the one-time download), no framing,
  `nosniff`, no camera or microphone, immutable caching for hashed folders and no-cache for the shell files, and the SPA
  fallback. `tests/e2e/csp.spec.ts` replays the shipped policy over eleven routes and fails on any violation.
- **zod runs jitless in the browser** (`src/lib/zod.ts`, every schema imports zod from there): zod's eval probe was the only
  CSP violation seen in the real run. Node scripts keep the fast path.
- **Entry chunk** was 199.5 KB gzip after this work; the keyboard shortcut dialog is lazy now, so it is 192.2 KB of 200 KB.
- **`az-guard`** reads an apostrophe inside a word as part of it (English contractions such as «I've» in a note no longer trip
  the Turkish word «ve»), and the fixed phrase «təcili yardım» is allowed while a bare «yardım» still fails.
- **Test timing:** Testing Library waits up to 3 s instead of 1 s (`src/test/setup.ts`); one journal test failed under load
  while three authors ran, and passed alone.

## 2026-12-01 · Second reading of the phase 12 Azerbaijani, part 1 (the owner decides)
Independent readers (a fresh agent that first read only the Azerbaijani) changed 103 strings in the verbs, the facts, the business
and IT toolkits and four YouTube and film resource files. Ids, English text and structure were not touched. What stays doubtful:
- **Verbs.** Several English verbs share one gloss, so the app cannot tell them apart (turn off, switch off, shut down: «söndürmək»;
  sign up and check in: «qeydiyyatdan keçmək»; make up and get back together: «barışmaq»; run into and come across: «rast gəlmək»).
  Replacements the reader made without a native check: pv-chip-in «birgə pul qoymaq», pv-break-through «ad çıxarmaq»,
  pv-get-around «gəzib-dolaşmaq», pv-look-out-for «gözünü açıq saxlamaq», pv-end-up and pv-boil-down-to (loose glosses, check
  the register of «dirənmək»). iv-have «sahib olmaq» is bookish («var» is the everyday word), iv-override «əvəz etmək, ləğv etmək»
  is loose for the IT sense, iv-quit «əl çəkmək» against «siqareti atmaq». iv-have and iv-mean carry examples for only one sense.
  pv-go-down «sıradan çıxmaq»: a Baku developer may say «server düşüb». pv-drop-off keeps «qatar stansiyası» («vağzal» is a
  Russianism). «İngiliscə» is colloquial next to «ingilis dilini» and was kept.
- **Facts.** «plastinka» (Russian origin, everyday), «Tuner» with an Azerbaijani suffix (alternatives «tyuner», «kökləyici»), the
  respellings «tomaato», «tomeyto», «kvayr» (a double «aa» is not an Azerbaijani habit; fact-zed-zee says «zee», the calls-09 note
  says «zi»), fact-bug-moth «güvə» is the clothes moth (a relay moth may be «pərvanə» or «gecə kəpənəyi»), fact-sandwich-earl
  «zadəgan» is vague (closest is «qraf»), «çay pulu» and «ofisiant» against «bəxşiş». fact-muscle-mouse is the only fact hedged
  with «Deyilənə görə»; fact-blues-feel-blue could take the same hedge. The `en` field of a fact is an example sentence, not a
  translation.
- **Business toolkit.** The section title «Gündəlik söhbət» (small talk) means everyday talk; «Xoş söhbət» or «Qısa söhbət» are
  closer. close-09 «buraxılışı» (launch) reads as release or graduation («lansman» is the modern word). Group lines keep «Gəlin»
  (open-01, 03, 08, close-08, 10, presentations-04, negotiation-06); a strict `sən` voice would say «Başlayaq». Also open-11
  «Söz sənindir» against «Söz səndədir», smalltalk-12 «Səni işindən yayındırmayım», open-09 «Nəyisə qaçırmışam?», opinions-08
  «Bir şey əlavə edə bilərəm?». «Biznes ingiliscəsi» is kept on purpose next to «Səyahət ingiliscəsi» and «IT və proqramçı
  ingiliscəsi».
- **IT toolkit.** «tapşırıq» for ticket and issue (developers may say «tiket» or «task»; the course glosses ticket as «bilet»),
  «tapşırıq yaratmaq» now replaces «açmaq», «loqlar» was chosen for logs over «qeydlər» (Microsoft's word is «jurnal»),
  «belə düşünülüb» (works as designed) is a calque of the Russian phrase («belə nəzərdə tutulub» is the alternative),
  «nasazlıq» against the developers' «insident», «gözləyən tapşırıqlar siyahısı» for backlog. The title now reads «IT və proqramçı
  ingiliscəsi» with a plain I, as everywhere in the app; the owner may prefer the dotted «İT».
- **Resources.** The reader fixed 16 film tips («Film sənə yenidirsə...»), the sentence about phrasal verbs now says «frazal fellər», and
  «Kod baxışı» replaces the English «code review» in running text. Still open: «Şəxsi kompüter» against «fərdi kompüter» and
  «Startap dünyasına gülən sitkom» (resources/games.json and series.json were not in this reading).
- **App strings (mine).** The media method texts now say «epizod» for a TV or podcast episode (it was «seriya», which is also the
  streak word) and «kölgə kimi təkrarla» for shadowing, as the units do.

## 2026-12-01 · Second reading of the phase 12 Azerbaijani, part 2: travel and music toolkits (the owner decides)
The two new toolkits (144 phrases each, written the same day) were read by a second agent, who changed 19 strings (for example
«təcili yardım çağırın» instead of «ambulans çağırın», «Yolumu azmışam», «buralı deyiləm», «Piano kökdən düşüb», «mizrab»,
«cılız səslənir», «Səs yazılarının sahibi kim olacaq?», and the plural imperative «Gəlin» dropped from five music lines). Still open:
- **Music.** «mizrab» for a guitar pick (guitarists may say «mediator» or «pena»), «kökdən düşüb» for out of tune (from memory, no
  source; the safe fallback is «köklənməyib»), «cılız» for thin vocals (engineers may really say «nazik»), band-05 «Sayıb bizi başlada
  bilərsən?» (count us in; the idiom is unverified), gigs-02 «Səs yoxlaması» (soundcheck; musicians may say «saundçek»), gigs-07
  «açılış qrupu», gigs-08 «səsimi açmalıyam», sync-05 «qısa tapşırıq» (brief; «brif» is the loan), sync-12 «Sinxronizasiya
  lisenziyası», royalties-12 «İfa royaltisi ilə mexaniki royalti», studio-06 «Metronomla» for click track, studio-10 «reverb» (the
  plain word «əks-səda effekti» would mean echo or delay).
- **Travel.** «aptek» (kept in all four uses, everyday in Baku), «işıqfor», «vağzal» next to «stansiya», «Bu yer tutulub?», «buralı
  deyiləm». Phrases to strangers use `siz` imperatives without a formal mark («Bağışlayın», «saxlayın», «düz gedin», «dönün», «kömək
  edin», «çağırın», «buraxın»): natural, but the rule says `sən` outside formal marks, so the owner decides whether to mark them formal.
- **English side.** The travel English is British first (toilet, hand luggage, holiday, lift, city centre, return ticket, take away,
  bill, opposite) with the US form in the note, while the policy and the music toolkit are US first. Both are correct English and
  the notes give the other form; it was left as written.
- The reader could not confirm «kökdən düşmək», «buralı» and «tutulub» with web search (the engine is weak in Azerbaijani).

## 2026-12-01 · Second reading of the phase 12 Azerbaijani, part 3: podcasts, series, games, songs, sites, starter (the owner decides)
A reader went through 319 strings and changed 62 (the rest was fine). Wrong or odd word and calque 29, the non-native verbs
«anlamaq» and «tanımaq» replaced by «başa düşmək» and «bilmək» in 10 strings, grammar of lists and cases 10, app terms and typography 8
(«e-poçt» instead of «e-məktub», «Amerikanın Səsi (VOA)», decimal comma in «0,75x»), names and abbreviations 5. Still doubtful:
- «Fokus:» (23 song strings) is a loanword used nowhere else in the app; «Mövzu:» is the plainer label.
- «məcazi dil», «deyimlər (idioms)» next to a bare «idiom», and «bənd» (also means article or clause) were left as they are.
- «yanğın gözətçisi» (Firewatch; «yanğın müşahidəçisi» may be the established term), «məntiq tapşırıqları» for the puzzle genre (my
  reader's own choice), «mülayim oyun» (Animal Crossing), «razılaşmamaq» for disagree, «Şəxsi kompüter» against «fərdi kompüter»
  (the az.wikipedia form), r-series-halt-and-catch-fire how.B2 «Danışıq və texnologiya ilə bağlı 5 ifadə» (speech or negotiation?).
- «1x sürətlə» (8 strings) and «Dayanıb ...» for pausing copy the media strings; «normal sürətlə» and «dayandırıb» are plainer.
- «ingiliscə» as a noun («Britaniya ingiliscəsi», «iş ingiliscəsi») is colloquial; «ingilis dili» is safer.
- The older phrase «Serial yenidirsə ... tanışdırsa» (8 series strings) can read as newly released, not new to you. The film strings
  already say «Film sənə yenidirsə»; the series strings were left for the owner to align.
- `starter.json`: the how-to notes of three resources (r-yt-bbc-learning-english, r-tool-youglish, r-site-write-and-improve) cover
  fewer levels than `levels` lists. This is by design: `howToUse` falls back to the nearest lower level and then the nearest higher
  one, and the page names the level the note is written for.
- My own media strings were aligned with the readers: «ümumi mənanı başa düşmək üçün» replaces the gist calque «mənanı tutmaq
  üçün», and the B2 line now says «Əvvəl izlədiyin serialları subtitrsiz, ilk dəfə izlədiklərini subtitrlə izlə».

## 2026-12-01 · Phase 14 UI review: what was fixed and what was accepted
Three independent adversarial reviewers looked at 40 routes (core flow, knowledge and labs; tools and settings follow). Fixed:
- **Intent.** Every removal trigger now wears the danger look (`dangerQuiet` button variant: brick text, no fill) and every removal
  confirm dialog is `tone="danger"`: word card, word list, journal entry, downloaded files, the high-quality voice.
- **Composition.** Not-found and empty states fill the viewport with a real `h1` (`EmptyState fill display headingLevel={1}`); the
  mistakes page drops its lead sentence while it is empty; the grammar index leads with the rules of the current unit and keeps
  the other levels in collapsible groups of compact rows; the read lab lists the learner's level first; the level page keeps its two
  side panels together and its button says «Yoxlamaya başla» and opens the checkpoint.
- **Lesson frame.** The stage is top aligned (it re-centred and jumped by 100 to 180 px when the feedback sheet opened), the page
  scrolls the stage clear of the sheet, the sheet is capped at 48 percent of the viewport and scrolls inside, and the page returns
  to the top when the sheet closes. Measured: the prompt moves 0 px at 1280x900 and the last option stays above the sheet at 390x844
  and 360x640.
- **Story reader.** Only words with a dictionary entry are buttons (10 of 19 words used to open a popover that said the word is not in
  the dictionary), which also removes about half of the tab stops; the save and note buttons share one row; word hit areas are
  enlarged without moving the text; read-along scrolls the current line to the centre.
- **Labs.** A sub-navigation (Dinlə, Tələffüz, Danış, Oxu, Yaz) sits under each lab title (nothing linked to Tələffüz, Danış and Yaz
  before); the desktop rail gets «Kəşf et» (the hub with verbs, phrasal verbs, journal, cheat sheets and mistakes, which were only
  reachable by search) and «Kömək». Writing checks now carry the result in their words («Söz sayı uyğun deyil»), stay neutral until
  the text differs from the template, and finishing a task moves focus to the model text. The sound library rows show a chevron, IPA
  symbols are set in the sans face (the display face lacks «ː» and renders 0 as O), and the airflow arrow fits its viewBox.
- **Smaller.** Fix-it feedback says «Səhv söz» for the faulty word and shows a neutral summary when nothing was fixed; at most three
  toasts are visible; verb gaps name the form (V2 or V3); the level badge in the top bar is sans; a field error clears when the
  learner types; the locked unit shows «Yoxlama ilə keç» once; the page lists «Mənbələr və lisenziyalar» instead of «Kreditlər» (which
  reads as bank loans); «Gündəlik hədəf» replaces «Gündəlik məqsəd» everywhere; progress and hours are joined with a middle dot so no
  capital letter follows a comma; the word detail is capped at 48 rem below the two-pane breakpoint.
- **Tooling.** `?fixture=progress` is a learner who finished A0 and A1 units 1 to 11 with 400 cards; `?fixture=demo` has no unit
  progress, which made the reviewers see locked and empty states everywhere.
Accepted or postponed, on purpose:
- **Page titles at 30 px on a phone (1.9x the body)** stay as decided in "Type scale signal": utility pages are not the lead of the
  product, and a 40 px title would eat a fifth of a 360 px screen.
- **36 px buttons.** `size="sm"` is 44 px on coarse pointers (`pointer-coarse:min-h-11`); reviewers measured a desktop browser
  without touch emulation.
- **Per-sentence roving tabindex** in the story reader, a single audio group height in the word detail, one back-link component,
  one radius per role, a «my words | dictionary» switch, unit-page panels that sit side by side at 1280 px and the story navigation
  labels are polish items, listed in PROGRESS.
- **The locked lab cards** (listen, speak, write) are correct for a learner who has finished nothing; an empty state with a link to the
  next lesson would help day one and is listed in PROGRESS.

## 2026-12-01 · Phase 14 UI review, second round (tools, media, stats, settings) and the A1 13 to 16 wave
Fixed after the third reviewer: related units of a toolkit read «Bölmə 2» (they printed `u-a1-02`) and are 44 px targets on touch;
segmented controls no longer wrap (the text size row fits on one line); the theme row is «Rəng rejimi» (it repeated the section title);
tabs draw their focus ring inside the tab (the scroller clipped it); the activity heatmap fades its left edge and says «Əvvəlki aylar
üçün sola sürüşdür» when earlier months are hidden; the stats hero leads with the words being learned while none is known yet; hours are
written with a comma; the unknown page has one title; the reminder hint says «Əvvəlcə gündəlik xatırlatmanı aç.»; the reset confirm
repeats the trigger («Hər şeyi sil»); irregular verb groups are collapsible (first group open, all open while searching) so the page is
no longer 30 000 px with 550 tab stops; the phrasal groups likewise. Left open on purpose, with the reason in PROGRESS "Next up": the
five-zero radar, cheat sheet tables, the phone layouts of tools and media, passport placeholders, small touch targets on the credits page.
The 30 px page title stays (see "Type scale signal").
A1 units 13 to 16 were written by one agent each: 13 «Şəhər» (imperatives, 22 words, 34 exercises of 23 types), 14 «Hava» (new grammar
point `g-a1-it-weather`: no «It's raining» yet, the trap is the missing empty «it»; pictures on the weather adjectives and seasons, delete
the `image` keys if the strict «concrete nouns only» rule is wanted), 15 «Dünən» (was and were only; «sick» was dropped because its
respelling «sik» is vulgar; «elevator» also accepts «lift»), 16 «Nə etdin?» (regular past, did and didn't declared as function words).
Unit 14 declared no function words and no proper names, so it has neither file. «Icherisheher» will be pronounced by the voice engine
without a pronunciation override (the audio pipeline has none); the doubtful Azerbaijani strings of the four units are in
`docs/authoring/doubts.json` and wait for the second reading.
Process: the order of a past tense chain is serial (16 before 17); independent units (18, 19) run beside it and must not use the past.
`docs/authoring/` keeps the briefs and scripts so a new session can continue the waves.

## 2026-12-01 · Second reading of A1 units 13 to 16 (the owner decides)
An independent reader read the Azerbaijani of the four units without the English first and changed 33 strings in 14 files (only Azerbaijani values;
ids, English, option order and answers untouched): term consistency across units 10, calques and unnatural phrasing 10, wrong or ambiguous word 5,
a suffix glued to a letter or abbreviation 3, drift from the English 2, a respelling that spelled a real word 1, agreement 1, passive 1.
Decided in passing, for the whole course: the verb is «feil» (the menus said «fel» in about 60 places: fixed, the irregular verbs page is now
«Qaydasız feillər», like the grammar of unit 16), the columns of a forms table are «Təsdiq», «İnkar», «Sual», and notes name places in words
(«Amerikada», not «ABŞ-da»). The cold-read brief now also lists `usukNote` and the forms tables, which a key-based extractor skipped.
Still doubtful (native review, the owner decides):
- u13: «tutmaq» for take a street (now «getmək (küçə ilə, yolla)»), «Muzeyə metroya min» (maybe «metro ilə get»), «yolunu itirmiş» against «yolunu azmış»,
  «işıqfor» against spoken «svetofor», «aptek» against «əczaxana», «Muzeyə necə gedim?» against «necə getmək olar?», «Sol soldur, sağ da sağdır»,
  «Ümumdünya İrsi siyahısına daxil edilib» («salınıb»), «şəhadət barmağı» against «işarə barmağı».
- u14: «papaq geyir» (chosen) against «qoyur», «ilıq» can sound lukewarm (alternative «mülayim»), «şlyapa» is a Russian loan, «Çətir lazımdır?» against
  «Çətir götürüm?», «mübtəda» is a grammar word the course had not used, «yumrulayaraq» against «büzərək».
- u15: «məclis» against «şənlik» for party (the phrasal verbs content and unit 16 also say «məclis»), «Kəsinti oldu» against «İşıq kəsildi», «Həyəcanlı idin?» can
  mean excited (alternative «narahat»), «bağça» reads as a kindergarten, «idilər» is formal where speech says «idi», «bəd» in «bədbəxt» is a real word on purpose.
- u16: «Hə, etdim.» and «Yox, etmədim.» (real answers repeat the verb, «elədim» is an option), «Heyf!», «Film xoşuna gəldi?» against «zövq aldın», «Nəhayət, cümə günü gəldi!».
- Term splits that remain: place preposition «yer sözü» (units 4, 6, 13, grammar `g-a1-prepositions-place`) against «ön söz» (unit 10).
Two non-Azerbaijani findings: the English side had no error, and aunt and uncle are always the mother's side («xala», «dayı»; no «bibi», «əmi») in the cast.

## 2026-12-01 · Scope up to B2 and the size of A2, B1 and B2 units
The owner asked to finish the course up to B2 for now (C1, 32 units, waits). The spec gives cumulative vocabulary (A2 1,250, B1 2,400, B2 3,800 words),
which is about 30, 34 and 40 new words per unit; the level files in `docs/authoring/` carry these numbers. Stories stay at the lower end of the spec
ranges (A2 150 to 250 words, B1 300 to 400, B2 450 to 600, against 150 to 300, 300 to 600 and 500 to 900) with one choice page per B1 and B2 story
(the schema already supports `choice`; options converge), so a unit costs about what an A1 unit cost. Sentence limits follow `docs/content-rules.md`.
The waves are a rolling pipeline instead of fixed rounds: a unit starts when its grammar dependencies are committed (`docs/authoring/next_units.py`),
the first unit of a level waits for the last unit of the previous level (its function words and vocabulary count as known), and second readings run in
batches of two to four units. Idioms: every B2 unit teaches 3 to 5 as chunks, unit u-b2-22 about 40.

## 2026-12-02 · Second reading of A1 units 18 and 19 (the owner decides)
The reader changed 25 Azerbaijani values in 7 files (exact in-place edits, only Azerbaijani fields): the grammar word «obyekt», which the course had not
taught, became plain words in 8 places; «at» and «dot» are quoted (at is also a horse); a missing subject, a missing «Zəhmət olmasa», ambiguous word order
and one suffix glued to an English word were fixed. The English and the structure had no error.
Still doubtful (native review): «skrepka» in unit 18 (az.wikipedia says «dəftərxana sancağı», Baku says skrepka); «gələnlər qutusu» for inbox (Gmail
says «Gələnlər», Outlook «Gələn qutusu»); «yönləndirmək» for forward (only machine-translated pages as evidence); «Sənə bir sual verə bilərəm?» is correct but
sounds written, spoken would be «Səndən bir şey soruşa bilərəm?»; «həvəsli, sevincək» for excited; «Bu, Camden-dir.» (hyphen before a suffix on a Latin name
reads heavy); «Faylı əlavə etməmişəm!» is perfect tense for the English «I didn't attach it»; the title «E-poçt 101» is an English idiom; the email in
the story is `siz` («e-poçtunuza») and every spoken line is `sən`, explained in note n-a1-18-1; «Hannahdan» has no «Hannaha» counterpart in the course.
Other items of unit 19 are in `docs/authoring/doubts.json`. A note for the process: units are hand-formatted compact JSON, so readers edit exact string
literals in place (the cold-read template says so since 2026-12-01).

## 2026-12-01 · Today mission inputs, light day and side column (audit gaps 1, 2, 10)
- **Queues are pure** (`src/engine/mission-queues.ts`). The input queue offers one candidate per kind (a dialogue, a listening drill, the newest openable story,
  a reading), the output queue one per kind (a role-play, a writing task, say-it, timed talk), so the long list does not win the random pick. The builder still
  prefers listening and dialogues, so stories reach the input block on the light day and the side card. A kind is not repeated on two days in a row while another
  is open, and a game is not repeated on two days in a row (a game played yesterday counts too).
- **No new table.** Done evidence is the xp ledger (`story:<id>`, `game:<id>:<date>`), the attempts (`lab-episode-<dialogue>-`, `lab-roleplay-<dialogue>-`,
  `lab-say-`, `lab-dictation-`, `lab-numbers-`, `lab-pairs-`, writing task ids), the stamps and the weekly reflection row. Stories, episodes, role-plays and
  writing tasks count as done once; drills, say-it and timed talk only for the day. `lab-ids.test.ts` pins these id formats against the lab builders.
- **Block status.** Input, output, game, checkpoint and reflection blocks turn done from the evidence of the day and stay done; `completeMissionIfDone` reads the
  same evidence, so the +20 XP still arrives when every block is done. The first day has no input, output, game or checkpoint block (its reason line says lessons
  only), which keeps the first-day journey as it was.
- **Warm-up phrase** is a chunk the learner has met (unit finished or two lessons done), whole phrases only, chosen by date. It shows on a warm-up that has cards;
  a warm-up with no cards is still dropped.
- **Light day.** Setting `restWeekday` (0 Sunday to 6 Saturday, null by default, Learning section). That weekday becomes day type `weekly` (catch-up still wins), and
  the next such date is planned as a streak rest day with `planRestDay` (one per ISO week), so a missed light day keeps the streak. The label is «Yüngül gün», not
  «Bazar günü», because the learner picks the day. The Sunday reflection card is unchanged.
- **Level check.** Due when every authored unit of a level is done, no stamp exists and a question bank exists; the lowest such level within one level of the
  learner's own. The block carries the finished level, not the level of the next unit. It cannot be dismissed, so it is offered only on the day after a unit was
  finished, on the light day, or when no lesson is waiting. The monthly mini checkpoint is not built (the builder has no such block).
- **Failure.** Plan inputs load through a dynamic import; if they fail the day falls back to lessons, review and fix-it. Side cards that fail to load are hidden.
- **Side column** is one panel with up to four optional rows: the newest story whose reading lesson is done and whose questions are unanswered, one media pick for
  the level, the level forecast (hidden when no date is within three years) and a real English idea per level band. The character message of F02 is not built.

## 2026-12-02 · Second reading of A1 unit 17 (the owner decides)
The reader read 412 strings cold and changed 13 values in 3 files: a bureaucratic «nəzərdə tutulur» became «işlənir», a verb defined as a noun was fixed,
a «speak» instruction on a writing task became «yaz», «ağıl» became «düşüncə» for mind, and a colon that read as «do not do: went» was reworded. The categorize
instruction now says «qrupa yerləşdir» in every unit (units 16, 18 and 19 said «qrupa at»). English and structure had no error.
Still doubtful (native review): «səsim batdı» for losing one's voice (alternative «səsim tutuldu»); w-gig «kiçik konsert» (a gig is not always small, alternative
«klub konserti»); «gurultulu» for a loud place (alternative «səs-küylü», it is the course gloss since unit 7); the respelling «fiil» for feel is the Turkish word for verb;
w-crowd «izdiham» suggests a crush; «Evə götürdün?» (alternative «Evə gətirdin?»); «bacısı ilə fəxr edir» (ilə can read as together with); «musiqi hazırlayır»
(alternative «musiqi yaradır»). Author doubts that stay: «Səhnədə yanımda idi», «Onu klubda qoyub gəldim!», the title «Qısa hekayə necə danışılır».

## 2026-12-02 · Level check from Settings, goals and interests (audit gap 3)
- **Own route.** `/level-check` (lazy) reuses the onboarding placement screens and the result screen; it is not a mode of `/welcome`. Without a finished
  onboarding it redirects to `/welcome`. An unfinished check resumes after a reload, a finished one starts over. The Settings row says when the level was last
  checked (`profile.levelCheck {at, level}`) and its button reads «Səviyyəni yoxla» before the first check and «Səviyyəni yenidən yoxla» after.
- **Moving.** Accepting a result rewrites `startUnitId` and `startLevel` (the level of the chosen unit) in one transaction; finished units, cards and XP are never
  touched (asserted in tests). A result below the learner's place never moves them back: it shows a short-check note and keeps the place; going back is only possible
  by choosing an earlier unit behind a dialog that says nothing is deleted. Today's stored mission is deleted after a move only when no block is done or doing.
- **Top level.** The check's top level is the highest level of the bank that has at least 6 items (`placementTop`), so B1 and B2 items added later extend the check
  without code changes; a capped result says the real level may be higher. The real bank still tops out at A2: B1 and B2 items are a content task that waits for their
  units (the vocabulary items reference real word ids).
- **Goals and interests count.** A small map adds goals to interests (work: business, money; travel: travel, food; study: study; fun: film, games, music). Media
  suggestions, the Today side cards, the «real English» idea and the daily extras prefer fitting items when at least 4 fit (2 in the three-idea band), otherwise the
  whole pool; the media hub only reorders and never filters, and says so with a link to Settings. Date-hash picks stay deterministic.
- **Test fix.** The palette theme e2e test chose the first result with Enter, which raced the lazy dictionary index (a dictionary hit sorts before the Appearance
  group once the content is cached by the Today page). It now picks the «Görünüş: Qaranlıq» option explicitly.

## 2026-12-02 · Second reading of A1 unit 20 (the owner decides)
The reader changed 9 values in 4 files: the categorize instruction says «qrupa yerləşdir», the yes-no question is «bəli-xeyr sualı» everywhere (unit 7 too), the lesson title
names «Sual sözləri», «sual yoxdur» (read as no problem) became «sual verən yoxdur», «Bir dəqiqə, zəhmət olmasa» (the unit-12 phrase for wait a moment) became «bir dəqiqə
danış, zəhmət olmasa», «kodu sevirəm» became «kod yazmağı sevirəm», «arzumdakı iş» became «xəyalımdakı iş». The English line «One minute, please.» is ambiguous alone
(wait a moment) but clear in its story context, so it stays.
Still doubtful (native review): «Doğrudur?» (alternatives «Doğrudan?» which units 7 and 17 use for really, «Düzdür?»); «doğulmuşam» against the formal «anadan olmuşam»;
«Nə vaxt başlaya bilərsən?» against «Nə vaxtdan başlaya bilərsən?»; «London mənim arzumdur» against «xəyalımdır»; the coined «kim edir sözü» for the subject (about 13 places,
alternatives «işi görən söz» or just «kim»); «köməkçi söz» in the grammar against «köməkçi feil» in the app labels; the title «Bağlayıcı sözlər» against the school term
«bağlayıcılar»; «but ... fərqi göstərir» (alternative «ziddiyyəti göstərir»); the contrast «doğru» (true) against «düzgün» (right).

## 2026-12-02 · Second reading of A2 units 01 to 03 (the owner decides)
The reader changed 58 values in 16 files: noun phrases built word for word from English («gediş ekranı» became «gediş tablosu», «keçid tərəfdə» became «keçidin yanında», «rəsmi əməkdaş»
became «pasport nəzarəti əməkdaşı»), a Turkish term («yol tarifi» became «yol göstərişi») and a Russian calque («kontaktsız» became «təmassız», 7 places), terms re-coined
instead of reused («bəli/xeyr», «əməl», «naməlum adam»), missing cases in the gloss pattern «X «english» deyilir», and stiff official wording in everyday scenes
(«telefonla əlaqə saxladı» became «zəng etdi»). The repeated mistakes are in `docs/authoring/content-brief-rules.md` for the next authors. English and structure had no error.
Still doubtful (native review): «məcməyi» for the security tray (alt «qab»); the «əməkdaş» family at passport control (a Baku speaker may say «sərhədçi» or «polis»);
«pasportunuza baxa bilərəm?» (an officer says «Pasportunuzu göstərin»); «keçid» for aisle (alt «dəhliz»); «qəbul masası ; resepşn» against «resepsiya»; «açar kartı» (about 12 uses,
alt «otaq kartı»); «Otaqdan çıxış saat neçədədir?»; «Heç də narahat etmirsiniz.» and «Of, yox!» as best guesses; «təmassız» (from news and bank pages, not a dictionary);
«toxundur» for tap (alt «yaxınlaşdır»); «dayanacaq» for Tube stops (Baku metro speech says «stansiya»); «yolun izahı»; «pik saat» (alt «tıxac saatı»); «yeraltı metro» is redundant;
the title «Londonda gəzmək» reads like sightseeing (alt «Londonda yol tapmaq»); announcements in `sən` (st-a2-03-p7, ch-mind-the-gap) where a loudspeaker says «diqqət edin»;
the officer role-play in `sən` against the receptionist role-play in `siz`; one security moment says «ayaqqabılarını çıxar» in an example and «çıxarın» in the chunk;
«replika» in ex-a2-02-029 and unit 4 (earlier units say «sətir»).

## 2026-12-02 · Second reading of A2 units 04 to 07 (the owner decides)
The reader changed 61 values in 19 files and applied the voice table of `docs/authoring/story-bible.md` (Hannah and Kamran are `sən`; only Olivia and the waiter role-play are `siz`): the dialogue of
unit 5 and its note were switched to `sən`. Terms were unified («sətir» for «replika» in four units, «qısaltma», «bəli-xeyr», «ifadə» for a multi-word phrase, «iş təqvimi» for the Russianism «kalendar»),
word-for-word noun phrases were rewritten («günün yeməyi», «maraqlı şəhər», «qayka açarı»), and elliptical notes were made plain. The repeated mistakes are in `docs/authoring/content-brief-rules.md`.
Still doubtful (native review): «təcrübəli» for senior (rank lost; alt «aparıcı» or «senior»); the Windows pun in u04 p13 works only through the note; «məzəsiz zarafat» (alt «soyuq zarafat»); «müdirin» (alt «rəhbərin»);
«Nə iş görürsən?» can also be heard as what are you doing now (alt «Nə işlə məşğulsan?»); «incə» for a thin laptop (alt «nazik»); «həyəcanlı» kept for films; «pab» spelling; «qəlyanaltı» and «ilk yemək» for a starter
(Baku menus say «birinci yemək» for soup); «sobada bişmiş ət»; «Günün yeməyi»; «fıstıq» for peanut may read as pistachio; «səsə almaq» (alt «yazıya almaq»); «Səsi yüksək olur?» (alt «Səs-küy çox olur?»);
«konsert verdi» is a witnessed past while Kamran retells (alt «verib»); «üçüncü forma» exists only in u-a2-07 (the course otherwise says «əsas forma», «keçmiş forma»); «Gününüz xeyir» for good afternoon (formal alt «Günortanız xeyir»).
Noticed, not changed: `src/engine/respell.ts` generates respellings that equal real Azerbaijani words («diş» dish, «fiş» fish, «pay» pie, «tip», «tel» tell, «fiil» feel, «kam» come, «get»): the fix belongs in the generator's
table, listed in PROGRESS; English-side notes: «Lovely. Enjoy your meal!» comes before the food in dl-a2-06-2-l7, the examples of ch-have-you-ever-met-a-famous-person contain no person, «safe» can also be a noun, and «you should pay» in a pub is really «must».

## 2026-12-12 · Owner redirect: free navigation, ready data, less hand authoring
- **Owner's words** (summary): continue, skip tests and write only the app code; make the app free (no "finish this to open that", jump
  anywhere); research world practice and ready resources instead of hand-writing; many more words and verbs, taken from the internet and
  fitted to our UI; senior UX, a UI closer to common practice. This overrides golden rule 4 (verify gate) and rule 3 (phase order) for this
  stretch. Nothing was deleted or weakened in the test files; they were simply not run, and a few (unit-status lock cases, Today layout)
  may now fail and need an update. "Backend" was read as the data layer and build scripts (golden rule 1 still holds: no server).
- **No locks.** `unitStatuses` marks every authored unit `open` except the first unfinished one (`current`, the suggestion). The locked
  banner in `unit.route.tsx` and the `locked` status type stay as dead code on purpose (smallest diff).
- **Word bank from open data, not authored.** `scripts/content/fetch-sources.ts` downloads Wiktionary (kaikki.org: English entries with
  Azerbaijani translations, and Azerbaijani entries whose first gloss is one short English word, inverted), CEFR-J and Octanove levels,
  FrequencyWords, ipa-dict US and UK, Tatoeba aze-eng pairs. `build-lexicon.ts` joins them: only translations written by people, Latin script
  only, a small blocklist for vulgar words, Tatoeba's Cyrillic schwa fixed. Level = CEFR-J, else Octanove, else frequency band; phrases never
  start below B1; function words sort after content words. Output lives in `public/lexicon/` (not `content/`) so the content validator and the
  hashed content build stay untouched. Offline: runtime `CacheFirst` for `/lexicon/*.json` (not precached).
- **Known limits of the word bank.** About 2,800 CEFR-J words have no Azerbaijani translation in Wiktionary and are absent (a later,
  clearly labelled gap filler could be a local NLLB model, not done). A word shows at most four translations in Wiktionary's order, so the
  first sense is not always the most common one; the page says so. Tatoeba's Azerbaijani is volunteer written and not reviewed by us.
- **Practice without authoring.** `word-practice.ts` turns entries into ordinary `Exercise` objects (meaning pick, reverse pick, listen
  pick, typed translation, cloze from the example; sentences: build and dictation) so `LabRunner` gives XP, feedback and a summary for free.
  Finishing a session adds the practised words and sentences as own cards (`customItems`), so the SRS takes over.
- **UI direction.** Today: one hero card for the next step, three stat pills, the rest of the plan as a quiet list, then a free-choice tile
  grid ("Özün seç"). Map: a winding path of round nodes with a progress ring and a "Başla" bubble on the suggested unit, level chips to jump.
- **Paused:** hand authored units A2 14 to 20, B1, B2 (token cost). The word bank, sentence practice and the media hub cover the volume;
  authored units stay the guided route for A0 to A2.
- **Games for everyone.** `loadGameSetup` pads the in-memory input with the first A0 and A1 words when the learner has fewer than 40 word
  cards (nothing is written) and loads the Tatoeba sentences. The four games that needed finished lessons now fall back: sentence train
  builds tiles from A1/A2 Tatoeba sentences of 3 to 8 words, trap words uses every authored false friend (own cards first; entries whose
  trap equals the truth are skipped), minimal pair duel uses all pairs when the known words give fewer than the round needs, word Lego
  uses known compounds first and the rest after. All eight games open for a brand-new learner.
- **Unit page and summaries.** `/unit/:id` is a hero card (unit number, level, minutes, progress bar, one "Başla/Davam et/Təkrarla"
  button), lessons as tappable rows with a numbered or ticked circle on the left column, and story, words, grammar and media on the right
  from the `lg` width. The lesson and review summaries use the same indigo hero card with a chunky bottom shadow (brick for a failed boss).
- **Lint.** The repo forbids comments in code; the new files follow that. `fetch-sources.ts` and `build-lexicon.ts` handle untyped external
  JSON, so eslint's `no-explicit-any` and the `no-unsafe-*` rules are off for those two files only (`eslint.config.js`).
- **Resources.** 12 ready sites and tools were added to `content/resources/sites.json` (ELLLO, ESL Lab, Rachel's English, Forvo, Language
  Reactor, Reverso Context, Vocabulary.com, HiNative, Tandem, LibriVox, Perfect English Grammar, Voscreen); `validate:content` has 0 errors.
- **Credits.** Wiktionary, Tatoeba, CEFR-J/Octanove and FrequencyWords are listed in `ASSET_CREDITS` (always shown), because the word bank is
  not tied to authored word sources.
- **Topic packs and gap fill (word bank v2).** `fetch-sources.ts` streams the English Wiktionary dump a second time into
  `data-raw/wikt-en-meta.jsonl` (first English gloss and the categories and topic tags of the first three senses, only for words in CEFR-J,
  Octanove or the frequency top 15,000). `build-lexicon.ts` assigns 15 topic packs (`k` field) from the categories of the FIRST sense of the
  FIRST entry of a word and part of speech only: using every sense put "car" under IT and "man" under school. Function words get no topic.
  The packs are small and precise (family 32 up to work 230) rather than large and noisy. CEFR-J and Octanove words that have no Azerbaijani
  translation are now kept as entries with `a: []` and an English definition `d` (4,733 entries, shown muted with an English gloss; practice
  sessions skip them; own cards use the definition as the back). Total 13,064 entries. Verb examples must have the base form after a verb
  context word (to, I, you, can, ...), because plain token matching paired the verb "man" with "That old man is a fussy eater".
- **Phone pass (2026-12-12).** Swept 48 routes at 320, 360, 390 px and 740x360 landscape with touch emulation (scripts lived in the session
  scratchpad, not in the repo): no horizontal overflow, no console errors, no target under 24 px, and a hit-test of every interactive
  element (3,000+) found one real bug: the progress-ring SVG on the map nodes swallowed taps (now `pointer-events-none`). Fixes: segmented
  controls wrap below `sm`, map labels shrink with the viewport, credits links are 24 px high. Labs (listen, pronounce, speak, practice) and
  the games now load `loadLabTexts(..., { open: true })`: with fewer than four reached units the first four units count as available, and
  with fewer than 60 sentences A1/A2 Tatoeba sentences are added, so no lab says "material will come". `/media` defaults to all levels
  (it showed 1 of 206 resources at level A0), filters and the method panels are collapsed on phones. All 207 resource URLs were fetched:
  206 answered (4 sites return 403 to bots), `perfect-english-grammar.com` timed out twice and was removed. There is no embedded video
  player: videos open in YouTube in a new tab (`rel=noopener`). Not verified without a real device: soft keyboard in the falling game, device
  voices for word audio, PWA install and offline use.

## 2026-12-14 · Deployment and access gate
- **Context:** the app is published on a private server and the owner wants a login in front of it. The app itself stays static and frontend only.
- **Decision:** the image is nginx serving `dist`, with a small dependency-free Node service (`deploy/auth/server.mjs`) beside it. nginx asks the service (`auth_request`) whether the request carries a valid session cookie and redirects page loads to `/login` otherwise. One account from environment variables (email, scrypt hash, cookie secret), no registration. Manifest, icons and robots files stay public so installation works.
- **Why:** a gate in front of the app keeps the rule that the app has no backend and no accounts in its data model, while keeping strangers out.
- **Consequences:** the service worker serves the installed shell without asking the server, so the gate protects the first load and any content that is not cached yet. The session cookie lasts 180 days. `/login` and `/logout` are excluded from the service worker navigation fallback. Credentials live only in `/opt/language/.env` on the server. A push to main builds the image and rolls it out (`.github/workflows/deploy.yml`); the `ci` workflow runs on pull requests and by hand.
