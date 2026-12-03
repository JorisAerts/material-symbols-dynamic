import type { IconData } from '@material-symbols-dynamic/core';
import type { IconLoader } from './icon-loader.js';

interface Refreshable {
  refresh(): void;
}

interface LoaderRef {
  current: IconLoader | null;
}

/** Registered icons, keyed by name and by `style/name`; record keys also by export name (`Home`). */
export const registry = new Map<string, IconData>();
/** In-flight loader calls, keyed like the registry. */
export const pending = new Map<string, Promise<IconData>>();
/** Failed loader calls, so they aren't retried until the loader or registry changes. */
export const failures = new Map<string, unknown>();
/** Connected elements, re-rendered when the registry, loader or defaults change. */
export const instances = new Set<Refreshable>();
/** The current loader (an object, so other modules see reassignments). */
export const loaderRef: LoaderRef = { current: null };
/** Classes made by `createElementClass`, to tell them apart from a foreign class on the same tag. */
export const elementClasses = new WeakSet();
