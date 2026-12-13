import type { CharacterId } from '@/engine/taxonomy';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  back: string;
  style: 'short' | 'long' | 'bun' | 'scarf' | 'side' | 'cap' | 'none';
  glasses?: boolean;
}

const LOOKS: Record<CharacterId, Look> = {
  kamran: { skin: '#e2b48c', hair: '#2b2118', shirt: '#2f3d8f', back: '#dfe3f7', style: 'short' },
  leyla: { skin: '#e8be98', hair: '#3a1f1a', shirt: '#b03a48', back: '#f6dde0', style: 'long' },
  nene: { skin: '#dcae88', hair: '#8c8c93', shirt: '#6b8e5a', back: '#e3efdc', style: 'scarf' },
  hannah: {
    skin: '#f0cfae',
    hair: '#8a5a2b',
    shirt: '#2a7f80',
    back: '#d9eeee',
    style: 'side',
    glasses: true,
  },
  emma: { skin: '#f1d2b6', hair: '#c9a24a', shirt: '#7a4a9a', back: '#eadff2', style: 'long' },
  marcus: { skin: '#9a6a4a', hair: '#1c1612', shirt: '#cf7b22', back: '#f8e7d0', style: 'short' },
  olivia: { skin: '#f0cfae', hair: '#5a3a28', shirt: '#2b2b3a', back: '#e6e6ee', style: 'bun' },
  jake: { skin: '#d8a47c', hair: '#3b2a1c', shirt: '#2b6cb0', back: '#d9e8f7', style: 'cap' },
  tom: { skin: '#e4b894', hair: '#6a6a70', shirt: '#7a5a3a', back: '#eadfd2', style: 'short' },
  priya: { skin: '#c68a62', hair: '#17110e', shirt: '#c43c78', back: '#f6dce8', style: 'long' },
  daniel: {
    skin: '#e2b48c',
    hair: '#4a4a52',
    shirt: '#33415c',
    back: '#dde2ec',
    style: 'short',
    glasses: true,
  },
  narrator: { skin: '#e2b48c', hair: '#2b2118', shirt: '#6b6b78', back: '#eeeef2', style: 'none' },
  learner: { skin: '#e2b48c', hair: '#2b2118', shirt: '#2f3d8f', back: '#dfe3f7', style: 'short' },
};

interface CastAvatarProps {
  id: CharacterId;
  name: string;
  size?: number;
  decorative?: boolean;
}

function Hair({ look }: { look: Look }) {
  switch (look.style) {
    case 'long':
      return (
        <>
          <path
            d="M16 36c0-14 8-22 16-22s16 8 16 22v14c-4 0-6-4-6-10V30H22v10c0 6-2 10-6 10z"
            fill={look.hair}
          />
        </>
      );
    case 'bun':
      return (
        <>
          <circle cx="32" cy="12" r="6" fill={look.hair} />
          <path d="M18 32c0-10 6-16 14-16s14 6 14 16c-4-6-8-8-14-8s-10 2-14 8z" fill={look.hair} />
        </>
      );
    case 'scarf':
      return (
        <>
          <path
            d="M15 34c0-13 7-20 17-20s17 7 17 20c0 6-2 10-4 12H19c-2-2-4-6-4-12z"
            fill="#b8506a"
          />
          <path d="M20 36c0-8 5-12 12-12s12 4 12 12z" fill={look.skin} />
        </>
      );
    case 'side':
      return (
        <path
          d="M17 34c0-12 7-19 16-19 8 0 14 5 14 14-6 0-12-4-16-9-1 6-6 10-14 14z"
          fill={look.hair}
        />
      );
    case 'cap':
      return (
        <>
          <path d="M18 28c0-9 6-14 14-14s14 5 14 14z" fill="#d04545" />
          <rect x="30" y="26" width="20" height="4" rx="2" fill="#a83232" />
        </>
      );
    case 'short':
      return (
        <path d="M18 30c0-10 6-16 14-16s14 6 14 16c-4-5-8-7-14-7s-10 2-14 7z" fill={look.hair} />
      );
    case 'none':
      return null;
  }
}

export function CastAvatar({ id, name, size = 40, decorative = true }: CastAvatarProps) {
  const look = LOOKS[id];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name })}
      className="shrink-0"
    >
      <circle cx="32" cy="32" r="31" fill={look.back} />
      <path d="M10 62c2-12 10-18 22-18s20 6 22 18z" fill={look.shirt} />
      <rect x="28" y="36" width="8" height="10" rx="3" fill={look.skin} />
      <circle cx="32" cy="30" r="12" fill={look.skin} />
      <Hair look={look} />
      <circle cx="27.5" cy="30" r="1.6" fill="#241c18" />
      <circle cx="36.5" cy="30" r="1.6" fill="#241c18" />
      <path
        d="M28 35c2.4 2 5.6 2 8 0"
        stroke="#7a4030"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      {look.glasses ? (
        <g stroke="#2a2a33" strokeWidth="1.4" fill="none">
          <circle cx="27.5" cy="30" r="3.6" />
          <circle cx="36.5" cy="30" r="3.6" />
          <path d="M31.1 30h1.8" />
        </g>
      ) : null}
    </svg>
  );
}
