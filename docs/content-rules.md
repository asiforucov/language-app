# Content authoring rules

Applies to anything under `content/`. Full pipeline: `docs/spec/10-content-pipeline.md`.
Shapes: `docs/spec/09-data-model.md` (Zod in `src/data/schemas/`). Quality bar: `docs/spec/golden/`.

## Files and ids
- One folder per type, one folder per CEFR level: `content/units/a1/u-a1-02.json`, `content/words/a1/*.json`,
  `chunks`, `grammar` (one point per file), `stories`, `dialogues`, `readings`, `resources`.
- A unit file is named `<unit-id>.json`. A story is `st-<level>-<nn>` for unit `u-<level>-<nn>`.
- Ids are lowercase kebab-case and unique across all content. Word senses are `w-door#1`.
- `levels.json` lists every planned unit. `function-words.json` groups the closed-class words by the unit
  that teaches them. `proper-names.json` lists cast, places and brands (coverage ignores them).

## Counts per unit
- 9 lessons in the golden order (hook, words, grammar, words, listen, read, use, fluency, boss), boss last.
- At least 25 exercises across at least 8 types; boss picks 15 to 25 ids from that bank.
- At least 3 listening, 3 production (type or build), 2 output (speak-aloud, timed-talk, free-write).
- 8 to 20 chunks. Words follow the vocabulary plan in 02 section 4 (about 19 per A0 unit, 22 per A1 unit).
- No more than 3 consecutive exercises of one type inside a lesson.

## Sentence limits (words per English sentence, soft / hard)
A0 6 / 9, A1 9 / 13, A2 13 / 18, B1 18 / 25, B2 25 / 35, C1 32 / 45. Hard is a validator error.

## Coverage
Stories and dialogues need 95 percent known tokens at the unit position (readings 98 percent). Known set:
function words taught so far, words and chunk tokens of units up to this one, proper names, numbers.

## Hard bans (validator or hygiene fails the build)
- No emoji glyph anywhere. Word pictures are `{ kind: "emoji", value: "1f6aa" }`: the Twemoji file name
  (hex code points joined by hyphens, FE0F dropped), never the character.
- No em dash or en dash. Use a hyphen, a comma or two sentences. Numeric ranges: `3-5`.
- No lyrics, scripts or transcripts, no field with those names, no song string over 400 characters.
- No Turkish forms in Azerbaijani text (see `src/engine/az-guard.ts`), no Cyrillic.
- Mnemonic only if the rubric score is 7 or more.
- Exercise types gated by phase (`EXERCISE_TYPE_PHASE`) may not be used before that phase.

## Azerbaijani
Voice is `sən`, spoken and short. Quotes are guillemets
(see DECISIONS). Placeholders never take a suffix. Use `ə` always, never `e`.

## Workflow
Write, run `npm run validate:content`, fix, then review the Azerbaijani with a second reader, then commit.
