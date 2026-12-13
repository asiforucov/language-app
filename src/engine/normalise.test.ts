import { describe, expect, it } from 'vitest';
import {
  combineNumberWords,
  editDistance,
  isTypo,
  normaliseText,
  rawTokens,
  tokens,
  unifyQuotes,
} from './normalise';

describe('normaliseText: case, space and punctuation', () => {
  it.each([
    ['Hello World', 'hello world'],
    ['  Hello    World  ', 'hello world'],
    ['Hello, World!', 'hello world'],
    ['What is your name?', 'what is your name'],
    ['"Nice to meet you."', 'nice to meet you'],
    ['Wait... what?!', 'wait what'],
    ['(yes)', 'yes'],
    ['A; B: C', 'a b c'],
    ['', ''],
    ['   ', ''],
  ])('%j becomes %j', (input, expected) => {
    expect(normaliseText(input)).toBe(expected);
  });

  it('treats curly quotes and typographic dashes like their plain forms', () => {
    const typographic = [
      '\u2018',
      'hi',
      '\u2019',
      ' ',
      '\u201C',
      'there',
      '\u201D',
      ' ',
      String.fromCharCode(0x2014),
      ' x',
    ].join('');
    expect(unifyQuotes(typographic)).toBe('\'hi\' "there" - x');
    expect(normaliseText('I’m fine')).toBe(normaliseText("I'm fine"));
    expect(normaliseText('well‐known')).toBe('well known');
  });

  it('keeps apostrophes inside words only', () => {
    expect(rawTokens("'quoted' it's")).toEqual(['quoted', "it's"]);
    expect(rawTokens('-- dash --')).toEqual(['dash']);
  });

  it('ignores accents that are composed differently', () => {
    expect(normaliseText('café')).toBe(normaliseText('café'));
  });
});

describe('normaliseText: contractions', () => {
  it.each([
    ["I'm", 'i am'],
    ["You're late", 'you are late'],
    ["She's here", 'she is here'],
    ["It's cold", 'it is cold'],
    ["We're ready", 'we are ready'],
    ["They're from Baku", 'they are from baku'],
    ["What's your name?", 'what is your name'],
    ["Where's the key?", 'where is the key'],
    ["Let's go", 'let us go'],
    ["Don't worry", 'do not worry'],
    ["Doesn't matter", 'does not matter'],
    ["He isn't a student", 'he is not a student'],
    ["I can't swim", 'i can not swim'],
    ['I cannot swim', 'i can not swim'],
    ["It won't work", 'it will not work'],
    ["I've seen it", 'i have seen it'],
    ["They'll come", 'they will come'],
    ["I'd like tea", 'i would like tea'],
    ["Ain't it?", 'am not it'],
    ['I am', 'i am'],
  ])('%j becomes %j', (input, expected) => {
    expect(normaliseText(input)).toBe(expected);
  });

  it('makes contracted and full forms equal', () => {
    expect(normaliseText("I'm from Baku")).toBe(normaliseText('I am from Baku'));
    expect(normaliseText("What's your name?")).toBe(normaliseText('What is your name?'));
    expect(normaliseText("Don't you know?")).toBe(normaliseText('Do not you know'));
  });

  it('can switch contractions off', () => {
    expect(normaliseText("I'm", { contractions: false })).toBe("i'm");
  });

  it('keeps possessive s untouched', () => {
    expect(normaliseText("Kamran's team")).toBe("kamran's team");
  });
});

describe('normaliseText: US and UK spelling', () => {
  it.each([
    ['colour', 'color'],
    ['Colours and flavours', 'colors and flavors'],
    ['favourite', 'favorite'],
    ['centre', 'center'],
    ['the theatre', 'the theater'],
    ['organise', 'organize'],
    ['organised', 'organized'],
    ['realise', 'realize'],
    ['analyse', 'analyze'],
    ['travelled', 'traveled'],
    ['travelling', 'traveling'],
    ['cancelled', 'canceled'],
    ['grey', 'gray'],
    ['programme', 'program'],
    ['mum', 'mom'],
    ['jewellery', 'jewelry'],
    ['licence', 'license'],
    ['behaviour', 'behavior'],
  ])('%j becomes %j', (input, expected) => {
    expect(normaliseText(input)).toBe(expected);
  });

  it('treats both spellings of the same word as equal', () => {
    expect(normaliseText('My favourite colour')).toBe(normaliseText('My favorite color'));
    expect(normaliseText('travelled to the centre')).toBe(normaliseText('traveled to the center'));
  });

  it('leaves words that only look similar alone', () => {
    expect(normaliseText('our hour tour four')).toBe('our hour tour 4');
  });

  it('can switch spelling off', () => {
    expect(normaliseText('colour', { spelling: false })).toBe('colour');
  });
});

describe('normaliseText: numbers', () => {
  it.each([
    ['zero', '0'],
    ['seven', '7'],
    ['I am twenty four', 'i am 24'],
    ['twenty-four', '24'],
    ['twenty-four hours', '24 hours'],
    ['thirteen', '13'],
    ['thirty', '30'],
    ['one hundred', '100'],
    ['one hundred and five', '105'],
    ['two hundred twenty one', '221'],
    ['one thousand five hundred', '1500'],
    ['it costs 24 euros', 'it costs 24 euros'],
    ['phone zero five five', 'phone 0 5 5'],
  ])('%j becomes %j', (input, expected) => {
    expect(normaliseText(input)).toBe(expected);
  });

  it('keeps separate numbers apart and ordinary words intact', () => {
    expect(combineNumberWords(['one', 'dog', 'two', 'cats'])).toEqual(['1', 'dog', '2', 'cats']);
    expect(combineNumberWords(['oh', 'dear'])).toEqual(['oh', 'dear']);
    expect(combineNumberWords(['and', 'five'])).toEqual(['and', '5']);
    expect(combineNumberWords(['hundred'])).toEqual(['100']);
  });

  it('makes digits and words equal', () => {
    expect(normaliseText('I am 24')).toBe(normaliseText('I am twenty-four'));
  });

  it('can switch number handling off', () => {
    expect(normaliseText('twenty', { numbers: false })).toBe('twenty');
  });
});

describe('normaliseText: optional articles', () => {
  it('removes a, an and the only when asked', () => {
    expect(normaliseText('I am a developer')).toBe('i am a developer');
    expect(normaliseText('I am a developer', { optionalArticles: true })).toBe('i am developer');
    expect(normaliseText('The sun is hot', { optionalArticles: true })).toBe('sun is hot');
    expect(normaliseText('An apple', { optionalArticles: true })).toBe('apple');
  });
});

describe('tokens', () => {
  it('splits a sentence into normalised tokens', () => {
    expect(tokens("Hello, I'm Kamran!")).toEqual(['hello', 'i', 'am', 'kamran']);
  });
});

describe('edit distance and typos', () => {
  it('computes Levenshtein distance', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('city', 'city')).toBe(0);
    expect(editDistance('', 'abc')).toBe(3);
    expect(editDistance('abc', '')).toBe(3);
    expect(editDistance('friend', 'freind')).toBe(2);
    expect(editDistance('business', 'bisness')).toBe(2);
    expect(editDistance('colleague', 'colleage')).toBe(1);
  });

  it('forgives one slip only in words of five letters or more', () => {
    expect(isTypo('colleague', 'colleage')).toBe(true);
    expect(isTypo('friend', 'frend')).toBe(true);
    expect(isTypo('friend', 'freind')).toBe(false);
    expect(isTypo('city', 'citty')).toBe(false);
    expect(isTypo('cat', 'cot')).toBe(false);
    expect(isTypo('house', 'house')).toBe(false);
  });
});
