// Type-level tests: `pnpm typecheck:tests`. Each @ts-expect-error must be an error.
import type { MaterialSymbolElement, MaterialSymbolProperties } from '@material-symbols-dynamic/elements';

declare const el: MaterialSymbolElement;

el.weight = 700;
el.weight = null;
el.weight = undefined;
el.fill = true;
el.fill = 0.5;
el.size = 32;
el.size = '2em';
el.variant = 'rounded';
el.variant = 'custom';
el.opticalSize = 48;
el.precision = 3;
el.name = 'home';
el.label = undefined;

const weight: number | null = el.weight;
const fill: number | boolean | null = el.fill;
const size: number | string | null = el.size;
const props: MaterialSymbolProperties = document.createElement('material-symbol');

// @ts-expect-error weight is a number
el.weight = '700';
// @ts-expect-error fill is a number or boolean
el.fill = 'true';
// @ts-expect-error grade is a number
el.grade = true;
// @ts-expect-error precision is a number
el.precision = '3';
// @ts-expect-error the getter never returns undefined
const noUndefined: undefined = el.weight;
// @ts-expect-error the attribute name is not a property
el['optical-size'] = 48;

export { fill, noUndefined, props, size, weight };
