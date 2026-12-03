// Optional props must accept an explicit `undefined` under exactOptionalPropertyTypes.
import { iconSvg, iconPath, setSymbolDefaults, type IconData } from '@material-symbols-dynamic/core';
import { Home } from '@material-symbols-dynamic/outlined';
// Type-only: @types/react isn't installed at the root.
import type { MaterialSymbolProps as ReactProps } from '@material-symbols-dynamic/react';
import { createSymbol as reactCreateSymbol } from '@material-symbols-dynamic/react';
import { createApp } from 'vue';
import { MaterialSymbolsPlugin, createSymbol as vueCreateSymbol } from '@material-symbols-dynamic/vue';
import type { MaterialSymbolProps as SvelteProps } from '@material-symbols-dynamic/svelte';
import type { MaterialSymbolProps as SolidProps } from '@material-symbols-dynamic/solid';
import { createSymbol as solidCreateSymbol } from '@material-symbols-dynamic/solid';
import type { MaterialSymbolProps as Solid1Props } from '@material-symbols-dynamic/solid-1';
import { createSymbol as solid1CreateSymbol } from '@material-symbols-dynamic/solid-1';

declare const big: boolean;
const maybeSize = big ? 32 : undefined;
const maybeString = big ? 'x' : undefined;
const maybeNumber = big ? 1 : undefined;
const maybeAttrs = big ? { class: 'icon' } : undefined;
const maybeDefaults = big ? { size: 20 } : undefined;

export const fromCore: IconData = Home;
export const iconWithFill: IconData = { name: 'x', style: 'outlined', data: '', fill: maybeString };

// Core
iconSvg(Home, {
  attrs: maybeAttrs,
  size: maybeSize,
  color: maybeString,
  title: maybeString,
  precision: maybeNumber,
  keepEmpty: undefined,
  fill: undefined,
  weight: maybeNumber,
  grade: maybeNumber,
  opticalSize: maybeNumber,
});
iconPath(Home, { size: maybeSize, precision: maybeNumber, viewBox: maybeNumber, keepEmpty: undefined });
setSymbolDefaults({ size: maybeSize, color: maybeString, precision: maybeNumber, fill: undefined });

// React
export const reactProps: ReactProps = {
  icon: Home,
  size: maybeSize,
  color: maybeString,
  title: maybeString,
  precision: maybeNumber,
  weight: maybeNumber,
};
reactCreateSymbol(Home, { size: maybeSize, title: maybeString });

// Vue
createApp({}).use(MaterialSymbolsPlugin, { defaults: maybeDefaults });
createApp({}).use(MaterialSymbolsPlugin, { defaults: { size: maybeSize, color: maybeString } });
vueCreateSymbol(Home, { size: maybeSize, title: maybeString, precision: maybeNumber });

// Svelte
export const svelteProps: SvelteProps = {
  icon: Home,
  size: maybeSize,
  color: maybeString,
  fill: undefined,
  weight: maybeNumber,
  grade: maybeNumber,
  opticalSize: maybeNumber,
  title: maybeString,
  precision: maybeNumber,
};

// Solid 2
export const solidProps: SolidProps = {
  icon: Home,
  size: maybeSize,
  color: maybeString,
  title: maybeString,
  precision: maybeNumber,
  weight: maybeNumber,
};
solidCreateSymbol(Home, { size: maybeSize, title: maybeString });

// Solid 1
export const solid1Props: Solid1Props = {
  icon: Home,
  size: maybeSize,
  color: maybeString,
  title: maybeString,
  precision: maybeNumber,
  weight: maybeNumber,
};
solid1CreateSymbol(Home, { size: maybeSize, title: maybeString });
