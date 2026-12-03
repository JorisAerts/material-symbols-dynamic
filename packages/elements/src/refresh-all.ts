import { instances } from './state.js';

/** Refresh every connected element; one throwing doesn't stop the rest (the first error is rethrown). */
export function refreshAll(): void {
  let failed = false;
  let first: unknown;
  for (const el of instances) {
    try {
      el.refresh();
    } catch (err) {
      if (!failed) [failed, first] = [true, err];
    }
  }
  if (failed) throw first;
}
