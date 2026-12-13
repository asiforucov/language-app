import { describe, expect, it } from 'vitest';
import { respell, respellPair } from './respell';

describe('respelling table (03 section 4)', () => {
  it.each([
    ['iː', 'sheep', '/ʃiːp/', 'şiip'],
    ['ɪ', 'ship', '/ʃɪp/', 'şip'],
    ['e', 'bed', '/bed/', 'bed'],
    ['æ', 'bad', '/bæd/', 'bəd'],
    ['æ', 'cat', '/kæt/', 'kət'],
    ['ʌ', 'cup', '/kʌp/', 'kap'],
    ['ɑː', 'father', '/ˈfɑːðɚ/', 'ˈfaaðır'],
    ['ɒ', 'hot (UK)', '/hɒt/', 'hot'],
    ['ɔː', 'law', '/lɔː/', 'loo'],
    ['ʊ', 'book', '/bʊk/', 'buk'],
    ['uː', 'food', '/fuːd/', 'fuud'],
    ['ɝ', 'bird', '/bɝːd/', 'börd'],
    ['ɜː', 'bird (UK)', '/bɜːd/', 'böd'],
    ['ə', 'about', '/əˈbaʊt/', 'ıˈbaut'],
    ['ɚ', 'teacher', '/ˈtiːtʃɚ/', 'ˈtiiçır'],
    ['eɪ', 'day', '/deɪ/', 'dey'],
    ['aɪ', 'my', '/maɪ/', 'may'],
    ['ɔɪ', 'boy', '/bɔɪ/', 'boy'],
    ['aʊ', 'now', '/naʊ/', 'nau'],
    ['əʊ', 'go (UK)', '/ɡəʊ/', 'qou'],
    ['oʊ', 'go (US)', '/ɡoʊ/', 'qou'],
    ['ɪə', 'here (UK)', '/hɪə/', 'hiə'],
    ['eə', 'where (UK)', '/weə/', 'weə'],
    ['θ', 'think', '/θɪŋk/', 'θiŋk'],
    ['ð', 'this', '/ðɪs/', 'ðis'],
    ['w', 'west', '/west/', 'west'],
    ['ŋ', 'sing', '/sɪŋ/', 'siŋ'],
    ['ʃ', 'she', '/ʃiː/', 'şii'],
    ['tʃ', 'chair', '/tʃeər/', 'çeər'],
    ['dʒ', 'job', '/dʒɒb/', 'cob'],
    ['ʒ', 'vision', '/ˈvɪʒən/', 'ˈvijın'],
    ['j', 'yes', '/jes/', 'yes'],
    ['g before e', 'get', '/ɡet/', 'get'],
    ['g before u', 'good', '/ɡʊd/', 'qud'],
    ['g at the end', 'dog', '/dɒɡ/', 'doq'],
    ['k', 'key', '/kiː/', 'kii'],
    ['h', 'hot', '/hɒt/', 'hot'],
  ])('%s: %s %s becomes %s', (_row, _word, ipa, expected) => {
    expect(respell(ipa).text).toBe(expected);
  });
});

describe('respelling of the golden words', () => {
  it.each([
    ['/dɔːr/', 'door'],
    ['/dɔː/', 'doo'],
    ['/iːt/', 'iit'],
    ['/θriː/', 'θrii'],
    ['/ˈsɪti/', 'ˈsiti'],
    ['/ˈkʌntri/', 'ˈkantri'],
    ['/hoʊˈtɛl/', 'houˈtel'],
    ['/frɛnd/', 'frend'],
    ['/ˈmɔːrnɪŋ/', 'ˈmoorniŋ'],
    ['/ˈmɔːnɪŋ/', 'ˈmooniŋ'],
    ['/ˈtiːtʃə/', 'ˈtiiçı'],
    ['/ˈstuːdənt/', 'ˈstuudınt'],
    ['/ˈstjuːdənt/', 'ˈstyuudınt'],
    ['/ˈwɛlkəm/', 'ˈwelkım'],
    ['/ˈlæŋɡwɪdʒ/', 'ˈləŋqwic'],
    ['/ˈmæɡəziːn/', 'ˈməqıziin'],
    ['/məɡəˈziːn/', 'mıqıˈziin'],
    ['/kəmˈpjuːtɚ/', 'kımˈpyuutır'],
    ['/kəmˈpjuːtə/', 'kımˈpyuutı'],
    ['/dɪˈvɛləpɚ/', 'diˈvelıpır'],
    ['/dɪˈvɛləpə/', 'diˈvelıpı'],
    ['/ˈkɑːliːɡ/', 'ˈkaaliiq'],
    ['/ˈkɒliːɡ/', 'ˈkoliiq'],
    ['/dʒɑːb/', 'caab'],
    ['/naɪs/', 'nays'],
    ['/neɪm/', 'neym'],
    ['/nuː/', 'nuu'],
    ['/njuː/', 'nyuu'],
    ['/sʌn/', 'san'],
    ['/tiːm/', 'tiim'],
    ['/miːt/', 'miit'],
  ])('%s becomes %s', (ipa, expected) => {
    expect(respell(ipa).text).toBe(expected);
  });
});

describe('respell edge cases', () => {
  it('keeps the stress mark where it stands and drops secondary stress and dots', () => {
    expect(respell('/ˌɪntəˈnæʃənəl/').text).toBe('intıˈnəşınıl');
    expect(respell('/ˈhoʊ.tel/').text).toBe('ˈhoutel');
  });

  it('handles several words and extra spaces', () => {
    expect(respell('/aɪ  æm/').text).toBe('ay əm');
    expect(respell('').text).toBe('');
  });

  it('accepts the ipa g and the ordinary g and a leading g before a front vowel', () => {
    expect(respell('/ɡɪft/').text).toBe('gift');
    expect(respell('/gɪft/').text).toBe('gift');
    expect(respell('/ˈɡɪtɑː/').text).toBe('ˈgitaa');
    expect(respell('/ɡ/').text).toBe('q');
    expect(respell('/ɡ ɪ/').text).toBe('q i');
  });

  it('maps rhotic and flap variants, glottal stops and syllabic marks', () => {
    expect(respell('/ˈwɔːɾɚ/').text).toBe('ˈwootır');
    expect(respell('/bʌʔn̩/').text).toBe('ban');
    expect(respell('/ɹæt/').text).toBe('rət');
    expect(respell('/ɫ/').text).toBe('l');
  });

  it('reports symbols it does not know without breaking the rest', () => {
    const result = respell('/kɵt/');
    expect(result.unknown).toEqual(['ɵ']);
    expect(result.text).toBe('kt');
    expect(respell('/ɵɵ/').unknown).toEqual(['ɵ']);
  });

  it('maps the remaining diphthongs and vowels', () => {
    expect(respell('/ʊə/').text).toBe('uı');
    expect(respell('/ɛə/').text).toBe('eə');
    expect(respell('/ɑ/').text).toBe('a');
    expect(respell('/ɔ/').text).toBe('o');
    expect(respell('/ou/').text).toBe('ou');
  });
});

describe('respellPair', () => {
  it('stores the UK variant only when it differs', () => {
    expect(respellPair('/dɔːr/', '/dɔː/')).toEqual({ us: 'door', uk: 'doo', unknown: [] });
    expect(respellPair('/bʊk/', '/bʊk/')).toEqual({ us: 'buk', unknown: [] });
  });

  it('merges unknown symbols from both accents once', () => {
    expect(respellPair('/ɵ/', '/ɵx/').unknown).toEqual(['ɵ', 'x']);
  });
});
