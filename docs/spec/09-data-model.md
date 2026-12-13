# 09 · Data model

TypeScript shapes below are the contract. Implement them as **Zod schemas** in
`src/data/schemas/` and derive types with `z.infer`. Golden examples in `docs/spec/golden/`
conform to these shapes and are copied into `content/` in phase 2 (they must validate).

## 1. Shared enums and conventions

```ts
type CefrLevel = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
type Accent = 'us' | 'uk';
type Theme = 'business' | 'music' | 'it' | 'travel' | 'film' | 'games' | 'daily'
  | 'food' | 'health' | 'money' | 'culture' | 'study' | 'people' | 'home' | 'nature';
type Skill = 'vocabulary' | 'grammar' | 'listening' | 'reading' | 'speaking' | 'writing'
  | 'pronunciation' | 'pragmatics';
type Strand = 'input' | 'output' | 'language' | 'fluency';
type CharacterId = 'kamran' | 'leyla' | 'nene' | 'hannah' | 'emma' | 'marcus' | 'olivia'
  | 'jake' | 'tom' | 'priya' | 'daniel' | 'narrator' | 'learner';
type ErrorTag = /* see 03-az-en-contrastive §8 */ string;
type Pos = 'noun' | 'verb' | 'adj' | 'adv' | 'pron' | 'prep' | 'conj' | 'det' | 'num'
  | 'interj' | 'phrasal-verb' | 'modal' | 'aux';

type ClipRef = { pack: string; id: string };            // filled by the audio builder
type AudioPair = { us?: ClipRef; uk?: ClipRef };
type SourceRef = { source: 'NGSL' | 'NGSL-S' | 'BSL' | 'NAWL' | 'TSL' | 'CEFR-J'
  | 'OCTANOVE' | 'IPA-DICT' | 'TATOEBA' | 'VOA' | 'AUTHORED'; ref?: string };
```

ID rules (validated):
- `w-<lemma>[-<pos>]` for words (`w-door`, `w-record-n`, `w-record-v`); senses are items
  `w-door#1`, `w-door#2`.
- `eg-<lemma-or-chunk-slug>-<n>` for example sentences, `n-<level>-<nn>-<k>` for unit notes
  (`n-a1-01-2`), `mp-<slug>` for minimal-pair sets, `<story-id>-p<n>` for story paragraphs,
  `<dialogue-id>-l<n>` for dialogue lines.
- `ch-<slug>` chunks, `g-<level>-<slug>` grammar, `u-<level>-<nn>` units,
  `l-<level>-<nn>-<k>` lessons, `ex-<unit>-<nnn>` exercises (`ex-a1-01-007`),
  `st-<level>-<nn>` stories, `dl-<level>-<nn>-<k>` dialogues, `r-<slug>` resources,
  `rd-<level>-<slug>` easy readings, `tk-<toolkit>-<slug>` toolkit sections.
- Lowercase, kebab-case, ASCII only, unique across all content.

## 2. Course structure

```ts
type Level = {
  id: CefrLevel;
  titleAz: string; titleEn: string;
  stamp: { cityAz: string; cityEn: string; svg: string };   // path under public/img/stamps
  hoursCumulative: number;
  canDoAz: string[]; canDoEn: string[];
  unitIds: string[];
};

type UnitBundle = {
  id: string; level: CefrLevel; order: number;
  titleAz: string; titleEn: string;
  canDoAz: string; canDoEn: string;
  themes: Theme[];
  estimatedMinutes: number;          // 210–420
  storyBeatAz: string;
  wordIds: string[];                 // new word ids introduced here
  chunkIds: string[];
  grammarIds: string[];
  storyId?: string;
  dialogueIds: string[];
  lessons: Lesson[];                 // 9 lessons (02-curriculum §2), boss last
  exercises: Exercise[];             // unit-local exercise bank (≥ 25)
  bossExerciseIds: string[];         // 15–25 ids from the bank
  mediaIds: string[];                // 1–3 resource ids
  toolkitRefs?: string[];
  notes?: { id: string; titleAz: string; textAz: string; kind: 'culture' | 'fun' | 'usuk' }[];
  writingTaskIds?: string[]; speakingTaskIds?: string[];
};

type Lesson = {
  id: string;
  kind: 'hook' | 'words' | 'grammar' | 'listen' | 'read' | 'use' | 'fluency' | 'boss';
  titleAz: string;
  estimatedMinutes: number;
  steps: Step[];
};

type Step =
  | { type: 'intro-word'; itemId: string }                 // a word sense id 'w-door#1'
  | { type: 'intro-chunk'; itemId: string }
  | { type: 'intro-grammar'; grammarId: string; part: 'discovery' | 'rule' | 'contrast' | 'errors' | 'all' }
  | { type: 'story-page'; storyId: string; page: number }
  | { type: 'dialogue'; dialogueId: string; mode: 'listen' | 'read' | 'roleplay' | 'shadow' }
  | { type: 'note'; noteId: string }
  | { type: 'exercise'; exerciseId: string };
```

## 3. Lexical items

```ts
type Word = {
  id: string; kind: 'word';
  lemma: string; pos: Pos; cefr: CefrLevel;
  ipa: { us: string; uk: string };
  respellAz?: { us: string; uk?: string };      // A0–A2 (03 §4)
  forms?: Partial<Record<'plural' | 'past' | 'pp' | 'third' | 'ing' | 'comp' | 'sup', string>>;
  senses: Sense[];                               // ≥ 1; each sense becomes an item `${id}#${n}`
  family?: string[]; synonyms?: string[]; antonyms?: string[];
  collocations?: string[];
  image?: { kind: 'emoji' | 'svg'; value: string; altAz: string };
  mnemonic?: Mnemonic;
  falseFriend?: { trapAz: string; noteAz: string };
  cognate?: 'true' | 'partial' | 'false';
  noteAz?: string;                               // short learner tip: stress trap, spelling, usage (≤ 160 chars)
  themes: Theme[];
  lists?: SourceRef['source'][];
  freqRank?: number;
  confusableWith?: string[];
  introducedIn?: string;                         // unit id
  audio?: AudioPair;                             // lemma audio
  sources: SourceRef[];
};

type Sense = {
  n: number;
  meaningAz: string[];                           // first = main translation
  definitionEn?: string;                         // simple learner definition (B1+ shown first)
  register?: 'neutral' | 'formal' | 'informal' | 'slang';
  usukNote?: string;                             // Azerbaijani note on US/UK differences
  examples: Example[];                           // ≥ 2 (≥ 1 at the item's own level)
};

type Example = {
  id: string;                                    // 'eg-door-1' (for audio + sentence mining)
  en: string; az: string;
  highlight?: string;                            // substring to highlight
  cefr?: CefrLevel;
  audio?: AudioPair;
  source?: SourceRef;                            // TATOEBA examples keep their sentence id
};

type Mnemonic = {
  keywordAz: string;                             // the Azerbaijani sound bridge ("dur")
  sceneAz: string;                               // vivid scene, ≤ 20 words
  highlight: string;                             // part of sceneAz to highlight (the bridge)
  score: number;                                 // rubric total 0–10; keep only if ≥ 7
};

type Chunk = {
  id: string; kind: 'chunk';
  text: string;                                  // "Could you repeat that, please?"
  meaningAz: string;
  function: string;                              // 'request' | 'greeting' | 'opinion' | ...
  register: 'neutral' | 'formal' | 'informal';
  cefr: CefrLevel;
  slots?: { name: string; examples: string[] }[];// "Could you {verb} …?"
  examples: Example[];
  themes: Theme[];
  introducedIn?: string;
  audio?: AudioPair;
  ipaHint?: string;                              // connected-speech hint ("kʊdʒə")
};

type GrammarPoint = {
  id: string; kind: 'grammar'; cefr: CefrLevel;
  titleAz: string; titleEn: string;
  summaryAz: string;                             // one sentence
  discovery: { examples: { en: string; az: string; highlight: string[] }[]; questionAz: string; answerAz: string };
  rule: RichBlock[];                             // explanation in Azerbaijani
  forms?: { caption: string; columns: string[]; rows: string[][] };
  diagram?: { kind: 'tense-timeline' | 'in-on-at' | 'article-tree' | 'svo-rails'
    | 'conditional-ladder' | 'verb-pattern' | 'custom'; params?: Record<string, unknown> };
  azContrast: { az: string; en: string; noteAz: string }[];
  commonErrors: { wrong: string; right: string; whyAz: string; tag: ErrorTag }[];
  related?: string[];
  testYourselfIds: string[];                     // 5 exercise ids
  taughtIn: string[];                            // unit ids
};

type MinimalPairSet = {                          // content/minimal-pairs.json
  id: string;                                    // 'mp-th-s'
  contrast: string;                              // '/θ/ vs /s/'
  tag: ErrorTag;                                 // 'sound-th'
  cefr: CefrLevel;
  tipAz: string;                                 // articulation tip
  pairs: { a: string; b: string; ipaA: string; ipaB: string }[];   // ≥ 10
};

type RichBlock =
  | { kind: 'p'; textAz: string }                // supports **bold**, *italic*, ==highlight==
  | { kind: 'list'; itemsAz: string[] }
  | { kind: 'example'; en: string; az: string; highlight?: string }
  | { kind: 'tip'; textAz: string }
  | { kind: 'warning'; textAz: string };
```

## 4. Exercises

```ts
type ExerciseBase = {
  id: string;
  type: ExerciseType;
  cefr: CefrLevel;
  skill: Skill;
  strand: Strand;
  targets: string[];                 // item ids practised (word senses, chunks, grammar ids)
  difficulty: 1 | 2 | 3 | 4 | 5;
  instructionAz?: string;            // overrides the default instruction for the type
  explainAz: string;                 // shown after the answer
  errorTags?: ErrorTag[];            // tags applied when answered wrongly
};

type ExerciseType = 'mcq-meaning' | 'mcq-reverse' | 'image-pick' | 'listen-pick'
  | 'listen-type' | 'dictation' | 'translate-type' | 'cloze-type' | 'cloze-choice'
  | 'build-sentence' | 'reorder' | 'match-pairs' | 'transform' | 'error-spot'
  | 'error-correct' | 'categorize' | 'true-false' | 'dialogue-choice' | 'minimal-pair'
  | 'stress-tap' | 'order-events' | 'explain-why' | 'spell-scramble' | 'speak-aloud'
  | 'shadow' | 'timed-talk' | 'free-write';

type Exercise = ExerciseBase & (
  | { type: 'mcq-meaning'; stem: { en: string }; options: string[]; answer: number; wrongAz?: Record<number, string> }
  | { type: 'mcq-reverse'; stem: { az: string }; options: string[]; answer: number; wrongAz?: Record<number, string> }
  | { type: 'image-pick'; stem: { en: string }; options: { image: string; altAz: string }[]; answer: number }
  | { type: 'listen-pick'; audioText: string; options: string[]; answer: number }
  | { type: 'listen-type'; audioText: string; accepted: string[] }
  | { type: 'dictation'; text: string; accepted?: string[] }
  | { type: 'translate-type'; az: string; accepted: string[] }
  | { type: 'cloze-type'; before: string; after: string; accepted: string[]; hintAz?: string; az?: string }
  | { type: 'cloze-choice'; before: string; after: string; options: string[]; answer: number; wrongAz?: Record<number, string> }
  | { type: 'build-sentence'; az?: string; tiles: string[]; distractors: string[]; accepted: string[][] }
  | { type: 'reorder'; chunks: string[]; accepted: number[][] }
  | { type: 'match-pairs'; pairs: [string, string][] }
  | { type: 'transform'; source: string; taskAz: string; accepted: string[] }
  | { type: 'error-spot'; tokens: string[]; wrongIndex: number }
  | { type: 'error-correct'; tokens: string[]; wrongIndex: number; accepted: string[] }
  | { type: 'categorize'; buckets: { id: string; label: string }[]; items: { text: string; bucket: string }[] }
  | { type: 'true-false'; statement: string; answer: boolean; refId: string }
  | { type: 'dialogue-choice'; context: { speaker: CharacterId; en: string }[]; options: string[]; answer: number; wrongAz?: Record<number, string> }
  | { type: 'minimal-pair'; pair: [string, string]; target: 0 | 1 }
  | { type: 'stress-tap'; word: string; syllables: string[]; stressIndex: number }
  | { type: 'order-events'; events: string[] }               // given in correct order; UI shuffles
  | { type: 'explain-why'; sentence: string; focus: string; options: string[]; answer: number }
  | { type: 'spell-scramble'; word: string }
  | { type: 'speak-aloud'; en: string; az: string; chunkIds?: string[] }
  | { type: 'shadow'; lineIds: string[] }
  | { type: 'timed-talk'; topicAz: string; topicEn: string; seconds: number[]; chunkIds: string[]; checklistAz: string[]; model: string }
  | { type: 'free-write'; promptAz: string; promptEn: string; minWords: number; maxWords: number;
      requiredChunks: string[]; checklistAz: string[]; rubric: { criterionAz: string; levelsAz: [string, string, string] }[]; models: string[] }
);
```

Constraints (validator): options 2–6 and unique; `answer` index in range; `accepted` non-empty;
`build-sentence.accepted` sequences use only tiles; `error-spot.wrongIndex` in range; every
`targets` id exists; `explainAz` non-empty; sentence length limits by level.

## 5. Stories, dialogues, readings

```ts
type Story = {
  id: string; level: CefrLevel; unitId: string; episode: number;
  titleEn: string; titleAz: string;
  characters: CharacterId[];
  pages: StoryPage[];
  questionIds: string[];             // exercises (true-false, order-events, mcq)
  newWordIds: string[];
  targetForms?: string[];            // for optional highlighting
  coverage?: number;                 // computed by the validator, not authored
};

type StoryPage = {
  scene: { setting: string; characters: CharacterId[]; mood?: string; altAz: string };
  paragraphs: { id: string; speaker?: CharacterId; en: string; az: string }[];
  choice?: { promptEn: string; promptAz: string;
    options: { en: string; az: string; nextPage: number; noteAz: string }[] };
};

type Dialogue = {
  id: string; level: CefrLevel; unitId: string;
  scenarioAz: string; scenarioEn: string; setting: string;
  lines: { id: string; speaker: CharacterId; en: string; az: string; chunkIds?: string[] }[];
  roleplay?: { learnerSpeaker: CharacterId };
};

type Reading = {                     // easy reading library
  id: string; level: CefrLevel; themes: Theme[]; titleEn: string; titleAz: string;
  paragraphs: { id: string; en: string; az: string }[];
  questionIds: string[]; minutes: number; coverageTarget: 0.98;
};
```

## 6. Resources (media hub)

```ts
type Resource = {
  id: string;
  type: 'youtube-channel' | 'youtube-search' | 'film' | 'series' | 'podcast' | 'game'
    | 'song' | 'website' | 'tool' | 'book';
  title: string;
  creator?: string;                  // artist, channel owner, studio
  year?: number;
  url?: string;                      // only verified URLs (links:check), https only
  searchUrl?: string;                // always valid fallback (YouTube/LyricsTraining/YouGlish search)
  levels: CefrLevel[];
  themes: Theme[];
  accent: 'us' | 'uk' | 'mixed' | 'other';
  descriptionAz: string;
  howToUseAz: Partial<Record<CefrLevel, string>>;
  minutes?: number;                  // typical episode/video length
  ageNote?: string;                  // e.g., "18+: kobud dil"
  verifiedAt?: string;               // date of last successful links:check
};
```

Songs: `title` + `creator` only. **No lyrics fields exist in the schema**; the validator rejects
any `lyrics`, `script` or long quoted text fields anywhere in content.

## 7. Gamification, placement, checkpoints

```ts
type Achievement = { id: string; group: string; titleAz: string; descriptionAz: string;
  icon: string; secret?: boolean; rule: AchievementRule };     // rule evaluated by engine
type Quest = { id: string; cadence: 'daily' | 'weekly'; titleAz: string; rule: QuestRule; xp: number; freeze?: boolean };
type PlacementItem = { id: string; level: CefrLevel; section: 'vocab' | 'pseudo' | 'grammar' | 'reading' | 'listening';
  exercise: Exercise; discrimination?: number };
type Checkpoint = { level: CefrLevel; sections: { id: string; titleAz: string; exerciseIds: string[]; minutes: number }[];
  writingTask: string; speakingTasks: string[]; passRule: { overall: number; perSection: number } };
```

## 8. User data (IndexedDB) and backup

```ts
type CardKind = 'recognition' | 'recall' | 'listening' | 'spelling' | 'cloze' | 'build'
  | 'transform' | 'perception' | 'production-speak';
type Card = {
  id: string;                        // `${itemId}::${cardKind}`
  itemId: string; itemKind: 'word' | 'chunk' | 'grammar' | 'sentence' | 'sound' | 'custom';
  cardKind: CardKind; level: CefrLevel;
  fsrs: FsrsCardState;               // ts-fsrs Card fields (due, stability, difficulty, reps, lapses, state, last_review…)
  suspended: boolean; leech: boolean; createdAt: string;
};
type ReviewLogRow = { id?: number; cardId: string; ts: string; rating: 1 | 2 | 3 | 4;
  exerciseType: ExerciseType; ms: number; hintsUsed: number; fsrsLog: unknown };
type Attempt = { id?: number; exerciseId: string; unitId?: string; ts: string; correct: boolean;
  partial?: number; given: string; errorTags: ErrorTag[]; ms: number; hintsUsed: number; translationPeeks: number };
type Backup = { app: 'narenglish'; schemaVersion: number; exportedAt: string;
  tables: Record<string, unknown[]> };   // every Dexie table
```

Mastery (derived, engine): per item = f(FSRS retrievability now, stability, last 5 attempts);
per skill = weighted mean over items tagged with that skill, weighted by recency and level.
