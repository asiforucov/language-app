# 06 · Gamification (motivating, never manipulative)

Goal: make progress **visible and satisfying** and make the daily habit easy, while rewarding
learning behaviour (retrieval, accuracy, consistency, output), not clicks or time-wasting.
No competition, no leagues, no mascot (learner's choice).

## 1. XP

| Action | XP | Notes |
|---|---|---|
| Review card answered correctly | 1 | Max 300 XP/day from reviews |
| Review card answered (wrong) | 0.5 | Effort still counts a little |
| Lesson step completed | 2 | Teaching steps 1 |
| Lesson completed | +10 bonus | +5 extra if accuracy ≥ 90% |
| Story episode read (with questions) | 15 | |
| Role-play completed | 15 | Self-rated |
| Timed talk completed | 15 | +5 for 4/3/2 full set |
| Writing task (self-reviewed with rubric) | 20–40 | By length band |
| Game round | 5–15 | By score; only known items |
| Boss passed | 50 | +25 first try |
| Level checkpoint passed | 300 | |
| Immersion minute logged | 0.5 | Max 30 XP/day |
| Daily mission completed | +20 | |

XP levels ("Rütbə"): smooth curve `xpForLevel(n) = 100 × n^1.5` (rounded to 10). Rank titles
in Azerbaijani change every 5 levels: Yolçu → Kəşfiyyatçı → Səyyah → Dünya vətəndaşı →
Natiq → Ustad (purely cosmetic).

## 2. Streak (forgiving)

- A day counts after **10 minutes** of real activity (minimum day) or a completed short mission.
- **Freezes:** earn 1 freeze per 7-day streak (max 3 stored). A missed day auto-uses a freeze.
- **Repair:** if the streak breaks, completing two full missions within the next 3 days
  restores it once per month.
- **Rest day:** the learner can plan one rest day per week in advance (doesn't break streak,
  doesn't consume a freeze).
- The streak is shown calmly (number + small flame-free icon: a growing pomegranate tree
  ring). Never shame copy; never "You'll lose everything!".
- Timezone-safe: days are computed in the learner's local time with an injected clock;
  travelling across timezones never double-counts or breaks a streak (tests required).

## 3. Quests

- **Daily quests** (3, auto-picked, one always achievable within the mission):
  e.g., "Complete 50 reviews with ≥ 85% accuracy", "Use 3 new chunks in a role-play",
  "Listen to one dialogue in the other accent".
- **Weekly quests** (2): e.g., "Log 60 minutes of English video", "Finish 2 units' bosses",
  "Write 3 emails in the writing studio".
- Rewards: XP and occasionally a freeze. Quests never require paying attention to the app
  outside the planned time.

## 4. Achievements (badges)

Grouped, with Azerbaijani names, each with a short description and a date earned. Starter set
(≥ 40; implement as data in `content/achievements.json`):

- **Journey:** İlk addım (first lesson), Pasportum var (A0 stamp), London stamp, Edinburgh,
  New York, San Francisco, Evə qayıdış (C1 finale).
- **Words:** 100 / 500 / 1,000 / 2,500 / 5,000 words known (mastery ≥ 0.8).
- **Consistency:** 7 / 30 / 100 / 365-day streaks; 10 full missions in a month.
- **Skills:** 50 dictations; 100 role-play lines; 20 timed talks; 10 writing tasks; 25 emails.
- **Accuracy:** a perfect boss; 7-day review accuracy ≥ 95%.
- **Sounds:** θ ustası (100 th minimal pairs), W/V ustası.
- **Grammar:** Artikl ustası (500 article items at ≥ 90%), Zamanlar xəritəsi (all A2 tenses mastered).
- **Interests:** Biznes başlanğıcı (business toolkit complete A2), Musiqi sevər (10 song tasks),
  Kino klubu (10 film tasks), Oyunçu (games-themed units done).
- **Immersion:** 10 / 50 / 100 hours of logged English media.
- **Fun/secret** (3–5 hidden): e.g., a night-owl lesson after midnight, 1,000 Sürət raundu answers.

## 5. Passport (the signature element)

- A passport view with one page per level: stamp (custom SVG per city), date, checkpoint
  score, can-dos achieved, and the "first sentence" the learner wrote at that level next to the
  last one (shows growth vividly).
- Earning a stamp is the **one big celebration** moment of the app (07-ui-ux §4).

## 6. Pomegranate seeds (words known)

- The pomegranate visual from the first prototype is kept as a compact "words known" meter:
  each known word fills a seed; a full fruit = 100 words; fruits collect on a tree per level.

## 7. Unlockables

- Themes (colourways inspired by each city), unlocked by stamps.
- Bonus story episodes (a side story about Leyla's music career) unlocked by quests.
- Extra games unlocked by level (games that need more language arrive later).

## 8. Anti-dark-pattern rules (tests where possible)

- No fake scarcity, countdown pressure, or loss-aversion copy.
- No notifications beyond the learner's chosen reminder.
- XP never purchasable or grindable by repeating easy content (diminishing returns: repeating
  the same lesson within 24 h gives 25% XP; same game > 5 rounds/day gives 0 XP).
- The learner can hide XP, streak and quests (Settings → "Sakit rejim"), and learning
  still works fully.
