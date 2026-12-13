import { cn } from '@/lib/cn';

interface IpaTextProps {
  value: string;
  className?: string;
}

export function IpaText({ value, className }: IpaTextProps) {
  const inner = value.replace(/^\/+|\/+$/g, '');
  return (
    <span lang="en-fonipa" translate="no" className={cn('font-text text-ink-2', className)}>
      {`/${inner}/`}
    </span>
  );
}
