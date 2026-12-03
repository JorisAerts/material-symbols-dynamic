import type { IconData } from '@material-symbols-dynamic/core';
import { isIconData } from './is-icon-data.js';
import { refreshAll } from './refresh-all.js';
import { failures, registry } from './state.js';

/**
 * Make icons available by name: registerIcons(Home, Delete) or registerIcons({ Home, Delete }).
 * With a record, alias exports (`{ AccessAlarm }`, which is the `alarm` icon) are found by their
 * own name too.
 */
export function registerIcons(...icons: Array<IconData | Record<string, IconData>>): void {
  for (const entry of icons) {
    const list: Array<[string | null, IconData]> = isIconData(entry) ? [[null, entry]] : Object.entries(entry);
    for (const [exported, icon] of list) {
      registry.set(icon.name, icon);
      registry.set(`${icon.style}/${icon.name}`, icon);
      if (exported) {
        registry.set(exported, icon);
        registry.set(`${icon.style}/${exported}`, icon);
      }
    }
  }
  failures.clear();
  refreshAll();
}
