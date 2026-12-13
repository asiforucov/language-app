# 13 · Build phases

Work strictly in order. Each phase lists what to read, the tasks, and a Definition of Done
(DoD). A phase is done only when **every** DoD item is true. Then: update `docs/PROGRESS.md`,
commit, and give the learner a short summary in Azerbaijani (what works, how to try it).

Common DoD for every phase (not repeated below):
- [ ] `npm run verify` green; no skipped tests; coverage thresholds met.
- [ ] New/changed screens passed `ui-review` (360/768/1280 × light/dark) and axe.
- [ ] `docs/PROGRESS.md` and `docs/DECISIONS.md` updated; commit made.

Milestones for the learner:
- **After phase 5:** the learner can start A0 daily (system voice audio).
- **After phase 7:** full A0–A1 experience with stories and good audio.
- **After phase 14:** complete app deployed on the internet and installable on the phone.
- **Phase 15+:** content for B1, B2, C1 is produced in batches, always ahead of the learner.

---

## Phase 0 · Project setup

Read first: README.md, 00, 08 §1–3, 12 §5.

Tasks:
1. `git init` (if needed); `.gitignore` (node_modules, dist, data-raw/* except manifest/LICENSES,
   .shots, reports, coverage, playwright-report); `.npmrc` with `save-exact=true`; `.nvmrc` = 22.
2. Scaffold Vite + React + TypeScript (strict, `noUncheckedIndexedAccess`), path alias `@/`.
3. ESLint (typescript-eslint, react-hooks, jsx-a11y, no-only-tests), Prettier.
4. Tailwind CSS v4 wired to `src/styles/tokens.css` (07 §2, all tokens).
5. Fonts via @fontsource (Unbounded, Noto Sans) + `scripts/ui/check-fonts.ts` (glyph check) in verify.
6. Vitest (jsdom, coverage via v8, thresholds for `src/engine/**` 90%), Testing Library, fake-indexeddb.
7. Playwright (Chromium) + @axe-core/playwright; one smoke test.
8. npm scripts from package.json (stubs allowed for content/audio scripts, but they must run and exit 0 with a clear "not implemented yet" message only until their phase).
9. `npm run verify` script (`scripts/verify.ts` or npm-run-all) running the gate in order.
10. GitHub Actions CI (12 §5).
11. Create `docs/PROGRESS.md` and `docs/DECISIONS.md` from the templates in `docs/spec/`.

DoD:
- [ ] `npm run dev` shows a placeholder page using tokens and fonts (Azerbaijani letters render correctly).
- [ ] `npm run verify` green with the smoke tests.
- [ ] Font glyph check passes (or a fallback font chosen and recorded).

Learner can try: `npm run dev` → a styled welcome placeholder.

## Phase 1 · Design system and app shell

Read first: 07 (all), 08 §2, §8.

Tasks:
1. Primitives in `src/components/ui/`: Button (primary/secondary/tertiary/danger, sizes,
   loading), IconButton, Input, Textarea, Select, Checkbox, Switch, RadioCards, Chip, Badge,
   Card/Panel, Sheet (bottom), Dialog, Popover, Tooltip, Tabs, SegmentedControl, Progress
   (linear/segmented/ring), Toast, Kbd, EmptyState, Skeleton, Avatar-free (no mascot), Spinner.
2. Composites: AudioButton (US/UK, speed), IpaText, RespellText (stress bold), WordPopover
   shell, StatusBanner (correct/not-yet/info), StampSvg placeholder, PomegranateMeter.
3. Layouts: AppLayout (rail nav desktop, bottom tabs phone, top bar), FocusLayout (lesson
   player frame with top progress and bottom action bar), PageHeader.
4. Router with all routes from 08 §8 as lazy placeholders (each with a proper empty state).
5. i18n system with tiers and progressive English resolver (07 §6), Azerbaijani strings for
   the shell, glossary file.
6. Theme (light/dark/system), font size setting, Calm mode, reduced motion handling.
7. Dev-only `/dev/ui` gallery: every primitive in every state, both themes.
8. `scripts/ui/screenshots.ts` + `npm run shots` (07 §12, `ui-review` workflow) and a stub demo
   fixture loader (`?fixture=demo`).
9. Global keyboard shortcut system (registry, "?" overlay), command palette shell (Ctrl/Cmd+K).

DoD:
- [ ] Gallery renders every primitive in light/dark at 360 and 1280 px without overflow.
- [ ] Shell navigation works with keyboard; skip link; landmarks; axe clean.
- [ ] `ui-review /dev/ui /today` passes the UX checklist.
- [ ] Visual snapshots for the gallery and shell committed.

Learner can try: click through the empty app shell, switch themes and font size.

## Phase 2 · Schemas, content validation, data layer

Read first: 09 (all), 10 §2–5, 08 §4–5, golden/.

Tasks:
1. Zod schemas for every content type (09) and user-data tables; types via `z.infer`.
2. `scripts/content/validate.ts` with schema + pedagogy rules (10 §4) + report; `npm run validate:content`.
3. Copy `docs/spec/golden/*` into `content/` (split into the right folders); they must validate.
   Fix the golden files only if they violate the schema, recording why.
4. Content loader (lazy chunks), `scripts/content/build.ts` (hashed chunks + manifest), dev serving.
5. Dexie DB v1 with all tables (08 §4), repositories, hooks.
6. Backup export/import with Zod validation, preview, merge/replace, migrations framework,
   weekly local snapshots.
7. Settings store.

DoD:
- [ ] Golden content loads in the app (temporary dev page lists units/words).
- [ ] Validator catches each rule (tests with intentionally broken fixtures).
- [ ] Backup round-trip test passes.

## Phase 3 · Engine core

Read first: 01 §2–4, §15, §18; 03 §3, §8; 04 F04 (answer checking), F05; 06 §1–2.

Tasks:
1. `clock.ts`, `rng.ts` (seeded).
2. `normalise.ts` + `answer-check.ts` (all exercise types; typo tolerance; partial credit;
   dictation diff) with ≥ 60 tests.
3. `srs.ts` wrapping ts-fsrs: card creation per item kind, rating inference, scheduling,
   undo, caps, catch-up spreading, leech detection.
4. `mastery.ts`, `xp.ts`, `streak.ts` (freezes, repair, rest day, timezones), `quests.ts` (rules).
5. `error-tags.ts` and `error-patterns.ts` (writing checker patterns, tested).
6. `respell.ts` (03 §4) with table tests.

DoD:
- [ ] Engine coverage ≥ 90% lines/branches.
- [ ] No engine file imports React, Dexie or DOM APIs (lint rule or test).

## Phase 4 · Lesson player and A0 content

Read first: 04 F04, 07 §3.3, §7, 02 §2 and §8 (A0, A1 rows 1–4), 10 §3, golden/.

Tasks:
1. Lesson player: step router, progress, feedback sheet, hints, translation peek, accent and
   speed, retry loop, resume, end-of-lesson summary, peak-end ordering, keyboard map.
2. Step components for **every step type used by A0–A1 content**, starting with the golden
   unit: all teaching steps, including `story-page` (basic: text, audio, translation peek) and
   `dialogue` in all four modes (basic versions; phase 7 adds the full reader and player
   features), and these exercise types: mcq-meaning, mcq-reverse, image-pick, listen-pick,
   listen-type, cloze-choice, cloze-type, build-sentence, reorder, match-pairs, error-spot,
   error-correct, explain-why, spell-scramble, minimal-pair, stress-tap, speak-aloud,
   true-false, dialogue-choice, translate-type, timed-talk (single timer) and free-write
   (basic checklist + model + rubric; the full writing studio comes in phase 9).
   Remaining types (dictation, transform, categorize, order-events, shadow, 4/3/2 timed talk)
   arrive in phase 9; content may not use them before then (validator rule by phase flag).
3. Temporary audio via Web Speech provider (AudioService interface from 08 §6 with providers;
   pack provider comes in phase 6).
4. Content: `content-batch` for **A0 units 1–8** and **A1 units 1–4**, plus cognates,
   A0 minimal pairs, survival chunks; word images set.
5. Component tests for every step type; e2e journey 2 (lesson) and 4 (resume).

DoD:
- [ ] A0 units fully playable; type-variety rule holds; all content validates.
- [ ] Keyboard-only lesson completion works (e2e).
- [ ] `ui-review` on player screens (intro-word, MCQ + feedback, build-sentence, minimal-pair) passes.

## Phase 5 · Onboarding, Today, session builder, review

Read first: 04 F01, F02, F05; 05 (all); 06 §2.

Tasks:
1. Onboarding flow (F01) incl. placement for A0–A2 (bank grows later).
2. Session builder (pure engine) + mission persistence + Today screen (07 §5.2).
3. Review session UI (same frame as player), undo, breath screens, catch-up mode.
4. Streak display, minimum day, evening mode, short day.
5. e2e journeys 1 and 3.

DoD:
- [ ] A new learner can onboard and complete a full day's mission on A0 content.
- [ ] Reviews come back on the right days (time-travel e2e).

Learner can try: **start learning daily from A0.**

## Phase 6 · Audio packs and A1 content

Read first: 08 §6, 10 §8, 02 §3.2 (voices).

Tasks:
1. `scripts/audio/build-packs.ts` with kokoro-js in Node: text normalisation per accent,
   voice mapping per character, encoding (ffmpeg Opus if present; otherwise fallback), packing,
   index files, hash cache, verify script.
2. Pack provider in AudioService (Web Audio slices), prefetching next clips, read-along offsets.
3. Build packs for A0 and A1 units 1–4.
4. Content: `content-batch` **A1 units 5–20** (in batches of 4) + audio packs for them.
5. Bad-clip flagging ("Bu səs səhvdir").

DoD:
- [ ] All A0–A1 items play from packs in both accents; Web Speech fallback still works offline-cold.
- [ ] Total deployed file count projected < 10,000 for the full course (report in PROGRESS).

## Phase 7 · Course map, units, stories, dialogues, grammar handbook

Read first: 04 F03, F07, F10 (role-play), F11; 07 §4–5; 06 §5.

Tasks:
1. Journey map (illustrated SVG route, list fallback), level pages, unit pages, unlocking rules, skip test.
2. Full story reader (tap-to-translate with lemmatised lookup, read-along, highlights, branching, questions).
3. Full dialogue player: polished listen/read/role-play/shadow modes with per-line accent switch and timing.
4. Grammar handbook with diagrams (tense timeline, in/on/at, article tree, SVO rails).
5. Story illustration kit (SVG scenes, cast designs).

DoD:
- [ ] Every A0–A1 unit page complete with story and dialogues; handbook entries for all A0–A1 grammar ids.
- [ ] e2e journey 5 passes.

## Phase 8 · Words, dictionary, search, error notebook

Read first: 04 F06, F16, F17; 10 §2 (lexicon).

Tasks:
1. `content:sources` and `content:lexicon` scripts (real downloads, manifest, licences) and
   the generated lexicon (all levels, without full authored entries for future units).
2. Word bank, dictionary, word detail, personal lists, custom cards, sentence mining.
3. MiniSearch indexes per level; command palette search across everything.
4. Error notebook with fix-it drills; fix-it block in missions.

DoD:
- [ ] Search < 50 ms on 10k entries (benchmark test).
- [ ] Custom cards and mined sentences appear in reviews.

## Phase 9 · Labs (listen, pronounce, speak, write) and A2 content

Read first: 04 F08–F12, 01 §10–13, 03 §1.

Tasks:
1. Remaining exercise types: dictation (diff), transform, categorize, order-events, shadow,
   timed-talk 4/3/2 sequences; upgrade free-write to the full writing-studio editor with
   local checks.
2. Listening lab (dictation, minimal pairs, numbers trainer, narrow listening).
3. Pronunciation lab (sound library with mouth diagrams, stress, weak forms, connected speech).
4. Speaking studio (role-play, say-before-you-see, timed talk 4/3/2, shadowing studio).
5. Writing studio (ladder, tasks, local checks, rubric, templates, autosave).
6. Content: **A2 units 1–20** + easy readings A1–A2 + audio packs.

DoD:
- [ ] No microphone API used (test). Writing checker patterns tested. e2e journey 6 passes.

## Phase 10 · Games arcade

Read first: 04 F13, 01 §11, 06 §8.

Tasks: all games in F13 with shared game shell (rules, pause, results, missed items), seeded
item selection from known items only, personal high scores, diminishing XP.

DoD:
- [ ] e2e journey 7 passes; every game playable by keyboard and touch; `ui-review /games` passes.

## Phase 11 · Gamification, passport, stats, checkpoints

Read first: 06 (all), 04 F18–F20, 02 §9, 07 §4.

Tasks: XP ledger and levels, quests, achievements (data + rules engine), passport with stamp
SVGs and the stamp celebration, stats (radar, heatmap, strands, retention, forecast, can-dos),
checkpoint flow for A0–A2 (later levels when their content exists), certificate print view.

DoD:
- [ ] Anti-dark-pattern rules hold (tests for caps and diminishing returns).
- [ ] Every stats number explains itself (popover).

## Phase 12 · Toolkits, media hub, extras

Read first: 04 F14, F15, F29–F33, 11 (all).

Tasks: business/travel/IT/music toolkits (A1–B1 coverage now, extended later), media hub
with all resources from 11 (searchUrl for all; direct URLs only if verified), immersion log,
subtitle-ladder guidance, daily extras, cheat sheets (print CSS), numbers trainer, irregular
verbs trainer, phrasal verbs explorer.

DoD:
- [ ] ≥ 150 resources validated; no lyrics fields anywhere (validator).
- [ ] Toolkit phrases have audio and practice sessions.

## Phase 13 · PWA, offline, settings, reminders, credits, HQ voice

Read first: 04 F21–F28, 08 §6–7, 14.

Tasks: vite-plugin-pwa config, offline level downloads with sizes and progress, storage
persistence, update toast, install prompts (incl. iOS instructions), complete Settings,
`.ics` reminder generator, Credits page (generated from manifest), Help page, focus mode +
Pomodoro, notes/journal/weekly reflection, optional in-browser Kokoro voice in a Web Worker
(download size shown, cancellable).

DoD:
- [ ] e2e journeys 9 and 10 pass; Lighthouse PWA installable.

## Phase 14 · Polish, audit, deploy

Read first: 07 §9–12, 12 (all), 14 (all).

Tasks: `ui-review` of **every** route with the demo fixture; accessibility audit (axe +
keyboard walkthrough); performance budgets (bundle analysis, lazy routes, image sizes);
Lighthouse ≥ 90; deploy configuration and first deploy (14); phone install checklist;
write `docs/USER-GUIDE-AZ.md` (short, illustrated guide for the learner, in Azerbaijani).

DoD:
- [ ] Deployed URL works on desktop and phone; installable; offline after downloading A0–A1.
- [ ] All key-screen visual snapshots updated and committed.

Learner can try: **use the app on the phone.**

## Phase 15+ · Content production B1 → C1 (ongoing)

Read first: 02 §8 (level rows), 10 (all), golden/.

Loop per batch (4 units): `content-batch <level> <range>` → validate → `az-review` → audio
packs → toolkit/resource additions for those units → checkpoint bank for the level when its
last batch lands → commit. Keep at least 8 units ahead of the learner's current unit.
Order: B1 (8 batches) → B2 (8) → C1 (8). Also extend easy readings, idioms, phrasal verbs.

DoD per batch:
- [ ] Units validate (coverage, variety, counts); audio built; PROGRESS "Content status" updated.
