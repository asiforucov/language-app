import type { CharacterId } from '@/engine/taxonomy';
import { cn } from '@/lib/cn';
import { CastAvatar } from './CastAvatar';

type Sky = 'morning' | 'day' | 'dusk' | 'night';
type Place = 'home' | 'street' | 'office' | 'cafe' | 'screen';

export function skyOf(setting: string): Sky {
  const text = setting.toLowerCase();
  if (/(night|midnight|late)/.test(text)) return 'night';
  if (/(evening|sunset|dusk)/.test(text)) return 'dusk';
  if (/(morning|sunrise|breakfast)/.test(text)) return 'morning';
  return 'day';
}

export function placeOf(setting: string): Place {
  const text = setting.toLowerCase();
  if (/(laptop|screen|video call|call)/.test(text)) return 'screen';
  if (/(caf[eé]|restaurant|bar)/.test(text)) return 'cafe';
  if (/(office|studio|meeting)/.test(text)) return 'office';
  if (/(street|market|boulevard|city|station|airport)/.test(text)) return 'street';
  return 'home';
}

const SKY: Record<Sky, string> = {
  morning: 'from-saffron-soft to-paper',
  day: 'from-indigo-soft to-paper',
  dusk: 'from-nar-soft to-indigo-soft',
  night: 'from-indigo-soft to-mist',
};

interface SceneArtProps {
  setting: string;
  characters: readonly CharacterId[];
  names: Record<CharacterId, string>;
  altAz: string;
  className?: string;
}

function Backdrop({ place, sky }: { place: Place; sky: Sky }) {
  return (
    <svg
      viewBox="0 0 320 90"
      aria-hidden="true"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMax meet"
    >
      {sky === 'night' ? (
        <circle cx="270" cy="22" r="9" fill="var(--paper)" opacity="0.9" />
      ) : sky === 'dusk' ? (
        <circle cx="270" cy="52" r="14" fill="var(--saffron)" opacity="0.75" />
      ) : (
        <circle cx="270" cy="24" r="12" fill="var(--saffron)" opacity="0.8" />
      )}
      {place === 'street' ? (
        <g fill="var(--line-strong)" opacity="0.55">
          <rect x="10" y="40" width="46" height="50" />
          <rect x="62" y="28" width="38" height="62" />
          <rect x="106" y="46" width="52" height="44" />
          <rect x="196" y="34" width="44" height="56" />
        </g>
      ) : null}
      {place === 'home' || place === 'cafe' ? (
        <g opacity="0.6">
          <rect
            x="24"
            y="14"
            width="56"
            height="44"
            rx="4"
            fill="var(--paper)"
            stroke="var(--line-strong)"
          />
          <path d="M52 14v44M24 36h56" stroke="var(--line-strong)" />
        </g>
      ) : null}
      {place === 'office' || place === 'screen' ? (
        <g opacity="0.65">
          <rect
            x="30"
            y="20"
            width="74"
            height="46"
            rx="4"
            fill="var(--paper)"
            stroke="var(--line-strong)"
          />
          <path
            d="M40 34h34M40 44h50M40 54h26"
            stroke="var(--indigo)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      ) : null}
      <rect x="0" y="76" width="320" height="14" fill="var(--line)" opacity="0.7" />
    </svg>
  );
}

export function SceneArt({ setting, characters, names, altAz, className }: SceneArtProps) {
  const sky = skyOf(setting);
  const place = placeOf(setting);
  const visible = characters.filter((id) => id !== 'narrator' && id !== 'learner').slice(0, 5);
  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <div
        className={cn(
          'relative flex h-28 items-end justify-center gap-1 overflow-hidden rounded-m border border-line bg-linear-to-b px-3 pb-2',
          SKY[sky],
        )}
      >
        <Backdrop place={place} sky={sky} />
        <ul className="relative z-10 m-0 flex list-none items-end gap-1 p-0">
          {visible.map((id) => (
            <li key={id} className="flex flex-col items-center">
              <CastAvatar id={id} name={names[id]} size={56} />
            </li>
          ))}
        </ul>
      </div>
      <figcaption lang="az" className="text-small text-ink-2">
        {altAz}
      </figcaption>
    </figure>
  );
}
