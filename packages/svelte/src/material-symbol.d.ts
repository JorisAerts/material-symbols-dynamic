// Declarations for MaterialSymbol.svelte, in a plain module so they also resolve under NodeNext.
import type { Component } from 'svelte';
import type { SVGAttributes } from 'svelte/elements';
import type { IconData, SymbolProps } from '@material-symbols-dynamic/core';

export interface MaterialSymbolProps
  extends SymbolProps, Omit<SVGAttributes<SVGSVGElement>, keyof SymbolProps | 'children'> {
  /** Icon data, e.g. `import { Home } from '@material-symbols-dynamic/outlined'`. */
  icon: IconData;
}

/** `<MaterialSymbol icon={Home} weight={300} fill size={32} title="Home" />`; other props go to the <svg>. */
export declare const MaterialSymbol: Component<MaterialSymbolProps>;
