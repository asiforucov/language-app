import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findForbiddenKeys } from './lib/scan';
import { unitPosition } from './lib/rules';
import { validateContent } from './validate';

type Rec = Record<string, unknown>;

const GOLDEN = join(process.cwd(), 'tests', 'fixtures', 'golden-content');

const created: string[] = [];
const UNIT = 'units/a1/u-a1-01.json';
const WORDS = 'words/a1/u-a1-01.json';
const CHUNKS = 'chunks/a1/u-a1-01.json';
const STORY = 'stories/a1/st-a1-01.json';

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'content-'));
  created.push(root);
  cpSync(GOLDEN, root, { recursive: true });
  return root;
}

function write(root: string, rel: string, data: unknown): void {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
}

function read(root: string, rel: string): unknown {
  return JSON.parse(readFileSync(join(root, rel), 'utf8')) as unknown;
}

function edit<T>(root: string, rel: string, change: (data: T) => T | void): void {
  const data = read(root, rel) as T;
  write(root, rel, change(data) ?? data);
}

function editUnit(root: string, change: (unit: Rec) => void): void {
  edit<Rec>(root, UNIT, (unit) => {
    change(unit);
  });
}

function editFirst(root: string, rel: string, change: (item: Rec) => void): void {
  edit<Rec[]>(root, rel, (items) => {
    change(items[0] as Rec);
  });
}

function exercises(unit: Rec): Rec[] {
  return unit['exercises'] as Rec[];
}

function codes(
  mutate: (root: string) => void,
  severity?: 'error' | 'warning',
  phase?: number,
): string[] {
  const root = makeRoot();
  mutate(root);
  return validateContent(root, phase === undefined ? {} : { phase })
    .issues.filter((entry) => severity === undefined || entry.severity === severity)
    .map((entry) => entry.code);
}

function strictLevels(root: string): void {
  edit<Rec[]>(root, 'levels.json', (levels) =>
    levels.map((level) => ({ ...level, unitIds: level['id'] === 'A1' ? ['u-a1-01'] : [] })),
  );
}

afterAll(() => {
  for (const root of created) rmSync(root, { recursive: true, force: true });
});

describe('golden content', () => {
  it('validates with no errors', () => {
    const { issues } = validateContent(GOLDEN);
    expect(issues.filter((entry) => entry.severity === 'error')).toEqual([]);
  });

  it('reports unit statistics', () => {
    const { result } = validateContent(GOLDEN);
    const stat = result.stats.find((entry) => entry.id === 'u-a1-01');
    expect(stat?.exercises).toBe(37);
    expect(Object.keys(stat?.types ?? {}).length).toBeGreaterThanOrEqual(8);
  });
});

describe('structure rules', () => {
  it('json.syntax: broken JSON', () => {
    expect(codes((root) => write(root, 'words/a1/broken.json', '{ nope'))).toContain('json.syntax');
  });

  it('schema: a missing required field', () => {
    expect(
      codes((root) =>
        editFirst(root, WORDS, (word) => {
          delete word['lemma'];
        }),
      ),
    ).toContain('schema');
  });

  it('schema: an unknown field on a strict object', () => {
    expect(
      codes((root) =>
        editFirst(root, WORDS, (word) => {
          word['surprise'] = 1;
        }),
      ),
    ).toContain('schema');
  });

  it('file.location: no level folder', () => {
    expect(codes((root) => write(root, 'units/u-a1-99.json', {}))).toContain('file.location');
  });

  it('file.unclassified: an unknown content file', () => {
    expect(codes((root) => write(root, 'mystery/x.json', {}), 'warning')).toContain('file.unclassified');
  });

  it('file.name-mismatch: unit stored under another name', () => {
    expect(
      codes((root) => renameSync(join(root, UNIT), join(root, 'units/a1/wrong-name.json'))),
    ).toContain('file.name-mismatch');
  });

  it('file.level-mismatch: words in the wrong level folder', () => {
    expect(
      codes((root) => {
        mkdirSync(join(root, 'words/a2'), { recursive: true });
        renameSync(join(root, WORDS), join(root, 'words/a2/u-a1-01.json'));
      }),
    ).toContain('file.level-mismatch');
  });

  it('id.duplicate: the same chunk id in two files', () => {
    expect(codes((root) => write(root, 'chunks/a1/duplicate.json', read(root, CHUNKS)))).toContain(
      'id.duplicate',
    );
  });

  it('id.convention: a story that belongs to another unit', () => {
    expect(
      codes((root) =>
        edit<Rec>(root, STORY, (story) => {
          story['unitId'] = 'u-a1-02';
        }),
      ),
    ).toContain('id.convention');
  });

  it('id.sequence: story paragraphs out of order', () => {
    expect(
      codes((root) =>
        edit<Rec>(root, STORY, (story) => {
          const pages = story['pages'] as { paragraphs: Rec[] }[];
          (pages[0]?.paragraphs[0] as Rec)['id'] = 'st-a1-01-p9';
        }),
      ),
    ).toContain('id.sequence');
  });

  it('levels.missing and unit.not-in-level', () => {
    const missing = codes((root) =>
      edit<Rec[]>(root, 'levels.json', (levels) => levels.filter((level) => level['id'] !== 'C1')),
    );
    expect(missing).toContain('levels.missing');
    const unlisted = codes((root) =>
      edit<Rec[]>(root, 'levels.json', (levels) => {
        const a1 = levels.find((level) => level['id'] === 'A1') as Rec;
        a1['unitIds'] = (a1['unitIds'] as string[]).filter((id) => id !== 'u-a1-01');
      }),
    );
    expect(unlisted).toContain('unit.not-in-level');
  });
});

describe('reference rules', () => {
  it('ref.broken: a unit chunk that does not exist', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          (unit['chunkIds'] as string[]).push('ch-does-not-exist');
        }),
      ),
    ).toContain('ref.broken');
  });

  it('ref.broken: a lesson step that points to a missing exercise', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          const lessons = unit['lessons'] as { steps: Rec[] }[];
          lessons[0]?.steps.push({ type: 'exercise', exerciseId: 'ex-a1-01-999' });
        }),
      ),
    ).toContain('ref.broken');
  });

  it('ref.broken: an exercise target that does not exist', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          (exercises(unit)[0] as Rec)['targets'] = ['w-ghost#1'];
        }),
      ),
    ).toContain('ref.broken');
  });

  it('ref.broken: a story page that does not exist', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          const lessons = unit['lessons'] as { steps: Rec[] }[];
          lessons[0]?.steps.push({ type: 'story-page', storyId: 'st-a1-01', page: 9 });
        }),
      ),
    ).toContain('ref.broken');
  });

  it('ref.broken: media that is not in the resource library', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          unit['mediaIds'] = ['r-nowhere'];
        }),
      ),
    ).toContain('ref.broken');
  });

  it('word.double-intro and chunk.double-intro: the same items in two units', () => {
    const root = makeRoot();
    const text = readFileSync(join(root, UNIT), 'utf8').replaceAll('a1-01', 'a1-02');
    write(root, 'units/a1/u-a1-02.json', text);
    const found = validateContent(root).issues.map((entry) => entry.code);
    expect(found).toContain('word.double-intro');
    expect(found).toContain('chunk.double-intro');
  });

  it('word.introduced-unlisted: a word claims a unit that does not list it', () => {
    expect(
      codes((root) =>
        editFirst(root, 'words/a0/examples.json', (word) => {
          word['introducedIn'] = 'u-a1-01';
        }),
      ),
    ).toContain('word.introduced-unlisted');
  });

  it('word.introduced-mismatch: a listed word without introducedIn', () => {
    expect(
      codes((root) =>
        editFirst(root, WORDS, (word) => {
          delete word['introducedIn'];
        }),
      ),
    ).toContain('word.introduced-mismatch');
  });

  it('chunk.introduced-mismatch: a listed chunk without introducedIn', () => {
    expect(
      codes((root) =>
        editFirst(root, CHUNKS, (chunk) => {
          delete chunk['introducedIn'];
        }),
      ),
    ).toContain('chunk.introduced-mismatch');
  });

  it('grammar.taught-mismatch: grammar that is not taught by the listing unit', () => {
    expect(
      codes((root) =>
        edit<Rec>(root, 'grammar/a1/g-a1-be-present.json', (grammar) => {
          grammar['taughtIn'] = [];
        }),
      ),
    ).toContain('grammar.taught-mismatch');
  });

  it('exercise.target-before-intro: a target introduced in a later unit', () => {
    expect(
      codes((root) =>
        edit<Rec[]>(root, WORDS, (words) => {
          const student = words.find((word) => word['id'] === 'w-student') as Rec;
          student['introducedIn'] = 'u-a1-02';
        }),
      ),
    ).toContain('exercise.target-before-intro');
  });

  it('exercise.target-before-intro: an A0 unit may not use an unplaced item', () => {
    const root = makeRoot();
    const text = readFileSync(join(root, UNIT), 'utf8')
      .replaceAll('a1-01', 'a0-01')
      .replaceAll('"A1"', '"A0"')
      .replaceAll('w-developer#1', 'w-door#1');
    write(root, 'units/a0/u-a0-01.json', text);
    const found = validateContent(root).issues.map((entry) => entry.code);
    expect(found).toContain('exercise.target-before-intro');
  });
});

describe('unit rules', () => {
  it('unit.exercise-count and unit.type-variety', () => {
    const found = codes((root) =>
      editUnit(root, (unit) => {
        unit['exercises'] = exercises(unit).filter((exercise) => exercise['type'] === 'cloze-choice');
      }),
    );
    expect(found).toContain('unit.exercise-count');
    expect(found).toContain('unit.type-variety');
  });

  it('lesson.consecutive-type: four of the same type in a row', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          const lessons = unit['lessons'] as { steps: Rec[] }[];
          (lessons[1] as { steps: Rec[] }).steps = ['007', '008', '009', '032'].map((n) => ({
            type: 'exercise',
            exerciseId: `ex-a1-01-${n}`,
          }));
        }),
      ),
    ).toContain('lesson.consecutive-type');
  });

  it('exercise.type-gated: a type that arrives in a later phase', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          exercises(unit)[0] = {
            id: 'ex-a1-01-001',
            type: 'dictation',
            cefr: 'A1',
            skill: 'listening',
            strand: 'input',
            targets: ['w-colleague#1'],
            difficulty: 2,
            explainAz: 'Dinlə və yaz.',
            text: 'colleague',
          };
        }),
        undefined,
        4,
      ),
    ).toContain('exercise.type-gated');
  });

  it('exercise.level: an exercise above the unit level', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          (exercises(unit)[0] as Rec)['cefr'] = 'B1';
        }),
      ),
    ).toContain('exercise.level');
  });

  it('unit.task-type: a writing task that is not free-write', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          unit['writingTaskIds'] = ['ex-a1-01-001'];
        }),
      ),
    ).toContain('unit.task-type');
  });

  it('schema: a unit without a boss lesson at the end', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          (unit['lessons'] as Rec[])[8]!['kind'] = 'use';
        }),
      ),
    ).toContain('schema');
  });
});

describe('content quality rules', () => {
  it('mnemonic.score: a weak mnemonic is rejected', () => {
    expect(
      codes((root) =>
        editFirst(root, 'words/a0/examples.json', (word) => {
          (word['mnemonic'] as Rec)['score'] = 5;
        }),
      ),
    ).toContain('mnemonic.score');
  });

  it('sentence.too-long: an A1 sentence over the hard limit', () => {
    expect(
      codes((root) =>
        edit<Rec>(root, STORY, (story) => {
          const pages = story['pages'] as { paragraphs: Rec[] }[];
          (pages[0]?.paragraphs[0] as Rec)['en'] =
            'Kamran is a developer from Baku and he works with a very nice team in a big office near the sea every day';
        }),
      ),
    ).toContain('sentence.too-long');
  });

  it('coverage.story: an error once every earlier unit exists', () => {
    const strict = codes(strictLevels, 'error');
    expect(strict).toContain('coverage.story');
    expect(strict).toContain('coverage.dialogue');
  });

  it('coverage.story: only a warning while earlier units are missing', () => {
    expect(codes(() => undefined, 'warning')).toContain('coverage.story');
    expect(codes(() => undefined, 'error')).not.toContain('coverage.story');
  });

  it('coverage reaches 95 percent when the unknown words are taught', () => {
    const found = codes((root) => {
      strictLevels(root);
      write(root, 'function-words.json', {
        groups: [
          {
            unitId: 'u-a0-01',
            words: [
              'he', 'a', 'not', 'very', 'no', 'problem', 'hello', 'what', 'your', 'it', 'in', 'oh',
              'ok', 'she', 'yes', 'club', 'twenty-four', 'is', 'am', 'are', 'i', 'you', 'my', 'good',
              'from', 'this', 'where', 'and', 'too', 'thanks', 'fine', 'how', 'to', 'the', 'we',
              'they', 'with', 'for', 'english', 'manager', 'thank', 'now', 'but', 'one', 'day',
            ],
          },
        ],
      });
    }, 'error');
    expect(found).not.toContain('coverage.story');
  });

  it('az.turkish, az.cyrillic and text.dash in Azerbaijani text', () => {
    const withText = (text: string) =>
      codes((root) =>
        editUnit(root, (unit) => {
          (exercises(unit)[0] as Rec)['explainAz'] = text;
        }),
      );
    expect(withText('Çok güzel cevap.')).toContain('az.turkish');
    expect(withText('Привет, dünya.')).toContain('az.cyrillic');
    expect(withText(`Bir ${String.fromCharCode(0x2014)} iki.`)).toContain('text.dash');
  });

  it('translation.identical: copy-pasted English as the translation', () => {
    expect(
      codes((root) => {
        edit<Rec>(root, STORY, (story) => {
          const pages = story['pages'] as { paragraphs: Rec[] }[];
          const paragraph = pages[0]?.paragraphs[0] as Rec;
          paragraph['az'] = paragraph['en'];
        });
      }, 'warning'),
    ).toContain('translation.identical');
  });

  it('content.forbidden-field: lyrics, script or transcript fields are rejected anywhere', () => {
    expect(
      codes((root) =>
        editFirst(root, 'resources/starter.json', (resource) => {
          resource['lyrics'] = 'la la la';
        }),
      ),
    ).toContain('content.forbidden-field');
    expect(
      codes((root) =>
        editFirst(root, WORDS, (word) => {
          word['transcript'] = 'x';
        }),
      ),
    ).toContain('content.forbidden-field');
  });

  it('resource.song-long-string: long quoted text in a song entry', () => {
    expect(
      codes((root) =>
        write(root, 'resources/songs.json', [
          {
            id: 'r-song-test',
            type: 'song',
            title: 'Some song',
            creator: 'Some artist',
            searchUrl: 'https://www.youtube.com/results?search_query=some+song',
            levels: ['A2'],
            themes: ['music'],
            accent: 'us',
            descriptionAz: 'Salam dünya. '.repeat(40),
            howToUseAz: {},
          },
        ]),
      ),
    ).toContain('resource.song-long-string');
  });

  it('schema: a resource without any url', () => {
    expect(
      codes((root) =>
        editFirst(root, 'resources/starter.json', (resource) => {
          delete resource['searchUrl'];
        }),
      ),
    ).toContain('schema');
  });

  it('schema: build-sentence accepted answers must use the available tiles', () => {
    expect(
      codes((root) =>
        editUnit(root, (unit) => {
          const exercise = exercises(unit).find((item) => item['type'] === 'build-sentence') as Rec;
          exercise['accepted'] = [['I', 'am', 'from', 'Paris']];
        }),
      ),
    ).toContain('schema');
  });
});

describe('placement bank rules', () => {
  function item(overrides: Rec = {}, exercise: Rec = {}): Rec {
    return {
      id: 'pl-a0-001',
      level: 'A0',
      section: 'vocab',
      exercise: {
        id: 'pl-a0-001',
        cefr: 'A0',
        skill: 'vocabulary',
        strand: 'language',
        targets: ['w-house#1'],
        difficulty: 1,
        explainAz: 'house sözü «ev» deməkdir.',
        type: 'true-false',
        statement: 'house',
        answer: true,
        refId: 'w-house',
        ...exercise,
      },
      ...overrides,
    };
  }

  function withItems(items: Rec[]): (root: string) => void {
    return (root) => {
      write(root, 'placement/a0.json', items);
    };
  }

  it('accepts a well formed item', () => {
    expect(codes(withItems([item()]), 'error')).toEqual([]);
  });

  it('placement.shape: a section that uses the wrong exercise type', () => {
    expect(codes(withItems([item({ section: 'grammar' })]), 'error')).toContain('placement.shape');
  });

  it('placement.answer: a real word must be true and a made-up word false', () => {
    expect(codes(withItems([item({}, { answer: false })]), 'error')).toContain('placement.answer');
    expect(
      codes(withItems([item({ section: 'pseudo' }, { answer: true })]), 'error'),
    ).toContain('placement.answer');
  });

  it('placement.id and placement.level: the exercise must match the item', () => {
    expect(codes(withItems([item({}, { id: 'pl-a0-002' })]), 'error')).toContain('placement.id');
    expect(codes(withItems([item({}, { cefr: 'A1' })]), 'error')).toContain('placement.level');
  });

  it('placement.coverage: a thin bank only warns', () => {
    const found = codes(withItems([item()]), 'warning');
    expect(found).toContain('placement.coverage');
  });

  it('id.duplicate: two items with the same id', () => {
    expect(codes(withItems([item(), item()]), 'error')).toContain('id.duplicate');
  });
});

describe('achievements, quests and checkpoints', () => {
  const achievement = (patch: Rec = {}): Rec => ({
    id: 'ach-first-lesson',
    group: 'journey',
    titleAz: 'İlk addım',
    descriptionAz: 'İlk dərsini bitirdin.',
    icon: 'footprints',
    rule: { kind: 'lessons', count: 1 },
    ...patch,
  });
  const quest = (patch: Rec = {}): Rec => ({
    id: 'q-daily-lesson',
    cadence: 'daily',
    titleAz: 'Bir dərs bitir',
    rule: { kind: 'lessons', count: 1 },
    xp: 20,
    ...patch,
  });
  const withFile = (rel: string, data: unknown) => (root: string) => {
    write(root, rel, data);
  };

  it('accepts a well formed achievement and quest', () => {
    expect(codes(withFile('achievements.json', [achievement()]), 'error')).toEqual([]);
    expect(codes(withFile('quests.json', [quest()]), 'error')).toEqual([]);
  });

  it('achievement.rule, achievement.group and achievement.icon: bad data is an error', () => {
    expect(
      codes(withFile('achievements.json', [achievement({ rule: { kind: 'dance' } })]), 'error'),
    ).toContain('achievement.rule');
    expect(
      codes(withFile('achievements.json', [achievement({ group: 'misc' })]), 'error'),
    ).toContain('achievement.group');
    expect(
      codes(withFile('achievements.json', [achievement({ icon: 'rocket' })]), 'error'),
    ).toContain('achievement.icon');
  });

  it('id.duplicate and achievement.title: repeats are flagged', () => {
    expect(
      codes(withFile('achievements.json', [achievement(), achievement()]), 'error'),
    ).toContain('id.duplicate');
    expect(
      codes(withFile('achievements.json', [achievement(), achievement({ id: 'ach-other' })]), 'warning'),
    ).toContain('achievement.title');
  });

  it('achievement.count: a short list only warns', () => {
    expect(codes(withFile('achievements.json', [achievement()]), 'warning')).toContain(
      'achievement.count',
    );
  });

  it('quest.rule and quest.untracked: unknown and unrecorded rules are errors', () => {
    expect(codes(withFile('quests.json', [quest({ rule: { kind: 'dance' } })]), 'error')).toContain(
      'quest.rule',
    );
    expect(
      codes(withFile('quests.json', [quest({ rule: { kind: 'fixit', count: 1 } })]), 'error'),
    ).toContain('quest.untracked');
  });

  it('quest.count and quest.achievable: a thin pool only warns', () => {
    const found = codes(withFile('quests.json', [quest()]), 'warning');
    expect(found).toContain('quest.count');
    expect(found).toContain('quest.achievable');
  });

  const checkpoint = (patch: Rec = {}): Rec => ({
    level: 'A1',
    sections: [
      {
        id: 'vocab',
        titleAz: 'Söz ehtiyatı',
        exerciseIds: ['ex-a1-01-001', 'ex-a1-01-002', 'ex-a1-01-003'],
        minutes: 10,
      },
    ],
    writingTask: 'ex-a1-01-034',
    speakingTasks: ['ex-a1-01-029', 'ex-a1-01-033'],
    passRule: { overall: 0.7, perSection: 0.6 },
    ...patch,
  });

  it('accepts a checkpoint built from exercises of its own level', () => {
    expect(codes(withFile('checkpoints/a1.json', checkpoint()), 'error')).toEqual([]);
  });

  it('checkpoint.ref, checkpoint.duplicate and checkpoint.level: bad references are errors', () => {
    expect(
      codes(withFile('checkpoints/a1.json', checkpoint({ writingTask: 'ex-a1-99-001' })), 'error'),
    ).toContain('checkpoint.ref');
    expect(
      codes(
        withFile('checkpoints/a1.json', checkpoint({ speakingTasks: ['ex-a1-01-001'] })),
        'error',
      ),
    ).toContain('checkpoint.duplicate');
    expect(
      codes(withFile('checkpoints/a1.json', checkpoint({ level: 'A2' })), 'error'),
    ).toContain('checkpoint.level');
  });

  it('checkpoint.small: a section with fewer than three exercises only warns', () => {
    const small = checkpoint({
      sections: [
        { id: 'vocab', titleAz: 'Söz ehtiyatı', exerciseIds: ['ex-a1-01-001'], minutes: 5 },
      ],
    });
    expect(codes(withFile('checkpoints/a1.json', small), 'warning')).toContain('checkpoint.small');
  });
});

describe('toolkits', () => {
  const phrase = (section: string, index: number, patch: Rec = {}): Rec => ({
    id: `${section}-${String(index).padStart(2, '0')}`,
    en: 'Can we start now?',
    az: 'İndi başlaya bilərik?',
    level: 'A2',
    ...patch,
  });
  const section = (toolkit: string, name: string, patch: Rec = {}): Rec => {
    const id = `${toolkit}-${name}`;
    return {
      id,
      titleAz: `Bölmə ${name}`,
      titleEn: `Section ${name}`,
      descriptionAz: 'Qısa təsvir.',
      phrases: Array.from({ length: 6 }, (_, index) => phrase(id, index + 1)),
      ...patch,
    };
  };
  const toolkit = (patch: Rec = {}, sections?: Rec[]): Rec => ({
    id: 'tk-business',
    theme: 'business',
    titleAz: 'Biznes',
    titleEn: 'Business',
    descriptionAz: 'İş ingiliscəsi.',
    sections:
      sections ??
      ['intro', 'meetings', 'email', 'calls', 'talks', 'deals'].map((name) =>
        section('tk-business', name),
      ),
    ...patch,
  });
  const withToolkit = (data: unknown) => (root: string) => {
    write(root, 'toolkits/business.json', data);
  };

  it('accepts a well formed toolkit', () => {
    expect(codes(withToolkit(toolkit()), 'error')).toEqual([]);
  });

  it('toolkit.id: a section or phrase id must start with its parent id', () => {
    const wrongSection = toolkit({}, [
      section('tk-business', 'intro', { id: 'tk-other-intro' }),
      ...['meetings', 'email', 'calls', 'talks', 'deals'].map((name) => section('tk-business', name)),
    ]);
    expect(codes(withToolkit(wrongSection), 'error')).toContain('toolkit.id');
    const wrongPhrase = toolkit({}, [
      section('tk-business', 'intro', {
        phrases: Array.from({ length: 6 }, (_, index) => phrase('tk-elsewhere', index + 1)),
      }),
      ...['meetings', 'email', 'calls', 'talks', 'deals'].map((name) => section('tk-business', name)),
    ]);
    expect(codes(withToolkit(wrongPhrase), 'error')).toContain('toolkit.id');
  });

  it('id.duplicate: two phrases with the same id', () => {
    const doubled = toolkit({}, [
      section('tk-business', 'intro', {
        phrases: Array.from({ length: 6 }, () => phrase('tk-business-intro', 1)),
      }),
      ...['meetings', 'email', 'calls', 'talks', 'deals'].map((name) => section('tk-business', name)),
    ]);
    expect(codes(withToolkit(doubled), 'error')).toContain('id.duplicate');
  });

  it('ref.missing: a related unit must exist', () => {
    const linked = toolkit({}, [
      section('tk-business', 'intro', { unitIds: ['u-a2-14'] }),
      ...['meetings', 'email', 'calls', 'talks', 'deals'].map((name) => section('tk-business', name)),
    ]);
    expect(codes(withToolkit(linked), 'error').length).toBeGreaterThan(0);
  });

  it('toolkit.long: a very long section only warns', () => {
    const long = toolkit({}, [
      section('tk-business', 'intro', {
        phrases: Array.from({ length: 17 }, (_, index) => phrase('tk-business-intro', index + 1)),
      }),
      ...['meetings', 'email', 'calls', 'talks', 'deals'].map((name) => section('tk-business', name)),
    ]);
    expect(codes(withToolkit(long), 'warning')).toContain('toolkit.long');
  });

  it('text.dash and sentence.too-long: Azerbaijani dashes and runaway English are errors', () => {
    const dashed = toolkit({}, [
      section('tk-business', 'intro', {
        phrases: [
          phrase('tk-business-intro', 1, { az: 'Salam \u2014 necəsən?' }),
          ...Array.from({ length: 5 }, (_, index) => phrase('tk-business-intro', index + 2)),
        ],
      }),
      ...['meetings', 'email', 'calls', 'talks', 'deals'].map((name) => section('tk-business', name)),
    ]);
    expect(codes(withToolkit(dashed), 'error')).toContain('text.dash');
    const wordy = toolkit({}, [
      section('tk-business', 'intro', {
        phrases: [
          phrase('tk-business-intro', 1, { en: Array.from({ length: 40 }, () => 'word').join(' ') }),
          ...Array.from({ length: 5 }, (_, index) => phrase('tk-business-intro', index + 2)),
        ],
      }),
      ...['meetings', 'email', 'calls', 'talks', 'deals'].map((name) => section('tk-business', name)),
    ]);
    expect(codes(withToolkit(wordy), 'error')).toContain('sentence.too-long');
  });
});

describe('irregular verbs, phrasal verbs and facts', () => {
  const verb = (patch: Rec = {}): Rec => ({
    id: 'iv-sing',
    base: 'sing',
    past: 'sang',
    participle: 'sung',
    meaningAz: 'oxumaq',
    pattern: 'i-a-u',
    level: 'A2',
    example: { en: 'She sang at the party.', az: 'O, məclisdə oxudu.' },
    ...patch,
  });
  const sibling = (): Rec =>
    verb({ id: 'iv-ring', base: 'ring', past: 'rang', participle: 'rung', example: { en: 'The phone rang.', az: 'Telefon zəng çaldı.' } });
  const phrasal = (patch: Rec = {}): Rec => ({
    id: 'pv-give-up',
    verb: 'give',
    particle: 'up',
    text: 'give up',
    separable: false,
    meaningAz: 'əl çəkmək',
    topic: 'daily',
    level: 'A2',
    example: { en: 'Do not give up.', az: 'Əl çəkmə.' },
    ...patch,
  });
  const fact = (patch: Rec = {}): Rec => ({
    id: 'fact-colour',
    kind: 'usuk',
    titleAz: 'Rəng',
    textAz: 'Britaniyada rəng «colour» yazılır, Amerikada «color».',
    en: 'colour or color',
    level: 'A2',
    ...patch,
  });
  const put = (rel: string, data: unknown) => (root: string) => {
    write(root, rel, data);
  };

  it('accepts well formed lists', () => {
    expect(codes(put('irregular-verbs.json', [verb(), sibling()]), 'error')).toEqual([]);
    expect(codes(put('phrasal-verbs.json', [phrasal()]), 'error')).toEqual([]);
    expect(codes(put('facts.json', [fact()]), 'error')).toEqual([]);
  });

  it('verb.duplicate and id.duplicate: a verb listed twice', () => {
    const found = codes(put('irregular-verbs.json', [verb(), verb()]), 'error');
    expect(found).toContain('verb.duplicate');
    expect(found).toContain('id.duplicate');
  });

  it('verb.example and verb.pattern: an example without the verb and a lonely pattern only warn', () => {
    const found = codes(
      put('irregular-verbs.json', [verb({ example: { en: 'She was happy.', az: 'O, xoşbəxt idi.' } })]),
      'warning',
    );
    expect(found).toContain('verb.example');
    expect(found).toContain('verb.pattern');
  });

  it('phrasal.text: the text must be the verb and the particle', () => {
    expect(codes(put('phrasal-verbs.json', [phrasal({ text: 'give in' })]), 'error')).toContain(
      'phrasal.text',
    );
  });

  it('phrasal.example: an example without the verb only warns', () => {
    expect(
      codes(
        put('phrasal-verbs.json', [phrasal({ example: { en: 'Never stop trying.', az: 'Çalışmaqdan dayanma.' } })]),
        'warning',
      ),
    ).toContain('phrasal.example');
  });

  it('text.dash: a dash in a fact is an error', () => {
    expect(codes(put('facts.json', [fact({ textAz: 'Rəng \u2014 colour.' })]), 'error')).toContain(
      'text.dash',
    );
  });
});

describe('helpers', () => {
  it('orders units across levels', () => {
    expect(unitPosition('u-a0-08')).toBeLessThan(unitPosition('u-a1-01'));
    expect(unitPosition('u-b2-03')).toBeGreaterThan(unitPosition('u-b1-32'));
    expect(unitPosition('nonsense')).toBe(Number.POSITIVE_INFINITY);
  });

  it('finds forbidden keys at any depth', () => {
    expect(findForbiddenKeys({ a: [{ lyrics: 1 }], b: { transcript: 2, ok: 3 } })).toEqual([
      'a.0.lyrics',
      'b.transcript',
    ]);
    expect(findForbiddenKeys('text')).toEqual([]);
  });
});
