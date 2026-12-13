# 05 · The daily mission (60 minutes) and the session builder

## 1. Shape of a normal day (goal 60 min)

| Block | Minutes | Strand | Content |
|---|---|---|---|
| 1. Warm-up | 3 | Fluency | Phrase of the day (hear → shadow → use in one sentence) + 5 very easy review cards |
| 2. Review | 12–18 | Language | FSRS due cards, interleaved; capped; split into rounds of ~5 minutes with a breath screen |
| 3. New lesson | 15–20 | Language + Input | Next 1–2 lessons of the current unit (lesson player) |
| 4. Input | 8–12 | Input | Story episode / dialogue / easy reading / narrow listening (both accents) |
| 5. Output | 5–10 | Output | Role-play, timed talk, writing task, say-it-before-you-see-it |
| 6. Fluency game | 4–6 | Fluency | One arcade game on known items |
| 7. Fix-it | 3–5 | Language | Drill on the top error tag of the last 7 days |

Exact minutes are produced by the builder to match the strand targets for the level
(01 §1) and the learner's daily goal. The total shown is an estimate; the learner may stop
after any block, and the day counts for the streak after 10 minutes of real activity.

## 2. Weekly rhythm

- **Days 1–6:** normal missions.
- **Day 7 ("Bazar günü"):** lighter review + **boss** of the current unit if ready, a longer
  reading or listening (fun episode, film task), weekly reflection (1 minute), weekly quest
  results. No brand-new grammar on day 7.
- The learner chooses which weekday is "day 7" in Settings.

## 3. Monthly rhythm

- Every ~4 weeks: **mini checkpoint** (15 minutes, mixed skills over the last month's units)
  → personal review plan for weak areas (injected as fix-it blocks for the next week).
- At the end of a level: the level checkpoint (02 §9).

## 4. Session builder algorithm

Implement as a pure function in `src/engine/session-builder.ts`:

```ts
buildMission(input: {
  now: Date;                       // injected clock
  goalMinutes: number;             // 30 | 45 | 60 | 90 | custom
  level: CefrLevel;                // current level
  strandTargets: StrandShare;      // from 01 §1 for the level
  strandHistory7d: StrandMinutes;  // what was done in the last 7 days
  dueCards: CardSummary[];         // FSRS due + overdue with retrievability
  newCardBudget: number;           // from settings and backlog rule
  unitState: UnitProgress;         // current unit, next lessons
  errorStats7d: ErrorTagStats;     // counts per tag
  inputQueue: InputItem[];         // available stories, dialogues, easy readings
  outputQueue: OutputTask[];       // role-plays, talks, writing tasks for the level
  dayType: 'normal' | 'short' | 'weekly' | 'evening' | 'catch-up';
  pace: PaceStats;                 // avg seconds per card/step by type (for estimates)
}): Mission
```

Rules:
1. **Time estimates** use the learner's own median time per step type (fallback defaults:
   review card 8 s, exercise 20 s, intro card 25 s, story page 60 s, game round 90 s).
2. **Review first, but bounded:** review minutes = min(due cards × pace, 30% of the goal);
   if the backlog is larger, use catch-up mode (calm batches of at most 1.5× the normal batch,
   lowest retrievability first). The goal and these bounds only shape today's plan: after the
   plan, "Davam et" always offers more (next lesson, next review batch). No daily limits.
3. **New material** fills the language-focused target after review; respects the new-card
   budget; never starts a new unit lesson if the current lesson is half done (resume first).
4. **Strand balancing:** compute the deficit per strand over the last 7 days vs targets, and
   allocate extra minutes to the most under-served strand (max +50% of its base).
5. **Fix-it** block appears when the top error tag has ≥ 5 errors in 7 days.
6. **Variety constraints:** never two game blocks; at least one listening item every day;
   at least one output item every day from A1 onward; alternate role-play/writing/talk.
7. **Day types:**
   - `short` (10–15 min): warm-up, 5–8 min review, one micro-lesson or game.
   - `evening` (after the evening time): new material reduced by 50%, review and input increased.
   - `weekly`: see §2.
   - `catch-up`: after ≥ 2 missed days, see rule 2; message in a calm tone.
8. **Determinism:** same inputs → same mission (seeded by date) so tests are stable and reloads
   don't reshuffle the plan.

Output:

```ts
type Mission = {
  date: string;               // YYYY-MM-DD local
  dayType: DayType;
  blocks: MissionBlock[];     // ordered
  estimatedMinutes: number;
  reasons: string[];          // Azerbaijani one-liners: why these blocks today
};
type MissionBlock = {
  id: string; kind: 'warmup'|'review'|'lesson'|'input'|'output'|'game'|'fixit'|'boss'|'checkpoint'|'reflection';
  strand: Strand; minutes: number; payload: unknown; status: 'todo'|'doing'|'done'|'skipped';
};
```

Tests (minimum): goal adherence ±10% for goals 30/45/60/90; backlog spreading; evening
mode; strand deficit correction; fix-it trigger; determinism; first day ever (no history);
level boundary (last unit of a level → checkpoint block); zero due cards.

## 5. Adaptive difficulty inside blocks

- Rolling accuracy over the last 20 answers: > 92% → raise (more production formats, fewer
  hints, faster audio, add one extra new item); < 70% → lower (recognition formats, more
  scaffolding, insert a review of prerequisites).
- Response time also matters: correct but slow (> 2× median) → rated Hard.
- Never change difficulty more than one step per 10 answers (no whiplash).

## 6. Example missions

**A1, day 34, 60 min, normal:** Warm-up 3 ("Could you repeat that, please?") → Review 14
(62 cards) → Lesson 18 (u-a1-12 lesson 3 Grammar: present continuous, then lesson 4 Words 2)
→ Input 10 (Episode 12: Hannah's video call, US/UK) → Output 7 (role-play: you are Kamran on
the call) → Game 5 (Sürət raundu) → Fix-it 3 (`third-person-s`).

**B1, day 300, 60 min, normal:** Warm-up 3 → Review 15 → Lesson 14 (u-b1-12 modals of
deduction) → Input 12 (Server mystery part 2, branching) → Output 10 (timed talk 4/3/2:
"Who do you think broke the build and why?") → Game 4 (Səhv ovçusu) → Fix-it 2 (`article`).

**C1, day 650, 90 min, weekly (day 7):** Warm-up 3 → Review 20 → Boss u-c1-11 (20) →
Input 25 (long listening: conference talk + notes) → Output 15 (write a 250-word executive
summary; self-review with rubric) → Reflection 2 → Game 5.

## 7. Outside the app (counted, encouraged)

The Today screen suggests one optional "real English" activity matching the level and
interests (from 11-resources), e.g., "Bu gün: 1 BBC 6 Minute English epizodu" or "Ted Lasso,
1 seriya, ingilis altyazısı ilə". Logged minutes count toward the forecast (50% weight) and
quests, capped per day so the in-app plan is never skipped.
