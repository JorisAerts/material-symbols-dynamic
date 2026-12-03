import MaterialSymbol from './MaterialSymbol.svelte';

/**
 * Bind an icon once: `const HomeIcon = createSymbol(Home)`, then `<HomeIcon weight={300} />`.
 * Optional `defaults` apply to every use; props win, except props passed as `undefined`.
 */
export function createSymbol(icon, defaults = {}) {
  const bound = { ...defaults, icon };
  // Svelte 5 components are functions of (anchor or renderer, props); the proxy keeps the props reactive.
  return (target, props) =>
    MaterialSymbol(
      target,
      new Proxy(props, {
        get: (given, key) => (key !== 'icon' && given[key] !== undefined ? given[key] : bound[key]),
        has: (given, key) => key in given || key in bound,
        ownKeys: (given) => [...new Set([...Reflect.ownKeys(given), ...Reflect.ownKeys(bound)])],
        getOwnPropertyDescriptor: (given, key) =>
          Reflect.getOwnPropertyDescriptor(given, key) ??
          (key in bound ? { configurable: true, enumerable: true, value: bound[key] } : undefined),
      }),
    );
}
