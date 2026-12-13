# 02 · Curriculum A0 → C1

## 1. Levels, hours, timeline

Cambridge English publishes approximate cumulative **guided learning hours** from zero:
A1 ≈ 90–100, A2 ≈ 180–200, B1 ≈ 350–400, B2 ≈ 500–600, C1 ≈ 700–800. NarEnglish plans for the
upper end because self-study without a teacher needs some extra time, and counts in-app time
plus logged immersion time (films, YouTube, podcasts) at 50% weight toward the plan.

| Level | Units | ≈ Hours (cumulative) | At 60 min/day | Passport stamp |
|---|---|---|---|---|
| A0 Start | 8 | 28 | ~1 month | Bakı · İçərişəhər |
| A1 | 20 | 100 | ~3.3 months | Bakı · Dənizkənarı Bulvar |
| A2 | 20 | 200 | ~6.6 months | London |
| B1 | 32 | 400 | ~13 months | London → Edinburgh |
| B2 | 32 | 600 | ~20 months | New York |
| C1 | 32 | 800 | ~26 months | San Francisco → Bakı (finale) |

Total: **144 units**. The Today screen shows a live forecast ("B1 təxminən: 2027 avqust") from
actual pace (last 28 days), and explains that extra immersion moves it earlier.

## 2. Unit anatomy (same skeleton at every level)

A unit is a themed block with one **can-do goal** and ~4–7 hours of work spread over several
days. Lessons are 10–20 minutes so they fit into the daily mission.

| # | Lesson | Purpose (strand) | Typical steps |
|---|---|---|---|
| 1 | **Hook** | Input | Story episode opening (comic/scene), the unit goal, 3 "can you guess?" questions |
| 2 | **Words 1** | Language | 8–12 new words/chunks: intro card → mnemonic/image → 3 retrievals |
| 3 | **Grammar** | Language | Discovery → rule (AZ) → Azerbaijani contrast → guided practice → error-spot |
| 4 | **Words 2** | Language | Remaining words/chunks + collocations + word family |
| 5 | **Listen** | Input | Dialogue in both accents: gist → detail → dictation of 3 lines → shadowing |
| 6 | **Read** | Input | Story episode continuation with tap-to-translate; comprehension; noticing |
| 7 | **Use it** | Output | Sentence building, AZ→EN production, role-play script read aloud, short writing |
| 8 | **Fluency** | Fluency | Speed game on unit items + earlier items; 4/3/2 talk (B1+) |
| 9 | **Boss** | All | Mixed quiz (15–25 items) + can-do self-check; passing (≥ 80%) unlocks next unit |

Plus per unit: 1–3 **media picks** (11-resources), a **toolkit** link if relevant (business,
travel, IT, music), and **culture/fun notes**.

Unlocking: the next unit unlocks when the boss is passed **or** after 70% of the unit plus a
"skip test" (for faster learners). Units are never locked behind payment or time.

## 3. Story world

### 3.1 Premise
**"Bakıdan dünyaya" / "From Baku with Code".** Kamran, a 24-year-old front-end developer from
Baku who plays guitar and loves films and games, decides to learn English to get an
international job. He joins **Orbit Labs**, a London startup building **Tempo**, a platform where
independent musicians license their music to businesses, games and films. This single premise
naturally combines **business, music, IT, films, games and travel**.

### 3.2 Cast (fixed; content may not invent other recurring characters)

| Character | Role | Accent / voice | Personality | Introduced |
|---|---|---|---|---|
| Kamran Məmmədov | Learner's mirror; developer | Neutral voice in the learner's default accent; in role-plays the learner speaks his lines | Curious, a bit shy, funny | A0 |
| Leyla Məmmədova | Kamran's sister, music production student, later artist on Tempo | US female when she practises English with Kamran (from A1) | Bold, creative | A0 |
| Nənə (Grandma Zərifə) | Kamran's grandmother | Azerbaijani only (warm comic relief in A0–A1) | Wise, teasing | A0 |
| Hannah Price | Recruiter at Orbit Labs; hosts the company's free online English Club where Kamran first meets her | UK female | Clear, kind, organised | A1 (u-a1-01) |
| Emma Clarke | Product manager, London | UK female | Direct, structured, dry humour | A2 |
| Marcus Johnson | Senior engineer and mentor; drummer and gamer | US male | Relaxed, generous, loves bad jokes | A2 |
| Olivia Bennett | Founder and CEO | UK female (formal) | Visionary, demanding | A2 |
| Jake Rivera | Head of Sales, New York | US male | Energetic, persuasive, sports fan | B1 (calls), B2 (in person) |
| Tom Walsh | Owner of a London music venue; Leyla's first client | UK male (Northern English hints at B2+) | Gruff, kind | B1 |
| Priya Shah | Game studio producer, partner in B2 | UK female | Sharp negotiator | B2 |
| Daniel Wright | Investor, San Francisco | US male | Analytical, sceptical | C1 |

Voice mapping (Kokoro voices, 08-architecture §6). Every line exists in both accents: the
character's native accent plus an alternate version, so the learner can switch with one key.
Verify the names against the installed kokoro-js voice list and record changes in DECISIONS.md.
Alternate-accent voices may be shared between characters who rarely meet.

| Character | US voice | UK voice | Native |
|---|---|---|---|
| narrator | `af_sarah` | `bm_lewis` | learner's default |
| kamran | `am_adam` | `bm_daniel` | learner's default |
| leyla | `af_bella` | `bf_isabella` | US |
| hannah | `af_nicole` | `bf_lily` | UK |
| emma | `af_jessica` | `bf_emma` | UK |
| olivia | `af_kore` | `bf_alice` | UK |
| priya | `af_nova` | `bf_isabella` | UK |
| marcus | `am_michael` | `bm_fable` | US |
| jake | `am_eric` | `bm_lewis` | US |
| tom | `am_liam` | `bm_george` | UK |
| daniel | `am_onyx` | `bm_fable` | US |
| nene | none (Azerbaijani only) | none | — |

### 3.3 Story arcs by level

| Level | Arc | Tone | Episode format |
|---|---|---|---|
| A0 | Kamran sees an English job ad and can't read it. Nənə laughs; Leyla bets him he can't learn. He discovers he already knows 100 English words. | Comic, warm | 3–6 panel comic per unit, captions ≤ 6 words |
| A1 | Online course, self-introduction, daily routine, first video call with Hannah, a test task, and finally an offer for a 3-month trial in London. Leyla's first beats. | Hopeful | Comic + short text (60–150 words) |
| A2 | London: airport, hotel, Tube, first day at Orbit Labs, Camden weekend, lost bank card, first team presentation. | Adventure | Illustrated story (150–300 words) + dialogue |
| B1 | Work life on Tempo: stand-ups, a broken build mystery, feedback, Leyla visits and plays at Tom's venue, Edinburgh Festival trip, a job-offer decision. | Drama + humour | 300–600 words, branching choices |
| B2 | New York with Jake: sales pitches, negotiation with Priya's game studio, server-outage crisis, launch day, promotion interview. | Business thriller | 500–900 words, branching, email/chat artefacts |
| C1 | San Francisco: investor pitch to Daniel, conference talk, AI-music-rights dilemma, strategy report, then Kamran returns to organise an English-language tech and music conference in Baku. | Mature, reflective | 800–1,500 words, multiple viewpoints, documents |

Branching (B1+): 1–2 decision points per episode; choices are language-focused ("Which reply
is more polite?"). Both branches converge so content stays manageable.

## 4. Vocabulary plan

| Level | New words (cumulative) | Chunks (cumulative) | Main sources (10-content-pipeline) |
|---|---|---|---|
| A0 | ~150 (incl. 100 internationalisms) | ~60 survival chunks | CEFR-J A1 top frequency, internationalisms list |
| A1 | ~600 | ~250 | CEFR-J A1, NGSL bands 1–2 |
| A2 | ~1,250 | ~500 | CEFR-J A2, NGSL bands 2–4 |
| B1 | ~2,400 | ~900 | CEFR-J B1, NGSL rest, BSL core (business) |
| B2 | ~3,800 | ~1,400 | CEFR-J B2, BSL, phrasal verbs, idioms |
| C1 | ~5,500–6,500 | ~2,000 | Octanove C1, NAWL (academic), BSL advanced, idioms |

Theme weighting for word selection when frequency ties: business 30%, music 20%, IT 20%,
travel 15%, films/games 15%. Every unit introduces words from its theme first, then fills from
the frequency list so core vocabulary is never skipped.

Special sets (taught across levels, also in toolkits): numbers/dates/time/money; irregular
verbs (top 100 by A2, 180 by B1); phrasal verbs (top 150 by B2, 300 by C1); idioms (100 by B2,
250 by C1); false friends (03 §5) as they become relevant.

## 5. Grammar syllabus (ids are stable; content files use them)

### A0
- `g-a0-alphabet-sounds`: letter names vs sounds
- `g-a0-be-i-you`: I'm / you're (chunks first)
- `g-a0-this-that`: This is… / That is…
- `g-a0-a-an-intro`: a/an with jobs and things
- `g-a0-plural-s`: regular plurals
- `g-a0-imperatives-classroom`: Listen. Repeat. Read.

### A1
- `g-a1-be-present` (am/is/are, all forms)
- `g-a1-subject-pronouns` (he/she/it vs Azerbaijani "o")
- `g-a1-possessive-adjectives`, `g-a1-possessive-s`
- `g-a1-articles-basic` (a/an/the, first vs second mention)
- `g-a1-there-is-are`
- `g-a1-prepositions-place` (in/on/under/next to/between)
- `g-a1-present-simple` (positive/negative/questions, do/does)
- `g-a1-third-person-s` (spelling and /s z ɪz/)
- `g-a1-adverbs-frequency`
- `g-a1-like-ing`
- `g-a1-countable-some-any`
- `g-a1-would-like`
- `g-a1-this-these`
- `g-a1-can-ability`
- `g-a1-present-continuous`
- `g-a1-simple-vs-continuous-intro`
- `g-a1-imperatives`
- `g-a1-past-be`
- `g-a1-past-simple-regular`, `g-a1-past-simple-irregular-30`
- `g-a1-object-pronouns`
- `g-a1-going-to-plans`
- `g-a1-question-words`
- `g-a1-word-order-svo` (Azerbaijani SOV contrast; revisited every level)
- `g-a1-conjunctions-basic` (and, but, or, because, so)

### A2
- `g-a2-wh-questions-polite` (Could you…? Can I…?)
- `g-a2-have-got`
- `g-a2-prepositions-movement`
- `g-a2-simple-vs-continuous`
- `g-a2-comparatives-superlatives`
- `g-a2-should-advice`
- `g-a2-present-perfect-experience`
- `g-a2-present-perfect-already-just-yet`
- `g-a2-past-continuous`
- `g-a2-will-vs-going-to`
- `g-a2-must-have-to`
- `g-a2-much-many-a-lot`
- `g-a2-too-enough`
- `g-a2-ed-ing-adjectives`
- `g-a2-relative-clauses-basic`
- `g-a2-first-conditional`, `g-a2-zero-conditional`
- `g-a2-prepositions-time-in-on-at`
- `g-a2-verb-ing-to-basic`
- `g-a2-phrasal-verbs-intro`
- `g-a2-adverbs-manner`
- `g-a2-possessive-pronouns`
- `g-a2-time-clauses` (when/before/after/until)
- `g-a2-infinitive-purpose`

### B1
- `g-b1-present-tenses-review`
- `g-b1-pp-vs-past-simple`
- `g-b1-present-perfect-continuous` (for/since)
- `g-b1-used-to`
- `g-b1-past-perfect`, `g-b1-narrative-tenses`
- `g-b1-future-forms`
- `g-b1-second-conditional`
- `g-b1-passive-present-past`
- `g-b1-reported-statements`, `g-b1-reported-questions-requests`
- `g-b1-modals-deduction-present`
- `g-b1-gerund-infinitive-meaning-change` (stop/remember/try)
- `g-b1-relative-defining-nondefining`
- `g-b1-question-tags`
- `g-b1-so-such`
- `g-b1-quantifiers-few-little`
- `g-b1-wish-present`
- `g-b1-articles-advanced` (zero article, the + places)
- `g-b1-connectors-contrast-result`
- `g-b1-comparatives-advanced` (much/far/a bit + comparative, as…as)
- `g-b1-phrasal-verbs-work`
- `g-b1-make-do-take-have`
- `g-b1-indefinite-pronouns`
- `g-b1-polite-language` (could you possibly, would you mind)

### B2
- `g-b2-us-uk-differences`
- `g-b2-narrative-tenses-advanced` (past perfect continuous)
- `g-b2-third-conditional`, `g-b2-mixed-conditionals`
- `g-b2-future-continuous-perfect`
- `g-b2-passive-all-tenses`, `g-b2-causative-have-get`
- `g-b2-reporting-verbs`
- `g-b2-modals-past`
- `g-b2-participle-clauses`
- `g-b2-relative-clauses-advanced`
- `g-b2-wish-if-only-past`, `g-b2-would-rather-its-time`
- `g-b2-cleft-sentences`
- `g-b2-linking-concession`
- `g-b2-phrasal-verbs-three-part`
- `g-b2-word-formation-1`
- `g-b2-trend-language`
- `g-b2-hedging-basic`
- `g-b2-emphasis-basic`
- `g-b2-formal-informal-register`

### C1
- `g-c1-inversion`
- `g-c1-conditionals-advanced` (were to, had I, should you)
- `g-c1-nominalisation`
- `g-c1-hedging-advanced`
- `g-c1-discourse-markers`
- `g-c1-ellipsis-substitution`
- `g-c1-impersonal-passive` (it is said that…, is believed to have…)
- `g-c1-subjunctive`
- `g-c1-complex-noun-phrases`
- `g-c1-emphasis-fronting-do`
- `g-c1-word-formation-2`
- `g-c1-advanced-modals` (needn't have, would sooner, had better, may well)
- `g-c1-cohesion-reference`
- `g-c1-rhetorical-devices`
- `g-c1-paraphrasing`

## 6. Pronunciation syllabus (no microphone; perception + shadowing)

| Level | Focus |
|---|---|
| A0 | Letter names vs sounds; short vs long vowels (ship/sheep); /θ ð/ (think/this); /w/ vs /v/; /æ/ = Azerbaijani "ə"; word stress basics |
| A1 | -s endings /s z ɪz/; schwa /ə/; contractions (I'm, don't, can't); question intonation |
| A2 | -ed endings /t d ɪd/; sentence stress; weak forms (to, of, can); /ŋ/ in -ing; numbers (thirteen vs thirty) |
| B1 | Linking (an_apple), elision, gonna/wanna (recognition); US vs UK: rhotic r, t-flap (water), can't /kɑːnt/ vs /kænt/ |
| B2 | Intonation for attitude (surprise, doubt), chunking and pausing, contrastive stress, rhythm |
| C1 | Presentation prosody, emphasis for persuasion, listening to regional accents (Scottish, Irish, Australian, Indian English) |

## 7. Functions and situations (speaking/writing goals)

- **Travel** (A1–B1): airport, hotel, transport, directions, café/restaurant, shopping,
  pharmacy/doctor, bank, emergencies, small talk with strangers, complaints.
- **Work/business** (A1–C1): introductions, small talk, emails (A1 → C1 formal), video calls,
  stand-ups, meetings (agree/disagree/chair), presentations (A2 mini → C1 conference),
  feedback, negotiation (B1 → C1), job interviews (B1, B2), reports (B2, C1), crisis
  communication (B2, C1), pitching (B2, C1).
- **IT** (A1–C1): job titles, tools, stand-ups, tickets, code review comments, documentation,
  incident reports, technical reading.
- **Music** (A1–C1): genres, instruments, gigs, describing songs, music industry (streaming,
  licensing, royalties, contracts, sync deals).
- **Films and games** (A2–C1): describing and reviewing, plots without spoilers, genres,
  industry vocabulary, understanding dialogue and slang.

## 8. Unit-by-unit syllabus

Format: **ID · Title (AZ / EN)** · can-do · grammar ids (short) · vocabulary/chunk themes ·
story beat. Content authors expand each row into a full unit bundle.

### A0 Start (8 units): stamp "Bakı · İçərişəhər"

| ID | Title | Can-do | Grammar | Themes | Story beat |
|---|---|---|---|---|---|
| u-a0-01 | Səslər və hərflər 1 / Sounds & Letters 1 | I can say the alphabet and greet people | alphabet-sounds | greetings, vowels | Kamran sees an English job ad and can't read it |
| u-a0-02 | Səslər və hərflər 2 / Sounds & Letters 2 | I can spell my name and say numbers 0–10 | alphabet-sounds | consonants (th, w), numbers 0–10 | Nənə's phone number game |
| u-a0-03 | Artıq bilirsən! / You Already Know | I can recognise 100 international words | this-that | internationalisms (taxi, hotel, bank, internet, music, film, football, computer…) | Kamran finds out he knows 100 words; Leyla's bet |
| u-a0-04 | Mən / Me | I can say my name, country, city and job | be-i-you, a-an-intro | countries, cities, IT jobs | Kamran's first "I'm a developer" |
| u-a0-05 | Rəqəmlər / Numbers | I can say my age, phone number and prices | — | numbers 11–100, prices, age | Market in Baku: how much is it? |
| u-a0-06 | Ətrafımda / Around Me | I can name 30 objects at home and work | a-an-intro, plural-s, this-that | office and home objects | Kamran labels everything at home in English |
| u-a0-07 | Rənglər və vaxt / Colours & Time | I can say colours, days, months and the time | — | colours, days, months, clock | Leyla's concert date |
| u-a0-08 | Xilasedici ifadələr / Survival Phrases | I can be polite and ask for help | imperatives-classroom | please, thank you, sorry, excuse me, I don't understand, slowly please | Kamran signs up for the course: Checkpoint A0 |

### A1 (20 units): stamp "Bakı · Dənizkənarı Bulvar"

| ID | Title | Can-do | Grammar | Themes | Story beat |
|---|---|---|---|---|---|
| u-a1-01 | Salam, mən Kamranam / Hello, I'm Kamran | I can introduce myself and others | be-present, subject-pronouns | greetings, nationalities | First online class |
| u-a1-02 | O dizaynerdir? / Is She a Designer? | I can ask and answer about jobs | be-present (neg/questions), articles-basic | IT and office jobs | Kamran describes his team in Baku |
| u-a1-03 | Ailəm / My Family | I can talk about my family | possessive-adjectives, possessive-s | family, age, descriptions | Leyla and Nənə introduced in English |
| u-a1-04 | Telefonum haradadır? / Where's My Phone? | I can say where things are | there-is-are, prepositions-place | home, office | Morning chaos before the call |
| u-a1-05 | Bakıda bir gün / A Day in Baku | I can describe my daily routine | present-simple (I/you/we/they) | routine verbs, time | Kamran's routine |
| u-a1-06 | O evdən işləyir / She Works from Home | I can talk about other people's routines | third-person-s | work habits, remote work | Leyla's student life |
| u-a1-07 | Caz sevirsən? / Do You Like Jazz? | I can talk about likes and dislikes | present-simple questions, like-ing | music genres, instruments | Kamran and Leyla argue about music |
| u-a1-08 | Həmişə, bəzən, heç vaxt / Always, Sometimes, Never | I can say how often I do things | adverbs-frequency | hobbies, films, games | Weekend habits |
| u-a1-09 | Kafedə / At the Café | I can order food and drinks | countable-some-any, would-like | food, drinks, café chunks | Coffee with a foreign tourist |
| u-a1-10 | Neçəyədir? / How Much Is It? | I can shop for clothes and ask prices | this-these | clothes, sizes, money | Buying a shirt for the interview |
| u-a1-11 | Kod yaza bilirəm / I Can Code | I can talk about my skills | can-ability | skills, CV words | Writing a simple CV |
| u-a1-12 | Nə edirsən? / What Are You Doing? | I can describe what is happening now | present-continuous, simple-vs-continuous-intro | video calls, actions | First video call with Hannah |
| u-a1-13 | Şəhər / The City | I can ask for and give simple directions | imperatives | places in town | Guiding a tourist to Icherisheher |
| u-a1-14 | Hava / Weather | I can talk about weather and seasons | — (it + be + adj) | weather, seasons, clothes | London vs Baku weather |
| u-a1-15 | Dünən / Yesterday | I can talk about where I was | past-be | time expressions, places | Where was Kamran during the outage? |
| u-a1-16 | Nə etdin? / What Did You Do? | I can describe my weekend | past-simple-regular | weekend activities | Weekend story |
| u-a1-17 | Konsertə getdim / I Went to a Concert | I can tell a short story in the past | past-simple-irregular-30 | concerts, music | Leyla's first gig |
| u-a1-18 | E-poçt 101 / Emails 101 | I can write a simple email | object-pronouns | email chunks | Kamran sends the test task |
| u-a1-19 | Planlar / Plans | I can talk about plans | going-to-plans | travel, plans | Planning a possible trip |
| u-a1-20 | Təklif / The Offer | I can talk about myself for 1 minute | review, question-words, conjunctions-basic, word-order-svo | review | The London offer: Checkpoint A1 |

### A2 (20 units): stamp "London"

| ID | Title | Can-do | Grammar | Themes | Story beat |
|---|---|---|---|---|---|
| u-a2-01 | Hava limanında / At the Airport | I can handle check-in, security and passport control | wh-questions-polite | airport | Flight to London |
| u-a2-02 | Otel / Hotel Check-in | I can check in and solve room problems | have-got | hotel | Broken heater, polite complaint |
| u-a2-03 | Londonda gəzmək / Getting Around London | I can use public transport and ask for directions | prepositions-movement | Tube, buses, tickets | Lost on the Tube |
| u-a2-04 | Orbit Labs-da ilk gün / First Day at Orbit Labs | I can introduce myself at work and understand my role | simple-vs-continuous | office, roles, tools | Meets Emma, Marcus, Olivia |
| u-a2-05 | Daha böyük, ən yaxşı / Bigger, Better, the Best | I can compare things | comparatives-superlatives | apps, phones, cities | Choosing a laptop |
| u-a2-06 | Restoranda / Eating Out | I can order, ask for recommendations, pay | should-advice | restaurant, British food | Team lunch |
| u-a2-07 | Heç…? / Have You Ever…? | I can talk about experiences | present-perfect-experience | travel, music experiences | Marcus's band stories |
| u-a2-08 | Artıq, indicə, hələ / Already, Just, Yet | I can report task progress | present-perfect-already-just-yet | work tasks | First sprint tasks |
| u-a2-09 | Gəzərkən… / While I Was Walking… | I can tell a story with background | past-continuous | incidents | Lost bank card |
| u-a2-10 | Will, yoxsa going to? / Will or Going To? | I can predict, offer and decide | will-vs-going-to | plans, offers | Helping a colleague |
| u-a2-11 | Qaydalar / Rules at Work | I can understand and explain rules | must-have-to | office rules, security | Security training |
| u-a2-12 | Özümü pis hiss edirəm / I Feel Ill | I can describe symptoms and get help | should-advice (review) | health, pharmacy | Kamran catches a cold |
| u-a2-13 | Pul və bank / Money & Banking | I can open an account and talk about money | much-many-a-lot | banking, numbers | Opening a UK bank account |
| u-a2-14 | Camden həftəsonu / Camden Weekend | I can shop and describe things | too-enough, ed-ing-adjectives | markets, music stores | Vinyl hunting with Marcus |
| u-a2-15 | O adam ki… / The Person Who… | I can describe people and things precisely | relative-clauses-basic | team profiles, personality | Writing team bios for Tempo |
| u-a2-16 | Yağış yağsa… / If It Rains… | I can talk about real possibilities | first-conditional, zero-conditional | plans, weather | Team picnic plans |
| u-a2-17 | Zənglər / Calls & Video Calls | I can manage a call and schedule a meeting | prepositions-time-in-on-at | telephoning, scheduling | Call with Jake in New York |
| u-a2-18 | Öyrənməyi xoşlayıram / I Enjoy Learning | I can talk about goals and preferences | verb-ing-to-basic, infinitive-purpose | career, learning | Career talk with Emma |
| u-a2-19 | Phrasal verb başlanğıcı / Phrasal Verbs Starter | I can use 20 common phrasal verbs | phrasal-verbs-intro | IT actions (log in, set up, turn on) | Setting up the dev laptop |
| u-a2-20 | İlk ay / My First Month | I can give a 3-minute presentation about my month | time-clauses, review | presenting | First presentation: Checkpoint A2 |

### B1 (32 units): stamp "London → Edinburgh"

| ID | Theme | Grammar | Function | Story beat |
|---|---|---|---|---|
| u-b1-01 | Team stand-up | present-tenses-review | Report progress and blockers | Daily stand-ups on Tempo |
| u-b1-02 | Experience | pp-vs-past-simple | Talk about past projects | Emma asks about Baku projects |
| u-b1-03 | How long? | present-perfect-continuous | Talk about duration | Leyla's music journey |
| u-b1-04 | Meetings 1 | polite-language | Agree, disagree, give opinions | Feature debate |
| u-b1-05 | Then and now | used-to | Compare past habits | Baku then and now |
| u-b1-06 | The broken build | past-perfect, narrative-tenses | Explain what happened | Server mystery, part 1 |
| u-b1-07 | Release planning | future-forms | Plan and schedule | Release calendar |
| u-b1-08 | Startup dreams | second-conditional | Discuss hypotheticals | Kamran's side-project idea |
| u-b1-09 | How it's made | passive-present-past | Describe processes | How a song is produced; how an app is shipped |
| u-b1-10 | What clients said | reported-statements | Report statements | Client feedback |
| u-b1-11 | Support tickets | reported-questions-requests | Relay questions/requests | Support rota |
| u-b1-12 | Who broke it? | modals-deduction-present | Speculate | Server mystery, part 2 |
| u-b1-13 | Productivity | gerund-infinitive-meaning-change | Talk about habits and memory | Remember to push your code! |
| u-b1-14 | Product descriptions | relative-defining-nondefining | Describe products precisely | Tempo landing page copy |
| u-b1-15 | Business emails | — (register), polite-language | Write requests and follow-ups | Emails to a venue |
| u-b1-16 | Small talk | question-tags | Make small talk naturally | Office kitchen chat |
| u-b1-17 | Music industry basics | so-such | Explain streaming and licensing | Leyla meets Tom Walsh |
| u-b1-18 | Feedback | polite-language (review) | Give and receive feedback | Code review with Marcus |
| u-b1-19 | Work-life balance | quantifiers-few-little | Talk about stress and wellbeing | Kamran overworks |
| u-b1-20 | Problems and solutions | wish-present | Handle complaints and offer solutions | Angry customer |
| u-b1-21 | Presentations 1 | — (signposting chunks) | Structure a talk | Demo day |
| u-b1-22 | Edinburgh trip | articles-advanced | Book travel, talk culture | Festival trip |
| u-b1-23 | Invitations | — (chunks) | Invite, accept, decline politely | Leyla's gig invitations |
| u-b1-24 | Short reports | connectors-contrast-result | Write a cohesive short report | Gig report for Tempo |
| u-b1-25 | Choosing options | comparatives-advanced | Compare options and decide | Choosing a hosting provider |
| u-b1-26 | Phrasal verbs at work | phrasal-verbs-work | Use 30 work phrasal verbs | Busy week |
| u-b1-27 | Films and series | narrative-tenses (review) | Review a film without spoilers | Movie night |
| u-b1-28 | Games | present-perfect-continuous (review) | Describe gameplay and genres | Marcus's game night |
| u-b1-29 | Negotiation basics | — (conditions: as long as, provided that) | Make offers and compromise | Venue contract |
| u-b1-30 | Job interview 1 | indefinite-pronouns, review | Answer common interview questions | Permanent-role interview |
| u-b1-31 | Collocations | make-do-take-have | Use high-frequency collocations | Everyday work |
| u-b1-32 | The decision | review | Explain a big decision | Kamran stays: Checkpoint B1 |

### B2 (32 units): stamp "New York"

| ID | Theme | Grammar | Function | Story beat |
|---|---|---|---|---|
| u-b2-01 | Welcome to New York | us-uk-differences | Navigate US vs UK English | Arrival, Jake |
| u-b2-02 | Telling stories | narrative-tenses-advanced | Tell a compelling story | Jake's sales legend |
| u-b2-03 | Sales pitch | emphasis-basic | Persuade with benefits | First pitch |
| u-b2-04 | Lessons learned | third-conditional | Talk about regrets and lessons | Lost deal |
| u-b2-05 | What if | mixed-conditionals | Explore complex hypotheticals | Strategy what-ifs |
| u-b2-06 | Timelines | future-continuous-perfect | Commit to deadlines | Launch timeline |
| u-b2-07 | Outsourcing | passive-all-tenses, causative-have-get | Describe what is/was done | Hiring an agency |
| u-b2-08 | Meeting minutes | reporting-verbs | Report precisely | Board meeting minutes |
| u-b2-09 | Post-mortem | modals-past | Analyse mistakes | Outage post-mortem |
| u-b2-10 | Negotiation 2 | hedging-basic | Bargain and concede | Priya's game studio |
| u-b2-11 | Concise writing | participle-clauses | Write concisely | Product update |
| u-b2-12 | Formal writing | relative-clauses-advanced | Write formally | Partnership proposal |
| u-b2-13 | Preferences and regrets | wish-if-only-past, would-rather-its-time | Express regret/preference | Homesick moment |
| u-b2-14 | Crisis communication | formal-informal-register | Communicate in a crisis | Server outage statement |
| u-b2-15 | Marketing | word-formation-1 | Discuss campaigns and audiences | Launch campaign |
| u-b2-16 | Finance basics | — (numbers) | Talk money: revenue, profit, pricing | Pricing model debate |
| u-b2-17 | Graphs and data | trend-language | Describe trends | Monthly metrics |
| u-b2-18 | Leading meetings | — (chairing chunks) | Chair a meeting | Kamran chairs a meeting |
| u-b2-19 | Emphasis | cleft-sentences | Emphasise the key point | Pitch rehearsal |
| u-b2-20 | Argument | linking-concession | Argue a point in writing | Opinion piece |
| u-b2-21 | Phrasal verbs 3 | phrasal-verbs-three-part | Use multi-part phrasal verbs | Team friction |
| u-b2-22 | Business idioms | — (idioms) | Understand and use 40 idioms | Jake's idioms |
| u-b2-23 | Music business | — (contracts vocab) | Discuss rights and sync licensing | Leyla's sync deal |
| u-b2-24 | Game studio deal | review | Negotiate a partnership | Deal with Priya |
| u-b2-25 | Reports | formal-informal-register (review) | Write a structured report | Quarterly report |
| u-b2-26 | Job interview 2 | review | Answer behavioural questions (STAR) | Team-lead interview |
| u-b2-27 | Cross-cultural communication | hedging-basic (review) | Adapt directness and politeness | US vs UK vs AZ styles |
| u-b2-28 | News and media | — (headline language) | Understand news and bias | Tempo in the news |
| u-b2-29 | Debating | linking-concession (review) | Debate and concede | Office debate night |
| u-b2-30 | Storytelling for business | emphasis-basic (review) | Pitch as a story | Investor teaser |
| u-b2-31 | Launch day | review | Present and handle Q&A | Launch event |
| u-b2-32 | Promotion | review | Reflect on growth | Kamran becomes team lead: Checkpoint B2 |

### C1 (32 units): stamp "San Francisco → Bakı"

| ID | Theme | Grammar | Function | Story beat |
|---|---|---|---|---|
| u-c1-01 | San Francisco | formal-informal-register (advanced) | Shift register smoothly | Investor networking |
| u-c1-02 | Inversion | inversion | Emphasise persuasively | Keynote opening |
| u-c1-03 | Advanced conditionals | conditionals-advanced | Hypothesise formally | Contingency planning |
| u-c1-04 | Nominalisation | nominalisation | Write in a professional style | Board paper |
| u-c1-05 | Hedging | hedging-advanced | Be tentative and precise | Data interpretation |
| u-c1-06 | Investor pitch | rhetorical-devices | Pitch to investors | Pitch to Daniel |
| u-c1-07 | Discourse markers | discourse-markers | Manage spoken discourse | Panel discussion |
| u-c1-08 | Natural speech | ellipsis-substitution | Sound natural, not bookish | Dinner with investors |
| u-c1-09 | Impersonal style | impersonal-passive | Report beliefs and claims | Market research |
| u-c1-10 | Leadership language | advanced-modals | Motivate and delegate | Difficult 1:1 |
| u-c1-11 | Conference talk | rhetorical-devices (prosody) | Deliver a talk | Conference talk |
| u-c1-12 | AI and music rights | hedging-advanced (review) | Argue an ethical position | Rights dilemma |
| u-c1-13 | Strong collocations | — | Use advanced collocations | Writing polish |
| u-c1-14 | Idioms and metaphors | — | Use idioms with the right register | Team culture |
| u-c1-15 | Strategy report | cohesion-reference | Write a long cohesive report | Strategy doc |
| u-c1-16 | Formal structures | subjunctive | Write formal recommendations | Policy memo |
| u-c1-17 | Dense noun phrases | complex-noun-phrases | Read and write dense prose | Technical spec |
| u-c1-18 | Negotiation 3 | review | Negotiate high-stakes deals | Term sheet |
| u-c1-19 | Phrasal verbs 4 | — | Use figurative phrasal verbs | Roll-out plan |
| u-c1-20 | Humour and irony | — | Understand understatement and irony | British vs American humour |
| u-c1-21 | Film dialogue deep dive | — | Analyse slang and accents | Film club |
| u-c1-22 | Word formation | word-formation-2 | Build words from roots | Writing precision |
| u-c1-23 | Technical reading | — | Skim and scan technical texts | RFC reading |
| u-c1-24 | Media literacy | — | Evaluate persuasion and sources | Fake review scandal |
| u-c1-25 | Crisis interview | emphasis-fronting-do | Stay calm under questioning | TV interview |
| u-c1-26 | Emphasis devices | emphasis-fronting-do (review) | Emphasise in speech and writing | Board debate |
| u-c1-27 | Formal correspondence | subjunctive (review) | Escalate and resolve formally | Contract dispute |
| u-c1-28 | Accents of English | — | Understand regional accents | Global team call |
| u-c1-29 | Persuasive talk | rhetorical-devices (review) | Give a TED-style talk | Talk rehearsal |
| u-c1-30 | Paraphrase and summary | paraphrasing | Summarise and rephrase | Executive summaries |
| u-c1-31 | Conference planning | review | Plan and run an event in English | Baku conference planning |
| u-c1-32 | Finale | review | Deliver a 5-minute talk and a report | Kamran hosts the Baku conference: Checkpoint C1 |

## 9. Level checkpoints

Each level ends with a checkpoint (45–60 minutes, can be split across days):
- Listening (both accents), reading, grammar/vocabulary (adaptive), writing task (checked
  with a rubric and model answer, self-scored with guidance), speaking tasks (timed prompts,
  self-scored against a rubric; no recording).
- Pass threshold: 70% overall and ≥ 60% in each auto-scored section.
- Result: passport stamp, certificate screen (private, printable, clearly marked as an in-app
  checkpoint and not an official certificate), skill radar snapshot, and a personalised review
  plan for weak areas.
- Placement test (onboarding and on demand) uses the same item bank, adaptively.
