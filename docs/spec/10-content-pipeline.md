# 10 · Content pipeline

All content is local, versioned in git (except large raw downloads), validated in CI and
credited in-app. Content comes from two places: (1) **open datasets** for word lists, levels,
frequencies, pronunciations and some example sentences; (2) **original writing by the author**
(meanings, examples, mnemonics, explanations, stories, dialogues, exercises), following the
golden examples and rubrics below.

## 1. Sources and licences

Verify each licence when downloading (record URL, date, licence text and SHA-256 in
`data-raw/manifest.json`). If a licence differs from this table, stop using that source and
record the decision.

| Source | Use | Licence (as published) | Attribution |
|---|---|---|---|
| New General Service List 1.2 (NGSL), NGSL-Spoken, Business Service List 1.2 (BSL), New Academic Word List (NAWL), TOEIC Service List (TSL); newgeneralservicelist.com | Core frequency lists, business and academic vocabulary | CC BY-SA 4.0 | Browne, C., Culligan, B. & Phillips, J. (2013). The New General Service List. Similar citations for BSL, NAWL, TSL. Derived word lists are shared under CC BY-SA 4.0 (note on Credits page) |
| CEFR-J Vocabulary Profile 1.5 and Octanove Vocabulary Profile C1/C2 (github.com/openlanguageprofiles/olp-en-cefrj) | CEFR level per word (A1–B2 from CEFR-J; C1/C2 from Octanove) | Free for research and commercial use with proper citation (copyright Tono Laboratory, TUFS; Octanove Labs) | Cite as requested in the repository README |
| CEFR-J Grammar Profile (same repo) | Cross-check grammar levels | Same as above | Same |
| ipa-dict en_US (github.com/open-dict-data/ipa-dict) | US IPA | MIT (repo); US data derived from CMUdict | "ipa-dict, open-dict-data; CMU Pronouncing Dictionary" |
| Britfone (npm `britfone`) | UK IPA | MIT | "Britfone by Jose Llarena" |
| Wiktionary via kaikki.org (wiktextract) | Missing IPA, inflections, Azerbaijani translation hints | CC BY-SA (Wiktionary) | "Wiktionary contributors, extracted by wiktextract/kaikki.org" |
| Tatoeba (tatoeba.org downloads) | Candidate example sentences (eng), eng–aze pairs | CC BY 2.0 FR (some CC0); audio has per-speaker licences, **do not use Tatoeba audio** | "Sentences from Tatoeba (tatoeba.org), CC BY 2.0 FR", keep sentence ids |
| VOA Learning English | Inspiration and adaptation for easy readings (texts are public domain; third-party photos are not) | Public domain (US government work) for VOA-produced text/audio | "Adapted from VOA Learning English" |
| Kokoro-82M (onnx-community/Kokoro-82M-v1.0-ONNX) + kokoro-js | Audio generation | Apache-2.0 | "Voices generated with Kokoro TTS (Apache-2.0)" |
| Emoji/illustration set (Twemoji CC BY 4.0 or OpenMoji CC BY-SA 4.0) | Word pictures | As published | As required |
| Fonts (Noto Sans, Unbounded) | UI | SIL OFL 1.1 | Credits page |

Never bundle: Oxford 3000/5000 lists, English Vocabulary Profile data, Cambridge/Oxford
dictionary content, song lyrics, film scripts, news articles (other than public-domain VOA
text), YouTube transcripts. These may be **linked**, not copied.

## 2. Scripts

| Script | Command | Output |
|---|---|---|
| `scripts/content/fetch-sources.ts` | `npm run content:sources` | `data-raw/*` + `manifest.json` (url, licence, date, sha256) |
| `scripts/content/build-lexicon.ts` | `npm run content:lexicon` | `content/lexicon/lexicon.<level>.json`: lemma, pos, cefr, freqRank, lists, ipa {us, uk}, forms, azHints[] |
| `scripts/content/respell.ts` | used by lexicon and authoring | `respellAz` from IPA (03 §4), unit-tested |
| `scripts/content/lemmatize.ts` | library | inflected → lemma map (from lexicon forms + rules) |
| `scripts/content/validate.ts` | `npm run validate:content` | Schema + pedagogy report; non-zero exit on errors |
| `scripts/content/coverage.ts` | part of validate | Known-word coverage per story/dialogue/reading |
| `scripts/content/build.ts` | part of `npm run build` | Hashed chunks + manifest + search indexes in `dist/content` |
| `scripts/content/credits.ts` | part of build | `content/credits.generated.json` from `data-raw/manifest.json` |
| `scripts/audio/build-packs.ts` | `npm run audio:build -- --level A1` or `--units …` | `public/audio/...pack` + index; skips unchanged clips (hash cache) |
| `scripts/audio/verify-packs.ts` | part of validate (if packs exist) | Every ClipRef resolves; durations sane |
| `scripts/links/check-links.ts` | `npm run links:check` | Updates `verifiedAt`; reports dead links (manual, needs network) |

Lexicon level assignment: CEFR-J level if present; else Octanove (C1/C2); else derive from
NGSL rank (rank ≤ 800 → A1, ≤ 1,600 → A2, ≤ 2,800 → B1); BSL words default B1/B2 by rank; NAWL
words default B2/C1. Record overrides in `content/lexicon/overrides.json` with a reason.

## 3. Authoring workflow (per unit, via `content-batch`)

1. **Read the unit row** (02 §8) and its grammar ids (02 §5); check 03 for relevant traps.
2. **Select words**: theme words first (from lexicon by level, themes and frequency), then
   high-frequency gap fillers; respect per-unit counts (`docs/content-rules.md`); avoid
   duplicates with earlier units (validator enforces `introducedIn` uniqueness).
3. **Write word entries**: Azerbaijani meanings (most common first), learner definition (B1+),
   ≥ 2 examples (at or below the unit's level, interest-themed, natural), collocations, family;
   mnemonic only if rubric ≥ 7; image choice; false-friend/cognate flags.
4. **Write chunks** tied to the can-do goal (8–20 per unit).
5. **Write the grammar point(s)** in full (09 §3).
6. **Write the story episode and 1–3 dialogues** with the fixed cast; check coverage; rewrite
   until ≥ 95% (assisted) at the unit position.
7. **Write exercises**: ≥ 25 per unit across ≥ 8 types; boss selects 15–25; include ≥ 3 listening,
   ≥ 3 production (typed/built), ≥ 2 output (speak-aloud/timed-talk/free-write), ≥ 2 targeting
   the unit's top Azerbaijani trap.
8. **Lessons**: assemble the 9 lessons from items (02 §2), check the type-variety rule.
9. **Media**: pick 1–3 resources from `content/resources/` (11-resources) by level and theme.
10. **Validate** → fix → `az-review` → optional `audio:build` → commit.

### Writing rules

- **Natural English** a native speaker would actually say, in the right register. US spelling
  by default; UK spelling in London-based written artefacts (emails from Emma, signs) as a
  cultural feature; answers accept both.
- **Interest-themed:** prefer business, music, IT, films, games, travel contexts; recurring
  cast; Azerbaijani places and culture appear naturally (Baku, plov, tea, Novruz, mugham, carpets).
- **Inclusive and safe:** gender-balanced roles; no stereotypes about any nation, religion or
  group; no politics; no romance beyond the mild and friendly; no alcohol focus; family-friendly
  humour.
- **Sentence length** limits per level (`docs/content-rules.md`).
- **Explanations (`explainAz`)**: ≤ 2 short sentences: the rule + why this answer. For wrong
  options (`wrongAz`): what the learner probably thought and why it doesn't work.
- **Distractors:** plausible, same part of speech, one clearly correct answer, no trick questions,
  no "all of the above".
- **Azerbaijani:** natural, modern, "sən" form; consistent terminology from `content/glossary-az.json`.

### Mnemonic rubric (score 0–2 each; keep if total ≥ 7)

| Criterion | 0 | 1 | 2 |
|---|---|---|---|
| Sound similarity (read aloud by an Azerbaijani speaker) | weak | partial | strong (door → dur) |
| Vividness (a scene you can see) | abstract | ok | funny/surprising image |
| Brevity | > 25 words | 21–25 | ≤ 20 |
| Meaning link (scene contains the meaning) | missing | indirect | direct (qapı appears) |
| Safety (family-friendly, no group stereotype, no insult) | fails | borderline | clean |

Good: *cat* → «get» → «Pişik stolun üstünə çıxdı: "Get aşağı!"» (10/10).
Bad: forced bridges with only one shared letter, scenes requiring explanation, rude or
mocking bridges. Skip the mnemonic and use image, collocation or story instead.

## 4. Pedagogy validator (beyond schema)

Errors (fail CI):
- Broken references; duplicate ids; ids not matching conventions.
- A word introduced in two units; an exercise targeting an item not introduced yet (at its position).
- Story/dialogue coverage < 95% (readings < 98%) at the unit position. (Coverage is only an
  error when all earlier units exist in `content/`; otherwise it is a warning, so golden or
  out-of-order units can be validated early.)
- An `introducedIn` or `targets` reference to a unit/item that does not exist. Exception: items
  in `docs/spec/golden/words.a0-examples.json` have no `introducedIn` until their A0 unit is
  authored; exercises may target them only from units after A0.
- Sentence length over the hard limit for the level.
- Missing Azerbaijani translation for any English sentence shown to the learner.
- Cyrillic characters in Azerbaijani text; Azerbaijani text without any Azerbaijani-specific
  letters in a long string (likely Turkish/English slip) → warning; known Turkish-only words
  list → error.
- Any field named `lyrics`, `script`, `transcript` in resources; any string > 400 characters
  inside a `song` resource.
- Mnemonic with `score < 7`.
- Exercise type variety < 8 per unit; fewer than 25 exercises per unit.

Warnings (report): sentence length over the soft limit; fewer than 2 examples per sense; no
image for a concrete noun at A0–A1; theme mismatch with the unit; repeated distractor sets.

Report output: `reports/content-report.md` (gitignored) with per-unit stats (words, chunks,
exercises by type, coverage, warnings).

## 5. Coverage computation

- Tokenise English (keep contractions as single tokens mapped to their parts), lowercase,
  strip punctuation, lemmatise.
- Known set at unit U = function words list (≈ 300 most frequent closed-class words, introduced
  progressively; at A0 only those taught) ∪ all lemmas introduced in units ≤ U ∪ cognates
  taught ∪ proper names (cast, places, brands) ∪ numbers.
- New words of U are counted as known only if they appear in U's word list (they are being taught).
- Coverage = known tokens / all tokens. Report unknown lemmas; the author replaces them or
  adds them as glossed words (`glossIds`, max 2 per page).

## 6. Volume targets (complete course)

| Asset | A0 | A1 | A2 | B1 | B2 | C1 | Total |
|---|---|---|---|---|---|---|---|
| Units | 8 | 20 | 20 | 32 | 32 | 32 | 144 |
| New words | ~150 | ~450 | ~650 | ~1,150 | ~1,400 | ~2,000 | ~5,800 |
| Chunks | ~60 | ~190 | ~250 | ~400 | ~500 | ~600 | ~2,000 |
| Exercises (≥ 25/unit + tests) | 250 | 600 | 650 | 1,000 | 1,000 | 1,000 | ~4,500 |
| Story episodes | 8 | 20 | 20 | 32 | 32 | 32 | 144 |
| Dialogues | 8 | 30 | 40 | 64 | 64 | 64 | ~270 |
| Easy readings | 0 | 10 | 20 | 30 | 30 | 30 | 120 |
| Writing tasks | 2 | 15 | 20 | 32 | 32 | 32 | ~130 |
| Speaking tasks | 8 | 25 | 30 | 40 | 40 | 40 | ~180 |

Special sets: minimal pairs ≥ 300; irregular verbs 180; phrasal verbs 300; idioms 250;
false friends ≥ 30; cognates ≥ 100; toolkit phrases ≥ 1,000; placement bank ≥ 300 items;
checkpoint banks 6 × ≥ 80 items; resources ≥ 150 (11-resources).

## 7. Production order

Content must always stay ahead of the learner, not complete before release:
1. Phase 4: A0 complete (8 units) + A1 units 1–4 + special sets needed by them.
2. Phase 6: A1 complete.
3. Phase 9: A2 complete.
4. Phases 10–14 and after: B1 → B2 → C1 in batches of 4 units, each batch validated and committed.
The Today screen shows "Növbəti bölmələr hazırlanır" if the learner ever catches up (should not happen).

## 8. Audio production

- Build per unit and accent after the unit's text is final (`audio:build -- --units u-a1-05`).
- Text normalisation before TTS: expand numbers/currency/times per accent ("£3.50" UK "three
  pounds fifty"; "$3.50" US "three fifty" / "three dollars and fifty cents"), abbreviations, and
  speaker-specific voices.
- Quality check: The author cannot listen, so checks are automatic: clip duration vs.
  expected (characters per second within range), silence ratio, clipping. Outliers go into the
  report. The learner can flag a bad clip with one tap ("Bu səs səhvdir"); flags are stored
  locally, included in backups, and listed in Settings so the next session can regenerate them.
- Cache by hash of (text, voice, speed, model version) to avoid regenerating.
