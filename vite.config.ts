import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { contentPlugin } from './scripts/content/vite-plugin.ts';
import { ortPlugin } from './scripts/pwa/ort-plugin.ts';
import {
  CACHE_AUDIO,
  CACHE_CONTENT,
  CACHE_EMOJI,
  CACHE_HQ,
  CACHE_MANIFESTS,
} from './src/pwa/cache-names.ts';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    tailwindcss(),
    contentPlugin(),
    ortPlugin(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'NarEnglish',
        short_name: 'NarEnglish',
        description: 'Ingilis dilini A0-dan C1-ə qədər öyrən.',
        lang: 'az',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f1eadf',
        theme_color: '#2b3a8c',
        categories: ['education'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,png,webmanifest}'],
        globIgnores: ['content/**', 'audio/**', 'emoji/**', 'hq/**', 'ort/**', 'lexicon/**'],
        clientsClaim: true,
        skipWaiting: false,
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/login/,
          /^\/logout/,
          /^\/content\//,
          /^\/lexicon\//,
          /^\/audio\//,
          /^\/emoji\//,
          /^\/hq\//,
          /^\/ort\//,
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(content|audio)\/manifest\.json$/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: CACHE_MANIFESTS, networkTimeoutSeconds: 4 },
          },
          {
            urlPattern: ({ url }) => /\/content\/[^/]+\.json$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: CACHE_CONTENT },
          },
          {
            urlPattern: ({ url }) => /\/lexicon\/[^/]+\.json$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: CACHE_CONTENT },
          },
          {
            urlPattern: ({ url }) => /\/audio\/[^/]+\.mp3$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: CACHE_AUDIO,
              rangeRequests: true,
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) => /\/emoji\/[^/]+\.svg$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: CACHE_EMOJI },
          },
          {
            urlPattern: ({ url }) => /\/(hq|ort)\/[^/]+\.(js|mjs|wasm)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: CACHE_HQ, cacheableResponse: { statuses: [200] } },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: [
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      { find: /^onnxruntime-web$/, replacement: 'onnxruntime-web/wasm' },
    ],
  },
  worker: {
    format: 'es',
    rollupOptions: {
      output: {
        entryFileNames: 'hq/[name]-[hash].js',
        chunkFileNames: 'hq/[name]-[hash].js',
        assetFileNames: 'hq/[name]-[hash][extname]',
      },
    },
  },
  build: { target: 'es2023', sourcemap: false },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/engine/**/*.ts'],
      exclude: ['src/engine/**/*.test.ts', 'src/engine/**/index.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
});
