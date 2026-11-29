import type { DetailedHTMLProps, HTMLAttributes } from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'addi-widget': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        price?: string;
        'ally-slug'?: string;
      };
    }
  }
}
