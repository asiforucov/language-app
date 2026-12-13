import { SENTENCE_LIMITS } from './content-rules';
import { splitSentences, wordCount } from './coverage';
import type { ErrorTag } from './error-tags';
import { rawTokens, tokens } from './normalise';
import type { CefrLevel } from './taxonomy';

export interface PatternDef {
  id: string;
  tag: ErrorTag;
  regex: RegExp;
  messageAz: string;
  hintAz: string;
  allowAfter?: RegExp;
  allowBefore?: RegExp;
}

export interface Finding {
  id: string;
  tag: ErrorTag;
  start: number;
  end: number;
  match: string;
  messageAz: string;
  hintAz: string;
}

const DAYS = 'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday';
const COUNTED = 'two|three|four|five|six|seven|eight|nine|ten|twenty|many|several|few|\\d+';
const SINGULAR_NOUNS =
  'book|car|friend|day|year|week|month|hour|minute|student|teacher|phone|computer|city|country|brother|sister|colleague|problem|question|idea|house|laptop|word|song|film|game|meeting|email';
const EMBEDDED =
  /\b(know|knows|ask|asked|tell|told|wonder|understand|see|show|remember|sure|explain|learn|forget)\s+(\w+\s+)?$/i;

export const PATTERNS: readonly PatternDef[] = [
  {
    id: 'more-er',
    tag: 'comparative',
    regex:
      /\bmore (better|bigger|faster|smaller|easier|cheaper|worse|taller|older|younger|longer|shorter|larger|nicer|harder)\b/gi,
    messageAz: '«more» və «-er» birlikdə işlənmir.',
    hintAz: 'Yalnız bir forma seç: better, bigger, faster.',
  },
  {
    id: 'am-agree',
    tag: 'be-missing',
    regex: /\bI am agree\b/gi,
    messageAz: '«agree» feildir, onunla «am» işlənmir.',
    hintAz: 'I agree.',
  },
  {
    id: 'uncountable-plural',
    tag: 'countability',
    regex:
      /\b(informations|advices|furnitures|equipments|knowledges|researches|homeworks|feedbacks|luggages|traffics)\b/gi,
    messageAz: 'Bu söz sayıla bilməyən addır, cəmi yoxdur.',
    hintAz: 'information, advice, furniture, equipment: sonuna -s artırma.',
  },
  {
    id: 'very-like',
    tag: 'intensifier',
    regex: /\bI very (like|love|want|need|enjoy|hate|miss)\b/gi,
    messageAz: '«very» feilin qarşısında işlənmir.',
    hintAz: 'I really like it / I like it very much.',
  },
  {
    id: 'be-agreement-he',
    tag: 'agreement',
    regex: /\b(he|she|it) (are|am)\b/gi,
    messageAz: 'he, she, it ilə «is» işlənir.',
    hintAz: 'She is, he is, it is.',
  },
  {
    id: 'be-agreement-i',
    tag: 'agreement',
    regex: /\bI (is|are)\b/gi,
    messageAz: 'I ilə «am» işlənir.',
    hintAz: 'I am.',
  },
  {
    id: 'be-agreement-plural',
    tag: 'agreement',
    regex: /\b(you|we|they) (is|am)\b/gi,
    messageAz: 'you, we, they ilə «are» işlənir.',
    hintAz: 'You are, we are, they are.',
  },
  {
    id: 'third-person-s',
    tag: 'third-person-s',
    regex:
      /\b(he|she|it) (work|live|like|go|have|do|play|speak|study|want|need|know|think|love|eat|drink|watch|make|take|come|get|see|use|help|call|start|run|walk|cook|teach|learn|travel|open|close|write)\b(?!s)/gi,
    messageAz: 'he, she, it ilə feilin sonuna -s artırılır.',
    hintAz: 'She works, he lives, it has.',
  },
  {
    id: 'be-missing',
    tag: 'be-missing',
    regex:
      /\b(I|you|we|they) (student|teacher|developer|manager|engineer|doctor|happy|tired|ready|fine|busy|late|hungry)\b/gi,
    messageAz: '«am / is / are» yoxdur.',
    hintAz: 'I am a student, you are ready.',
  },
  {
    id: 'be-missing-third',
    tag: 'be-missing',
    regex:
      /\b(he|she|it) (is not )?(a student|a teacher|a developer|happy|tired|ready|busy|late|hungry|very)\b/gi,
    messageAz: '«is» yoxdur.',
    hintAz: 'She is a teacher.',
  },
  {
    id: 'plural-after-number',
    tag: 'plural',
    regex: new RegExp(`\\b(${COUNTED}) (${SINGULAR_NOUNS})\\b(?!s)`, 'gi'),
    messageAz: 'Saydan sonra isim cəm olur: three books.',
    hintAz: 'Azərbaycanca «üç kitab», ingiliscə «three books».',
  },
  {
    id: 'have-years',
    tag: 'have-there',
    regex: /\bI have (\d+|[a-z]+(?:-[a-z]+)?) years? old\b/gi,
    messageAz: 'Yaşı «have» ilə yox, «am» ilə de.',
    hintAz: 'I am 24 years old.',
  },
  {
    id: 'day-preposition',
    tag: 'preposition',
    regex: new RegExp(`\\b(in|at) (${DAYS})s?\\b`, 'gi'),
    messageAz: 'Həftə günü ilə «on» işlənir.',
    hintAz: 'on Monday.',
  },
  {
    id: 'go-to-home',
    tag: 'preposition',
    regex: /\bgo(es|ing|ne)? to home\b/gi,
    messageAz: '«home» ilə «to» işlənmir.',
    hintAz: 'go home.',
  },
  {
    id: 'make-homework',
    tag: 'collocation',
    regex: /\bmake (my |the |a |some )?(homework|sport|exercises?)\b/gi,
    messageAz: 'Burada «make» yox, «do» işlənir.',
    hintAz: 'do homework, do sport.',
  },
  {
    id: 'make-photo',
    tag: 'collocation',
    regex: /\bmake (a |the )?(photos?|showers?)\b/gi,
    messageAz: 'Burada «make» yox, «take» işlənir.',
    hintAz: 'take a photo, take a shower.',
  },
  {
    id: 'do-mistake',
    tag: 'collocation',
    regex: /\bdo (a |the |some )?(mistakes?|decisions?)\b/gi,
    messageAz: 'Burada «do» yox, «make» işlənir.',
    hintAz: 'make a mistake, make a decision.',
  },
  {
    id: 'depend-of',
    tag: 'preposition',
    regex: /\bdepend(s|ed|ing)? of\b/gi,
    messageAz: '«depend» ilə «on» işlənir.',
    hintAz: 'It depends on you.',
  },
  {
    id: 'listen-without-to',
    tag: 'preposition',
    regex: /\blisten(s|ed|ing)? (the )?(music|radio|songs?|podcasts?)\b/gi,
    messageAz: '«listen» ilə «to» lazımdır.',
    hintAz: 'listen to music.',
  },
  {
    id: 'discuss-about',
    tag: 'verb-pattern',
    regex: /\bdiscuss(es|ed|ing)? about\b/gi,
    messageAz: '«discuss» özü kifayətdir, «about» lazım deyil.',
    hintAz: 'We discussed the plan.',
  },
  {
    id: 'explain-me',
    tag: 'verb-pattern',
    regex: /\bexplain(s|ed|ing)? (me|him|her|us|them)\b/gi,
    messageAz: '«explain» ilə «to» işlənir.',
    hintAz: 'explain to me.',
  },
  {
    id: 'married-with',
    tag: 'preposition',
    regex: /\bmarried with\b/gi,
    messageAz: '«married» ilə «to» işlənir.',
    hintAz: 'married to Aysel.',
  },
  {
    id: 'good-in',
    tag: 'preposition',
    regex: /\b(good|bad|weak|strong|great) in (English|math|maths|sport|music|coding)\b/gi,
    messageAz: '«good» ilə «at» işlənir.',
    hintAz: 'good at English.',
  },
  {
    id: 'interested-on',
    tag: 'preposition',
    regex: /\binterested (on|about)\b/gi,
    messageAz: '«interested» ilə «in» işlənir.',
    hintAz: 'interested in music.',
  },
  {
    id: 'afraid-from',
    tag: 'preposition',
    regex: /\bafraid from\b/gi,
    messageAz: '«afraid» ilə «of» işlənir.',
    hintAz: 'afraid of dogs.',
  },
  {
    id: 'double-negative',
    tag: 'double-negative',
    regex: /(?:n't|\bnot|\bnever)\s+(?:\w+\s+){1,2}?(nothing|nobody|no one|nowhere)\b/gi,
    messageAz: 'Bir cümlədə yalnız bir inkar olur.',
    hintAz: "I don't know anything.",
  },
  {
    id: 'nobody-negative',
    tag: 'double-negative',
    regex: /\b(nobody|no one|nothing) (didn't|don't|doesn't|can't|won't|isn't)\b/gi,
    messageAz: 'Bir cümlədə yalnız bir inkar olur.',
    hintAz: 'Nobody came.',
  },
  {
    id: 'question-order',
    tag: 'question-form',
    regex:
      /\b(where|what|when|why|how|who) (you|he|she|it|we|they) (are|is|am|can|will|do|does|did|have)\b/gi,
    messageAz: 'Sualda köməkçi feil mübtədadan əvvəl gəlir.',
    hintAz: 'Where are you going?',
    allowBefore: EMBEDDED,
  },
  {
    id: 'no-do-support',
    tag: 'do-support',
    regex: /\b(I|you|we|they) (not|no) (like|want|know|have|speak|understand|work|go|need)\b/gi,
    messageAz: "İnkar üçün «don't» lazımdır.",
    hintAz: "I don't like jazz.",
  },
  {
    id: 'present-since',
    tag: 'for-since',
    regex: /\bI (live|work|study|know|stay)\b[^.!?]{0,25}\bsince\b/gi,
    messageAz: '«since» ilə Present Perfect işlənir.',
    hintAz: "I've lived here since 2020.",
  },
  {
    id: 'blunt-request',
    tag: 'politeness',
    regex: /\bgive me (the |a |your )?(file|report|document|email|number|answer)\b(?!,? please)/gi,
    messageAz: 'İşdə belə əmr tonu kobud səslənir.',
    hintAz: 'Could you send me the file, please?',
  },
  {
    id: 'if-will',
    tag: 'conditional',
    regex: /\bif (it|he|she|you|I|we|they) will\b/gi,
    messageAz: '«if»-dən sonra «will» işlənmir.',
    hintAz: 'If it rains, ...',
  },
  {
    id: 'article-have',
    tag: 'article',
    regex:
      /\bI (have|need|want|bought|buy|see) (car|phone|laptop|dog|cat|brother|sister|job|problem|question|idea|house)\b/gi,
    messageAz: 'Tək sayda addan əvvəl artikl lazımdır.',
    hintAz: 'I have a car.',
  },
  {
    id: 'article-job',
    tag: 'article',
    regex:
      /\bI am (student|teacher|developer|manager|engineer|doctor|designer|artist|musician)\b/gi,
    messageAz: 'Peşədən əvvəl a / an yazılır.',
    hintAz: 'I am a developer.',
  },
  {
    id: 'look-forward-to-verb',
    tag: 'verb-pattern',
    regex: /\blook(s|ed|ing)? forward to (see|meet|hear|work|get|talk)\b/gi,
    messageAz: '«look forward to» ilə feil -ing forması alır.',
    hintAz: 'I look forward to seeing you.',
  },
  {
    id: 'enjoy-to',
    tag: 'verb-pattern',
    regex: /\benjoy(s|ed)? to \w+/gi,
    messageAz: '«enjoy» ilə feil -ing forması alır.',
    hintAz: 'I enjoy playing guitar.',
  },
  {
    id: 'want-ing',
    tag: 'verb-pattern',
    regex: /\bwant(s|ed)? (going|playing|learning|working|eating|doing|being|watching)\b/gi,
    messageAz: '«want» ilə «to + feil» işlənir.',
    hintAz: 'I want to go.',
  },
];

export function findErrors(text: string, patterns: readonly PatternDef[] = PATTERNS): Finding[] {
  const found: Finding[] = [];
  for (const pattern of patterns) {
    const regex = new RegExp(
      pattern.regex.source,
      pattern.regex.flags.includes('g') ? pattern.regex.flags : `${pattern.regex.flags}g`,
    );
    for (const match of text.matchAll(regex)) {
      const start = match.index;
      const end = start + match[0].length;
      if (
        pattern.allowBefore &&
        pattern.allowBefore.test(text.slice(Math.max(0, start - 30), start))
      )
        continue;
      if (pattern.allowAfter && pattern.allowAfter.test(text.slice(end, end + 1))) continue;
      found.push({
        id: pattern.id,
        tag: pattern.tag,
        start,
        end,
        match: match[0],
        messageAz: pattern.messageAz,
        hintAz: pattern.hintAz,
      });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

export interface WritingSpec {
  minWords: number;
  maxWords: number;
  requiredChunks: readonly string[];
  level: CefrLevel;
}

export type WritingCheckId =
  | 'length'
  | 'chunks'
  | 'capital-i'
  | 'sentence-start'
  | 'sentence-length'
  | 'repetition'
  | 'spelling-consistency'
  | 'errors';

export interface WritingCheck {
  id: WritingCheckId;
  ok: boolean;
  detail?: string;
}

export interface WritingReport {
  words: number;
  sentences: number;
  findings: Finding[];
  checks: WritingCheck[];
  passed: boolean;
}

const UK_US_PAIRS: readonly (readonly [string, string])[] = [
  ['colour', 'color'],
  ['favourite', 'favorite'],
  ['centre', 'center'],
  ['organise', 'organize'],
  ['realise', 'realize'],
  ['neighbour', 'neighbor'],
  ['travelling', 'traveling'],
  ['travelled', 'traveled'],
  ['grey', 'gray'],
  ['programme', 'program'],
  ['behaviour', 'behavior'],
  ['analyse', 'analyze'],
  ['theatre', 'theater'],
  ['honour', 'honor'],
];

export function spellingVariants(text: string): { us: string[]; uk: string[] } {
  const words = new Set(rawTokens(text));
  const us: string[] = [];
  const uk: string[] = [];
  for (const [british, american] of UK_US_PAIRS) {
    if (words.has(british)) uk.push(british);
    if (words.has(american)) us.push(american);
  }
  return { us, uk };
}

function containsChunk(textTokens: readonly string[], chunk: string): boolean {
  const wanted = tokens(chunk);
  if (wanted.length === 0) return true;
  for (let start = 0; start + wanted.length <= textTokens.length; start += 1) {
    if (wanted.every((word, offset) => textTokens[start + offset] === word)) return true;
  }
  return false;
}

const FUNCTION_WORDS = new Set([
  'this',
  'that',
  'with',
  'have',
  'from',
  'they',
  'were',
  'been',
  'their',
  'there',
  'would',
  'about',
  'which',
  'when',
  'your',
  'what',
  'will',
  'into',
]);

export function checkWriting(text: string, spec: WritingSpec): WritingReport {
  const words = wordCount(text);
  const sentences = splitSentences(text);
  const findings = findErrors(text);
  const checks: WritingCheck[] = [];

  checks.push({
    id: 'length',
    ok: words >= spec.minWords && words <= spec.maxWords,
    detail: `${words} / ${spec.minWords}-${spec.maxWords}`,
  });

  const textTokens = tokens(text);
  const missing = spec.requiredChunks.filter((chunk) => !containsChunk(textTokens, chunk));
  checks.push({
    id: 'chunks',
    ok: missing.length === 0,
    ...(missing.length > 0 ? { detail: missing.join(', ') } : {}),
  });

  const lowerI = /(^|[^A-Za-z'.])i(?=[^A-Za-z'.]|$)/.test(text);
  checks.push({ id: 'capital-i', ok: !lowerI });

  const badStart = sentences.filter((sentence) => /^[a-z]/.test(sentence));
  checks.push({
    id: 'sentence-start',
    ok: badStart.length === 0,
    ...(badStart.length > 0 ? { detail: badStart[0] } : {}),
  });

  const limit = SENTENCE_LIMITS[spec.level].hard;
  const long = sentences.filter((sentence) => wordCount(sentence) > limit);
  checks.push({
    id: 'sentence-length',
    ok: long.length === 0,
    ...(long.length > 0 ? { detail: String(limit) } : {}),
  });

  const counts = new Map<string, number>();
  for (const token of rawTokens(text)) {
    if (token.length >= 4 && !FUNCTION_WORDS.has(token))
      counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  const repeated = [...counts.entries()].filter(
    ([, count]) => count >= 4 && count / Math.max(words, 1) >= 0.15,
  );
  checks.push({
    id: 'repetition',
    ok: repeated.length === 0,
    ...(repeated[0] ? { detail: repeated[0][0] } : {}),
  });

  const variants = spellingVariants(text);
  const mixed = variants.us.length > 0 && variants.uk.length > 0;
  checks.push({
    id: 'spelling-consistency',
    ok: !mixed,
    ...(mixed ? { detail: `${variants.us[0]} / ${variants.uk[0]}` } : {}),
  });

  checks.push({ id: 'errors', ok: findings.length === 0, detail: String(findings.length) });

  const required = checks.filter((check) => check.id === 'length' || check.id === 'chunks');
  return {
    words,
    sentences: sentences.length,
    findings,
    checks,
    passed: required.every((check) => check.ok),
  };
}
