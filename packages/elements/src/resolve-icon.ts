import type { IconData } from '@material-symbols-dynamic/core';
import { exportName } from './export-name.js';
import { isIconData } from './is-icon-data.js';
import { registryKey } from './registry-key.js';
import { failures, loaderRef, pending, registry } from './state.js';

/** A registered icon, a pending load, or null when nothing can provide `name` (or loading it failed). */
export function resolveIcon(name: string, variant: string | null): IconData | Promise<IconData> | null {
  const k = registryKey(name, variant);
  const hit = registry.get(k) ?? registry.get(registryKey(exportName(name), variant));
  if (hit) return hit;
  const loader = loaderRef.current;
  if (!loader || failures.has(k)) return null;
  const existing = pending.get(k);
  if (existing) return existing;
  // Promise.resolve().then turns a synchronous throw into a rejection.
  const p: Promise<IconData> = Promise.resolve()
    .then(() => loader(name, variant))
    .then((icon) => {
      if (!isIconData(icon)) throw new TypeError(`icon loader returned no icon data for "${k}"`);
      // Superseded by setIconLoader: don't cache what the old loader produced.
      if (pending.get(k) === p) {
        pending.delete(k);
        registry.set(k, icon);
      }
      return icon;
    });
  p.catch((err: unknown) => {
    if (pending.get(k) === p) {
      pending.delete(k);
      failures.set(k, err);
    }
  });
  pending.set(k, p);
  return p;
}
