import type { IconLoader } from './icon-loader.js';
import { refreshAll } from './refresh-all.js';
import { failures, loaderRef, pending } from './state.js';

/**
 * Fallback for names that aren't registered, e.g. lazy per-icon chunks:
 *   import { loadIcon } from '@material-symbols-dynamic/outlined/dynamic';
 *   setIconLoader((name) => loadIcon(name));
 */
export function setIconLoader(fn: IconLoader | null): void {
  loaderRef.current = fn;
  pending.clear();
  failures.clear();
  refreshAll();
}
