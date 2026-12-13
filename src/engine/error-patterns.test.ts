import { describe, expect, it } from 'vitest';
import { checkWriting, findErrors, PATTERNS, spellingVariants } from './error-patterns';

interface Case {
  id: string;
  bad: string[];
  fine: string[];
}

const CASES: Case[] = [
  {
    id: 'more-er',
    bad: ['This is more better.', 'It is MORE FASTER'],
    fine: ['This is better.', 'This is more interesting.', 'We need more time.'],
  },
  {
    id: 'am-agree',
    bad: ['I am agree with you.'],
    fine: ['I agree with you.', 'I am sure I agree.'],
  },
  {
    id: 'uncountable-plural',
    bad: ['I need informations.', 'Many advices help.', 'Nice furnitures.'],
    fine: ['I need information.', 'Good advice.', 'We have furniture.'],
  },
  {
    id: 'very-like',
    bad: ['I very like jazz.', 'I very want a coffee'],
    fine: ['I really like jazz.', 'I like jazz very much.', 'It is very good.'],
  },
  {
    id: 'be-agreement-he',
    bad: ['She are a teacher.', 'He am late.'],
    fine: ['She is a teacher.', 'They are here.'],
  },
  {
    id: 'be-agreement-i',
    bad: ['I is happy.', 'I are tired.'],
    fine: ['I am happy.', 'Is it ready?'],
  },
  {
    id: 'be-agreement-plural',
    bad: ['We is ready.', 'They am late.'],
    fine: ['We are ready.', 'They are late.'],
  },
  {
    id: 'third-person-s',
    bad: ['She work here.', 'He live in Baku.', 'It have a screen.'],
    fine: [
      'She works here.',
      'He lives in Baku.',
      'It has a screen.',
      'He read the book yesterday.',
      'She can work here.',
    ],
  },
  {
    id: 'be-missing',
    bad: ['I student.', 'We ready now.', 'They happy.'],
    fine: ['I am a student.', 'We are ready now.'],
  },
  {
    id: 'be-missing-third',
    bad: ['She a teacher.', 'He very busy.', 'It happy.'],
    fine: ['She is a teacher.', 'He is very busy.'],
  },
  {
    id: 'plural-after-number',
    bad: ['I have three book.', 'two friend came', 'many student', '5 day'],
    fine: ['I have three books.', 'two friends came', 'many students', '5 days', 'a two-day trip'],
  },
  {
    id: 'have-years',
    bad: ['I have 24 years old.', 'I have twenty-four years old.'],
    fine: ['I am 24 years old.', 'I have 24 books.'],
  },
  {
    id: 'day-preposition',
    bad: ['See you in Monday.', 'at Friday', 'in Sundays'],
    fine: [
      'See you on Monday.',
      'in the morning',
      'at Friday night'.replace('at Friday night', 'on Friday night'),
    ],
  },
  {
    id: 'go-to-home',
    bad: ['I go to home.', 'She went to home'.replace('went', 'goes')],
    fine: ['I go home.', 'I go to school.', 'going to the home office'],
  },
  {
    id: 'make-homework',
    bad: ['I make my homework.', 'We make sport.'],
    fine: ['I do my homework.', 'We make plans.'],
  },
  {
    id: 'make-photo',
    bad: ['Let me make a photo.', 'I make a shower.'],
    fine: ['Let me take a photo.', 'I take a shower.'],
  },
  {
    id: 'do-mistake',
    bad: ['I do a mistake.', 'We do decisions'],
    fine: ['I made a mistake.', 'We make decisions.', 'We do our best.'],
  },
  {
    id: 'depend-of',
    bad: ['It depends of you.', 'depended of the weather'],
    fine: ['It depends on you.', 'depend on it'],
  },
  {
    id: 'listen-without-to',
    bad: ['I listen music.', 'She listens the radio.'],
    fine: ['I listen to music.', 'She listens to the radio.'],
  },
  {
    id: 'discuss-about',
    bad: ['We discuss about the plan.'],
    fine: ['We discuss the plan.', 'We talked about the plan.'],
  },
  {
    id: 'explain-me',
    bad: ['Please explain me the rule.', 'He explained us'],
    fine: ['Please explain the rule to me.', 'He explained it to us.'],
  },
  { id: 'married-with', bad: ['She is married with Tom.'], fine: ['She is married to Tom.'] },
  {
    id: 'good-in',
    bad: ['I am good in English.', 'weak in math'],
    fine: ['I am good at English.', 'Good in a crisis.'],
  },
  {
    id: 'interested-on',
    bad: ['I am interested on music.', 'interested about it'],
    fine: ['I am interested in music.'],
  },
  { id: 'afraid-from', bad: ['She is afraid from dogs.'], fine: ['She is afraid of dogs.'] },
  {
    id: 'double-negative',
    bad: ["I don't know nothing.", "He didn't see nobody.", 'She never says nothing.'],
    fine: ["I don't know anything.", 'Nobody knows.', "I don't know."],
  },
  {
    id: 'nobody-negative',
    bad: ["Nobody didn't come.", "Nothing doesn't work."],
    fine: ['Nobody came.', 'Nothing works.'],
  },
  {
    id: 'question-order',
    bad: ['Where you are going?', 'What he is doing?', 'Why you did that?'],
    fine: ['Where are you going?', 'I know where you are.', 'Tell me what he is doing.'],
  },
  {
    id: 'no-do-support',
    bad: ['I not like jazz.', 'They no speak English.'],
    fine: ["I don't like jazz.", 'They speak English.', 'Do you know?'],
  },
  {
    id: 'present-since',
    bad: ['I live here since 2020.', 'I work in Baku since May.'],
    fine: ["I've lived here since 2020.", 'I live here. It is nice since the park is close.'],
  },
  {
    id: 'blunt-request',
    bad: ['Give me the file.', 'give me your number'],
    fine: ['Could you give me the file, please?', 'Give me the file, please.', 'Give me a call.'],
  },
  {
    id: 'if-will',
    bad: ['If it will rain, I stay.', 'if you will come'],
    fine: ['If it rains, I stay.', 'Will you come?'],
  },
  {
    id: 'article-have',
    bad: ['I have car.', 'I need laptop.', 'I want job.'],
    fine: ['I have a car.', 'I have cars.', 'I need my laptop.'],
  },
  {
    id: 'article-job',
    bad: ['I am developer.', 'I am student.'],
    fine: ['I am a developer.', 'I am Kamran.'],
  },
  {
    id: 'look-forward-to-verb',
    bad: ['I look forward to see you.', 'looking forward to meet you'],
    fine: ['I look forward to seeing you.', 'I look forward to it.'],
  },
  {
    id: 'enjoy-to',
    bad: ['I enjoy to play guitar.', 'She enjoys to read.'],
    fine: ['I enjoy playing guitar.', 'I enjoy it.'],
  },
  {
    id: 'want-ing',
    bad: ['I want going home.', 'He wants playing.'],
    fine: ['I want to go home.', 'He likes playing.'],
  },
];

describe('writing error patterns', () => {
  it('has a test case for every pattern and nothing extra', () => {
    expect(CASES.map((entry) => entry.id).sort()).toEqual(
      PATTERNS.map((pattern) => pattern.id).sort(),
    );
  });

  for (const entry of CASES) {
    describe(entry.id, () => {
      for (const text of entry.bad) {
        it(`flags: ${text}`, () => {
          expect(findErrors(text).map((finding) => finding.id)).toContain(entry.id);
        });
      }
      for (const text of entry.fine) {
        it(`leaves alone: ${text}`, () => {
          expect(findErrors(text).map((finding) => finding.id)).not.toContain(entry.id);
        });
      }
    });
  }

  it('reports position, tag and Azerbaijani messages', () => {
    const [finding] = findErrors('I like jazz. This is more better.');
    expect(finding).toMatchObject({ id: 'more-er', tag: 'comparative', match: 'more better' });
    expect(finding?.start).toBe(21);
    expect(finding?.end).toBe(32);
    expect(finding?.messageAz.length).toBeGreaterThan(5);
    expect(finding?.hintAz.length).toBeGreaterThan(3);
  });

  it('sorts several findings by position', () => {
    const found = findErrors('I very like jazz. She work here. I have three book.');
    expect(found.map((finding) => finding.id)).toEqual([
      'very-like',
      'third-person-s',
      'plural-after-number',
    ]);
  });

  it('accepts custom pattern lists and patterns without the global flag', () => {
    const found = findErrors('foo bar', [
      { id: 'x', tag: 'other', regex: /bar/, messageAz: 'm', hintAz: 'h' },
    ]);
    expect(found).toHaveLength(1);
    expect(
      findErrors('foo bar', [
        { id: 'y', tag: 'other', regex: /bar/, messageAz: 'm', hintAz: 'h', allowAfter: /^$/ },
      ]),
    ).toHaveLength(0);
  });
});

describe('checkWriting', () => {
  const spec = { minWords: 8, maxWords: 40, requiredChunks: ["I'm from"], level: 'A1' } as const;
  const good =
    "Hi, I'm Kamran. I am from Baku, Azerbaijan. I am a developer. My team is very nice.";

  it('passes a clean text that has the required chunk and length', () => {
    const report = checkWriting(good, spec);
    expect(report.passed).toBe(true);
    expect(report.checks.every((check) => check.ok)).toBe(true);
    expect(report.words).toBe(17);
    expect(report.sentences).toBe(4);
  });

  it('fails when the required chunk is missing', () => {
    const report = checkWriting(
      "Hi, I'm Kamran. I live in Baku. I am a developer. My team is very nice.",
      spec,
    );
    expect(report.passed).toBe(false);
    expect(report.checks.find((check) => check.id === 'chunks')).toMatchObject({
      ok: false,
      detail: "I'm from",
    });
  });

  it('accepts the contracted or full form of a required chunk', () => {
    expect(
      checkWriting('I am from Baku and I like jazz very much.', spec).checks.find(
        (c) => c.id === 'chunks',
      )?.ok,
    ).toBe(true);
  });

  it('checks the word range', () => {
    const short = checkWriting("I'm from Baku.", spec);
    expect(short.checks.find((c) => c.id === 'length')).toMatchObject({
      ok: false,
      detail: '3 / 8-40',
    });
    const long = checkWriting(
      Array.from({ length: 50 }, () => 'word').join(' ') + ". I'm from here.",
      spec,
    );
    expect(long.checks.find((c) => c.id === 'length')?.ok).toBe(false);
  });

  it('flags a lowercase I but not abbreviations', () => {
    expect(
      checkWriting('i am here and i like it.', spec).checks.find((c) => c.id === 'capital-i')?.ok,
    ).toBe(false);
    expect(
      checkWriting('That is, i.e. fine. I am here.', spec).checks.find((c) => c.id === 'capital-i')
        ?.ok,
    ).toBe(true);
    expect(checkWriting("I'm here.", spec).checks.find((c) => c.id === 'capital-i')?.ok).toBe(true);
  });

  it('flags sentences that start in lowercase', () => {
    const report = checkWriting('I am here. then I left.', spec);
    expect(report.checks.find((c) => c.id === 'sentence-start')).toMatchObject({
      ok: false,
      detail: 'then I left.',
    });
  });

  it('flags sentences over the hard limit of the level', () => {
    const long =
      'I live in a big city near the sea and I work in a small office with many nice people every single day.';
    expect(checkWriting(long, spec).checks.find((c) => c.id === 'sentence-length')).toMatchObject({
      ok: false,
      detail: '13',
    });
    expect(
      checkWriting(long, { ...spec, level: 'B1' }).checks.find((c) => c.id === 'sentence-length')
        ?.ok,
    ).toBe(true);
  });

  it('warns about a repeated word', () => {
    const report = checkWriting(
      'Jazz is good. I like jazz. We play jazz. Jazz helps me. Jazz forever.',
      spec,
    );
    expect(report.checks.find((c) => c.id === 'repetition')).toMatchObject({
      ok: false,
      detail: 'jazz',
    });
    expect(checkWriting(good, spec).checks.find((c) => c.id === 'repetition')?.ok).toBe(true);
  });

  it('warns when US and UK spellings are mixed', () => {
    const report = checkWriting('My favourite color is blue.', spec);
    expect(report.checks.find((c) => c.id === 'spelling-consistency')).toMatchObject({
      ok: false,
      detail: 'color / favourite',
    });
    expect(
      checkWriting('My favourite colour is blue.', spec).checks.find(
        (c) => c.id === 'spelling-consistency',
      )?.ok,
    ).toBe(true);
    expect(spellingVariants('colour and color')).toEqual({ us: ['color'], uk: ['colour'] });
  });

  it('counts pattern findings without failing the required checks', () => {
    const report = checkWriting("I'm from Baku. I very like jazz and music every day now.", spec);
    expect(report.findings).toHaveLength(1);
    expect(report.checks.find((c) => c.id === 'errors')).toMatchObject({ ok: false, detail: '1' });
    expect(report.passed).toBe(true);
  });

  it('handles an empty text and an empty chunk list', () => {
    const report = checkWriting('', { ...spec, requiredChunks: [] });
    expect(report.words).toBe(0);
    expect(report.sentences).toBe(0);
    expect(report.passed).toBe(false);
    expect(
      checkWriting('Fine words here for the test.', { ...spec, minWords: 1, requiredChunks: [''] })
        .passed,
    ).toBe(true);
  });
});
