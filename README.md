# NarEnglish

An installable web app that takes an Azerbaijani speaker from A0 to CEFR C1 in English, at about one hour a day.

Frontend only: Vite, React, TypeScript, Tailwind CSS, Dexie (IndexedDB), ts-fsrs. All learning content is local JSON and audio under `content/` and `public/`. Learner data stays on the device and can be exported and imported.

## Develop

```
npm ci
npm run dev
npm run verify
```

`npm run verify` runs lint, typecheck, unit tests, content validation, build and the end-to-end smoke tests.

## Content

```
npm run validate:content
npm run content:sources
npm run content:lexicon
npm run audio:build -- --level A1
```

Specification: `docs/spec/`. Progress log: `docs/PROGRESS.md`. Decisions: `docs/DECISIONS.md`.

## Deploy

Pushing to `main` builds the Docker image, publishes it to GHCR and rolls it out over SSH (`.github/workflows/deploy.yml`). Required repository secrets: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`.

The container serves the static build behind a login (`deploy/`). The account is configured on the server in `/opt/language/.env`:

```
AUTH_EMAIL=
AUTH_PASSWORD_HASH=
AUTH_SECRET=
```

Create a password hash with `node deploy/auth/hash.mjs '<password>'`.
