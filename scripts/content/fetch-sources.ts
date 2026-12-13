import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createInterface } from 'node:readline'
import { spawnSync } from 'node:child_process'

const RAW = 'data-raw'
const GH = 'https://raw.githubusercontent.com'
const TAT = 'https://downloads.tatoeba.org/exports/per_language'
const KAIKKI = 'https://kaikki.org/dictionary'

type Src = { name: string; url: string; file: string; licence: string; unbz2?: boolean }
const SOURCES: Src[] = [
  { name: 'ipa-us', url: `${GH}/open-dict-data/ipa-dict/master/data/en_US.txt`, file: 'ipa-en_US.txt', licence: 'MIT (CMUdict derived)' },
  { name: 'ipa-uk', url: `${GH}/open-dict-data/ipa-dict/master/data/en_UK.txt`, file: 'ipa-en_UK.txt', licence: 'MIT' },
  { name: 'freq', url: `${GH}/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt`, file: 'freq-en-50k.txt', licence: 'CC BY-SA 4.0 (OpenSubtitles counts)' },
  { name: 'cefrj', url: `${GH}/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv`, file: 'cefrj-vocab.csv', licence: 'CEFR-J, Tono Laboratory TUFS, free with citation' },
  { name: 'octanove', url: `${GH}/openlanguageprofiles/olp-en-cefrj/master/octanove-vocabulary-profile-c1c2-1.0.csv`, file: 'octanove-c1c2.csv', licence: 'Octanove Labs, free with citation' },
  { name: 'tat-aze', url: `${TAT}/aze/aze_sentences.tsv.bz2`, file: 'tatoeba-aze.tsv', licence: 'CC BY 2.0 FR', unbz2: true },
  { name: 'tat-links', url: `${TAT}/aze/aze-eng_links.tsv.bz2`, file: 'tatoeba-aze-eng-links.tsv', licence: 'CC BY 2.0 FR', unbz2: true },
  { name: 'tat-eng', url: `${TAT}/eng/eng_sentences.tsv.bz2`, file: 'tatoeba-eng.tsv', licence: 'CC BY 2.0 FR', unbz2: true },
  { name: 'wikt-az', url: `${KAIKKI}/Azerbaijani/kaikki.org-dictionary-Azerbaijani.jsonl`, file: 'wikt-az.jsonl', licence: 'CC BY-SA (Wiktionary)' },
]

const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1]!.split(',') : null
const want = (n: string) => !only || only.includes(n)
mkdirSync(RAW, { recursive: true })
const manifestPath = `${RAW}/manifest.json`
const manifest: Record<string, unknown> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}

async function sha(file: string): Promise<string> {
  const h = createHash('sha256')
  for await (const c of createReadStream(file)) h.update(c as Buffer)
  return h.digest('hex')
}

async function download(url: string, out: string): Promise<void> {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`${res.status} ${url}`)
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(out))
}

async function record(name: string, url: string, file: string, licence: string): Promise<void> {
  manifest[name] = { url, file, licence, date: new Date().toISOString().slice(0, 10), sha256: await sha(`${RAW}/${file}`) }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
}

async function wiktEnglish(): Promise<void> {
  const out = `${RAW}/wikt-en-az.jsonl`
  if (existsSync(out)) return
  const res = await fetch(`${KAIKKI}/English/kaikki.org-dictionary-English.jsonl`)
  if (!res.ok || !res.body) throw new Error(`${res.status} wikt-en`)
  const ws = createWriteStream(out)
  let kept = 0
  const rl = createInterface({ input: Readable.fromWeb(res.body as never), crlfDelay: Infinity })
  for await (const line of rl) {
    if (!line.includes('"lang_code": "az"')) continue
    const e = JSON.parse(line) as Record<string, any>
    const tr = (e.translations ?? []).filter((t: any) => t.lang_code === 'az')
    const sensesTr = (e.senses ?? []).flatMap((s: any) =>
      (s.translations ?? []).filter((t: any) => t.lang_code === 'az').map((t: any) => ({ word: t.word, sense: s.glosses?.[0] ?? t.sense })),
    )
    if (!tr.length && !sensesTr.length) continue
    ws.write(JSON.stringify({
      word: e.word, pos: e.pos,
      glosses: (e.senses ?? []).slice(0, 4).map((s: any) => s.glosses?.[0]).filter(Boolean),
      tr: [...tr, ...sensesTr].map((t: any) => ({ w: t.word, s: t.sense ?? '' })),
      ipa: (e.sounds ?? []).filter((s: any) => s.ipa).map((s: any) => ({ ipa: s.ipa, tags: s.tags ?? [] })).slice(0, 4),
      forms: (e.forms ?? []).filter((f: any) => f.form && !(f.tags ?? []).includes('table-tags')).map((f: any) => ({ f: f.form, t: f.tags ?? [] })).slice(0, 12),
    }) + '\n')
    kept++
  }
  await new Promise<void>((r) => ws.end(r))
  console.log(`wikt-en: kept ${kept} entries with an Azerbaijani translation`)
  await record('wikt-en-az', `${KAIKKI}/English/kaikki.org-dictionary-English.jsonl (filtered)`, 'wikt-en-az.jsonl', 'CC BY-SA (Wiktionary)')
}

async function wiktMeta(): Promise<void> {
  const out = `${RAW}/wikt-en-meta.jsonl`
  if (existsSync(out)) return
  const wanted = new Set<string>()
  for (const f of ['cefrj-vocab.csv', 'octanove-c1c2.csv']) {
    for (const l of readFileSync(`${RAW}/${f}`, 'utf8').split('\n').slice(1)) {
      const m = l.match(/^("[^"]*"|[^,]*),/)
      if (m) for (const w of m[1]!.replace(/"/g, '').split('/')) wanted.add(w.trim().toLowerCase())
    }
  }
  readFileSync(`${RAW}/freq-en-50k.txt`, 'utf8').split('\n').slice(0, 15000).forEach((l) => wanted.add(l.split(' ')[0]!))
  const res = await fetch(`${KAIKKI}/English/kaikki.org-dictionary-English.jsonl`)
  if (!res.ok || !res.body) throw new Error(`${res.status} wikt-en meta`)
  const ws = createWriteStream(out)
  let kept = 0
  const skip = /^(Terms with|English |Entries|Pages|Requests|.* terms (with|derived|spelled|borrowed|inherited|needing)|.* (lemmas|non-lemma forms)|.* uncountable|.* countable|.* (nouns|verbs|adjectives|adverbs)$)/
  const rl = createInterface({ input: Readable.fromWeb(res.body as never), crlfDelay: Infinity })
  for await (const line of rl) {
    const m = line.match(/"word": "((?:[^"\\]|\\.)+)", "lang": "English"/)
    if (!m || !wanted.has(m[1]!.toLowerCase())) continue
    const e = JSON.parse(line) as Record<string, any>
    if (e.lang_code !== 'en') continue
    const senses = (e.senses ?? []) as any[]
    const glosses = senses.flatMap((s) => (s.glosses ?? []).slice(0, 1)).filter((g: string) => g && g.length < 140).slice(0, 2)
    const sense = senses.slice(0, 3).map((x) => ({
      c: ((x.categories ?? []) as any[]).map((c) => c.name as string).filter((c) => !skip.test(c)).slice(0, 8),
      t: ((x.topics ?? []) as string[]).slice(0, 8),
    }))
    if (!glosses.length && !sense.some((x) => x.c.length || x.t.length)) continue
    ws.write(JSON.stringify({ w: e.word, p: e.pos, d: glosses, s: sense }) + '\n')
    kept++
  }
  await new Promise<void>((r) => ws.end(r))
  console.log(`wikt-meta: kept ${kept} entries`)
  await record('wikt-en-meta', `${KAIKKI}/English/kaikki.org-dictionary-English.jsonl (filtered)`, 'wikt-en-meta.jsonl', 'CC BY-SA (Wiktionary)')
}

for (const s of SOURCES) {
  if (!want(s.name)) continue
  const out = `${RAW}/${s.file}`
  if (existsSync(out)) { console.log(`have ${s.file}`); continue }
  console.log(`get  ${s.url}`)
  if (s.unbz2) {
    await download(s.url, `${out}.bz2`)
    const r = spawnSync('bzip2', ['-d', `${out}.bz2`])
    if (r.status !== 0) throw new Error(`bzip2 failed for ${s.file}`)
  } else await download(s.url, out)
  await record(s.name, s.url, s.file, s.licence)
}
if (want('wikt-en')) await wiktEnglish()
if (want('wikt-meta')) await wiktMeta()
console.log('content:sources done')
