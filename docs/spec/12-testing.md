# 12 · Testing strategy

The learner asked for an app with tests that pass. Tests are written **with** the code, run on
every commit locally (`npm run verify`) and in CI (GitHub Actions).

## 1. Test pyramid

| Layer | Tool | Scope | Target |
|---|---|---|---|
| Engine unit tests | Vitest | `src/engine/**`: SRS, session builder, answer checking, normalisation, error patterns, coverage, mastery, XP, streak, quests, placement, forecast, respelling | ≥ 90% lines and branches |
| Data tests | Vitest + fake-indexeddb | Dexie schema, repositories, migrations, backup/restore round trip | Every table and migration |
| Content tests | Vitest (runs validator) | All of `content/`: schema, references, pedagogy rules, coverage, licences | 100% of files |
| Component tests | Vitest + Testing Library + jsdom | Every step type, primitives, key composites | Every component with logic |
| E2E | Playwright (Chromium; WebKit smoke weekly) | Critical journeys, routes smoke, offline, keyboard | Listed below |
| Accessibility | @axe-core/playwright | Every route in e2e smoke | 0 serious/critical |
| Visual | Playwright `toHaveScreenshot` | Key screens (07 §5) at 360/1280 × light/dark | Stable snapshots |
| Performance | Lighthouse CI (optional local script) | Today, lesson player | ≥ 90 mobile |

## 2. Required engine tests (minimum)

- **SRS (`srs.ts`)**: new → learning → review → relearning transitions; ratings inference
  (wrong/hint/slow/fast); undo; desired retention change; caps; catch-up spreading; leech
  detection at 6 lapses; timezone change; DST change; injected clock only.
- **Session builder**: §4 of 05-daily-session (all listed cases), determinism by seed.
- **Answer checking**: ≥ 60 normalisation cases (case, punctuation, curly quotes, contractions,
  US/UK spelling, numbers, optional articles where flagged, extra spaces, typo tolerance rules,
  multi-answer, build-sentence variants, dictation diff alignment and partial credit).
- **Error patterns** (writing checker): each pattern with true-positive and false-positive examples.
- **Coverage**: tokenisation, lemmatisation, known-set growth across units, proper names.
- **Respelling**: every row of 03 §4 plus stress placement and US/UK variants.
- **XP/streak/quests**: minimum day threshold, freezes, repair, rest day, diminishing returns,
  caps, timezone travel, midnight boundary.
- **Placement**: adaptive stopping, pseudo-word penalty, level mapping.
- **Forecast**: pace calculation, immersion weighting, no history.
- **Mastery**: item and skill aggregation, recency weighting.

## 3. Required e2e journeys

1. **First run:** onboarding (A0 path) → first micro-lesson → Today shows mission.
2. **Lesson:** complete a lesson with every A0/A1 step type used at least once, including a
   wrong answer that returns later in a different format; keyboard only.
3. **Review:** due cards appear after time travel (mock clock via `?now=` dev param or
   Playwright clock API); undo works.
4. **Resume:** reload mid-lesson resumes at the same step.
5. **Story reader:** tap word → popover with meaning; add to cards; read-along toggles.
6. **Writing:** draft autosaves; checker flags "more better"; rubric completes.
7. **Games:** Sürət raundu with a fresh A0 learner uses only seen items.
8. **Backup:** export → reset → import → identical state (compare a hash of tables).
9. **Offline:** after loading A0, go offline (context.setOffline) → lesson still works; audio
   cached plays (or falls back to Web Speech without errors).
10. **PWA:** manifest valid, service worker registers, update toast appears on new version (mock).
11. **Mobile layout:** 360 px journeys 1–2 without horizontal scroll (assert
    `document.documentElement.scrollWidth <= innerWidth`).
12. **Accessibility:** axe on every route; focus is visible on all interactive elements (sample check).
13. **No microphone:** spy confirms `getUserMedia` is never called anywhere.

## 4. Fixtures and determinism

- `src/dev/fixtures/`: fresh learner, demo learner (07 §13), advanced learner (B1).
- Clock: engine uses an injected `Clock`; UI reads time via a `useNow()` hook backed by the
  same clock; e2e uses Playwright's clock API or the dev-only `?now=` parameter.
- Randomness: seeded `Rng` everywhere (shuffles, distractors, games).
- Audio: in tests, `AudioService` uses a silent mock provider that records calls.

## 5. CI (GitHub Actions)

`.github/workflows/ci.yml` on push and PR:
1. `npm ci`
2. `npm run lint && npm run typecheck`
3. `npm run test -- --run --coverage` (fail under thresholds)
4. `npm run validate:content`
5. `npm run build`
6. `npx playwright install --with-deps chromium && npm run test:e2e`
7. Upload Playwright report and coverage as artifacts.

Optional workflow `deploy.yml` (14-deploy) runs after CI on `main`.

## 6. Definition of "green"

`npm run verify` = lint + typecheck + unit/component tests with coverage thresholds + content
validation + build + e2e smoke (journeys 1, 2, 4, 8, 11, 12, 13 locally; full suite in CI).
No skipped tests on `main` (lint rule forbids `.only`/`.skip` in committed tests).
