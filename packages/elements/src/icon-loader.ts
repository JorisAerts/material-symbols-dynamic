import type { IconData } from '@material-symbols-dynamic/core';

/** Resolves icon names that aren't registered; see `setIconLoader`. */
export type IconLoader = (name: string, variant: string | null) => Promise<IconData> | IconData;
