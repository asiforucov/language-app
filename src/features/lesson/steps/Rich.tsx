import { Fragment } from 'react';
import { keepHyphens } from '@/lib/text';

export function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <strong key={index} className="font-semibold">
            {part}
          </strong>
        ) : (
          <Fragment key={index}>{keepHyphens(part)}</Fragment>
        ),
      )}
    </>
  );
}
