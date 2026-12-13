# 04 · Features and acceptance criteria

Feature IDs (`F01`…) are referenced by build phases and tests. "AC" = acceptance criteria;
every AC should become at least one automated test (unit, component or e2e).

Global rules for all features:
- All learner-facing text is Azerbaijani (with progressive English, 07-ui-ux §6).
- Every English sentence has: audio (US + UK), tap-to-translate (Azerbaijani), and where
  relevant word-level lookup.
- Keyboard-complete on desktop; touch-complete at 360 px.
- Data writes are immediate (IndexedDB); a crash or refresh never loses more than the current step.

---

## F01 · Onboarding and placement

Flow (≤ 5 minutes before the first real learning step):
1. Welcome (one screen: what this is, how a day looks, "Başla").
2. Profile: name (optional), default accent (US/UK, with a 3-second audio sample of each),
   daily goal (30/45/60/90 min; default 60), preferred study time (for the reminder file).
3. Goals and interests (multi-select chips; preselected from the learner profile:
   speaking, work, travel; business, music, IT, films, games).
4. Placement: "Sıfırdan başla" (A0) or "Səviyyəmi yoxla" (adaptive test, 8–15 min:
   vocabulary yes/no with pseudo-words for guessing control, then grammar and reading items,
   then listening; stops early when confident). Result: suggested start unit plus an explanation.
5. First micro-lesson immediately (3 minutes, guaranteed success), then the Today screen.

AC:
- [ ] Onboarding can be completed with keyboard only and on a 360 px screen.
- [ ] Choosing A0 lands on u-a0-01 lesson 1; the placement result can be overridden.
- [ ] Placement uses pseudo-words; claiming to know pseudo-words lowers the vocabulary estimate.
- [ ] All answers persist; refreshing mid-onboarding resumes at the same step.
- [ ] Onboarding can be re-run from Settings without deleting progress (only goals and placement change).

## F02 · Today ("Bu gün"): the daily mission

The home screen. Shows today's mission built by the session builder (05-daily-session):
a vertical timeline of 4–6 blocks with estimated minutes (Review 15 → New lesson 20 →
Practice/Game 10 → Input 10 → Fix-it 5), each startable on its own.
Also: streak and freeze status, due-review count, "continue story" card, next media pick,
level forecast, and a one-line message from a story character (contextual, never guilt-tripping).

AC:
- [ ] The mission total matches the daily goal ±10%.
- [ ] Each block shows its strand and purpose in one short line.
- [ ] Completing blocks updates progress instantly; the mission survives reloads.
- [ ] "Qısa gün" (short day) button builds a 10–15 min mission (review + 1 micro-lesson).
- [ ] Finishing the mission locks nothing: Today offers "Davam et" (next lesson, next review batch) at once, and a skipped day costs nothing but the streak rules.
- [ ] With zero due reviews and a finished unit, the mission still has meaningful content (next unit, reading, games).
- [ ] Late-night mode (after 23:00 by default) shifts weight from new items to review.

## F03 · Journey map and course

- **Map view:** stylised route Bakı → London → Edinburgh → New York → San Francisco → Bakı.
  Each level is a region; units are stops. Current position is clear; completed stops show
  their stamp; locked stops show what is needed to unlock.
- **Level view:** list of units with progress rings, can-do statements and estimated hours.
- **Unit view:** can-do goal, lessons (with status), story episode, words and chunks in the unit,
  grammar points, media picks, boss quiz, "skip test" option.

AC:
- [ ] Map renders at 360/768/1280 px without horizontal scroll; a list fallback is available and accessible.
- [ ] Unit unlocking follows 02-curriculum §2 (boss pass or 70% + skip test).
- [ ] Every unit page loads in < 300 ms on a mid-range laptop after its content has been cached.

## F04 · Lesson player

The core screen. Full-focus layout (07-ui-ux §5.4): top progress bar, one step in the centre,
bottom action bar with the primary button and keyboard hints.

### Step types

Teaching steps:
- `intro-word`: word card: image, word, respelling/IPA, audio US/UK, meaning, example, mnemonic (if any), "Mən bunu bilirəm" option.
- `intro-chunk`, `intro-grammar` (discovery → rule → contrast), `story-page`, `dialogue`, `culture-note`, `tip`.

Exercise steps (`ExerciseType` in 09-data-model):

| Type | What the learner does | Skill | Answer checking |
|---|---|---|---|
| `mcq-meaning` | EN word or sentence → choose the AZ meaning | recognition | exact option |
| `mcq-reverse` | AZ → choose EN | recognition | exact option |
| `image-pick` | Hear/see word → choose the picture | recognition | exact option |
| `listen-pick` | Hear audio → choose the word or sentence | listening | exact option |
| `listen-type` | Hear a word → type it | listening + spelling | normalised + typo tolerance |
| `dictation` | Hear a sentence → type it | listening | token diff; partial credit |
| `translate-type` | AZ sentence → type EN | production | accepted variants + normalisation |
| `cloze-type` | Sentence with a gap → type the word | production | accepted variants |
| `cloze-choice` | Sentence with a gap → choose | recognition | exact option |
| `build-sentence` | Drag/click word tiles into order (with distractor tiles) | syntax | token sequence; variants allowed |
| `reorder` | Reorder given chunks (no distractors) | syntax | sequence |
| `match-pairs` | Match 4–6 pairs (EN–AZ, word–picture, question–answer) | recognition | all pairs |
| `transform` | Rewrite a sentence (tense, voice, reported speech) | grammar | accepted variants |
| `error-spot` | Tap the wrong word | grammar awareness | index |
| `error-correct` | Tap the wrong word, then fix it | grammar | index + accepted fix |
| `categorize` | Drag items into 2–4 buckets (countable/uncountable, a/an/the) | discrimination | all placements |
| `true-false` | Statement about a text/audio | comprehension | boolean |
| `dialogue-choice` | Choose the best reply (often politeness/register) | pragmatics | option with explanation |
| `minimal-pair` | Hear one of two similar words → choose | perception | option |
| `stress-tap` | Tap the stressed syllable | pronunciation | index |
| `order-events` | Order story events | comprehension | sequence |
| `explain-why` | Choose the reason for an answer ("why *the* here?") | metacognition | option |
| `spell-scramble` | Arrange letters | spelling | string |
| `speak-aloud` | Read/say aloud, then hear the model, then self-rate | speaking | self-rating |
| `shadow` | Shadow a line or a sequence of lines | speaking/fluency | self-rating |
| `timed-talk` | Speak on a topic for N seconds (4/3/2 at B1+) with chunk hints | fluency | self-rating + checklist |
| `free-write` | Write 1–10 sentences on a prompt; checklist + model answer + rubric | writing | auto-checks (length, required chunks, banned errors) + self-rating |

Behaviour:
- **Check → feedback → continue.** Feedback shows correct/incorrect, the right answer, an
  Azerbaijani explanation (`explainAz`/`wrongAz`), audio of the correct sentence, and "Niyə?"
  for a deeper explanation link (grammar handbook).
- **Retry loop:** wrong items return later in the same lesson (after 3–5 steps) in a different format.
- **Hints:** first hint (first letter / show one tile / slower audio), second hint (translation).
  Using hints = Hard rating.
- **Typo tolerance:** Levenshtein distance ≤ 1 for words ≥ 5 letters counts as correct but
  shows "Az qala, yazılışa bax" and tags `spelling`.
- **Answer normalisation:** case, whitespace, punctuation, curly quotes, contractions
  (I'm = I am), US/UK spelling pairs, number words vs digits, optional articles only where the
  item marks them optional.
- **Accent switch** (A key) on every audio; **speed** 0.6/0.8/1.0/1.2.
- **Translation peek** (T key) for any English sentence; peeks are logged (used for difficulty).
- **Exit any time;** progress is saved per step; resume returns to the same step.
- **End of lesson:** summary (accuracy, new items, XP, one "you learned" highlight sentence),
  one short celebration, next step suggestion. The last exercise is chosen to be one the
  learner is very likely to get right (peak-end rule).

AC:
- [ ] Every step type has a component test (correct, incorrect, hint, keyboard path).
- [ ] Answer normalisation has unit tests for every rule above (≥ 60 cases).
- [ ] No more than 3 consecutive steps of the same exercise type.
- [ ] A wrong item reappears in a different format before the lesson ends.
- [ ] Lesson progress survives reload at any step.
- [ ] Keyboard: 1–6 choose options, Enter check/continue, Space play, Shift+Space slow play, A accent, T translation, H hint, Esc exit (with confirm).

## F05 · Review (spaced repetition)

- Review queue = due cards (FSRS) ordered by retrievability (lowest first) with interleaving
  constraints; sized by batch (setting), never by day; can be split ("15 dəqiqəlik təkrar").
- Card formats per kind (01 §3); format chosen by stability: low stability → recognition,
  higher → recall/production/listening.
- Ratings inferred automatically (01 §3) with an "undo last answer" button (in case of a misclick).
- **Leech rescue** flow for cards failed ≥ 6 times.
- **Catch-up mode** after missed days: splits the backlog into calm batches, most at-risk items
  first; the learner sees a calm message, never a scary number, and can always continue with
  the next batch at once.
- Forecast: next 7 days of review load (small bar chart).

AC:
- [ ] Scheduling is computed by `ts-fsrs` through `src/engine/srs.ts` with an injected clock; unit tests cover new/learning/review/relearning transitions.
- [ ] Undo restores the exact previous card state and log.
- [ ] Catch-up batches hold at most 1.5× the normal batch size, and the next batch is offered right away.
- [ ] Desired retention and batch sizes from Settings are respected; nothing is capped per day.

## F06 · Words: word bank, dictionary, word detail, lists

- **Word bank:** all items the learner has met, filterable by level, unit, kind, mastery,
  tag (business, music…), "difficult", "leeches", "starred".
- **Dictionary:** the full local lexicon (including not-yet-learned words), search by EN or AZ,
  with a "add to my cards" button. Unknown words from stories can be added in one tap.
- **Word detail:** meanings, IPA US/UK, respelling (A0–A2), audio, examples with audio,
  collocations, word family, synonyms/antonyms, false-friend warning, mnemonic, personal note,
  personal example, card states, review history, "YouGlish-də dinlə" external links (US/UK).
- **Personal lists:** create lists (e.g., "Interview words"), add items, practise a list.
- **Custom cards:** add a word or phrase you met in a film; the app looks it up in the local
  lexicon, pre-fills meaning/IPA/examples if found; otherwise the learner fills a simple form.
- **Sentence mining:** save any sentence from stories/dialogues as a sentence card.

AC:
- [ ] Search returns results in < 50 ms for 10k entries (MiniSearch index built at build time).
- [ ] Azerbaijani search is diacritic-insensitive as an option ("seher" finds "səhər").
- [ ] Custom cards enter the FSRS queue like any other item.

## F07 · Grammar handbook

- All grammar points by level, each with: one-line summary (AZ), discovery examples, rule,
  form tables, timeline/diagram, Azerbaijani contrast, common errors, "test yourself" (5 items),
  related points, units where it is taught.
- Special visual explainers: tense map (all tenses on one timeline), conditionals ladder,
  in/on/at boxes, article decision tree, verb pattern families, irregular verbs table (with
  audio and a trainer, F32).

AC:
- [ ] Every grammar id referenced in the curriculum has a handbook entry before its unit ships.
- [ ] "Test yourself" results feed the mastery of that grammar point.

## F08 · Listening lab

- **Dictation** (word, sentence, paragraph) with diff view.
- **Minimal pairs** trainer (sets from 03 §1), including "reaction mode" (fluency).
- **Numbers and spelling** trainer (prices, phone numbers, dates, times, emails, spelled names).
- **Episodes:** every unit dialogue and story available as audio-first, with transcript reveal
  modes (hidden → gaps → full) and per-line replay.
- **Speed and accent** controls everywhere; A/B switch US/UK on the same line.
- **Narrow listening:** play several short texts on the same topic back to back.

AC:
- [ ] Diff view highlights missing, extra and misspelled words separately.
- [ ] Number trainer generates items procedurally (seeded) with correct audio text (e.g., "£14.50" → "fourteen pounds fifty").

## F09 · Pronunciation lab (no microphone)

- Sound library: each English sound with articulation guide (Azerbaijani text + simple SVG
  mouth diagram), example words, minimal pairs, "where Azerbaijani speakers slip".
- Stress trainer (`stress-tap`), weak forms, connected speech (perception), US vs UK contrasts.
- Shadowing playlists built from the learner's current unit.
- External practice links: YouGlish per word (US/UK filters).

AC:
- [ ] Every phoneme in 03 §1 has at least 10 minimal pairs or example items with audio.

## F10 · Speaking studio (no microphone)

- **Role-play:** dialogue scripts where the learner is Kamran (or another role). The partner's
  line plays; the learner's line appears with a "say it" timer; then the model plays; self-rate
  (Asan/Normal/Çətin). Variants: lines hidden (AZ hint only) at higher levels.
- **Say it before you see it:** AZ prompt → speak aloud → reveal EN → self-rate. Feeds chunk cards.
- **Timed talk:** topic card + 5 useful chunks + timer (60–120 s at A2, 4/3/2 at B1+).
  After: a checklist ("Did you use 3 chunks? Did you use past tense?") and a model answer to
  read and shadow.
- **Shadowing studio:** from any audio in the app.
- **Daily think-aloud** (A2+): describe your day/plan in English for 1 minute (prompt card).
- **Pronunciation self-check** prompts after shadowing ("Did you say /θ/?").

AC:
- [ ] No feature requests microphone permission (test: `navigator.mediaDevices` is never called).
- [ ] Self-ratings of role-play lines update the linked chunk cards.

## F11 · Reading

- **Story serial:** episode per unit (02 §3), illustrated, tap any word for meaning
  (lemmatised lookup), tap a sentence for translation, audio per paragraph (read-along
  highlighting), optional highlight of target forms, comprehension questions, branching choices (B1+).
- **Easy reading library:** extra graded texts per level at ≥ 98% known words (fluency), on
  interest topics (business news-style, music stories, tech explainers, film/game reviews).
- **Reading modes:** normal, "focus line", speed reading (fluency, B1+).
- **Unknown-word handling:** tapped words get an "unknown" mark; at the end, "Add 5 new words to my cards?"

AC:
- [ ] Every story passes the coverage check at its position in the course.
- [ ] Word tap works on inflected forms (went → go, studies → study).
- [ ] Read-along highlights the current sentence in sync with audio (from audio pack timestamps or estimated timing).

## F12 · Writing studio

- **Ladder:** sentence building → guided paragraphs (frame with gaps) → free writing → rewrite.
- **Tasks per unit** (emails, messages, reviews, reports, posts) with: prompt, required chunks,
  word-count range, checklist, rubric (CEFR-style descriptors in AZ), model answer(s).
- **Automatic checks (local):** word count, required chunks present, banned learner errors
  (patterns per error tag, e.g., "more better", "I am agree", "informations"), capitalisation
  of I, sentence length, repetition warnings, US/UK spelling consistency.
- **Self-review:** learner compares with the model and ticks the rubric; outcome feeds writing mastery.
- **Templates library:** emails (request, follow-up, apology, complaint, introduction),
  meeting notes, cover letter, CV phrases, LinkedIn summary, product description.
- **External feedback link:** "Write & Improve" (Cambridge, free) as an optional external check.

AC:
- [ ] Error-pattern checker has unit tests for every pattern (true positive and false positive cases).
- [ ] Drafts autosave every 2 seconds and survive reload.

## F13 · Games arcade

All games use items the learner has already met (fluency and retrieval) and respect the same
card scheduling where relevant. Each round is 1–3 minutes.

| Game | Mechanic | Trains |
|---|---|---|
| Sürət raundu | 60 s, 4 options, streak multiplier | recognition speed |
| Söz Lego | Combine compound/word parts (foot + ball) | word formation |
| Cümlə qatarı | Build sentences from tiles against a timer (train cars = words) | word order |
| Düşən sözlər | Type the falling words before they land (audio or AZ cue) | recall + spelling |
| Qulaq ovu | Hear a word → hit the right card | listening |
| Tələ sözlər | Spot the false friend meaning | false friends |
| Minimal pair dueli | Fast perception: ship or sheep? | phonology |
| Artikl ustası | a / an / the / Ø rapid choice | articles |
| Prepozisiya parkı | in / on / at drag game with scenes | prepositions |
| Krossvord | Auto-generated from current unit words | spelling + recall |
| Söz axtarışı | Word search with themed lists | recognition |
| Milyonçu | 15 escalating questions with 3 lifelines | mixed |
| Boss döyüşü | Unit boss in game form (hit points = items) | mixed |
| Brend detektivi | What does this brand name mean? (Red Bull, WhatsApp…) | vocabulary curiosity (A0–A1) |
| Səhv ovçusu | Find the learner error in 10 sentences | grammar accuracy |
| Collocation bağla | Match verbs and nouns | collocations |
| Hekayə zənciri | Order the events of a story | comprehension |

AC:
- [ ] Every game has: rules screen (1 sentence + animation), keyboard controls, pause, results with the items missed (each linked to its word page).
- [ ] Games never introduce unseen items (test with a fresh learner: only A0-01 items appear).
- [ ] High scores are personal only (no leagues).

## F14 · Toolkits

Phrase banks with audio (US/UK), practice, and printable cheat sheets.
- **Business:** introductions, small talk, meetings (open/agree/disagree/interrupt/summarise/close),
  emails (by purpose), calls, presentations (signposting), negotiation, feedback, interviews,
  numbers/trends, polite refusals.
- **Travel:** airport, hotel, transport, directions, food, shopping, health, emergencies,
  money, small talk; offline "survival card" for the phone.
- **IT:** stand-ups, tickets, code review comments, PR descriptions, incident updates,
  documentation phrases, tech vocabulary by area (frontend, backend, data, product).
- **Music:** instruments, genres, describing songs, studio talk, gigs, music business
  (streaming, licensing, royalties, contracts, sync).

AC:
- [ ] Each toolkit section can be practised as a session (role-play, cloze, build).
- [ ] Toolkit items are linked to the units where they are taught and become cards when practised.

## F15 · Media hub and immersion log

- Curated resources by level and interest (11-resources): YouTube channels and topic searches,
  films, series, podcasts, games, songs (title/artist only, links out), websites and tools.
- Each resource card: level band, accent, topics, why it is good, **how to use it at this level**
  (subtitle strategy, episode length, tasks), link(s).
- **Subtitle ladder:** A2 Azerbaijani/Turkish/Russian subs or English subs on known content →
  B1 English subs → B2 English subs off for familiar shows → C1 no subs.
- **Immersion log:** quick add (what, minutes, type, with or without subtitles, mood).
  Counts for XP (capped) and for the forecast (50% weight).
- **Watch tasks:** optional tasks after a film/episode: 5 new words to add, a 3-sentence review
  (writing studio), shadow one scene from memory.
- "Mahnı ilə öyrən" (learn with songs): song list by level with links to the song on YouTube and
  a LyricsTraining search; no lyrics are stored or displayed in the app.

AC:
- [ ] Resource links open in a new tab with `rel="noopener noreferrer"`.
- [ ] Filters: level, type, topic, accent, length.
- [ ] Immersion XP is capped per day (06-gamification) so it cannot replace study.

## F16 · Error notebook

- Auto-collects every wrong answer with its error tags, the wrong and right answers, and the explanation.
- Groups by tag with counts and trend ("artikl səhvləri: bu həftə −30%").
- "Fix-it drill": 5–10 targeted items per tag (generated from the bank plus the learner's own past errors).
- Learner can mark an entry "understood"; it then enters normal spacing.

AC:
- [ ] The top error tag of the last 7 days feeds the daily mission's fix-it block.

## F17 · Global search (Ctrl/Cmd + K)

Search across words, chunks, grammar, units, stories, toolkits, resources and settings;
keyboard navigable; recent searches; Azerbaijani or English queries.

AC:
- [ ] Opens with Ctrl/Cmd+K and "/"; Esc closes; arrows + Enter navigate.

## F18 · Stats and progress

- Overview: current level and unit, words known (by mastery band), chunks, grammar points mastered.
- Skill radar (6 skills: vocabulary, grammar, listening, reading, speaking (self-rated),
  writing) with a short Azerbaijani explanation of each value.
- Activity heatmap (year), minutes per strand per week (four strands), streak history.
- Retention (true retention from the review log) vs target; review forecast.
- Level forecast (02 §1) with an explanation of the assumptions.
- Can-do checklist per level (ticked by checkpoint/boss evidence or self-assessment).

AC:
- [ ] Every number on the stats page has a tooltip/popover explaining how it is computed.
- [ ] Charts are accessible (data table fallback).

## F19 · Gamification

See 06-gamification. XP, levels, forgiving streaks with freezes, daily and weekly quests,
achievements, passport stamps, unlockable themes and bonus story episodes.

## F20 · Checkpoints and certificates

See 02 §9. Checkpoint flow, results, private printable certificate (print CSS, clearly
marked "NarEnglish daxili yoxlaması").

## F21 · Settings

Profile; accent (US/UK default); audio voice source (pre-built packs / in-browser HQ voice /
system voice); playback speed; daily goal; new cards per day; max reviews; desired retention;
respelling visibility; UI English ratio (auto by level or manual); theme (light/dark/system);
Calm mode (reduced animation/sound); sound effects on/off; keyboard shortcuts list; evening mode
time; data (backup/restore/reset); reminder file; credits; about.

## F22 · Backup, restore, export

- Export full user data as a versioned JSON file (`narenglish-backup-YYYY-MM-DD.json`).
- Import with validation, preview (what will change), and merge or replace.
- Automatic local snapshot weekly (kept in IndexedDB, last 4) for "undo a bad import".
- Export cards to Anki-compatible CSV (front, back, audio filename, tags).
- Reminder banner if no backup for 14 days.

AC:
- [ ] Export → reset → import restores identical state (round-trip test).
- [ ] Importing a backup from an older schema version runs migrations.

## F23 · Reminders

- Generate an `.ics` calendar file with a daily recurring "NarEnglish: günün missiyası" event
  at the chosen time (works with Google/Apple/Outlook calendars), frontend only.
- In-app: if the app is open at the reminder time, show a gentle toast.
- Optional Notification API only while the app/PWA is open (no push server).

## F24 · Credits and licences

Lists every data source with licence and attribution text (10-content-pipeline §1), the
TTS model licence, libraries, and fonts.

## F25 · PWA, offline and content packs

- Installable; app shell precached.
- Content and audio are cached per level on first use; "Download level for offline" in
  Settings shows sizes and progress; "Remove downloaded audio" frees space.
- Storage estimate shown (navigator.storage.estimate) and persistent storage requested
  (`navigator.storage.persist()`).
- Update flow: "Yeni versiya hazırdır, yenilə" toast; never interrupts a lesson.

## F26 · Focus mode and Pomodoro

Full-screen lesson player without navigation; optional 25/5 timer; break screen suggests a
30-second stretch or a song from the media hub.

## F27 · Notes, journal and reflection

- Notes on any item (word, grammar, story line).
- Learning journal (free text, optionally in English for writing practice).
- Weekly reflection card (Sunday): 2 questions, 1 minute; answers shown in stats over time.

## F28 · Help and shortcuts

- "?" opens the shortcut overlay. First-time tips appear once per screen (dismissable, never blocking).
- Help page in Azerbaijani: how the method works (short, with diagrams), FAQ.

## F29 · Daily extras

Word of the day, phrase/idiom of the day (level-appropriate), fun fact about English
(etymology, US vs UK), "Bu gün tarixdə" style music/tech fact, all from local content.

## F30 · Cheat sheets (printable)

Tense map, irregular verbs, prepositions, articles, phrasal verbs, email templates, meeting
phrases. Print CSS (A4), plus an on-screen view.

## F31 · Numbers, dates, time, money trainer

Procedural generation for both accents and formats (UK 14/03 vs US 03/14, £ vs $,
"half past" vs "thirty", 0 = "oh"/"zero").

## F32 · Irregular verbs trainer

Top 100 (A2) → 180 (B1) verbs: groups by pattern (sing-sang-sung), audio, games, SRS cards.

## F33 · Phrasal verbs explorer

By particle (up, out, off…) and by topic; meaning maps; examples with audio; cards.

## F34 · Level skip and re-placement

"Bu bölməni bilirəm" skip test for a unit (boss at 90% → mark items as known with long
initial stability) and a level placement re-test on demand.
