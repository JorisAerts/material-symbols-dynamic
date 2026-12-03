import { createElement, forwardRef, type ForwardRefExoticComponent, type RefAttributes } from 'react';
import type { IconData } from '@material-symbols-dynamic/core';
import { MaterialSymbol, type MaterialSymbolProps } from './material-symbol.js';

/** Everything `<MaterialSymbol>` takes except the icon. */
export type BoundProps = Omit<MaterialSymbolProps, 'icon'>;

export type BoundSymbolComponent = ForwardRefExoticComponent<BoundProps & RefAttributes<SVGSVGElement>>;

/**
 * Bind an icon once: `const HomeIcon = createSymbol(Home); <HomeIcon weight={300} />`.
 * Optional `defaults` apply to every use; props win, except props passed as `undefined`.
 */
export function createSymbol(icon: IconData, defaults: BoundProps = {}): BoundSymbolComponent {
  const Bound = forwardRef<SVGSVGElement, BoundProps>((props, ref) => {
    const given = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)) as BoundProps;
    return createElement(MaterialSymbol, { ...defaults, ...given, icon, ref });
  });
  Bound.displayName = `MaterialSymbol(${icon.name})`;
  return Bound;
}
