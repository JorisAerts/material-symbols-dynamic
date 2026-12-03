import type { IconData } from '@material-symbols-dynamic/core';

export function isIconData(value: unknown): value is IconData {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as IconData).name === 'string' &&
    typeof (value as IconData).data === 'string'
  );
}
