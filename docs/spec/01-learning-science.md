# 01 · Learning science → features

Every mechanism below has: **what it is**, **why it matters for this learner**, and **how the
app implements it** (with concrete parameters). If a feature cannot point to one of these, it
does not belong in the app.

---

## 1. The four strands (master balance)

**What.** Paul Nation's framework: a balanced course spends roughly equal time on
(1) meaning-focused input (listening and reading for meaning), (2) meaning-focused output
(speaking and writing to communicate), (3) language-focused learning (vocabulary, grammar,
pronunciation study), and (4) fluency development (doing easy things fast).

**Why.** Apps usually over-serve strand 3 (drills) and starve the others, which produces
learners who "know" words but cannot understand or speak. This learner wants speaking and work
English, so strands 1, 2 and 4 must be real.

**How.**
- The session builder (05-daily-session) tags every activity with a strand and targets this
  share of the 60 minutes, by level:

| Level | Input | Output | Language-focused | Fluency |
|---|---|---|---|---|
| A0–A1 | 25% | 15% | 45% | 15% |
| A2 | 25% | 20% | 35% | 20% |
| B1 | 30% | 25% | 25% | 20% |
| B2 | 30% | 25% | 20% | 25% |
| C1 | 30% | 30% | 15% | 25% |

- Stats show the actual weekly split, and a gentle nudge appears if one strand falls below 60%
  of its target for a week.

## 2. Retrieval practice (testing effect)

**What.** Pulling information out of memory strengthens it far more than re-reading it.

**How.**
- Nothing is "shown to read and move on". New items are introduced, then immediately
  retrieved (within the same lesson: after 1 step, 3–4 steps, end of lesson).
- Default card direction ladder: recognition (EN→AZ, choose) → recall (AZ→EN, type/build)
  → use in context (cloze, sentence building) → free production (writing/speaking prompts).
- Feedback is immediate and explanatory (Azerbaijani `explainAz` / `wrongAz`).
- Hints cost something small (a hint marks the answer as "Hard" for scheduling) but never block.

## 3. Spaced repetition with FSRS

**What.** Reviews timed just before forgetting. FSRS (Free Spaced Repetition Scheduler) models
difficulty, stability and retrievability per card and outperforms older SM-2 schedules.

**How.** Library `ts-fsrs` (MIT).
- Desired retention: **0.90** default; setting range 0.80–0.95 with an Azerbaijani explanation of
  the trade-off (more reviews vs. more forgetting).
- Maximum interval: 365 days (configurable).
- Ratings: the app infers Again/Hard/Good/Easy from performance (wrong = Again, correct with hint
  or slow = Hard, correct = Good, correct fast and already stable = Easy). The learner can
  override on self-rated items (speaking, free writing).
- Fuzz on (spread reviews); load balancing by batch, not by day (no daily limits, see 00 §2):
  a review batch holds up to 100 cards (setting) and a batch introduces new cards (A0–A1: 25,
  A2: 30, B1+: 35) with automatic reduction when the backlog grows (> 1.5× the batch size → new
  cards halved until it shrinks). When a batch ends the app offers the next one.
- Card types per item kind (09-data-model `CardKind`): word sense (recognition, recall,
  listening, spelling), chunk (recall, cloze), grammar pattern (transform, error-spot), sound
  (minimal-pair discrimination), sentence (dictation, build).
- Leeches: a card failed 6+ times is flagged; the app offers a **rescue**: new mnemonic, image,
  contrast with a confusable item, or suspension.
- Optional later: FSRS parameter optimisation from the learner's own review log
  (ts-fsrs supports custom weights; an optimiser can run in a Web Worker if a browser-capable
  package is available; otherwise keep defaults).

## 4. Interleaving and spacing inside sessions

**What.** Mixing related item types (e.g., past simple vs. present perfect) forces the learner
to choose the right one, which builds discrimination; blocking feels easier but transfers worse.

**How.**
- New material is first introduced blocked (a few steps), then practice is interleaved with
  earlier, confusable items (`confusableWith` links in content).
- Review sessions mix card kinds and units; no more than 3 consecutive cards of the same
  exercise type.
- Grammar "contrast drills" auto-generated for known confusable pairs (see 03 §3).

## 5. Dual coding and multimodality

**What.** Words paired with images and sound are remembered better than text alone.

**How.**
- Every concrete word has a visual (emoji or bundled SVG/illustration) and audio in two accents.
- Grammar is drawn: tense timelines, sentence-structure "rails" (SVO blocks), preposition
  diagrams (in/on/at boxes).
- Story pages have scene illustrations (simple SVG compositions, reusable assets).

## 6. Keyword mnemonic method (Azerbaijani sound bridges)

**What.** Link the sound of a foreign word to a similar-sounding native word, then build a
vivid image that connects that native word to the meaning. Strong evidence for concrete
vocabulary in early stages; weaker for abstract words and long-term productive use, so it is a
**starter**, not the whole method.

**How.**
- Used for A0–A2 concrete words and selected B1 words where a good bridge exists. Example:
  *door* → «Dur, açıram!» (qapı).
- Quality rubric in `docs/content-rules.md` (sound, vividness, brevity, meaning link, safety;
  keep only if score ≥ 7 of 10). Never forced.
- After the item is stable (FSRS stability > 21 days), the mnemonic is hidden by default
  (available on tap) to move toward direct recall.
- The learner can write their own mnemonic for any word (personal ones are remembered best).

## 7. Comprehensible input (i+1) and extensive reading/listening

**What.** Acquisition is driven by understanding messages slightly above the current level.
Research on reading suggests ~98% known running words for comfortable unassisted reading and
~95% as a minimum for assisted reading.

**How.**
- The content validator computes, for each story/dialogue, the share of tokens known *at that
  point of the course* (words introduced in earlier units + cognates + proper names). Target
  ≥ 95% (assisted, with tap-to-translate), ≥ 98% for "easy reading" items. Failing texts are
  rewritten.
- Graded story serial for every unit; extra "easy reading" texts per level for fluency.
- Listening at adjustable speed (0.6×, 0.8×, 1×, 1.2×) and both accents.
- External input (YouTube, films, series, podcasts) recommended by level with a method
  (11-resources), and logged as immersion minutes.
- **Narrow input:** several texts on the same topic in a row (topic recycling makes vocabulary
  repeat naturally).

## 8. Lexical approach: chunks and collocations

**What.** Fluent speakers store and retrieve multi-word units ("I'd like to…", "make a
decision", "Could you send me…?"). Learning chunks speeds up speaking and reduces grammar errors.

**How.**
- `Chunk` is a first-class item type with its own cards (recall, cloze, build).
- Each unit has 8–20 chunks tied to its can-do goals; toolkits (business/travel/IT) are
  chunk banks with audio.
- Collocation exercises (verb + noun: make/do/take/have; adjective + noun; preposition patterns).

## 9. Noticing and contrastive analysis

**What.** Learners must notice a form before acquiring it; pointing out L1/L2 differences
explicitly helps adults, especially where L1 has no equivalent (articles for Azerbaijani speakers).

**How.**
- Grammar steps start with **discovery** (examples with the pattern highlighted → question
  "What do you notice?" → rule).
- Every grammar point has an `azContrast` section and `commonErrors` (wrong → right → why).
- Input enhancement: in stories, target forms of the current unit can be highlighted (toggle).

## 10. Output and pushed output

**What.** Producing language reveals gaps and forces syntactic processing.

**How (no microphone).**
- Writing: sentence building → guided writing → free writing with checklists and model answers;
  rewrite tasks (fix your own errors from the notebook).
- Speaking: role-play scripts where the learner reads their lines aloud and then hears a model;
  "say it before you see it" prompts (AZ prompt → speak aloud → reveal → self-rate);
  timed monologues with a topic card and useful chunks; the self-rating feeds FSRS for chunk items.

## 11. Fluency development

**What.** Practising with familiar material under time pressure makes access automatic.

**How.**
- Speed rounds (games) only use items already known.
- Repeated reading/listening of a known story at faster speed.
- **4/3/2 technique**: speak about the same topic for 4, then 3, then 2 minutes (timer UI).
- Typing races with known sentences; "reaction" mode for minimal pairs.

## 12. Shadowing and dictation

**How.**
- Shadowing player: sentence by sentence, with play → pause gap (auto-sized to sentence length)
  → repeat aloud; modes: listen-and-repeat, shadow (speak over), and "blind" (no text).
  Self-check: "Did you keep up?" Yes/Partly/No (feeds a fluency score).
- Dictation: hear a sentence, type it; diff view highlights missed words; spelling and
  listening errors are tagged separately.

## 13. Pronunciation without a microphone

**How.**
- Perception first: minimal-pair discrimination (ship/sheep, think/sink, west/vest,
  bad/bed, full/fool), stress placement, weak forms, connected speech (gonna, wanna, "did you" →
  "didʒu").
- Production via shadowing plus explicit articulation guides in Azerbaijani (lips, tongue).
- Sound-to-letter mapping lessons (English spelling patterns).
- Links to YouGlish for hearing words in real videos, both accents (external).

## 14. Elaboration, generation and self-explanation

**How.**
- "Why?" prompts after some grammar answers ("Why *the* here?" choose the reason).
- Learner writes their own example sentence for new words (optional quick-add), stored as
  personal examples.
- Personal mnemonics and notes on any item.

## 15. Desirable difficulties, but calibrated

**How.**
- Aim for ~80–85% success in practice (the "sweet spot"). The session builder adjusts
  difficulty: if accuracy over the last 20 answers > 92%, raise (production > recognition,
  fewer hints, faster speed); if < 70%, lower (recognition, more scaffolding, review).
- Never show a new item without enough support to succeed the first time.

## 16. Motivation (self-determination theory) and habit design

**What.** Motivation lasts when learners feel **competence**, **autonomy** and **relatedness**.
Habits form with a stable cue, a small minimum and immediate reward.

**How.**
- Competence: visible progress (words known, can-do checklist, passport stamps, level forecast).
- Autonomy: choose missions, swap activities, choose topics/media, set goals.
- Relatedness without social features: the story cast (Kamran and colleagues) "talk" to the
  learner in the Today screen; content about the learner's own interests.
- Habit: one daily mission; **minimum day** = 10 minutes counts for the streak; streak freezes
  earned by practice; reminders via calendar file (.ics) and in-app nudge.
- Rewards follow learning behaviour (reviews done, retention, can-dos), never taps or time
  alone. No loss-aversion tricks, no fake urgency (06-gamification).

## 17. Metacognition

**How.**
- Can-do self-assessment at the end of each unit (with evidence from performance).
- Weekly reflection card (2 questions, 1 minute) and a learning journal.
- Stats explain *why* (e.g., "Artikllarda səhv faizin 34%-dir, bu həftə 2 qısa məşq əlavə etdim").

## 18. Error-driven learning

**How.**
- Every wrong answer is tagged (`errorTags`: article, tense, word-order, preposition,
  spelling, he-she, plural, ...).
- The error notebook groups errors by tag and offers targeted micro-drills.
- The session builder adds a 3–5 minute "fix-it" block for the top error tag each day.

## 19. Sleep, breaks and attention

**How.**
- Missions are split into 3–4 blocks with a 1-minute micro-break suggestion between
  (optional, skippable).
- Pomodoro timer in focus mode (25/5 default, configurable).
- Late-evening sessions favour review over new material (new items learned shortly before
  sleep are fine, but heavy new-load late at night is reduced; configurable "evening mode").

## 20. What we deliberately do NOT do

- No "learning styles" personalisation (no evidence); everyone gets multimodal content.
- No long passive video lessons inside the app; external videos are optional input.
- No translation-only courses: translation is a support (tap to see), not the main activity,
  except in targeted AZ→EN production drills.
- No mic-based scoring (learner declined).
