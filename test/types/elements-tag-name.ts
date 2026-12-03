// Type-level tests: `pnpm typecheck:tests`. Each @ts-expect-error must be an error.
import {
  defineMaterialSymbol,
  type CheckedTagName,
  type ValidatedCustomElementName,
  type ValidCustomElementName,
} from '@material-symbols-dynamic/elements';

defineMaterialSymbol();
defineMaterialSymbol('material-symbol');
defineMaterialSymbol('app-icon');
defineMaterialSymbol('x-1');
defineMaterialSymbol('my-icon.v2_beta');
defineMaterialSymbol('emotion-😍');

// @ts-expect-error no hyphen
defineMaterialSymbol('icon');
// @ts-expect-error uppercase
defineMaterialSymbol('App-Icon');
// @ts-expect-error must start with a-z
defineMaterialSymbol('1-icon');
// @ts-expect-error must start with a-z
defineMaterialSymbol('-icon');
// @ts-expect-error reserved
defineMaterialSymbol('font-face');
// @ts-expect-error illegal character
defineMaterialSymbol('my icon-x');
// @ts-expect-error illegal character
defineMaterialSymbol('my-icon!');
// @ts-expect-error illegal character
defineMaterialSymbol('my-<icon>');

declare const dynamic: string;
// @ts-expect-error a plain string can't be checked; cast it if you know it's valid
defineMaterialSymbol(dynamic);
defineMaterialSymbol(dynamic as 'my-icon');
defineMaterialSymbol(dynamic as ValidCustomElementName);
defineMaterialSymbol(dynamic as 'app-icon' | 'my-icon');
// @ts-expect-error a union with an invalid member
defineMaterialSymbol(dynamic as 'app-icon' | 'Bad');
// @ts-expect-error a union with a reserved member
defineMaterialSymbol(dynamic as 'app-icon' | 'font-face');

const ok: ValidatedCustomElementName<'app-icon'> = 'app-icon';
const bad: [ValidatedCustomElementName<'annotation-xml'>] extends [never] ? true : false = true;
const badUnion: [ValidatedCustomElementName<'app-icon' | 'icon'>] extends [never] ? true : false = true;
const checked: CheckedTagName<'app-icon'> = 'app-icon';
// @ts-expect-error CheckedTagName of an invalid name is the error message, not the name
const unchecked: CheckedTagName<'icon'> = 'icon';
export { bad, badUnion, checked, ok, unchecked };
