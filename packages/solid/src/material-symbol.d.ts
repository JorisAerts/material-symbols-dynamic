import type { Component } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { IconData, SymbolProps } from '@material-symbols-dynamic/core';

export interface MaterialSymbolProps
  extends SymbolProps, Omit<JSX.SvgSVGAttributes<SVGSVGElement>, keyof SymbolProps | 'children'> {
  /** Icon data, e.g. `import { Home } from '@material-symbols-dynamic/outlined'`. */
  icon: IconData;
}

/** `<MaterialSymbol icon={Home} weight={300} fill size={32} title="Home" />`; other props go to the <svg>. */
export declare const MaterialSymbol: Component<MaterialSymbolProps>;
