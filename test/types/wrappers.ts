// Type-level tests: `pnpm typecheck:tests`. Each @ts-expect-error must be an error.
import { createElement } from 'react';
import { h, type GlobalComponents } from 'vue';
import type { Component as SvelteComponent, ComponentProps as SvelteComponentProps } from 'svelte';
import { iconOutline, type SymbolProps } from '@material-symbols-dynamic/core';
import { Home } from '@material-symbols-dynamic/outlined';
import * as React from '@material-symbols-dynamic/react';
import * as Vue from '@material-symbols-dynamic/vue';
import * as Svelte from '@material-symbols-dynamic/svelte';
import SvelteDirect from '@material-symbols-dynamic/svelte/MaterialSymbol.svelte';
import * as Solid from '@material-symbols-dynamic/solid';
import * as Solid1 from '@material-symbols-dynamic/solid-1';

type IsAny<T> = 0 extends 1 & T ? true : false;
type VueProps<C extends abstract new (...args: never) => { $props: unknown }> = InstanceType<C>['$props'];

const shared: SymbolProps = { fill: true, weight: 300, grade: 0, opticalSize: 24, size: '1em', color: 'red' };

// Core
const outline = iconOutline(Home, { size: 32 });
export const firstEnd: number | undefined = outline.ends[0];
// @ts-expect-error shared between calls, so read-only
outline.ends[0] = 1;
// @ts-expect-error shared between calls, so read-only
outline.onCurve[0] = 1;

// React
const ReactHome = React.createSymbol(Home, { weight: 300 });
export const reactProps: React.MaterialSymbolProps = {
  icon: Home,
  ...shared,
  title: 'Home',
  role: 'img',
  onClick: (event) => {
    event.preventDefault();
  },
};
createElement(React.MaterialSymbol, reactProps);
createElement(ReactHome, { fill: 1, className: 'nav', 'aria-label': 'Home' });
export const reactBound: React.BoundProps = { ...shared };
// @ts-expect-error fill is the axis, not the colour
createElement(React.MaterialSymbol, { icon: Home, fill: 'red' });
// @ts-expect-error axes are numbers
createElement(React.MaterialSymbol, { icon: Home, weight: '300' });
// @ts-expect-error icon is required
createElement(React.MaterialSymbol, { weight: 300 });
// @ts-expect-error the icon is already bound
createElement(ReactHome, { icon: Home });
// @ts-expect-error unknown prop
createElement(React.MaterialSymbol, { icon: Home, wieght: 300 });
// @ts-expect-error the component renders its own children
export const reactChildren: React.MaterialSymbolProps = { icon: Home, children: 'x' };

// Vue
const VueHome = Vue.createSymbol(Home, { weight: 300 });
Vue.createSymbol(Home, { 'aria-label': 'Home', role: 'img' });
h(VueHome, { fill: 1 });
type VueSymbolProps = VueProps<typeof Vue.MaterialSymbol>;
type VueBoundProps = VueProps<typeof VueHome>;
h(Vue.MaterialSymbol, { icon: Home, ...shared, title: 'Home', class: 'nav', onClick: () => undefined });
export const vueFallThrough: VueSymbolProps = { icon: Home, onClick: () => undefined, width: 20, role: 'img' };
export const vueBound: VueBoundProps = { ...shared, class: 'nav', 'aria-label': 'Home' };
export const vueDeclared: Vue.MaterialSymbolProps = { icon: Home, ...shared };
export const vueBindings: Vue.SymbolBindings = shared;
export const vueGlobal: IsAny<GlobalComponents['MaterialSymbol']> = false;
// @ts-expect-error fill is the axis, not the colour
export const vueFill: VueSymbolProps = { icon: Home, fill: 'red' };
// @ts-expect-error axes are numbers
export const vueWeight: VueSymbolProps = { icon: Home, weight: '300' };
// @ts-expect-error icon is required
export const vueNoIcon: VueSymbolProps = { weight: 300 };
// @ts-expect-error the icon is already bound
export const vueBoundIcon: VueBoundProps = { icon: Home };
// @ts-expect-error unknown prop
export const vueUnknown: VueSymbolProps = { icon: Home, wieght: 300 };

// Svelte
const SvelteHome = Svelte.createSymbol(Home, { weight: 300 });
type SvelteSymbolProps = SvelteComponentProps<typeof Svelte.MaterialSymbol>;
type SvelteBoundProps = SvelteComponentProps<typeof SvelteHome>;
export const svelteBoundComponent: SvelteComponent<Svelte.BoundProps> = SvelteHome;
export const svelteNotAny: IsAny<typeof Svelte.MaterialSymbol> = false;
export const svelteDirect: SvelteComponent<Svelte.MaterialSymbolProps> = SvelteDirect;
export const svelteProps: SvelteSymbolProps = {
  icon: Home,
  ...shared,
  title: 'Home',
  class: 'nav',
  onclick: () => undefined,
};
export const svelteBound: SvelteBoundProps = { ...shared, 'aria-label': 'Home' };
// @ts-expect-error fill is the axis, not the colour
export const svelteFill: SvelteSymbolProps = { icon: Home, fill: 'red' };
// @ts-expect-error axes are numbers
export const svelteWeight: SvelteSymbolProps = { icon: Home, weight: '300' };
// @ts-expect-error icon is required
export const svelteNoIcon: SvelteSymbolProps = { weight: 300 };
// @ts-expect-error the icon is already bound
export const svelteBoundIcon: SvelteBoundProps = { icon: Home };
// @ts-expect-error unknown prop
export const svelteUnknown: SvelteSymbolProps = { icon: Home, wieght: 300 };

// Solid 2
const SolidHome = Solid.createSymbol(Home, { weight: 300 });
Solid.MaterialSymbol({ icon: Home, ...shared, title: 'Home', class: 'nav', onClick: () => undefined });
SolidHome({ fill: 1, 'aria-label': 'Home' });
export const solidBound: Solid.BoundProps = { ...shared };
// @ts-expect-error fill is the axis, not the colour
Solid.MaterialSymbol({ icon: Home, fill: 'red' });
// @ts-expect-error axes are numbers
Solid.MaterialSymbol({ icon: Home, weight: '300' });
// @ts-expect-error icon is required
Solid.MaterialSymbol({ weight: 300 });
// @ts-expect-error the icon is already bound
SolidHome({ icon: Home });
// @ts-expect-error unknown prop
Solid.MaterialSymbol({ icon: Home, wieght: 300 });

// Solid 1
const Solid1Home = Solid1.createSymbol(Home, { weight: 300 });
Solid1.MaterialSymbol({ icon: Home, ...shared, title: 'Home', class: 'nav', onClick: () => undefined });
Solid1Home({ fill: 1, 'aria-label': 'Home' });
export const solid1Bound: Solid1.BoundProps = { ...shared };
// @ts-expect-error fill is the axis, not the colour
Solid1.MaterialSymbol({ icon: Home, fill: 'red' });
// @ts-expect-error axes are numbers
Solid1.MaterialSymbol({ icon: Home, weight: '300' });
// @ts-expect-error icon is required
Solid1.MaterialSymbol({ weight: 300 });
// @ts-expect-error the icon is already bound
Solid1Home({ icon: Home });
// @ts-expect-error unknown prop
Solid1.MaterialSymbol({ icon: Home, wieght: 300 });
