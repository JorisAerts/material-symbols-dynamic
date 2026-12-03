import {
  createElement,
  forwardRef,
  memo,
  useMemo,
  type NamedExoticComponent,
  type RefAttributes,
  type SVGAttributes,
} from 'react';
import { iconPath, VIEW_BOX, type IconData, type SymbolProps } from '@material-symbols-dynamic/core';
import { symbolDefaults as D } from '@material-symbols-dynamic/core/internal';

export interface MaterialSymbolProps
  extends SymbolProps, Omit<SVGAttributes<SVGSVGElement>, keyof SymbolProps | 'children'> {
  /** Icon data, e.g. `import { Home } from '@material-symbols-dynamic/outlined'`. */
  icon: IconData;
}

export type MaterialSymbolComponent = NamedExoticComponent<MaterialSymbolProps & RefAttributes<SVGSVGElement>>;

/** `<MaterialSymbol icon={Home} weight={300} fill size={32} title="Home" />`; other props go to the <svg>. */
export const MaterialSymbol: MaterialSymbolComponent = memo(
  forwardRef<SVGSVGElement, MaterialSymbolProps>(function MaterialSymbol(
    { icon, size: sizeProp, color, fill, weight, grade, opticalSize, title, precision, ...rest },
    ref,
  ) {
    // Precedence: prop, setSymbolDefaults, built-in.
    const size = sizeProp ?? D.size ?? 24;
    fill ??= D.fill;
    weight ??= D.weight;
    grade ??= D.grade;
    opticalSize ??= D.opticalSize;
    precision ??= D.precision;
    // Typed as required, but an icon that is still loading shouldn't take the tree down.
    const loaded = icon as IconData | null | undefined;
    const d = useMemo(
      () => (loaded ? iconPath(loaded, { fill, weight, grade, opticalSize, size, precision }) : undefined),
      [loaded, size, fill, weight, grade, opticalSize, precision],
    );
    const named = [title, rest['aria-label'], rest['aria-labelledby']].some(Boolean);
    return createElement(
      'svg',
      {
        ref,
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox: VIEW_BOX,
        fill: color ?? D.color ?? 'currentColor',
        role: named ? 'img' : undefined,
        'aria-hidden': named || rest.role ? undefined : true,
        ...rest,
      },
      title ? createElement('title', null, title) : null,
      d === undefined ? null : createElement('path', { d }),
    );
  }),
);
