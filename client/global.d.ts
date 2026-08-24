declare module '*.css';

declare module 'react-dom' {
  import type { ReactElement } from 'react';

  export function createPortal(
    children: ReactElement,
    container: Element,
    key?: string,
  ): ReactElement;
}
