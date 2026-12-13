# 08 · Architecture (frontend only)

## 1. Stack and why

| Concern | Choice | Why |
|---|---|---|
| Build | Vite | Fast dev server, static output, good PWA plugin |
| UI | React + TypeScript (strict) | Ecosystem, testability |
| Routing | React Router (data router) | Nested layouts, lazy routes, code-splitting per feature |
| Styling | Tailwind CSS v4 + CSS variables (tokens) | Speed with a strict token system (07-ui-ux §2) |
| Primitives | Radix UI (dialog, popover, tabs, toast, tooltip, slider…) wrapped in `src/components/ui` | Accessible by default |
| State | Zustand (UI/session), Dexie live queries (persisted data) | Small, simple, testable |
| Persistence | IndexedDB via Dexie | Large local storage, indexes, migrations |
| Validation | Zod | One schema for content validation (build/CI) and imports (runtime) |
| SRS | ts-fsrs (MIT) | Modern FSRS scheduling |
| Search | MiniSearch | Small, fast, prebuilt index JSON |
| Drag and drop | @dnd-kit | Accessible, keyboard support |
| Motion | `motion` (Framer Motion) | Declarative, respects reduced motion |
| Charts | Recharts (+ custom SVG for radar/heatmap if lighter) | Good enough, accessible with table fallback |
| Icons | lucide-react | Consistent stroke icons |
| Fonts | @fontsource/unbounded, @fontsource/noto-sans | Offline, versioned |
| PWA | vite-plugin-pwa (Workbox) | Precache shell, runtime caching for content/audio |
| TTS (build time) | kokoro-js in Node (Apache-2.0 weights) | High-quality US/UK voices, local |
| TTS (runtime, optional) | kokoro-js in a Web Worker (WebGPU/WASM) | Any sentence on demand, offline after download |
| TTS (fallback) | Web Speech API `speechSynthesis` | Zero cost, always available |
| Tests | Vitest, Testing Library, fake-indexeddb, Playwright, @axe-core/playwright | 12-testing |
| Lint/format | ESLint (typescript-eslint, react-hooks, jsx-a11y), Prettier | Consistency |

Install the latest stable versions at the time of phase 0 and pin exact versions
(`save-exact=true` in `.npmrc`). Record versions in DECISIONS.md. Node 22 LTS.

## 2. Folder structure

```
.
├─ content/                    # learning content (JSON), validated
│  ├─ levels.json
│  ├─ units/<level>/<unit-id>.json
│  ├─ words/<level>/*.json     # word entries (shared across units)
│  ├─ chunks/<level>/*.json
│  ├─ grammar/<level>/*.json
│  ├─ stories/<level>/*.json
│  ├─ dialogues/<level>/*.json
│  ├─ readings/<level>/*.json  # easy reading library
│  ├─ toolkits/*.json          # business, travel, it, music
│  ├─ resources/*.json         # media hub
│  ├─ minimal-pairs.json, false-friends.json, cognates.json, irregular-verbs.json,
│  │  phrasal-verbs.json, idioms.json, achievements.json, quests.json,
│  │  placement-bank.json, checkpoints/<level>.json, glossary-az.json, daily-extras.json
│  └─ lexicon/                 # generated master lexicon (from data-raw + authored)
├─ data-raw/                   # downloaded open datasets (gitignored except LICENSES and manifests)
├─ public/
│  ├─ audio/<level>/<unit-id>.<accent>.pack.opus + .index.json   # audio packs
│  ├─ img/                     # illustrations, stamps, emoji set
│  └─ manifest assets
├─ scripts/
│  ├─ content/                 # fetch-sources, build-lexicon, respell, validate, coverage, build-index
│  ├─ audio/                   # build-packs (kokoro-js node), verify-packs
│  ├─ ui/                      # screenshots, check-fonts
│  └─ links/                   # check-links (manual)
├─ src/
│  ├─ app/                     # main.tsx, router, layouts, providers, error boundary
│  ├─ components/ui/           # primitives (Button, Sheet, Dialog, Popover, Tabs, Progress…)
│  ├─ components/              # shared composites (AudioButton, WordPopover, IpaText, StampSvg…)
│  ├─ features/
│  │  ├─ onboarding/ today/ map/ unit/ player/ review/ words/ grammar/
│  │  ├─ listen/ pronounce/ speak/ read/ write/ games/ toolkits/ media/
│  │  ├─ errors/ search/ stats/ passport/ settings/ help/ credits/
│  ├─ engine/                  # PURE TS: srs, session-builder, answer-check, normalise,
│  │                           # mastery, xp, streak, quests, coverage, placement, forecast,
│  │                           # error-patterns, scheduler-utils, clock, rng
│  ├─ data/
│  │  ├─ schemas/              # Zod schemas (content + user data + backup)
│  │  ├─ db.ts                 # Dexie database + migrations
│  │  ├─ repos/                # typed repositories (cards, logs, progress, settings…)
│  │  ├─ content-loader.ts     # lazy loaders per level/unit, in-memory cache
│  │  └─ search.ts             # MiniSearch index loader
│  ├─ audio/                   # AudioService: providers (pack, kokoro-worker, webspeech)
│  ├─ i18n/                    # az/en dictionaries, tier resolver, glossary
│  ├─ styles/                  # tokens.css, base.css
│  ├─ dev/fixtures/            # demo learner (dev only)
│  └─ workers/                 # kokoro.worker.ts, optimiser.worker.ts (optional)
├─ tests/e2e/                  # Playwright specs + visual snapshots
└─ docs/
```

## 3. Module boundaries

- `engine/` has **no** imports from React, Dexie or the DOM. Inputs are plain data; time and
  randomness are injected (`Clock`, seeded `Rng`). This is where correctness lives (90%+ coverage).
- `data/` owns persistence and content loading; exposes repositories and hooks
  (`useDueCards()`, `useUnit(id)`, `useSettings()`).
- `features/*` compose UI from `components/` and call `engine` + `data` through hooks.
- Content JSON is never imported directly by features; always via `content-loader`.

## 4. Persistence (Dexie)

Database `narenglish` (version from 1, incremented with every schema change; every migration
has a test from the previous version).

Tables (primary key, indexes):
- `cards` (`id` = `${itemId}::${cardKind}`; idx: `itemId`, `due`, `state`, `itemKind`, `level`, `suspended`)
- `reviewLogs` (`++id`; idx: `cardId`, `ts`)
- `attempts` (`++id`; idx: `exerciseId`, `ts`, `unitId`; stores errorTags, correct, ms, hintsUsed)
- `unitProgress` (`unitId`; lessons done, boss result, unlocked, startedAt, completedAt)
- `lessonState` (`lessonId`; current step index, step results) for resume
- `missions` (`date`; blocks, statuses)
- `settings` (`key`), `profile` (`id`='me')
- `xpLedger` (`++id`; idx: `date`, `source`), `streak` (`id`='me')
- `quests` (`id`), `achievements` (`id`; earnedAt)
- `immersionLog` (`++id`; idx: `date`)
- `notes` (`++id`; idx: `targetId`), `journal` (`++id`; idx: `date`)
- `errorNotebook` (`++id`; idx: `tag`, `ts`, `resolved`)
- `customItems` (`id`), `lists` (`id`), `listItems` (`[listId+itemId]`)
- `writingDrafts` (`taskId`), `snapshots` (`++id`; weekly auto backups, keep 4)
- `audioCache` metadata (`packId`; size, version)

Rules: write on every answer (small transactions); derive aggregates (mastery, stats) with
cached computations recalculated incrementally; `navigator.storage.persist()` requested after
onboarding.

## 5. Content loading

- `content/` is compiled at build time by `scripts/content/build.ts` into hashed JSON chunks
  under `dist/content/` plus a `manifest.json` (ids → chunk URL, sizes, versions). The app
  fetches chunks lazily (per level for words/grammar index, per unit for bundles).
- In dev, Vite serves `content/` directly with the same loader API.
- Runtime validation: content is validated in CI, not at runtime (performance); backups and
  imports **are** validated at runtime.
- The search index (MiniSearch) is prebuilt per level at build time and loaded on first search.

## 6. Audio system

`AudioService.play(textId | {text, accent}, { speed })` chooses a provider in this order:

1. **Audio packs** (preferred): built by `npm run audio:build` with kokoro-js in Node for every
   word, example sentence, dialogue line and story paragraph, in both accents. Clips are encoded
   (Opus via ffmpeg if available; otherwise MP3 via a JS encoder, or WAV as a last resort) and
   concatenated into **one pack per unit per accent** with an index JSON
   `{ clipId: [startMs, durationMs] }`. This keeps the deploy under host file limits
   (e.g., Cloudflare Pages has a per-site file count limit; aim for < 10,000 files in total).
   Playback via Web Audio API (decode pack once, play slices) or `<audio>` with media fragments.
2. **In-browser Kokoro** (optional "Yüksək keyfiyyətli səs"): kokoro-js in a Web Worker with
   WebGPU (fallback WASM); one-time model download (q8 size shown before download), cached;
   used for custom cards, sentence mining and any text without a pack clip.
3. **Web Speech API** fallback: pick an `en-US`/`en-GB` voice; rate = speed.

Voices: per character and accent from the table in 02-curriculum §3.2 (verify names in the
installed kokoro-js version; record any change in DECISIONS.md). Words and example sentences
use the narrator voices.

Speed change uses `playbackRate` with `preservesPitch = true`.

Read-along timing: the pack builder stores per-sentence offsets for paragraphs; if Kokoro
timestamps are unavailable, estimate from character counts (good enough for sentence-level highlighting).

## 7. PWA and offline

- Precache: app shell, fonts, icons, core JSON (levels, manifest, A0 bundle).
- Runtime caching: content chunks (StaleWhileRevalidate), audio packs (CacheFirst, versioned
  URLs), illustrations (CacheFirst).
- "Download level for offline" fetches all chunks and packs of a level with a progress UI.
- Update prompt via `registerSW` `onNeedRefresh` → toast; reload only when the learner accepts
  and never during a lesson.
- iOS install instructions page (Share → Add to Home Screen) and Android/desktop install button
  (`beforeinstallprompt`).

## 8. Routing (main routes)

`/` → redirect to `/today` (or `/welcome` if no profile)
`/welcome/*`, `/today`, `/map`, `/level/:level`, `/unit/:unitId`, `/learn/:lessonId`,
`/review`, `/words`, `/words/:itemId`, `/dictionary`, `/grammar`, `/grammar/:gid`,
`/lab/listen`, `/lab/pronounce`, `/lab/speak`, `/lab/read`, `/lab/read/:storyId`,
`/lab/write`, `/lab/write/:taskId`, `/games`, `/games/:gameId`, `/tools/:toolkit`,
`/media`, `/errors`, `/passport`, `/stats`, `/settings/*`, `/help`, `/credits`, `/checkpoint/:level`.

Use `createBrowserRouter`; deploy config adds SPA fallback (14-deploy). A build flag
`VITE_HASH_ROUTER=1` switches to hash routing for GitHub Pages.

## 9. Performance budgets

- Initial JS (gzip) ≤ 200 KB for the shell; each feature route lazy-loaded.
- First contentful paint on mid-range phone (4G throttled) ≤ 2 s after first visit cache.
- Step-to-step transition ≤ 100 ms; next step data/audio prefetched.
- Word bank with 10k items scrolls at 60 fps (virtualisation).
- Lighthouse mobile ≥ 90 performance/accessibility/best practices.

## 10. Error handling and resilience

- Route-level error boundaries with a friendly Azerbaijani message and "Yenidən yüklə" plus
  "Ehtiyat nüsxəni yüklə" (so data is never trapped).
- Corrupted settings or rows: validate on read; fall back to defaults; log to a local
  diagnostics table viewable in Settings → "Texniki məlumat" (no remote logging).
- IndexedDB unavailable (private mode): show a clear message; run in memory with a warning.

## 11. Security and privacy

No accounts, no tracking, no third-party scripts at runtime. External links open with
`rel="noopener noreferrer"`. Content Security Policy via host headers (14-deploy).
Imported backup files are parsed with Zod; no `eval`, no HTML injection (render text only;
Markdown-lite in content is rendered by a tiny safe renderer that supports **bold**, *italic*,
line breaks and highlights only).
