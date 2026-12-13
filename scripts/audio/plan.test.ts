import { describe, expect, it } from 'vitest';
import { clipKey } from '@/audio/clip-key';
import { planPacks } from './plan';

describe('planning packs', () => {
  const groups = [
    {
      unit: 'u-a0-01',
      clips: [
        { text: 'Hello', speaker: 'narrator' as const },
        { text: 'Hello, I am Kamran.', speaker: 'kamran' as const },
      ],
    },
    {
      unit: 'u-a0-02',
      clips: [
        { text: 'Hello', speaker: 'narrator' as const },
        { text: 'Good night', speaker: 'narrator' as const },
      ],
    },
  ];

  it('makes one pack per unit and accent, in course order', () => {
    expect(planPacks(groups).map((plan) => plan.id)).toEqual([
      'u-a0-01.us',
      'u-a0-02.us',
      'u-a0-01.uk',
      'u-a0-02.uk',
    ]);
  });

  it('gives a repeated text to the first unit that has it only', () => {
    const plans = planPacks(groups);
    const first = plans.find((plan) => plan.id === 'u-a0-01.us');
    const second = plans.find((plan) => plan.id === 'u-a0-02.us');
    expect(first?.clips.map((clip) => clip.text)).toEqual(['Hello', 'Hello, I am Kamran.']);
    expect(second?.clips.map((clip) => clip.text)).toEqual(['Good night']);
  });

  it('keys each clip by text and accent and picks the voice of the speaker for that accent', () => {
    const plans = planPacks(groups);
    const us = plans.find((plan) => plan.id === 'u-a0-01.us');
    const uk = plans.find((plan) => plan.id === 'u-a0-01.uk');
    expect(us?.clips[1]).toEqual({
      key: clipKey('Hello, I am Kamran.', 'us'),
      text: 'Hello, I am Kamran.',
      voice: 'am_adam',
    });
    expect(uk?.clips[1]?.voice).toBe('bm_daniel');
    expect(us?.clips[0]?.voice).toBe('af_sarah');
    expect(uk?.clips[0]?.voice).toBe('bm_lewis');
  });
});
