type AlphaLowercase =
  | 'a'
  | 'b'
  | 'c'
  | 'd'
  | 'e'
  | 'f'
  | 'g'
  | 'h'
  | 'i'
  | 'j'
  | 'k'
  | 'l'
  | 'm'
  | 'n'
  | 'o'
  | 'p'
  | 'q'
  | 'r'
  | 's'
  | 't'
  | 'u'
  | 'v'
  | 'w'
  | 'x'
  | 'y'
  | 'z';

/** Names the spec reserves (they exist in SVG/MathML). */
export type ForbiddenCustomElementNames =
  | 'annotation-xml'
  | 'color-profile'
  | 'font-face'
  | 'font-face-src'
  | 'font-face-uri'
  | 'font-face-format'
  | 'font-face-name'
  | 'missing-glyph';

/** ASCII the spec disallows: whitespace, controls and punctuation other than - . _ */
type IllegalCharacter =
  | ' '
  | '\t'
  | '\n'
  | '\r'
  | '\f'
  | '\v'
  | '\0'
  | '!'
  | '"'
  | '#'
  | '$'
  | '%'
  | '&'
  | "'"
  | '('
  | ')'
  | '*'
  | '+'
  | ','
  | '/'
  | ':'
  | ';'
  | '<'
  | '='
  | '>'
  | '?'
  | '@'
  | '['
  | '\\'
  | ']'
  | '^'
  | '`'
  | '{'
  | '|'
  | '}'
  | '~';

/**
 * The basic shape: lowercase, starts with a-z, contains a hyphen. A plain type can't exclude the
 * reserved names or illegal characters; `ValidatedCustomElementName<Name>` checks those too.
 */
export type ValidCustomElementName = Lowercase<`${AlphaLowercase}${string}-${string}`>;

/** `Name` if it (every member, for a union) is a valid custom element name, otherwise `never`. */
export type ValidatedCustomElementName<Name extends string> = [Name] extends [ValidCustomElementName]
  ? [Extract<Name, ForbiddenCustomElementNames | `${string}${IllegalCharacter}${string}`>] extends [never]
    ? Name
    : never
  : never;

/** `Name` when valid, otherwise a message type, so the compiler error says what's wrong. */
export type CheckedTagName<Name extends string> = [ValidatedCustomElementName<Name>] extends [never]
  ? `'${Name}' is not a valid custom element name (lowercase, starts with a-z, contains '-', not reserved)`
  : Name;
