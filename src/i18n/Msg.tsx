import type { DictKey } from './dictionary';
import type { Params } from './resolve';
import { useResolved } from './use-t';

interface MsgProps {
  k: DictKey;
  params?: Params;
  secondaryClassName?: string;
}

export function Msg({ k, params, secondaryClassName }: MsgProps) {
  const resolve = useResolved();
  const resolved = resolve(k, params);
  if (!resolved.secondary) {
    return <span lang={resolved.lang}>{resolved.text}</span>;
  }
  return (
    <span className="flex flex-col leading-tight">
      <span lang={resolved.lang}>{resolved.text}</span>
      <span
        lang={resolved.secondary.lang}
        className={secondaryClassName ?? 'text-caption text-ink-3'}
      >
        {resolved.secondary.text}
      </span>
    </span>
  );
}
