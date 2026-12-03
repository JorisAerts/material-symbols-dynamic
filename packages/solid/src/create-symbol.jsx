import { merge } from 'solid-js';
import { MaterialSymbol } from './material-symbol.jsx';

/**
 * Bind an icon once: `const HomeIcon = createSymbol(Home); <HomeIcon weight={300} />`.
 * Optional `defaults` apply to every use; props win, except props passed as `undefined`.
 */
export function createSymbol(icon, defaults = {}) {
  return (props) => {
    // merge() lets an explicit `undefined` win, so bound keys read the prop with the default as fallback.
    const bound = Object.defineProperties(
      {},
      Object.fromEntries(
        Object.keys(defaults).map((key) => [
          key,
          { enumerable: true, get: () => (props[key] !== undefined ? props[key] : defaults[key]) },
        ]),
      ),
    );
    return MaterialSymbol(merge(props, bound, { icon }));
  };
}
