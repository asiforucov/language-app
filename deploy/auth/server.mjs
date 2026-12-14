import { createHash, createHmac, scrypt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const EMAIL = (process.env.AUTH_EMAIL ?? '').trim().toLowerCase();
const [, SALT = '', HASH = ''] = (process.env.AUTH_PASSWORD_HASH ?? '').split(':');
const SECRET = process.env.AUTH_SECRET ?? '';
const PORT = Number(process.env.PORT ?? 3000);
const COOKIE = 'ne_session';
const SESSION_SECONDS = 60 * 60 * 24 * 180;
const MAX_FAILURES = 8;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_BODY = 4096;
const HTML = 'text/html; charset=utf-8';
const WRONG = 'E-poçt və ya parol yanlışdır.';
const LOCKED = 'Çox yanlış cəhd oldu. On beş dəqiqə sonra yenidən cəhd et.';
const CSS = readFileSync(new URL('./login.css', import.meta.url));

if (!EMAIL || !SALT || !HASH || SECRET.length < 32) {
  console.error('AUTH_EMAIL, AUTH_PASSWORD_HASH and AUTH_SECRET (32 characters or more) are required');
  process.exit(1);
}

const failures = new Map();

const digest = (value) => createHash('sha256').update(value).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));
const sign = (value) => createHmac('sha256', SECRET).update(value).digest('hex');
const escapeHtml = (value) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const sessionCookie = (seconds) => {
  const exp = String(Math.floor(Date.now() / 1000) + seconds);
  return `${COOKIE}=${exp}.${sign(exp)}; Max-Age=${seconds}; Path=/; HttpOnly; Secure; SameSite=Lax`;
};

const clearedCookie = `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;

function hasSession(header = '') {
  const match = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(header);
  if (!match) return false;
  const [exp = '', signature = ''] = match[1].split('.');
  return same(signature, sign(exp)) && Number(exp) > Date.now() / 1000;
}

async function passwordMatches(password) {
  const derived = await scryptAsync(password, Buffer.from(SALT, 'hex'), 64);
  const expected = Buffer.from(HASH, 'hex');
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function isLocked(ip) {
  const entry = failures.get(ip);
  return Boolean(entry) && Date.now() - entry.first < WINDOW_MS && entry.count >= MAX_FAILURES;
}

function recordFailure(ip) {
  const entry = failures.get(ip);
  if (entry && Date.now() - entry.first < WINDOW_MS) entry.count += 1;
  else failures.set(ip, { count: 1, first: Date.now() });
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of failures) if (now - entry.first >= WINDOW_MS) failures.delete(ip);
}, WINDOW_MS).unref();

const safeNext = (value) =>
  /^\/(?!\/)[A-Za-z0-9\-._~/%]*$/.test(value ?? '') && !/^\/log(in|out)/.test(value) ? value : '/';

const page = ({ error = '', next = '/', email = '' }) => `<!doctype html>
<html lang="az">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>NarEnglish</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/login.css">
</head>
<body>
<main class="card">
<img class="logo" src="/favicon.svg" alt="" width="56" height="56">
<h1>NarEnglish</h1>
<p class="lead">Davam etmək üçün daxil ol.</p>
${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ''}
<form method="post" action="/login">
<input type="hidden" name="next" value="${escapeHtml(next)}">
<label for="email">E-poçt</label>
<input id="email" name="email" type="email" autocomplete="username" required${email ? '' : ' autofocus'} value="${escapeHtml(email)}">
<label for="password">Parol</label>
<input id="password" name="password" type="password" autocomplete="current-password" required${email ? ' autofocus' : ''}>
<button type="submit">Daxil ol</button>
</form>
</main>
</body>
</html>`;

function send(res, status, type, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

const redirect = (res, location, headers = {}) =>
  send(res, 303, 'text/plain', '', { Location: location, ...headers });

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function route(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const ip = String(req.headers['x-real-ip'] ?? req.socket.remoteAddress ?? '');
  const authenticated = hasSession(req.headers.cookie);

  if (url.pathname === '/verify') return send(res, authenticated ? 204 : 401, 'text/plain', '');
  if (url.pathname === '/login.css') return send(res, 200, 'text/css', CSS);
  if (url.pathname === '/logout') return redirect(res, '/login', { 'Set-Cookie': clearedCookie });
  if (url.pathname !== '/login') return send(res, 404, 'text/plain', 'not found');

  if (req.method === 'GET') {
    const next = safeNext(url.searchParams.get('next'));
    return authenticated ? redirect(res, next) : send(res, 200, HTML, page({ next }));
  }
  if (req.method !== 'POST') return send(res, 405, 'text/plain', 'method not allowed');

  const form = new URLSearchParams(await readBody(req));
  const email = (form.get('email') ?? '').trim();
  const next = safeNext(form.get('next'));

  if (isLocked(ip)) return send(res, 429, HTML, page({ error: LOCKED, next, email }));

  const passwordOk = await passwordMatches(form.get('password') ?? '');
  if (!(passwordOk && same(email.toLowerCase(), EMAIL))) {
    recordFailure(ip);
    return send(res, 401, HTML, page({ error: WRONG, next, email }));
  }

  failures.delete(ip);
  return redirect(res, next, { 'Set-Cookie': sessionCookie(SESSION_SECONDS) });
}

createServer(async (req, res) => {
  try {
    await route(req, res);
  } catch {
    if (!res.headersSent) send(res, 500, 'text/plain', 'error');
  }
}).listen(PORT, '0.0.0.0');
