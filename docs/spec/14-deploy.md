# 14 · Deploy, install, update, backup

The app is a static site. Recommended host: **Cloudflare Pages** (free, fast, custom domains)
or **Netlify** (free tier, simple). Vercel and GitHub Pages also work.

## 1. Build output

`npm run build` → `dist/` containing `index.html`, hashed JS/CSS, `content/` chunks,
`audio/` packs, `img/`, the service worker and the web manifest. Keep the total file count
under ~10,000 (audio packs per unit make this easy) and every file under 25 MB.

## 2. Cloudflare Pages (recommended)

1. Push the repository to GitHub (private repo is fine).
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → choose the repo.
3. Build command `npm run build`, output directory `dist`, environment variable
   `NODE_VERSION=22`.
4. SPA fallback: add `public/_redirects` with `/* /index.html 200`.
5. Headers: `public/_headers` with long cache for hashed assets and audio packs, no-cache
   for `index.html` and `sw.js`, and a strict Content-Security-Policy (self only; allow
   `https://huggingface.co` and `https://cdn-lfs.huggingface.co` (and any CDN the installed kokoro-js
   version uses for model files) only if the in-browser HQ voice is enabled).
6. Every push to `main` deploys automatically; preview deploys for branches.

Audio packs can be large. If the repository becomes too heavy for git (audio > 1 GB),
switch to building audio packs in CI or uploading them to Cloudflare R2 with a public bucket
and pointing the pack base URL there (`VITE_AUDIO_BASE_URL`). Record the decision.

## 3. Netlify (alternative)

Connect the repo; build `npm run build`; publish `dist`; the same `_redirects` and `_headers`
files work. Node version via `NODE_VERSION`.

## 4. GitHub Pages (alternative)

Build with `VITE_HASH_ROUTER=1` and `base` set to `/<repo>/`; deploy with the
`actions/deploy-pages` workflow. No custom headers (CSP via meta tag).

## 5. Installing on the phone

- **Android (Chrome):** open the site → menu → "Install app" / "Ana ekrana əlavə et".
- **iPhone (Safari):** open the site → Share → "Add to Home Screen". The app shows these
  steps in Azerbaijani on an "Install" help page and detects iOS to show them automatically once.
- After installing, open Settings → "Oflayn üçün yüklə" to download the current level.

## 6. Data and devices

All progress lives in the browser of each device. The desktop and the phone are **separate**
unless the learner moves a backup:
- Desktop: Settings → "Ehtiyat nüsxəni yüklə" → file saved.
- Phone: Settings → "Ehtiyat nüsxəni bərpa et" → choose the file (from cloud drive or messenger).
The app explains this clearly in onboarding and Settings. The recommended pattern is to study
mainly on one device and use the other for review/media.

## 7. Updates

When a new version is deployed, the service worker downloads it in the background and the
app shows "Yeni versiya hazırdır" with a "Yenilə" button (never during a lesson). Content
updates keep user progress (ids are stable; removed ids are handled by migrations: cards for
removed items are suspended, not deleted).

## 8. Checklist after each deploy

- [ ] Opens on desktop Chrome/Firefox/Safari and on a phone.
- [ ] Onboarding works on a clean browser profile.
- [ ] Audio plays in both accents.
- [ ] Offline mode works after downloading a level (airplane mode test).
- [ ] Backup export/import works across desktop → phone.
