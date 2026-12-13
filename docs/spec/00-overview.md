# 00 · Overview

## 1. Product in one paragraph

NarEnglish is a personal English course in a web app. It takes one Azerbaijani-speaking adult
from **A0** (knows the Latin alphabet and a handful of words, cannot build sentences) to
**CEFR C1** in about two years of roughly 60 minutes a day. It is built for a learner who is
bored by passive reading and rote memorising, so every minute is **active** (recall, choose,
build, listen, say aloud, write, play). The method is evidence-based (spaced retrieval,
comprehensible input, chunks, interleaving, contrastive teaching for Azerbaijani speakers),
and the packaging is a journey: a serial story about Kamran, a developer from Baku who joins an
international startup, and a travel map from Baku to London, New York and beyond, with passport
stamps for each level.

## 2. The learner (persona and constraints)

| Aspect | Value |
|---|---|
| Native language | Azerbaijani (Latin script). Some passive Russian/Turkish is likely but must not be assumed |
| Start level | A0/A1: alphabet yes, a few words, no sentence building |
| Goal | C1. Priority skills: **speaking**, **work/business**, **travel** |
| Interests (content themes) | **Business** and **music** (strongest), then IT, films, games |
| Time | ~60 min/day, wants fast progress, ready for intensive work |
| Devices | Desktop computer first; phone via the deployed PWA |
| Declined | Microphone/speech recognition, mascot character, competition/leagues |
| Accents | Both American and British |
| Pain points | Boredom with reading and memorising; needs variety, fun, memorability |

Design consequences:
- **No daily limits (owner's rule, 2026-11-30).** Some days the learner does not open the app, other
  days they study for three hours. The daily goal is a target that shapes the Today plan, never a
  ceiling: nothing locks, hides or refuses study because enough was done today. Review and new-card
  numbers are batch sizes; after a batch the app offers the next one at once.
- No mic means speaking is trained through **shadowing, read-aloud, role-play scripts,
  timed monologue prompts and self-assessment**, all without recording (see 04-features §Speak).
- Business, music and IT shape vocabulary choices, story arcs, dialogues and media.
- Desktop first: keyboard-driven flows, shortcuts, wide layouts, but complete at 360 px.

## 3. Success criteria

The product succeeds if, after using it as designed:
1. The learner uses it on ≥ 80% of days (habit). Measured in-app (streak, days active).
2. Retention of reviewed items is ≥ 85% (FSRS desired retention target 0.90).
3. Level checkpoints (built-in tests per level) are passed roughly on the timeline in
   02-curriculum §2.
4. The learner reports it is fun (in-app mood check after sessions; trend should stay positive).

Engineering success:
- 100% static, works offline after first load of a level, installable PWA.
- `npm run verify` green; engine coverage ≥ 90%; zero serious/critical axe violations.
- Lighthouse (mobile) ≥ 90 for Performance, Accessibility, Best Practices, and PWA installable.

## 4. Principles (in priority order)

1. **Learning first.** Every feature must map to a learning mechanism in 01-learning-science.
   Nothing purely decorative competes for the learner's time.
2. **Active over passive.** Retrieval beats re-reading. Producing beats recognising.
   Each screen asks the learner to *do* something.
3. **Comprehensible and meaningful.** Input is slightly above the current level (≈95–98% known
   words). Content is about things the learner cares about (business, music, IT, travel).
4. **Varied, never random.** Many exercise and game types, rotated by an engine that knows
   what to practise next. Variety serves interleaving, not novelty for its own sake.
5. **Azerbaijani-aware.** Explanations in Azerbaijani; typical Azerbaijani-speaker mistakes
   (articles, he/she, word order, in/on/at, tenses, th/w/v sounds) are taught explicitly and
   practised more.
6. **Fast and calm.** Instant feedback, no waiting, no clutter, no dark patterns. Streaks are
   forgiving; celebrations are short and earned.
7. **Local and private.** All data on the device. Export/import any time.
8. **Excellent UI/UX** (explicit learner request): a distinctive, polished design system with
   one memorable signature (the passport/journey), keyboard-first desktop flows, flawless
   mobile layouts, and a visual review loop. See 07-ui-ux.

## 5. Scope

In scope (all levels A0 → C1):
- Onboarding with goals and an adaptive placement test
- Course map (levels → units → lessons) with the serial story and travel map
- Lesson player with 20+ exercise types
- Spaced-repetition review (FSRS) for words, chunks, grammar patterns, sentences and sounds
- Word bank, dictionary, search, personal lists, error notebook
- Grammar handbook (Azerbaijani explanations, contrastive notes, timelines)
- Listening lab (dictation, minimal pairs, speed control, both accents)
- Pronunciation lab without mic (sound-to-letter mapping, stress, connected speech)
- Speaking studio without mic (shadowing, role-play, 4-3-2 fluency, self-rating)
- Reading (interactive graded stories, choose-your-path episodes)
- Writing studio (guided → free, checklists, model answers, rewrite tasks)
- Games arcade (10+ games reusing the same items)
- Toolkits: Business, Travel, IT, Music (phrase banks with audio and practice)
- Media hub: curated YouTube channels/searches, films, series, podcasts, games, songs by
  level, with "how to learn with it" guides; immersion time logging
- Gamification: XP, levels, forgiving streaks, quests, achievements, passport stamps
- Stats: skill radar, words known, heatmap, forecasts, level-checkpoint results
- Settings, backup/restore, Anki CSV export, calendar reminder (.ics), Credits
- PWA offline, deploy to static hosting

Out of scope: accounts, cloud sync, social features, leagues, mascot, microphone, payments,
ads, analytics tracking, runtime AI APIs.

## 6. Document map

| File | Contents | Read when |
|---|---|---|
| 00-overview.md | This file | Always first |
| 01-learning-science.md | Methods, why they work, how each maps to features and parameters | Engine, sessions, content |
| 02-curriculum.md | CEFR roadmap, timeline, unit-by-unit syllabus, grammar per level, story cast and arcs | Content, course map |
| 03-az-en-contrastive.md | Azerbaijani → English difficulties, false friends, cognates, respelling system | Content, pronunciation, grammar |
| 04-features.md | Every module with behaviour and acceptance criteria | Building any feature |
| 05-daily-session.md | The 60-minute plan, session builder algorithm, weekly/monthly cycles | Engine, Today screen |
| 06-gamification.md | XP, streaks, quests, achievements, passport, anti-dark-pattern rules | Engine, UI |
| 07-ui-ux.md | Design system, screens, interaction patterns, UX checklist, review loop | Every UI task |
| 08-architecture.md | Stack, folders, state, storage, content loading, audio, PWA, performance | Setup, infra |
| 09-data-model.md | Content and user-data schemas (Zod/TypeScript) | Data, content |
| 10-content-pipeline.md | Sources and licenses, scripts, authoring workflow, rubrics, volume targets, QA | Content |
| 11-resources.md | Curated external media by level/topic (YouTube, films, series, podcasts, games, songs, sites) | Media hub, units |
| 12-testing.md | Test strategy, required suites, CI | Every phase |
| 13-build-phases.md | The ordered build plan with Definitions of Done | Every session |
| 14-deploy.md | Static hosting, PWA install, updates, backups | Deploy phase |
| golden/ | Gold-standard content examples | Content authoring |
| PROGRESS.template.md, DECISIONS.template.md | Templates for the two log files | Phase 0 |

## 7. Glossary

- **Item**: anything reviewable: word sense, chunk, grammar pattern, sentence, sound.
- **Card**: an item × a direction/format (e.g., EN→AZ recognition, AZ→EN production,
  listening). One item can have several cards.
- **Unit**: a themed block of ~5–7 hours of work, with a can-do goal, a story episode, vocab,
  grammar, exercises, and a boss quiz.
- **Lesson**: a 10–20 minute sequence of steps inside a unit.
- **Step**: one screen in the lesson player (explanation, exercise, story page, etc.).
- **Mission**: the day's planned session (≈60 min) built by the session builder.
- **Mastery**: per-item and per-skill estimate (0–1) from FSRS stability and recent accuracy.
- **Can-do**: a CEFR-style statement of what the learner can do ("I can order food in a café").
- **Respelling**: approximate pronunciation written in Azerbaijani letters, used A0–A2 only
  and faded out in favour of IPA (03-az-en-contrastive §4).
