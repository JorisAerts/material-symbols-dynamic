import type { ComponentObjectPropsOptions, PropType } from 'vue';
import type { IconData, SymbolProps, SymbolSize } from '@material-symbols-dynamic/core';

export interface IconProp {
  icon: IconData;
}

// Typed as numbers; String only keeps un-bound attributes (`weight="300"`) from warning, core parses them.
const axis = [Number, String] as PropType<number>;

/** Every prop except `icon` (what `createSymbol` components take). */
export const boundSymbolProps: ComponentObjectPropsOptions<SymbolProps> = {
  size: [Number, String] as PropType<SymbolSize>,
  color: String,
  // Without `default: undefined` Vue casts an absent Boolean prop to `false`, hiding the app defaults.
  fill: { type: [Boolean, Number] as PropType<boolean | number>, default: undefined },
  weight: axis,
  grade: axis,
  opticalSize: axis,
  title: String,
  precision: axis,
};

export const materialSymbolProps: ComponentObjectPropsOptions<SymbolProps & IconProp> = {
  icon: { type: Object as PropType<IconData>, required: true },
  ...boundSymbolProps,
};
