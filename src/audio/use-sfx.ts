import { useEffect } from 'react';
import { playSfx } from './sfx-player';
import type { Sfx } from './sfx';

export function useSfxOnMount(sfx: Sfx | null): void {
  useEffect(() => {
    if (sfx !== null) playSfx(sfx);
  }, [sfx]);
}
