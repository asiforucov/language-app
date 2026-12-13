import type { ReactNode } from 'react';

interface SettingRowProps {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}

export function SettingRow({ id, label, hint, children }: SettingRowProps) {
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      {...(hint ? { 'aria-describedby': `${id}-hint` } : {})}
      className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] md:items-center md:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p id={`${id}-label`} className="text-body font-medium text-ink">
          {label}
        </p>
        {hint ? (
          <p id={`${id}-hint`} className="text-small text-ink-2">
            {hint}
          </p>
        ) : null}
      </div>
      <div className="min-w-0 md:justify-self-end md:w-full">{children}</div>
    </div>
  );
}

export function SectionList({ children }: { children: ReactNode }) {
  return <div className="flex flex-col divide-y divide-line">{children}</div>;
}
