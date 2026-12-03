import { defineComponent, h } from 'vue';
import type { IconData, SymbolProps } from '@material-symbols-dynamic/core';
import { MaterialSymbol } from './material-symbol.js';
import { boundSymbolProps } from './material-symbol-props.js';
import type { BoundSymbolComponent, SymbolBindings } from './types.js';

/**
 * Bind an icon once: `const HomeIcon = createSymbol(Home)`, then `<HomeIcon :weight="300" />`.
 * Optional `defaults` apply to every use; props win unless `undefined`.
 */
export function createSymbol(icon: IconData, defaults: SymbolBindings = {}): BoundSymbolComponent {
  return defineComponent(
    (props: SymbolProps) => () => {
      const given = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)) as SymbolProps;
      return h(MaterialSymbol, { ...defaults, ...given, icon });
    },
    { name: `MaterialSymbol_${icon.name}`, props: boundSymbolProps },
  );
}
