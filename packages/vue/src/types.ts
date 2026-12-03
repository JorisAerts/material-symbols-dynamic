import type { DefineSetupFnComponent, SVGAttributes } from 'vue';
import type { IconData, SymbolProps } from '@material-symbols-dynamic/core';

/** The declared props plus the <svg> attributes and listeners that fall through; Vue adds `class` and `style`. */
export interface MaterialSymbolProps extends SymbolProps, Omit<SVGAttributes, keyof SymbolProps | 'class' | 'style'> {
  /** Icon data, e.g. `import { Home } from '@material-symbols-dynamic/outlined'`. */
  icon: IconData;
}

/** Everything `<MaterialSymbol>` takes except the icon. */
export type BoundProps = Omit<MaterialSymbolProps, 'icon'>;

/** What `createSymbol` can bind: every prop and <svg> attribute except the icon, as in the other wrappers. */
export type SymbolBindings = BoundProps;

export type MaterialSymbolComponent = DefineSetupFnComponent<MaterialSymbolProps>;
export type BoundSymbolComponent = DefineSetupFnComponent<BoundProps>;
