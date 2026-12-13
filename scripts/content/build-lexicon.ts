import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const RAW = 'data-raw'
const OUT = 'public/lexicon'
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
type Level = (typeof LEVELS)[number]

const lines = (f: string) => readFileSync(`${RAW}/${f}`, 'utf8').split('\n').filter(Boolean)
const jsonl = (f: string) => lines(f).map((l) => JSON.parse(l) as Record<string, any>)

const fixAz = (s: string) => s.replace(/ә/g, 'ə').replace(/Ә/g, 'Ə').replace(/\s+/g, ' ').trim()
const LATIN_AZ = /^[A-Za-zƏəĞğİıÖöÜüŞşÇç' .,!?()-]+$/

const BLOCK_EN = /^(fuck|fucking|fucker|shit|bitch|cunt|dick|pussy|whore|slut|nigger|nigga|faggot|asshole|piss|cock|tits|porn|retard|damn|bullshit)\b/
const BLOCK_AZ = new Set(['zənci', 'neqr', 'piç', 'qəhbə', 'sikmək', 'sik', 'göt', 'qancıq', 'orospu', 'peyser', 'qəhbə'])

const rank = new Map<string, number>()
lines('freq-en-50k.txt').forEach((l, i) => rank.set(l.split(' ')[0]!, i + 1))

const POS_CEFRJ: Record<string, string> = {
  noun: 'noun', verb: 'verb', 'modal verb': 'verb', 'auxiliary verb': 'verb', 'be-verb': 'verb', 'do-verb': 'verb',
  'have-verb': 'verb', adjective: 'adj', adverb: 'adv', preposition: 'prep', pronoun: 'pron', conjunction: 'conj',
  determiner: 'det', number: 'num', interjection: 'intj', 'infinitive-marker': 'particle',
}
const cefr = new Map<string, Level>()
const order = (l: Level) => LEVELS.indexOf(l)
function put(word: string, pos: string, level: Level): void {
  for (const k of [`${word}|${pos}`, `${word}|*`]) {
    const old = cefr.get(k)
    if (!old || order(level) < order(old)) cefr.set(k, level)
  }
}
for (const file of ['cefrj-vocab.csv', 'octanove-c1c2.csv']) {
  for (const l of lines(file).slice(1)) {
    const m = l.match(/^("[^"]*"|[^,]*),([^,]*),([A-C][12])/)
    if (!m) continue
    const pos = POS_CEFRJ[m[2]!.trim()] ?? m[2]!.trim()
    for (const w of m[1]!.replace(/"/g, '').split('/')) put(w.trim().toLowerCase(), pos, m[3] as Level)
  }
}
const byRank = (r: number): Level => (r <= 800 ? 'A1' : r <= 1600 ? 'A2' : r <= 2800 ? 'B1' : r <= 4500 ? 'B2' : r <= 12000 ? 'C1' : 'C2')

const ipa = (f: string) => {
  const m = new Map<string, string>()
  for (const l of lines(f)) {
    const [w, p] = l.split('\t')
    if (w && p && !m.has(w)) m.set(w, p.split(',')[0]!.trim())
  }
  return m
}
const ipaUs = ipa('ipa-en_US.txt')
const ipaUk = ipa('ipa-en_UK.txt')

type Cand = { az: string[]; pos: string; forms: Record<string, string>; ipa?: string }
const POS_MAP: Record<string, string> = { noun: 'noun', verb: 'verb', adj: 'adj', adv: 'adv', prep: 'prep', pron: 'pron', conj: 'conj', det: 'det', num: 'num', intj: 'intj', phrase: 'phrase', postp: 'prep', particle: 'particle', article: 'det', contraction: 'phrase', prep_phrase: 'phrase' }
const cands = new Map<string, Cand>()
const addAz = (c: Cand, raw: string | undefined) => {
  const w = (raw ?? '').trim()
  if (BLOCK_AZ.has(w.toLowerCase()) || w.length < 1 || w.length > 40 || !LATIN_AZ.test(w) || c.az.some((x) => x.toLowerCase() === w.toLowerCase())) return
  c.az.push(w)
}
function formsOf(e: Record<string, any>): Record<string, string> {
  const f: Record<string, string> = {}
  for (const x of e.forms ?? []) {
    const t: string[] = x.t ?? []
    if (t.includes('plural') && !f['plural'] && t.length <= 2) f['plural'] = x.f
    if (t.includes('past') && t.includes('participle') && !f['pp']) f['pp'] = x.f
    else if (t.includes('past') && !t.includes('participle') && !f['past']) f['past'] = x.f
    if (t.includes('third-person') && !f['third']) f['third'] = x.f
    if (t.includes('present') && t.includes('participle') && !f['ing']) f['ing'] = x.f
    if (t.includes('comparative') && !f['comp']) f['comp'] = x.f
    if (t.includes('superlative') && !f['sup']) f['sup'] = x.f
  }
  if (f['past'] && !f['pp'] && !(['past'] as string[]).some(() => false)) f['pp'] = f['pp'] ?? f['past']
  return f
}

for (const e of jsonl('wikt-en-az.jsonl')) {
  const pos = POS_MAP[e.pos]
  const lemma = String(e.word)
  if (!pos || BLOCK_EN.test(lemma) || /[A-Z]/.test(lemma.slice(1)) || /[^a-z' .-]/i.test(lemma) || lemma.length > 28) continue
  const key = `${lemma.toLowerCase()}|${pos}`
  const c = cands.get(key) ?? { az: [], pos, forms: {} }
  for (const t of e.tr) addAz(c, t.w)
  if (!c.az.length) continue
  Object.assign(c.forms, formsOf(e))
  cands.set(key, c)
}

const inverse = new Map<string, Cand>()
for (const e of jsonl('wikt-az.jsonl')) {
  const pos = POS_MAP[e.pos]
  if (!pos || /[A-Z]/.test(String(e.word).slice(1))) continue
  for (const s of e.senses ?? []) {
    let g = String(s.glosses?.[0] ?? '').trim().toLowerCase()
    if (pos === 'verb') g = g.replace(/^to /, '')
    g = g.replace(/^(a|an|the) /, '')
    if (!/^[a-z' -]{2,24}$/.test(g) || g.split(' ').length > 2) continue
    const key = `${g}|${pos}`
    const c = inverse.get(key) ?? { az: [], pos, forms: {} }
    addAz(c, String(e.word))
    inverse.set(key, c)
  }
}
for (const [k, c] of inverse) {
  const have = cands.get(k)
  if (have) for (const w of c.az) addAz(have, w)
  else if (c.az.length) cands.set(k, c)
}

const TOPIC_CATS: Record<string, RegExp> = {
  food: /^(Foods?|Fruits?|Vegetables?|Beverages?|Drinks?|Cooking|Meats?|Dairy|Spices|Herbs|Desserts|Baked goods|Breads?|Cheeses|Nuts|Seafood|Alcoholic beverages|Eating|Cereals|Condiments|Sweets|Tableware|Cookware|Kitchenware|Restaurants?|Dishes|Berries|Pasta|Eggs|Coffee|Tea|Wine|Beer)/,
  family: /^(Family|Kinship|Relatives|Marriage|Parents|Children|Friendship)/,
  body: /^(Anatomy|Body parts|Hair|Skin|Teeth|Bones|Muscles|Organs|Senses|Body|Faces|Hands|Eyes)/,
  clothes: /^(Clothing|Footwear|Headwear|Jewelry|Fabrics|Textiles|Fashion|Hats|Shoes|Garments)/,
  animals: /^(Animals|Mammals|Birds|Fish|Insects|Reptiles|Cats|Dogs|Corvids|Felids|Livestock|Pets|Horses|Amphibians|Arthropods|Rodents|Canids|Ungulates|Primates|Bears|Cattle|Sheep|Snakes)/,
  nature: /^(Weather|Landforms|Plants|Trees|Flowers|Nature|Seasons|Environment|Bodies of water|Minerals|Rocks|Climate|Planets|Stars|Oceans|Rivers|Mountains|Islands)/,
  travel: /^(Travel|Transport|Transportation|Vehicles|Aviation|Rail transportation|Nautical|Roads|Tourism|Hotels|Ships|Aircraft|Airports|Cars|Bicycles)/,
  home: /^(Rooms|Buildings|Furniture|Household|Housing|Containers|Home|Appliances|Lighting|Bedding|Cleaning|Kitchen|Doors|Windows|Gardening|Tools)/,
  work: /^(Business|Finance|Occupations|Economics|Money|Banking|Commerce|Employment|Management|Currencies|Marketing|Accounting|Taxation|Trade|Companies|Organizations|Industry|Jobs|Professions|Offices)/,
  it: /^(Computing|Internet|Programming|Software|Electronics|Telecommunications|Computer|Video games|Hardware|Technology|Web|Networking)/,
  health: /^(Medicine|Health|Pathology|Diseases?|Pharmacology|Dentistry|Drugs|Surgery|Injuries|Illness|Hospitals)/,
  school: /^(Education|School|Schools|Universities|Academia|Learning|Linguistics|Grammar|Mathematics|Geometry)/,
  sports: /^(Sports|Football|Baseball|Cricket|Golf|Games|Card games|Chess|Hobbies|Basketball|Tennis|Swimming|Athletics|Racing|Martial arts|Fishing|Hunting|Camping|Gymnastics|Boxing|Rugby)/,
  arts: /^(Music|Art|Arts|Film|Television|Theater|Theatre|Dance|Painting|Photography|Entertainment|Media|Musical instruments|Poetry|Radio|Cinema|Fiction|Folklore|Mythology|Journalism|Literature)/,
  time: /^(Time|Months|Days of the week|Calendar|Holidays|Dates|Clocks|Units of time|Numbers|Numerals)/,
  colors: /^(Colors|Colours)/,
}
const TOPIC_TAGS: Record<string, Set<string>> = {
  food: new Set(['food', 'cooking', 'beverages']),
  body: new Set(['anatomy']),
  animals: new Set(['zoology', 'ornithology', 'mammals', 'entomology']),
  nature: new Set(['botany', 'geology', 'meteorology', 'weather']),
  travel: new Set(['transport', 'aviation', 'nautical', 'rail-transport', 'tourism']),
  work: new Set(['business', 'finance', 'economics', 'commerce', 'accounting']),
  it: new Set(['computing', 'programming', 'software', 'electronics', 'internet', 'telecommunications', 'video-games']),
  health: new Set(['medicine', 'pathology', 'psychology', 'dentistry', 'pharmacology']),
  school: new Set(['education', 'linguistics', 'grammar', 'mathematics']),
  sports: new Set(['sports', 'games', 'ball-games', 'card-games', 'cricket', 'baseball', 'soccer']),
  arts: new Set(['music', 'arts', 'entertainment', 'television', 'film', 'theater', 'literature', 'media', 'photography']),
  clothes: new Set(['clothing', 'fashion']),
  time: new Set(['calendar']),
}
const NOT_A_LEMMA = /^(alternative|obsolete|misspelling|plural|past|present|third|simple|comparative|superlative|initialism|abbreviation|acronym|clipping|eye dialect|nonstandard|dated|archaic|synonym|contraction|inflection|form of|short for|combining form|a surname|a female|a male|used in|used to)/i
function cleanGloss(raw: string): string {
  const g = raw.replace(/^\([^)]*\)\s*/, '').replace(/\.$/, '').trim()
  if (g.length < 3 || g.length > 100 || NOT_A_LEMMA.test(g) || /[^\x20-\x7e]/.test(g)) return ''
  return g
}
const meta = new Map<string, { d: string; k: Set<string> }>()
for (const r of jsonl('wikt-en-meta.jsonl')) {
  const pos = POS_MAP[r.p]
  if (!pos) continue
  const key = `${String(r.w).toLowerCase()}|${pos}`
  const old = meta.get(key)
  const m = old ?? { d: '', k: new Set<string>() }
  if (!m.d) for (const g of r.d ?? []) { const c = cleanGloss(String(g)); if (c) { m.d = c; break } }
  const first = (r.s ?? [])[0] as { c: string[]; t: string[] } | undefined
  if (!old && first && ['noun', 'verb', 'adj', 'adv', 'phrase'].includes(pos)) {
    for (const [k, re] of Object.entries(TOPIC_CATS)) {
      if (first.c.some((c) => re.test(c)) || first.t.some((t) => TOPIC_TAGS[k]?.has(t))) m.k.add(k)
    }
  }
  meta.set(key, m)
}

const VOWEL = /[aeiouy]/
function regular(v: string): Record<string, string> {
  const syll = (v.match(/[aeiouy]+/g) ?? []).length
  const dbl = syll === 1 && /[^aeiou][aeiou][^aeiouwxy]$/.test(v)
  const stem = v.endsWith('e') && !v.endsWith('ee') ? v.slice(0, -1) : v
  const y = /[^aeiou]y$/.test(v)
  return {
    third: y ? v.slice(0, -1) + 'ies' : /(s|x|z|ch|sh|o)$/.test(v) ? v + 'es' : v + 's',
    past: y ? v.slice(0, -1) + 'ied' : v.endsWith('e') ? v + 'd' : dbl ? v + v.slice(-1) + 'ed' : v + 'ed',
    ing: v.endsWith('ie') ? v.slice(0, -2) + 'ying' : dbl ? v + v.slice(-1) + 'ing' : stem + 'ing',
  }
}

const eng = new Map<string, string>()
const wanted = new Set<string>()
const pairs: [string, string][] = []
for (const l of lines('tatoeba-aze-eng-links.tsv')) {
  const [a, b] = l.split('\t')
  if (a && b) pairs.push([a, b])
}
const aze = new Map<string, string>()
for (const l of lines('tatoeba-aze.tsv')) {
  const [id, , text] = l.split('\t')
  if (id && text) aze.set(id, fixAz(text))
}
const engIds = new Set(pairs.map((p) => p[1]))
for (const l of readFileSync(`${RAW}/tatoeba-eng.tsv`, 'utf8').split('\n')) {
  const t = l.indexOf('\t')
  const id = l.slice(0, t)
  if (engIds.has(id)) eng.set(id, l.slice(l.lastIndexOf('\t') + 1).trim())
}
const sentences: { id: number; en: string; az: string }[] = []
const seen = new Set<string>()
for (const [a, b] of pairs) {
  const az = aze.get(a)
  const en = eng.get(b)
  if (!az || !en || seen.has(en) || az.length > 160 || en.length > 140 || /[Ѐ-ӿ]/.test(az)) continue
  seen.add(en)
  sentences.push({ id: Number(b), en, az })
}
void wanted
const words = (s: string) => s.toLowerCase().match(/[a-z']+/g) ?? []
const sentLevel = (n: number): Level => (n <= 5 ? 'A1' : n <= 7 ? 'A2' : n <= 10 ? 'B1' : n <= 14 ? 'B2' : 'C1')
const tokenIndex = new Map<string, number[]>()
sentences.forEach((s, i) => {
  for (const w of new Set(words(s.en))) (tokenIndex.get(w) ?? tokenIndex.set(w, []).get(w)!).push(i)
})

interface Entry { l: string; p: string; c: Level; a: string[]; i?: string; u?: string; f?: Record<string, string>; e?: [string, string]; r?: number; d?: string; k?: string[] }
const out: Record<Level, Entry[]> = { A1: [], A2: [], B1: [], B2: [], C1: [], C2: [] }
const VERB_CTX = new Set(['to', 'i', 'you', 'we', 'they', 'can', 'will', 'would', 'could', 'should', 'must', 'may', 'might', "don't", "didn't", "doesn't", 'please', "let's", 'not', 'and', 'or'])
let multiword = 0
let gap = 0
function finish(entry: Entry, lemma: string, pos: string, parts: string[], r: number, cForms: Record<string, string>): void {
  if (r < 10 ** 9) entry.r = r
  const us = ipaUs.get(lemma)
  const uk = ipaUk.get(lemma)
  if (us) entry.i = us
  if (uk && uk !== us) entry.u = uk
  const forms = pos === 'verb' && parts.length === 1 ? { ...regular(lemma), ...cForms } : ['noun', 'adj'].includes(pos) ? cForms : {}
  if (Object.keys(forms).length) entry.f = forms
  const targets = new Set([lemma, ...Object.values(entry.f ?? {})].map((x) => x.toLowerCase()))
  let best: number | undefined
  for (const t of targets) for (const i of tokenIndex.get(t) ?? []) {
    const toks = words(sentences[i]!.en)
    const n = toks.length
    if (n < 3 || n > 12) continue
    if (pos === 'verb' && t === lemma && !toks.some((w, j) => w === lemma && VERB_CTX.has(toks[j - 1] ?? ''))) continue
    if (best === undefined || Math.abs(n - 7) < Math.abs(words(sentences[best]!.en).length - 7)) best = i
  }
  if (best !== undefined) entry.e = [sentences[best]!.en, sentences[best]!.az]
  const k = meta.get(`${lemma}|${pos}`)?.k
  if (k && k.size) {
    if (k.has('clothes')) k.delete('work')
    if (k.has('body')) k.delete('health')
    entry.k = [...k].filter((x) => x !== 'colors')
    if (entry.k.length === 0) delete entry.k
  }
  out[entry.c].push(entry)
}
for (const [key, c] of cands) {
  const [lemma, pos] = key.split('|') as [string, string]
  const parts = lemma.split(/[ -]/)
  const ranks = parts.map((p) => rank.get(p) ?? 10 ** 9)
  const r = parts.length === 1 ? ranks[0]! : Math.max(...ranks)
  const level = cefr.get(key) ?? cefr.get(`${lemma}|*`)
  if (!level && r > (parts.length === 1 ? 20000 : 6000)) continue
  if (parts.length > 1) multiword++
  let lv = level ?? byRank(r)
  if (parts.length > 1 && !level && order(lv) < order('B1')) lv = 'B1'
  finish({ l: lemma, p: pos, c: lv, a: c.az.slice(0, 4) }, lemma, pos, parts, r, c.forms)
}
for (const [key, lv] of cefr) {
  const [lemma, pos] = key.split('|') as [string, string]
  if (pos === '*' || cands.has(key) || !POS_MAP[pos] || BLOCK_EN.test(lemma) || /[^a-z' .-]/i.test(lemma) || lemma.length > 28) continue
  const d = meta.get(key)?.d
  if (!d) continue
  const parts = lemma.split(/[ -]/)
  const r = parts.length === 1 ? (rank.get(lemma) ?? 10 ** 9) : Math.max(...parts.map((p) => rank.get(p) ?? 10 ** 9))
  gap++
  finish({ l: lemma, p: POS_MAP[pos], c: lv, a: [], d }, lemma, POS_MAP[pos], parts, r, {})
}

mkdirSync(OUT, { recursive: true })
const counts: Record<string, number> = {}
let verbs = 0
for (const level of LEVELS) {
  const fw = (e: Entry) => (['pron', 'det', 'prep', 'conj', 'particle', 'intj'].includes(e.p) ? 1 : 0)
  out[level].sort((a, b) => fw(a) - fw(b) || (a.r ?? 1e9) - (b.r ?? 1e9) || a.l.localeCompare(b.l))
  counts[level] = out[level].length
  verbs += out[level].filter((e) => e.p === 'verb').length
  writeFileSync(`${OUT}/lex-${level.toLowerCase()}.json`, JSON.stringify(out[level]))
}
const sentOut = sentences.map((s) => [s.id, s.en, s.az, sentLevel(words(s.en).length)])
writeFileSync(`${OUT}/sentences.json`, JSON.stringify(sentOut))
writeFileSync(`${OUT}/index.json`, JSON.stringify({ counts, sentences: sentOut.length, verbs, builtAt: new Date().toISOString().slice(0, 10) }))
console.log('lexicon', counts, 'verbs', verbs, 'multiword', multiword, 'gap', gap, 'sentences', sentOut.length)
void VOWEL
