import { mergeProps } from 'solid-js';
import { MaterialSymbol } from './material-symbol.jsx';

/**
 * Bind an icon once: `const HomeIcon = createSymbol(Home); <HomeIcon weight={300} />`.
 * Optional `defaults` apply to every use; props win, except props passed as `undefined`.
 */
export function createSymbol(icon, defaults = {}) {
  return (props) => MaterialSymbol(mergeProps(defaults, props, { icon }));
}
