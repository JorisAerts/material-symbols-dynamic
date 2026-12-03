import type { Component } from 'svelte';
import type { IconData } from '@material-symbols-dynamic/core';
import type { MaterialSymbolProps } from './material-symbol.js';

/** Everything `<MaterialSymbol>` takes except the icon. */
export type BoundProps = Omit<MaterialSymbolProps, 'icon'>;

/**
 * Bind an icon once: `const HomeIcon = createSymbol(Home)`, then `<HomeIcon weight={300} />`.
 * Optional `defaults` apply to every use; props win, except props passed as `undefined`.
 */
export declare function createSymbol(icon: IconData, defaults?: BoundProps): Component<BoundProps>;
