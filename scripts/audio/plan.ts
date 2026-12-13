import { clipKey } from '@/audio/clip-key';
import type { ClipSpec } from '@/audio/clip-texts';
import type { Accent } from '@/audio/types';
import { voiceFor } from '@/audio/voices';

export const ACCENTS: readonly Accent[] = ['us', 'uk'];

export interface PlannedClip {
  key: string;
  text: string;
  voice: string;
}

export interface PackPlan {
  id: string;
  unit: string;
  accent: Accent;
  clips: PlannedClip[];
}

export function planPacks(
  groups: readonly { unit: string; clips: readonly ClipSpec[] }[],
): PackPlan[] {
  const plans: PackPlan[] = [];
  for (const accent of ACCENTS) {
    const owned = new Set<string>();
    for (const group of groups) {
      const clips: PlannedClip[] = [];
      for (const clip of group.clips) {
        const key = clipKey(clip.text, accent);
        if (owned.has(key)) continue;
        owned.add(key);
        clips.push({ key, text: clip.text, voice: voiceFor(clip.speaker, accent) });
      }
      plans.push({ id: `${group.unit}.${accent}`, unit: group.unit, accent, clips });
    }
  }
  return plans;
}
