import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'caption',
            'small',
            'body',
            'read',
            'title-s',
            'title',
            'title-l',
            'prompt',
            'display',
          ],
        },
      ],
      rounded: [{ rounded: ['xs', 's', 'm', 'l', 'full'] }],
      shadow: [{ shadow: ['lift', 'float'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return merge(clsx(inputs));
}
