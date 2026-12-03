import { computed, defineComponent, h, inject } from 'vue';
import {
  iconPath,
  VIEW_BOX,
  type IconData,
  type SymbolDefaults,
  type SymbolProps,
} from '@material-symbols-dynamic/core';
import { symbolDefaults } from '@material-symbols-dynamic/core/internal';
import { materialSymbolProps, type IconProp } from './material-symbol-props.js';
import { symbolDefaultsKey } from './defaults-key.js';
import type { MaterialSymbolComponent } from './types.js';

/**
 * <MaterialSymbol :icon="Home" :weight="300" fill :size="32" title="Home" />
 * Other attributes (class, style, listeners) fall through to the <svg>.
 */
export const MaterialSymbol: MaterialSymbolComponent = defineComponent(
  (props: SymbolProps & IconProp, { attrs }) => {
    // Precedence: prop, app defaults (plugin), setSymbolDefaults, built-in.
    const appDefaults = inject(symbolDefaultsKey, undefined);
    const pick = <K extends keyof SymbolDefaults>(k: K): SymbolDefaults[K] => appDefaults?.[k] ?? symbolDefaults[k];
    const size = computed(() => props.size ?? pick('size') ?? 24);
    const d = computed(() => {
      // Typed as required, but an icon that is still loading shouldn't take the tree down.
      const icon = props.icon as IconData | null | undefined;
      if (!icon) return undefined;
      return iconPath(icon, {
        fill: props.fill ?? pick('fill'),
        weight: props.weight ?? pick('weight'),
        grade: props.grade ?? pick('grade'),
        opticalSize: props.opticalSize ?? pick('opticalSize'),
        size: size.value,
        precision: props.precision ?? pick('precision'),
      });
    });
    return () => {
      const named = [props.title, attrs['aria-label'], attrs['aria-labelledby']].some(Boolean);
      return h(
        'svg',
        {
          xmlns: 'http://www.w3.org/2000/svg',
          width: size.value,
          height: size.value,
          viewBox: VIEW_BOX,
          fill: props.color ?? pick('color') ?? 'currentColor',
          role: named ? 'img' : undefined,
          'aria-hidden': named || attrs['role'] ? undefined : 'true',
        },
        [props.title ? h('title', props.title) : null, d.value === undefined ? null : h('path', { d: d.value })],
      );
    };
  },
  { name: 'MaterialSymbol', props: materialSymbolProps },
);
