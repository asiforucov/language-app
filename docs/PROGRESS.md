# NarEnglish: progress log

Read this file at the start of every session. Update it at the end of every
session and before any pause. Keep it short and current.

## Current state
- 2026-12-12 (owner: "davam et", no tests, free navigation, more data, better UI): course is now fully open (`unit-status.ts` never returns
  `locked`), Today has a hero card + stat pills + a free-choice tile grid, the map is a path of round nodes (`UnitNode.tsx`), and a big
  **word bank** exists (`/lexicon`: 8,348 words and 1,294 verbs with Azerbaijani translations, IPA, forms, examples; 8,702 Tatoeba sentence
  pairs; practice sessions `/practice/lexicon` reuse the lab runner; words and sentences become own cards). Data: `npm run content:sources`
  then `npm run content:lexicon` -> `public/lexicon/*.json` (committed, 1.9 MB). Tests were NOT run or updated this session on purpose
  (owner's instruction); `tsc` is clean. Later the same day: the four locked games now open for everyone, the unit page and both summary
  screens got the hero look. The A2 hand-authoring pipeline (units 14 to 20, pending fixes) is paused: see DECISIONS 2026-12-12.
- Last session: 2026-12-02 (see the first bullets below for what is running).
- Phases 0 to 13 are built and tested; phase 13 closed on 2026-12-01 (notes, journal, Sunday reflection, Pomodoro, sound effects, install hint,
  optional in-browser voice, strict CSP and SPA fallback). Phase 14 (polish, audit, deploy): three adversarial UI reviews are done
  (core flow, knowledge and labs, tools and settings) and mostly fixed (DECISIONS "Phase 14 UI review" and its second round), the user guide
  exists (`docs/USER-GUIDE-AZ.md`, screenshots in `docs/guide-img`), Lighthouse desktop 96 / 100 / 100 / 100 (mobile Performance 67, accepted).
  Not done in phase 14: the first real deploy (the owner's own step, see section 13 of the guide), a fresh full `npm run verify`.
- Checks on the last tree (2026-12-02): lint and hygiene ok, `tsc` clean, 3544 unit tests green, content validation 0 errors (A0 8, A1 20 units),
  e2e 191 of 192 (the one failure was a load flake of the palette theme test: 12 of 12 pass alone), entry chunk 192.8 KB gzip.
- Entry chunk budget 200 KB gzip. Fixtures: `?fixture=progress` (finished A0 and A1 1 to 11, 400 cards) for reviews.
- Scope (owner, 2026-12-01 night: "b2 səviyyəyə qədər gəl bitir pls hələki"): finish the content up to B2 (A1 20, A2 20, B1 32, B2 32 units); C1 comes later.
  A rolling pipeline for A2 to B2 is in `docs/authoring/README.md` (rules file, level files, `next_units.py`, `unit_done.py`); three agents at most.
- PAUSED 2026-12-02 about 10:45 at the owner's request ("hələki saxla işi"); wait for "davam et". State: A1 is complete (20 units, read twice, audio, checkpoint bank).
  A2 has units 01 to 13 committed; 01 to 07 are read twice, audio is committed for all 13 (`audio:verify`: 98 packs, 15636 clips, 0 problems). The Today work (`f31fa31`) and the level check (`569c1bd`) are committed.
  Stopped at a safe point, nothing half written: the authors of A2 units 14 and 15 had written NO file yet (both have a plan; start them again with `make_task.py`; unit 14
  must not use the words u-a2-13 owns: w-receipt, w-spend, w-afford, ch-i-cant-afford-it, and needs «little» and «case» declared or reworded), and the second reader of units 08 to 12 applied no edit:
  its decided fixes for 08, 09 and 10 are in `docs/authoring/pending-fixes-a2-08-12.md` (apply them, then a new reader for the unread rest of 10 and for 11 and 12).
  Agent ids do not survive a new session: `python3 docs/authoring/next_units.py` says what can start, `git log` says what is done,
  `docs/authoring/story-bible.md` carries the facts and the voice table that every later unit must respect.
- The 5-hour account limit was hit on 2026-12-01 (reset 17:00 Asia/Baku) again on 2026-12-02 at about 00:05 (reset 00:10) and about 04:00 (reset 05:10) while three agents ran. Three agents at most.
- Doubtful Azerbaijani strings: DECISIONS ("Content to read": phase 12 readings parts 1 to 3) and `docs/authoring/doubts.json` (units 13 to 20) and DECISIONS "Second reading of A1 units ...".

## Next up after 2026-12-12 (owner's direction: free, data driven, no tests)
1. Word bank: DONE 2026-12-12 topic packs and English-definition gap fill (13,064 entries, DECISIONS). Still open: Azerbaijani for the gap
   entries (a local NLLB model or reviewed lists), word detail view with all senses, a "verbs" shortcut, example sentences per sense.
2. DONE 2026-12-12: all eight games open for a new learner (Tatoeba and fallbacks), unit page rebuilt (hero, progress, two columns),
   lesson and review summaries in the hero style. Still open in the same direction: stat pills on one row at 360 px, the lesson player frame
   and the feedback sheet in the chunky style, a Today "continue where you stopped" card.
3. Deploy and phone check (guide section 13). Run the tests once the owner asks for it; some may need updates (unit-status, Today).

## Open work after the feature audit (2026-12-01, independent read of the spec against the app)
Size S under an hour, M a few hours, L a day. "Blocks" means the learner cannot use the course; nothing here blocks except missing units.
DONE 2026-12-02 (f31fa31): 1. Today plans only warm-up, review, lessons, boss and fix-it (`mission-service.ts` passes empty input and output queues, no game or
   checkpoint slot, no rest weekday, `levelCheckpointDue` is false): strand mix and variety rules never run (F02, 05 sec 1-4) | L
DONE 2026-12-02 (f31fa31): 2. Today side column lacks the continue-story card, next media pick, level forecast and a daily "real English" suggestion | M
DONE 2026-12-02 (569c1bd): 3. No way to re-run the level check (nothing links to `/welcome` after setup); saved goals and interests are never read (F01, F34) | M
4. DONE 2026-12-01: a skipped unit now creates cards for every word and phrase (rated Easy), with tests (F34; `lesson-persistence.ts`)
5. The journey map is a list, not the illustrated route; no route-draw after a boss (F03, 07 sec 4.2) | L
6. Nine of the 17 games are missing: Prepozisiya parkı, Krossvord, Söz axtarışı, Milyonçu, Boss döyüşü, Brend detektivi, Səhv ovçusu,
   Collocation bağla, Hekayə zənciri (F13) | L
7. No drag and drop (`@dnd-kit` is installed, never imported): tiles, categorize and preposition scenes are click and keyboard only | M
8. No adaptive difficulty (92 percent up, 70 percent down, per 20 answers; 05 sec 5) | M
9. No leech rescue flow (`becameLeech` unused; F05) | M
DONE 2026-12-02 (f31fa31): 10. No UI for the weekly rest day (`planRestDay` in `streak.ts` is unused) | S
11. Unlockables (city themes, bonus episode, extra games by level), the Interests achievement group, quest kinds without an event source | L
12. Numbers trainer ignores accent and format (dollars only, no pounds, no date order, no "half past", no "oh"; F31, F08) | M
13. Listening and speaking leftovers: 10 minimal pairs per sound, narrow listening, daily think-aloud, US and UK contrasts, shadow
    playlists, self-check after shadowing (F08, F09, F10) | M
14. Easy readings (schema and loader exist, no UI, no content, no audio, questions have no home), focus-line and speed reading modes,
    the unknown-word prompt "add 5 words", per-sentence translation tap, sentence-level read-along, branching (F11, F06) | M to L
15. Palette skips toolkits, resources and settings and keeps no recent searches; word bank has no unit or topic filter; no first-time tips | M
16. Writing templates 6 of about 11, travel survival card, toolkit role-play practice, immersion log subtitle and mood fields, per-song
    LyricsTraining link | M
17. Conditionals ladder, verb-pattern and tense-map diagrams, prepositions and articles cheat sheets (F07, F30) | M
18. Progressive English reaches only navigation labels; instructions and explanations show one language (07 sec 6; matters from A2) | M
19. Irregular and phrasal verbs are not in the arcade; visual baselines cover Today only of the 8 key screens | S
20. Content: A1 17 to 20 (16 written), all A2 to C1 (144 units planned), generated lexicon and its scripts, placement bank 71 of 300 (capped at A2),
    checkpoint banks A1 to C1, idioms, false friends, cognates | L
Journeys of 12-testing sec 3: J2 (every step type in one lesson), J3 (undo in review), J8 (backup through the Settings screens) and J12
(visible focus) are only partly covered.
Code that differs from the spec (decide or fix): evening mode starts at 20:00 (spec: after 23:00); skip test passes at 80 percent (spec:
90); units never hard-lock (recorded decision); word lists page 80 rows (recorded decision); read-along highlights a whole paragraph;
Lighthouse mobile Performance 67 against 90 (accepted).

## Phase checklist
- [x] Phase 0 · Project setup
- [x] Phase 1 · Design system and app shell
- [x] Phase 2 · Schemas, content validation, data layer
- [x] Phase 3 · Engine core
- [x] Phase 4 · Lesson player and A0 content
- [x] Phase 5 · Onboarding, Today, session builder, review
- [x] Phase 6 · Audio packs (A1 units 9 to 20 content continues in waves)
- [x] Phase 7 · Course map, units, stories, dialogues, grammar handbook
- [x] Phase 8 · Words, dictionary, search, error notebook (generated lexicon postponed, see DECISIONS)
- [~] Phase 9 · Labs and A2 content (labs, new exercise types and journeys 6 and 13 done; A2 content, narrow listening and episodes open)
- [x] Phase 10 · Games arcade (8 games on known cards, hub, focus layout, journey 7)
- [x] Phase 11 · Gamification, passport, stats, checkpoints
- [x] Phase 12 · Toolkits, media hub, extras (4 toolkits with audio, read twice by independent readers; the owner's native review is open)
- [x] Phase 13 · PWA, offline, settings, reminders, credits, notes, journal, reflection, Pomodoro, sound effects, optional HQ voice
- [~] Phase 14 · Polish, audit, deploy (UI reviews and guide done; first deploy, full verify and phone check open)
- [~] Phase 15+ · Content A1 13 to C1 (units 13 to 16 written; 17 to 20, A2, B1, B2, C1 open)

## Content status
| Level | Units authored | Validated | Audio packs | Notes |
|---|---|---|---|---|
| A0 | 8/8 | yes | yes (34 packs with A1 1 to 8, 4268 clips, 43 MB) | sounds, numbers, internationalisms, jobs, objects, time, survival phrases |
| A1 | 20/20 | yes | all 20 units (72 packs, 10608 clips, `audio:verify` 0 problems) | all read twice; checkpoint bank `content/checkpoints/a1.json` (4 sections, 48 exercises) built 2026-12-02 |
| A2 | 13/20 | yes | units 01 to 13 (98 packs, 15636 clips, `audio:verify` 0 problems) | 01 to 07 read twice; 08 to 12 reading paused (fixes in `docs/authoring/pending-fixes-a2-08-12.md`); 14 to 20 to write |
| B1 | 0/32 | no | no | |
| B2 | 0/32 | no | no | |
| C1 | 0/32 | no | no | |

Special sets: cognates 0/100 (A0 units teach about 40 internationalisms) · minimal pairs 1 set · irregular verbs 163/180 ·
phrasal verbs 278/300 · idioms 0/250 · false friends 0/30 · resources 195/150 · toolkit phrases 299/1000 (business 155, IT 144) · facts 70 ·
placement 71/300 (A0 23, A1 24, A2 24; the level check stops at A2)

## Open issues / known problems
- Shell entry chunk is about 195 KB gzip (Node gzip, the checker) of the 200 KB budget: new heavy code must be lazy
  (zod in `src/audio/manifest.ts` once pushed it to 220 KB, it is plain validation now).
- fontsource also ships `.woff` fallbacks; precache only `.woff2` in phase 13.
- Native review of Azerbaijani is still open for A0 and A1 content, the new onboarding, Today and review strings
  (the owner is the only real proof). Authors listed their doubtful strings in their reports; the
  strings in `src/i18n/dict/today.ts`, `onboarding.ts` and the `review.*` keys of `lesson.ts` are mine.
- The weekly day type (rest weekday) is off until input, output and game blocks exist (phase 8 to 10).
- Today shows only warm-up, review and lesson blocks for now; input, output, game, fix-it and checkpoint blocks
  arrive with their features. The mission builder already supports them.
- `verify_overflow` reports the fixed bottom tab bar overlapping the Today list at 320 px: expected for a fixed
  bar, the page keeps a bottom padding so nothing stays hidden (accepted, as in phase 4).

- Respellings generated by `src/engine/respell.ts` sometimes equal a real Azerbaijani word («diş» for dish, «fiş», «pay», «tip», «tel», «fiil», «kam», «get»): the fix belongs in the generator's table
  (a collision list with an alternative spelling or a stress mark); the respellings are stored in the word files (`respell...` fields), so regenerate them after the fix. Authors flag each one with a falseFriend note meanwhile.
- NGSL, CEFR-J and BSL flags on authored words come from the authors' memory (no list was downloaded); verify them when `content:lexicon` is built or strip them.

## QA recipes
- Full gate: `npm run verify` (lint, typecheck, fonts, contrast, unit, content, build, bundle, e2e).
- Screenshots to look at: `npm run build:e2e && npm run shots -- /today /dev/ui` then read `.shots/*.png`.
- Design kit gates on the rendered DOM: `npm run snapshot:dom -- <routes>` (with the e2e preview on
  port 4173) writes `.shots/dom/*.html`; run the `~/scripts/*.mjs` gates on them from a scratch
  folder that has `playwright-core`, `pngjs`, `axe-core` (see the owner memory "kit-gates-run-recipe").
  Phase 1 result: measure_render, verify_states, axe_audit, verify_target_size, verify_overflow,
  verify_keyboard, verify_reduced_motion, verify_responsive, lint_intent, slop_tells, taste_audit all
  exit 0 for today, explore, dev-ui, dev-focus in light and dark (taste_audit keeps one HIGH signal, see
  DECISIONS "Type scale signal").

## Next up (in this order)
1. A2, B1, B2 content with the rolling pipeline of `docs/authoring/README.md` (C1 later): `python3 docs/authoring/next_units.py 3 <running ids>`, tasks with
   `make_task.py`, `unit_done.py` after each report, second readings in batches of 2 to 4 units, placement items for B1 and B2 after their units exist
   (the vocabulary items reference real word ids). Idioms: every B2 unit teaches 3 to 5 as chunks.
2. Code gaps of "Open work after the feature audit" in value order: 1 and 2 and 10 (Today, plan above), 4 done, 3 (re-run the level check),
   14 (easy readings: schema needs embedded questions or a home for `questionIds`, reader route, modes, audio flag, 120 texts), 6 (nine games),
   7 (drag and drop), 8 and 9 (adaptive difficulty, leech rescue), 12, 13, 15, 16, 17, 18, 19, 11, 5.
3. UI review leftovers of the third critic that are still open: radar with five zeros (stats) should become bars until three skills have data,
   `/cheats` tables break words mid-cell, `/tools` on a phone (four pill rows before the first phrase), `/media` on a phone (filters in a
   disclosure, sort by fit, duplicate titles, row targets), `/passport` placeholders and counters such as "172 / 10", journal empty state and
   focus after saving, credits link targets (18 px), forgetting-curve labels under 13 px, `PomodoroBreak` and others untested visually.
4. Phase 14 end: a full `npm run verify` and regenerated visual baselines, the first deploy (Netlify Drop or Cloudflare Pages, the owner's
   account), then the phone install checklist from the guide on a real phone.
