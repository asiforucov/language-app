# Golden content

Hand-written gold-standard examples. They define the **shape** (09-data-model) and the
**quality bar** (tone, Azerbaijani, difficulty, variety) for everything the author writes.

| File | What it shows | Goes to (phase 2) |
|---|---|---|
| `unit.u-a1-01.json` | A complete unit bundle: 9 lessons, 37 exercises across 21 types, boss, notes, media | `content/units/a1/u-a1-01.json` |
| `words.u-a1-01.json` | 15 full word entries for that unit (multi-sense, US/UK IPA, respelling, notes, mnemonics only where good) | `content/words/a1/u-a1-01.json` |
| `chunks.u-a1-01.json` | 11 chunks with slots and connected-speech hints | `content/chunks/a1/u-a1-01.json` |
| `grammar.u-a1-01.json` | 2 grammar points with discovery, rule, forms, contrast, common errors | `content/grammar/a1/` (one file per point) |
| `story.st-a1-01.json` | Episode 1 of the serial (3 pages, A1 sentence limits) | `content/stories/a1/st-a1-01.json` |
| `dialogues.u-a1-01.json` | 2 dialogues with chunk links and role-play | `content/dialogues/a1/` |
| `words.a0-examples.json` | 12 A0 words: best mnemonics, cognate and false-friend handling, θ notes | Merge into the right A0 unit files when A0 is authored; set `introducedIn` then |
| `resources.sample.json` | 7 media-hub entries (channel, search, film, podcast, song, tool, website) | `content/resources/` |
| `minimal-pairs.sample.json` | 3 minimal-pair sets for the hardest Azerbaijani-speaker contrasts | `content/minimal-pairs.json` |

Notes for implementation:
- `wrongAz` keys are option indexes written as JSON strings (`"1"`); parse them with
  `z.record(z.coerce.number(), z.string())` or equivalent.
- `ex-a1-01-032` and `ex-a1-01-035` target `w-developer#1`, an A0 word from
  `words.a0-examples.json`. This is intentional: units may practise earlier items.
- Coverage of `st-a1-01` assumes the A0 units exist (internationalisms, numbers, survival
  chunks). Until A0 is authored the validator reports coverage for u-a1-01 as a warning (10 §4).
- Emoji values are placeholders for the bundled emoji/illustration set (07 §2.4); map them to
  bundled SVG files during phase 4.
- If a golden file violates the final Zod schema, fix the file (not the schema) unless the
  schema is wrong; record the reason in DECISIONS.md.
