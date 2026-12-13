# 07 · UI/UX: design system, screens and review loop

The learner explicitly asked for **excellent UI/UX**. Treat this file as binding. Two goals:
1. **Usability:** zero friction in the core loop (see → answer → feedback → next), keyboard-first
   on desktop, thumb-first on phone, never confusing, never slow.
2. **Identity:** a distinctive look that belongs to *this* product (a journey from Baku to the
   world) and does not look like a generic template.

---

## 1. Design concept: "Pasport və Xalça" (Passport and Carpet)

**Subject.** A personal journey: an Azerbaijani learner travelling, through English, from
Baku to London, New York and back. The material world of the subject gives the visual language:
- the **passport** (stamps, pages, visas, the sense of crossing borders) → progress and milestones;
- the **Azerbaijani carpet** (madder red, indigo, saffron, ivory; strict geometry, borders
  framing a field) → colour palette and structure;
- the **pomegranate (nar)** → brand mark and the "words known" meter.

**Principles.**
1. **One loud thing.** The passport stamp and journey map are the only exuberant elements.
   Everything else (lesson player, lists, settings) is quiet, disciplined and fast.
2. **Content is the interface.** In learning screens the English sentence is the largest,
   clearest thing on screen. Chrome recedes.
3. **Structure carries meaning.** Borders frame things the way a carpet border frames its
   field: a framed panel means "this is one task". No decorative boxes.
4. **Calm feedback, warm tone.** Mistakes are "Hələ yox" (not yet), shown in brick orange, not
   alarm red. Success is a short, crisp confirmation, not fireworks.
5. **Keyboard first, thumb ready.** Every desktop action has a shortcut; every phone action is
   reachable in the lower 60% of the screen.

**Template tells we avoid** (check in every review): ALL-CAPS tracked eyebrow labels above
headings; "A · B · C" meta strings; "→" appended to button text; one coloured or italic word
inside a heading; decorative gradient washes; grids of identical rounded cards with the same
soft shadow regardless of hierarchy; one border radius on everything; cream background with a
serif display and a terracotta accent; near-black background with one neon accent; numbered
"01 / 02 / 03" markers on content that is not a sequence.

## 2. Tokens

Defined once in `src/styles/tokens.css` as CSS custom properties, mapped into the Tailwind
theme. Components never use raw values.

### 2.1 Colour

Named base palette (carpet-derived):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--indigo` (Xalça göyü) | `#2B3A8C` | `#8E9BF0` | Primary actions, links, focus, selection |
| `--nar` (Nar) | `#B3122E` | `#F0566D` | Brand mark, stamps, celebration, streak tree. **Never used for errors** |
| `--saffron` (Zəfəran) | `#E3A008` | `#F2C14E` | Rewards, XP, mnemonic highlight. Fill only; text on it is `--ink` |
| `--leaf` (Yarpaq) | `#1E7A4C` | `#5CC08C` | Correct answer, completed |
| `--brick` (Kərpic) | `#C2410C` | `#FB8A55` | "Not yet" (incorrect), warnings |
| `--ivory` (Daş) | `#F1EADF` | `#2A2420` | Passport pages, map land only |
| `--ink` | `#1F1A2E` | `#ECEAF2` | Primary text |
| `--ink-2` | `#4A4560` | `#B9B5C8` | Secondary text |
| `--ink-3` | `#6E6984` | `#8C88A0` | Tertiary text (≥ 4.5:1 on its background; check) |
| `--paper` | `#FFFFFF` | `#12131F` | App background |
| `--mist` | `#F4F5FA` | `#1A1C2C` | Subtle panels, input backgrounds |
| `--line` | `#E1E3EE` | `#2C2F45` | Borders, dividers |
| `--focus` | `#2B3A8C` 2 px + 2 px offset | `#8E9BF0` | Focus ring |

Rules:
- Text contrast: body text ≥ 7:1 where possible (AAA), never below 4.5:1. Large text ≥ 3:1.
- Status is never colour-only: correct = leaf + ✓ icon + "Düzdür"; not yet = brick + ↺ icon +
  "Hələ yox"; info = indigo + i icon.
- Dark theme is designed, not inverted: deep indigo night background, no pure black, reduced
  saturation for large fills, stamps keep their colours on an ivory-dark page.
- City themes (unlockable): each city tints `--nar`/`--indigo` slightly (London: red-bus red +
  slate; New York: taxi-yellow accent + steel; San Francisco: bridge-orange + fog grey), never
  changing status colours.

### 2.2 Typography

- **Display:** `Unbounded` (600–800) for numbers, level names, stamps and the passport. Wide,
  confident, a little playful, like stamped and printed type. Used sparingly, never for body text.
- **Text/UI:** `Noto Sans` (400, 500, 700): complete Azerbaijani (ə ğ ı İ ö ü ş ç) and IPA
  coverage, highly readable, consistent rendering of IPA symbols next to Azerbaijani text.
- Both self-hosted with `@fontsource` packages (offline PWA). Fallbacks: `system-ui, sans-serif`.
- **Glyph check:** `scripts/ui/check-fonts.ts` (fontkit) verifies every bundled font contains
  `əƏğĞıİöÖüÜşŞçÇ` and the IPA set `θðʃʒŋɪʊɜɔæɑəˈˌːɒʌ`. If a display candidate fails, try in
  order: Unbounded → Rubik → Golos Text; record the choice in DECISIONS.md. Runs in CI.

Type scale (rem at 16 px root; learning content is one step larger than UI text):

| Token | Size / line height | Use |
|---|---|---|
| `--t-caption` | 13 / 18 | Meta, keyboard hints (minimum size anywhere) |
| `--t-small` | 14 / 20 | Secondary UI |
| `--t-body` | 16 / 24 | UI body |
| `--t-read` | 18 / 28 | Lesson text, stories, explanations |
| `--t-title-s` | 20 / 26 | Card titles |
| `--t-title` | 24 / 30 | Section titles |
| `--t-title-l` | 30 / 36 | Page titles |
| `--t-prompt` | clamp(28px, 4vw, 40px) / 1.15 | The English sentence or word being learned |
| `--t-display` | clamp(40px, 6vw, 64px) / 1.05 | Big numbers, stamps (Unbounded) |

- Measure: reading text ≤ 66ch. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`.
- Sentence case everywhere. No ALL CAPS except acronyms (IPA, CEFR, XP).
- English text spans carry `lang="en"`, Azerbaijani `lang="az"` (screen readers, hyphenation).
- IPA always in `/slashes/`, `--ink-2`, Noto Sans; stressed syllable of respelling in 700 weight.
- User font size setting: S (−1 step), M (default), L (+1), XL (+2), applied via root size.

### 2.3 Space, size, shape, elevation, motion

- Spacing scale (4 px grid): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80.
- Touch targets ≥ 44 × 44 px; desktop controls ≥ 36 px tall.
- Radius by role (hierarchy, not one radius): `--r-xs` 6 (inputs, chips, tiles), `--r-s` 10
  (buttons), `--r-m` 14 (panels, cards), `--r-l` 22 (lesson stage, sheets, dialogs), `--r-full` (pills).
- Elevation: mostly tonal (paper → mist) and 1 px `--line` borders. Exactly two shadows exist:
  `--lift` (lesson stage, popovers) and `--float` (dialogs, feedback sheet).
- Motion: `--dur-fast` 120 ms, `--dur-base` 200 ms, `--dur-slow` 360 ms; easing
  `cubic-bezier(.2,.8,.2,1)`. Motion only shows what changed (sheet slides up with feedback,
  tile moves into place, card flips). One orchestrated celebration per session end and one
  big one per stamp. All motion off under `prefers-reduced-motion` and in Calm mode.

### 2.4 Iconography and illustration

- Icons: lucide-react, 1.75 px stroke, 20/24 px. Icons accompany labels; icon-only buttons have
  tooltips and accessible names.
- Word pictures: a consistent bundled emoji/illustration set (Twemoji, CC BY 4.0, or
  OpenMoji, CC BY-SA 4.0; verify the licence at install time and credit it) so pictures look the
  same on every OS. Never rely on system emoji fonts for learning content.
- Story illustrations: flat geometric SVG scenes built from a shared kit (characters in side
  view with consistent colours per character; places: Baku boulevard, London street, office,
  café, stage). Carpet geometry appears only as borders on the passport, map and stamps.
- Stamps: one SVG per city with an irregular ink edge and a date; slight rotation; overprint
  texture via SVG filter (static, not animated, for performance).

## 3. Layout

### 3.1 Breakpoints
`sm` 360–599 (phone), `md` 600–1023 (tablet / narrow window), `lg` ≥ 1024 (desktop), `xl` ≥ 1440.

### 3.2 App frame

Desktop (`lg`+): left navigation rail (232 px, collapsible to 72 px icons) and main area.

```
┌───────────────┬─────────────────────────────────────────────────────┐
│ ◉ NarEnglish  │  Bu gün                               A1 · ⌘K Axtar │
│               │ ┌───────────────────────────────┐ ┌───────────────┐ │
│ ▸ Bu gün      │ │ Günün missiyası   58 dəq      │ │ 🌳 34 gün      │ │
│   Yol xəritəsi│ │ ● Isınma           3 dəq  ✓   │ │ Təkrar: 62     │ │
│   Təkrar  62  │ │ ● Təkrar          14 dəq  ▶   │ │ A2: ~iyun      │ │
│   Sözlər      │ │ ○ Dərs: u-a1-12   18 dəq      │ ├───────────────┤ │
│   Qrammatika  │ │ ○ Hekayə          10 dəq      │ │ Hannah: "See  │ │
│   Laboratoriya│ │ ○ Rol oyunu        7 dəq      │ │ you on the    │ │
│   Oyunlar     │ │ ○ Sürət raundu     5 dəq      │ │ call!"        │ │
│   Alətlər     │ │ ○ Səhvləri düzəlt  3 dəq      │ ├───────────────┤ │
│   Media       │ │        [ Davam et  ]          │ │ Media: 6 Min… │ │
│ ───────────── │ └───────────────────────────────┘ └───────────────┘ │
│   Pasport     │                                                     │
│   Statistika  │  Mission column 2/3 · context column 1/3            │
│   Parametrlər │                                                     │
└───────────────┴─────────────────────────────────────────────────────┘
```

Note: the "A · B" strings in this sketch are wireframe shorthand only; the real UI uses
separate, labelled elements.

Phone (`sm`): top bar (title, search), content, bottom tab bar with 5 tabs: **Bu gün**,
**Yol**, **Təkrar** (with badge), **Kəşf et** (hub: lab, games, tools, media, grammar, words),
**Mən** (passport, stats, settings). Bottom bar respects `env(safe-area-inset-bottom)`.

### 3.3 Lesson player (focus layout, all sizes)

```
┌──────────────────────────────────────────────────────────────┐
│ ✕   ▰▰▰▰▰▰▰▱▱▱▱▱  7/12                               +14 XP   │
│                                                              │
│              Sözü dinlə və düzgün mənasını seç               │
│                                                              │
│                    ┌──────────────────┐                      │
│                    │      door        │  ▶ US  ▶ UK  0.8×    │
│                    │     /dɔːr/       │                      │
│                    └──────────────────┘                      │
│                                                              │
│   ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌──────────┐  │
│   │ 1  qapı    │ │ 2  pəncərə │ │ 3  açar    │ │ 4  divar │  │
│   └────────────┘ └────────────┘ └────────────┘ └──────────┘  │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  H İpucu   T Tərcümə   Space Dinlə            [  Yoxla  ⏎ ]  │
└──────────────────────────────────────────────────────────────┘
```

- Stage max width 760 px, centred; prompt at `--t-prompt`.
- Options: 1 column on phone, 2 on tablet, 2–4 on desktop depending on length.
- Primary button: bottom-right on desktop, full-width bottom on phone (thumb zone).
- After "Yoxla", a **feedback sheet** slides up from the bottom (covers the action bar only,
  never the prompt): status (icon + word + colour), correct answer, Azerbaijani explanation,
  audio button, "Niyə?" link, then [Növbəti ⏎]. Wrong answers keep the learner's choice visible
  (brick outline) next to the correct one (leaf fill).

### 3.4 Alignment

Left-aligned text everywhere except the lesson prompt and its options (centred stage, because
the eye should land in one place). Numbers in tables are right-aligned with tabular figures.

## 4. Signature moments (the only loud parts)

1. **Passport stamp** (level checkpoint passed): the screen dims, the passport opens to the
   level page, the stamp presses in (scale 1.15 → 1, 360 ms, subtle ink spread), date fills in,
   the first and latest sentences the learner wrote at this level appear side by side.
   Sound: a soft thud. Skippable after 1 s. Reduced motion: stamp simply appears.
2. **Journey map progress:** after a unit boss, the route line extends to the next stop (one
   300 ms draw). No other map animation.
3. **Session end:** a compact summary card with one short, crisp check animation, accuracy,
   new items and one "you can now…" sentence. No confetti storms; at most a brief saffron
   sparkle on the XP number.

## 5. Screens (with required states)

Every screen must define: **loading** (skeleton matching the final layout), **empty** (an
invitation to act, with the action), **error** (what happened + how to fix, in the interface's
voice, no apologies), **success/complete**, and **offline** where relevant.

1. **Onboarding** (F01): one question per screen, big tappable choices, a progress line,
   accent sample buttons, placement test in the lesson player layout.
2. **Bu gün** (F02): mission timeline (primary), context column (streak tree, due count,
   forecast, character message, media pick). One primary button: "Davam et" (continues the
   next block). Empty state impossible (there is always a mission).
3. **Yol xəritəsi** (F03): illustrated route with stops; list view toggle; level header with
   can-dos and hours.
4. **Bölmə (unit)** (F03): hero with the story illustration and can-do goal; lessons as a
   vertical path with status; words/grammar/media tabs; boss button.
5. **Lesson player** (F04): see §3.3; each step type has its own component following the same frame.
6. **Təkrar (review)** (F05): same frame as the lesson player; header shows remaining cards
   and the round; "Undo" (Ctrl/Cmd+Z) after an answer; breath screen between rounds.
7. **Sözlər** (F06): searchable table/list with filters (sticky filter bar), mastery chips;
   word detail as a side panel on desktop, full page on phone.
8. **Qrammatika** (F07): handbook index by level; detail with diagrams; "Özünü yoxla" box.
9. **Laboratoriya** hub: Dinlə (F08), Tələffüz (F09), Danış (F10), Oxu (F11), Yaz (F12).
10. **Story reader** (F11): book-like column (66ch), illustration at top, tappable words
    (dotted underline on hover, popover on click/tap), read-along highlight, choice cards at
    branch points.
11. **Writing studio** (F12): split view on desktop (task + checklist left, editor right),
    stacked on phone; checks appear inline as soft underlines with explanations.
12. **Oyunlar** (F13): arcade grid. Games are the one place where cards may be uniform, because
    the content is uniform. Each game has a recognisable small illustration.
13. **Alətlər** (F14): toolkits with sections, phrase rows (play US/UK, add to cards, practise).
14. **Media** (F15): filters + resource rows (not cards) with level badges and "how to use"
    expandable; immersion log quick-add.
15. **Səhv dəftəri** (F16): tags with counts and trend sparkline; fix-it buttons.
16. **Pasport** (F19/F20): passport spread, page per level, stamps, certificates.
17. **Statistika** (F18): radar, heatmap, strand bars, retention, forecast, can-do lists.
18. **Parametrlər** (F21–F25): grouped settings with clear descriptions; dangerous actions
    (reset) in a separate section with a typed confirmation.
19. **Axtarış** (F17): command palette.
20. **Kreditlər** (F24), **Kömək** (F28).

### Key screens for review (used by `ui-review` by default)
Today, Journey map, Unit page, Lesson player (word intro, multiple choice with feedback sheet,
build-sentence), Review session, Word detail, Story reader, Passport.

## 6. Progressive English UI

The interface language moves from Azerbaijani to English as the learner grows (input is free
practice), but explanations stay available in Azerbaijani on demand.

| Level | UI | Instructions | Explanations |
|---|---|---|---|
| A0–A1 | Azerbaijani | Azerbaijani | Azerbaijani |
| A2 | Azerbaijani with English secondary labels on nav ("Təkrar · Review" rendered as two lines, not a dot string) | Azerbaijani, short English echo | Azerbaijani |
| B1 | Navigation in English, settings in Azerbaijani | English (simple), tap for Azerbaijani | Azerbaijani, with English "key sentence" |
| B2 | English | English, tap for Azerbaijani | English first, Azerbaijani on tap |
| C1 | English | English | English (Azerbaijani on tap for contrastive notes) |

Implementation: every i18n key has `az` and `en` values and a `tier` (nav, instruction,
explanation, system). A resolver picks the language per tier from the level (or the manual
setting "İnterfeys dili: avtomatik / Azərbaycanca / English"). System messages (errors,
backups, data) stay Azerbaijani until C1 because they must be fully understood.

## 7. Interaction patterns

- **Primary action per screen:** one filled indigo button. Secondary: outline. Tertiary: text button.
- **Action names are consistent** (also in toasts):

| Action | Button | Toast/confirmation |
|---|---|---|
| Start | Başla | — |
| Continue | Davam et | — |
| Check answer | Yoxla | — |
| Next | Növbəti | — |
| Skip | Keç | "Keçildi" |
| Repeat | Təkrarla | — |
| Listen / slow | Dinlə / Yavaş dinlə | — |
| Translate | Tərcümə | — |
| Hint | İpucu | — |
| Finish | Bitir | "Tamamlandı" |
| Save | Yadda saxla | "Yadda saxlanıldı" |
| Add to cards | Kartlara əlavə et | "Kartlara əlavə edildi" |
| Export backup | Ehtiyat nüsxəni yüklə | "Ehtiyat nüsxə yükləndi" |
| Undo | Geri al | "Geri alındı" |

- **Feedback timing:** visual response < 100 ms; next step ready < 400 ms (prefetch the next
  step's data and audio while the learner reads feedback).
- **Drag and drop** always has a click/keyboard alternative (click tile → it moves to the next
  slot; Backspace removes the last tile).
- **Audio:** a single audio component everywhere (play/pause, US/UK switch, speed). Audio never
  autoplays on page load; autoplay only inside lesson steps after a user gesture in the session.
- **Popovers, not tooltips,** for learning content (tap/click to open, Esc to close).
- **Undo instead of confirm** for reversible actions; confirm dialogs only for destructive ones.
- **Toasts:** bottom-centre (phone) / bottom-left (desktop), 4 s, never cover the primary button.
- **Long lists:** virtualised (word bank, dictionary).
- **Scroll position** and filters are remembered per screen.

## 8. Microcopy (Azerbaijani voice)

- Address the learner as **sən**, warm and direct, short sentences.
- Sentence case; buttons are verbs; no exclamation marks except real celebrations.
- Errors say what happened and what to do: "Fayl oxunmadı. Bu NarEnglish ehtiyat nüsxəsi
  deyil. NarEnglish-dən yüklədiyin .json faylını seç."
- Empty states invite: "Hələ sözün yoxdur. İlk dərsə başla, ilk 10 sözün burada görünəcək."
- Mistake language is growth-oriented: "Hələ yox", "Az qala", "Bir də baxaq".
- Never guilt: no "Səni gözlədik…", no sad faces for missed days.
- Use the learner's interests in examples and character lines.
- Glossary of UI terms lives in `src/i18n/glossary.ts` and matches `content/glossary-az.json`.

## 9. Accessibility (WCAG 2.2 AA minimum)

- Full keyboard operation; visible focus; logical tab order; skip link to main content.
- Screen reader: landmarks, headings hierarchy, live region for feedback ("Düzdür" /
  "Hələ yox, düzgün cavab: …"), labels on all inputs, `lang` attributes on English/Azerbaijani spans.
- Target size ≥ 44 px on touch; no hover-only interactions.
- Colour is never the only signal; contrast as in §2.1.
- Motion respects `prefers-reduced-motion` + Calm mode; no flashing.
- Text resizes to 200% without loss (font size setting and browser zoom).
- Captions/transcripts for every audio item (they exist by design).
- Axe: zero serious/critical violations on every route (e2e test).

## 10. UX laws applied (design rationale for reviewers)

- **Hick:** ≤ 4 answer options by default (6 only for match-pairs); ≤ 5 tabs on phone.
- **Fitts:** primary action large and near the thumb/cursor resting area.
- **Doherty threshold:** feedback < 400 ms; prefetching.
- **Goal gradient:** segmented progress bars in lessons and missions; "2 kart qaldı".
- **Zeigarnik:** unfinished mission blocks visible on Today.
- **Peak-end:** sessions end on an easy win and a clear summary.
- **Von Restorff:** exactly one highlighted element per screen (the primary action or the target form).
- **Jakob:** familiar patterns (bottom tabs, command palette, side panels), no novelty for its own sake.
- **Tesler:** complexity (scheduling, balancing) lives in the engine; the learner just presses "Davam et".

## 11. Sound design

Three short sounds (correct, not yet, complete) plus the stamp thud; generated or small files
(< 20 KB each); volume low by default; toggle in Settings; muted in Calm mode; never overlap
with speech audio (duck/skip if speech is playing).

## 12. Visual quality process

1. Build the screen with tokens and primitives.
2. Run `ui-review <route>` (screenshots at 360/768/1280 × light/dark with the demo learner
   fixture; review against the checklist; fix; repeat ≤ 3 loops).
3. Add/update Playwright visual snapshots for the key screens (animations disabled, clock
   frozen, fonts loaded).
4. Axe check in e2e.
5. Lighthouse check at the end of each phase that adds screens (mobile ≥ 90 accessibility
   and performance).

### UX checklist (used by `ui-review`)
1. One clear primary action, named with a verb.
2. Hierarchy readable in 3 seconds.
3. 4 px grid spacing; aligned edges; no floating orphans.
4. Type tokens only; reading text 18 px; measure ≤ 66ch.
5. Colour tokens only; contrast passes; status not colour-only.
6. Works at 360 px: no overflow; targets ≥ 44 px; bottom bar doesn't cover content.
7. Dark theme designed, legible, calm.
8. Azerbaijani strings fit (long words!) without truncation of meaning; buttons wrap gracefully.
9. No template tells (§1).
10. Loading/empty/error/success states present and helpful.
11. Identity: feels like NarEnglish; loud only where §4 allows.
12. Keyboard path complete; focus visible; shortcuts shown where useful.

## 13. Demo learner fixture

`src/dev/fixtures/demo-learner.ts`: mid-A1 (u-a1-12, lesson 3), 34-day streak with one freeze,
62 due cards, 410 words seen / 260 known, error stats with `article` and `third-person-s` on
top, 6 immersion logs, 2 stamps (A0 done), some notes and a custom card. Loaded by
`?fixture=demo` in dev and by the screenshot script. Never shipped in production builds.
