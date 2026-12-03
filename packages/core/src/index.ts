// Public API. One module per export and no side effects, so it tree-shakes.
export type {
  AxisRange,
  IconData,
  IconOutline,
  IconStyle,
  OutlineOptions,
  PathOptions,
  ReadonlyTypedArray,
  ResolvedAxes,
  SvgAttributes,
  SvgAttributeValue,
  SvgOptions,
  SymbolAxes,
  SymbolDefaults,
  SymbolProps,
  SymbolSize,
} from './types.js';
export { VIEW_BOX } from './view-box.js';
export { AXIS_RANGES } from './axis-ranges.js';
export { setSymbolDefaults } from './set-symbol-defaults.js';
export { iconOutline } from './icon-outline.js';
export { iconPath } from './icon-path.js';
export { iconSvg } from './icon-svg.js';
export { iconDataUri } from './icon-data-uri.js';
