interface NarMarkProps {
  size?: number;
  className?: string;
}

export function NarMark({ size = 32, className }: NarMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M17 12.5 19.5 5l4.5 5 4.5-5L31 12.5Z" fill="var(--nar)" />
      <path
        d="M24 11.5c-9.4 0-15.5 7-15.5 15.2C8.5 35 14.6 41.5 24 41.5s15.5-6.5 15.5-14.8c0-8.2-6.1-15.2-15.5-15.2Z"
        fill="var(--nar)"
      />
      <path
        d="M15.5 24.5c.6-4 3.4-6.7 7-7.6"
        fill="none"
        stroke="var(--paper)"
        strokeOpacity="0.45"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
