// @vitest-environment happy-dom
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { build, type Plugin } from 'vite';
import { describe, expect, it } from 'vitest';
import { iconPath, setSymbolDefaults, type IconData, type SymbolProps } from '@material-symbols-dynamic/core';
import { Home, Favorite } from '@material-symbols-dynamic/outlined';
import type * as SolidPackage from '@material-symbols-dynamic/solid';
import type * as Solid1Package from '@material-symbols-dynamic/solid-1';
import type * as SveltePackage from '@material-symbols-dynamic/svelte';
import type { MaterialSymbolsOptions } from '@material-symbols-dynamic/vue';
import type { createComponent as solidCreateComponent, render as solidRender } from '@solidjs/web';
import type { createSignal as solidCreateSignal, flush as solidFlush } from 'solid-js';
import type { createSignal as solid1CreateSignal } from 'solid-js-1';
import type { createComponent as solid1CreateComponent, render as solid1Render } from 'solid-js-1/web';
import type { Component as SvelteComponent, flushSync as svelteFlushSync, mount as svelteMount } from 'svelte';

type SolidModule = typeof SolidPackage;
type Solid1Module = typeof Solid1Package;
type SvelteModule = typeof SveltePackage;

interface SvelteComponentModule {
  default: SvelteModule['MaterialSymbol'];
}

interface SetDefaultsModule {
  setSymbolDefaults: typeof setSymbolDefaults;
}

interface SsrProps extends SymbolProps {
  class?: string | undefined;
}
/** Server-renders the framework's <MaterialSymbol> for Home with extra props, returning the HTML. */
type Renderer = (props?: SsrProps) => Promise<string>;

const expected = iconPath(Home, { weight: 300, fill: 1, size: 32 });
const packages = resolve(import.meta.dirname, '../packages');
const svelteSource = join(packages, 'svelte/src/MaterialSymbol.svelte');
const tmpDir = join(packages, 'svelte/.test-tmp');

const importFile = (path: string): Promise<unknown> => import(/* @vite-ignore */ pathToFileURL(path).href);

const writeTmp = (name: string, text: string): string => {
  mkdirSync(tmpDir, { recursive: true });
  const file = join(tmpDir, name);
  writeFileSync(file, text);
  return file;
};

const compileSvelte = async (source: string, generate: 'client' | 'server'): Promise<string> => {
  const { compile } = await import('svelte/compiler');
  return compile(source, { generate, filename: 'Component.svelte' }).js.code;
};
const compileSymbol = (generate: 'client' | 'server') => compileSvelte(readFileSync(svelteSource, 'utf8'), generate);

/** Compiles the Svelte component for SSR to a temporary module, since Node can't import .svelte files. */
const renderSvelte: Renderer = async (props) => {
  const file = writeTmp('MaterialSymbol.server.js', await compileSymbol('server'));
  const { default: Component } = (await importFile(file)) as SvelteComponentModule;
  const { render } = await import('svelte/server');
  return render(Component, { props: { icon: Home, ...props } }).body;
};

/** Solid 1's runtime: the root aliases solid-js 1 as solid-js-1, the same copy packages/solid-1 builds against. */
const solid1Web = () => import('solid-js-1/web');
const solid1Server = async () => (await importFile(join(packages, 'solid-1/dist/server/index.js'))) as Solid1Module;
const solidServer = async () => (await importFile(join(packages, 'solid/dist/server/index.js'))) as SolidModule;

describe('react', () => {
  it('server-renders the interpolated icon with passthrough props', async () => {
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { MaterialSymbol, createSymbol } = await import('@material-symbols-dynamic/react');
    const html = renderToStaticMarkup(
      createElement(MaterialSymbol, { icon: Home, weight: 300, fill: true, size: 32, className: 'nav', title: 'Home' }),
    );
    expect(html).toContain(`d="${expected}"`);
    expect(html).toContain('class="nav"');
    expect(html).toContain('role="img"');
    expect(html).toContain('<title>Home</title>');
    const Heart = createSymbol(Favorite, { weight: 700 });
    expect(renderToStaticMarkup(createElement(Heart))).toContain(
      `d="${iconPath(Favorite, { weight: 700, size: 24 })}"`,
    );
  });
});

describe('vue', () => {
  it('server-renders with fallthrough attrs', async () => {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { MaterialSymbol } = await import('@material-symbols-dynamic/vue');
    const app = createSSRApp({
      render: () => h(MaterialSymbol, { icon: Home, weight: 300, fill: true, size: 32, class: 'nav' }),
    });
    const html = await renderToString(app);
    expect(html).toContain(`d="${expected}"`);
    expect(html).toContain('class="nav"');
    expect(html).toContain('aria-hidden="true"');
  });

  it('accepts a bare `fill` and un-bound numeric attributes in templates', async () => {
    const { createSSRApp } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { MaterialSymbol } = await import('@material-symbols-dynamic/vue');
    const app = createSSRApp({
      components: { MaterialSymbol },
      setup: () => ({ Home }),
      template: '<MaterialSymbol :icon="Home" fill weight="300" size="32" />',
    });
    expect(await renderToString(app)).toContain(`d="${expected}"`);
    const precise = createSSRApp({
      components: { MaterialSymbol },
      setup: () => ({ Home }),
      template: '<MaterialSymbol :icon="Home" precision="3" />',
    });
    expect(await renderToString(precise)).toContain(`d="${iconPath(Home, { size: 24, precision: 3 })}"`);
  });
});

describe('svelte', () => {
  it('compiles and server-renders the component', async () => {
    const body = await renderSvelte({ weight: 300, fill: 1, size: 32, class: 'nav' });
    expect(body).toContain(`d="${expected}"`);
    expect(body).toContain('class="nav"');
  });

  it('declarations resolve under NodeNext, where a relative ./MaterialSymbol.svelte import would not', () => {
    const entry = writeTmp(
      'node-next.ts',
      [
        "import { MaterialSymbol, type MaterialSymbolProps } from '@material-symbols-dynamic/svelte';",
        "import Direct from '@material-symbols-dynamic/svelte/MaterialSymbol.svelte';",
        "import { Home } from '@material-symbols-dynamic/outlined';",
        'export const props: MaterialSymbolProps = { icon: Home, weight: 300 };',
        'export const same: typeof MaterialSymbol = Direct;',
        '// @ts-expect-error -- any would accept this',
        "export const bad: MaterialSymbolProps = { icon: Home, weight: '300' };",
        '// @ts-expect-error -- any would accept this',
        'export const notAny: string = MaterialSymbol;',
      ].join('\n'),
    );
    const program = ts.createProgram([entry], {
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
    });
    const messages = ts
      .getPreEmitDiagnostics(program)
      .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    expect(messages).toEqual([]);
  });
});

describe('solid-1', () => {
  it('server-renders via the compiled SSR build', async () => {
    const { renderToString, createComponent } = await solid1Web();
    const { MaterialSymbol } = await solid1Server();
    const html = renderToString(() =>
      createComponent(MaterialSymbol, { icon: Home, weight: 300, fill: 1, size: 32, title: 'Home' }),
    );
    expect(html).toContain(`d="${expected}"`);
    expect(html).toMatch(/<title[^>]*>Home<\/title>/); // hydratable output adds data-hk to tags
    expect(html).toContain('data-hk='); // without hydration keys the DOM build couldn't hydrate this
  });
});

describe('solid', () => {
  it('server-renders via the compiled SSR build', async () => {
    const { renderToString, createComponent } = await import('@solidjs/web');
    const { MaterialSymbol } = await solidServer();
    const html = renderToString(() =>
      createComponent(MaterialSymbol, { icon: Home, weight: 300, fill: 1, size: 32, title: 'Home' }),
    );
    expect(html).toContain(`d="${expected}"`);
    expect(html).toMatch(/<title[^>]*>Home<\/title>/); // hydratable output adds _hk to tags
    expect(html).toContain(' _hk='); // Solid 2's hydration key attribute
  });
});

describe('createSymbol', () => {
  const bound = iconPath(Favorite, { weight: 700, size: 24 });
  const overridden = iconPath(Favorite, { weight: 200, size: 24 });

  it('react: bound defaults apply, props win, explicit undefined does not erase a default', async () => {
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { createSymbol } = await import('@material-symbols-dynamic/react');
    const Heart = createSymbol(Favorite, { weight: 700 });
    expect(renderToStaticMarkup(createElement(Heart, { weight: undefined }))).toContain(`d="${bound}"`);
    expect(renderToStaticMarkup(createElement(Heart, { weight: 200 }))).toContain(`d="${overridden}"`);
  });

  it('vue: bound defaults apply; attributes win in either spelling', async () => {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { createSymbol } = await import('@material-symbols-dynamic/vue');
    const Heart = createSymbol(Favorite, { weight: 700, opticalSize: 48 });
    const render = (props: Record<string, number | undefined>) =>
      renderToString(createSSRApp({ render: () => h(Heart, props) }));
    expect(await render({})).toContain(`d="${iconPath(Favorite, { weight: 700, opticalSize: 48 })}"`);
    expect(await render({ weight: 200, 'optical-size': 20 })).toContain(
      `d="${iconPath(Favorite, { weight: 200, opticalSize: 20 })}"`,
    );
    expect(await render({ weight: undefined })).toContain(
      `d="${iconPath(Favorite, { weight: 700, opticalSize: 48 })}"`,
    );
  });

  it('svelte: bound defaults apply, props win, explicit undefined does not erase a default', async () => {
    writeTmp('MaterialSymbol.server.js', await compileSymbol('server'));
    const source = readFileSync(join(packages, 'svelte/src/create-symbol.js'), 'utf8');
    const file = writeTmp(
      'create-symbol.server.js',
      source.replace('./MaterialSymbol.svelte', './MaterialSymbol.server.js'),
    );
    const { createSymbol } = (await importFile(file)) as Pick<SvelteModule, 'createSymbol'>;
    const { render } = await import('svelte/server');
    const Heart = createSymbol(Favorite, { weight: 700 });
    expect(render(Heart, { props: {} }).body).toContain(`d="${bound}"`);
    expect(render(Heart, { props: { weight: undefined } }).body).toContain(`d="${bound}"`);
    expect(render(Heart, { props: { weight: 200, class: 'nav' } }).body).toContain(`d="${overridden}"`);
    expect(render(Heart, { props: { class: 'nav' } }).body).toContain('class="nav"');
  });

  it('solid-1: bound defaults apply, props win', async () => {
    const { renderToString, createComponent } = await solid1Web();
    const { createSymbol } = await solid1Server();
    const Heart = createSymbol(Favorite, { weight: 700 });
    expect(renderToString(() => createComponent(Heart, {}))).toContain(`d="${bound}"`);
    expect(renderToString(() => createComponent(Heart, { weight: 200 }))).toContain(`d="${overridden}"`);
  });

  it('solid: bound defaults apply, props win, explicit undefined does not erase a default', async () => {
    const { renderToString, createComponent } = await import('@solidjs/web');
    const { createSymbol } = await solidServer();
    const Heart = createSymbol(Favorite, { weight: 700 });
    expect(renderToString(() => createComponent(Heart, {}))).toContain(`d="${bound}"`);
    expect(renderToString(() => createComponent(Heart, { weight: undefined }))).toContain(`d="${bound}"`);
    expect(renderToString(() => createComponent(Heart, { weight: 200 }))).toContain(`d="${overridden}"`);
  });
});

describe('vue plugin', () => {
  it('registers <MaterialSymbol> globally', async () => {
    const { createSSRApp, h, resolveComponent } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { MaterialSymbolsPlugin } = await import('@material-symbols-dynamic/vue/plugin');
    const app = createSSRApp({
      render: () => h(resolveComponent('MaterialSymbol'), { icon: Home, weight: 300, fill: true, size: 32 }),
    });
    app.use(MaterialSymbolsPlugin);
    expect(await renderToString(app)).toContain(`d="${expected}"`);
  });

  it('symbolDefaultsKey scopes defaults to a subtree without the plugin', async () => {
    const { createSSRApp, h, provide } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { MaterialSymbol, symbolDefaultsKey } = await import('@material-symbols-dynamic/vue');
    const app = createSSRApp({
      setup() {
        provide(symbolDefaultsKey, { weight: 300, fill: 1, size: 32 });
        return () => h(MaterialSymbol, { icon: Home });
      },
    });
    expect(await renderToString(app)).toContain(`d="${expected}"`);
  });
});

describe('part subpaths', () => {
  // Every part is importable on its own, and the barrel re-exports the very same bindings.
  const parts: Record<string, string[]> = {
    react: ['material-symbol', 'create-symbol'],
    vue: ['material-symbol', 'create-symbol', 'plugin'],
  };
  for (const [w, list] of Object.entries(parts)) {
    it(`${w} barrel matches its subpaths`, async () => {
      const barrel = (await import(/* @vite-ignore */ `@material-symbols-dynamic/${w}`)) as Record<string, unknown>;
      for (const part of list) {
        const mod = (await import(/* @vite-ignore */ `@material-symbols-dynamic/${w}/${part}`)) as Record<
          string,
          unknown
        >;
        const keys = Object.keys(mod);
        expect(keys.length).toBeGreaterThan(0);
        for (const k of keys) expect(barrel[k]).toBe(mod[k]);
      }
    });
  }
  for (const name of ['solid-1', 'solid']) {
    it(`${name} barrel matches its subpaths (SSR build)`, async () => {
      const dist = join(packages, name, 'dist/server');
      const barrel = (await importFile(join(dist, 'index.js'))) as SolidModule;
      const sym = (await importFile(join(dist, 'material-symbol.js'))) as Pick<SolidModule, 'MaterialSymbol'>;
      const create = (await importFile(join(dist, 'create-symbol.js'))) as Pick<SolidModule, 'createSymbol'>;
      expect(barrel.MaterialSymbol).toBe(sym.MaterialSymbol);
      expect(barrel.createSymbol).toBe(create.createSymbol);
    });
  }
});

describe('optional app-wide defaults (setSymbolDefaults)', () => {
  const D = { size: 32, weight: 300, fill: 1, grade: -25, opticalSize: 40, precision: 2, color: 'crimson' } as const;
  const clear = {
    size: undefined,
    weight: undefined,
    fill: undefined,
    grade: undefined,
    opticalSize: undefined,
    precision: undefined,
    color: undefined,
  };
  const withD = iconPath(Home, { weight: 300, fill: 1, grade: -25, opticalSize: 40, precision: 2, size: 32 });
  const override = iconPath(Home, { weight: 700, fill: 0, grade: -25, opticalSize: 40, precision: 2, size: 32 });

  const renderers: Record<string, Renderer> = {
    react: async (props) => {
      const { createElement } = await import('react');
      const { renderToStaticMarkup } = await import('react-dom/server');
      const { MaterialSymbol } = await import('@material-symbols-dynamic/react');
      return renderToStaticMarkup(createElement(MaterialSymbol, { icon: Home, ...props }));
    },
    vue: async (props) => {
      const { createSSRApp, h } = await import('vue');
      const { renderToString } = await import('vue/server-renderer');
      const { MaterialSymbol } = await import('@material-symbols-dynamic/vue');
      return renderToString(createSSRApp({ render: () => h(MaterialSymbol, { icon: Home, ...props }) }));
    },
    svelte: renderSvelte,
    'solid-1': async (props) => {
      const { renderToString, createComponent } = await solid1Web();
      const { MaterialSymbol } = await solid1Server();
      return renderToString(() => createComponent(MaterialSymbol, { icon: Home, ...props }));
    },
    solid: async (props) => {
      const { renderToString, createComponent } = await import('@solidjs/web');
      const { MaterialSymbol } = await solidServer();
      return renderToString(() => createComponent(MaterialSymbol, { icon: Home, ...props }));
    },
  };

  for (const [name, render] of Object.entries(renderers)) {
    it(`${name}: uses the defaults, props win, and nothing changes without them`, async () => {
      // The wrappers re-export core's setSymbolDefaults; the Svelte barrel is a .svelte re-export Node can't load.
      const wrapper =
        name === 'svelte'
          ? { setSymbolDefaults }
          : ((await import(/* @vite-ignore */ `@material-symbols-dynamic/${name}`)) as SetDefaultsModule);
      try {
        const plain = await render();
        expect(plain).toContain(`d="${iconPath(Home, { size: 24 })}"`);
        expect(plain).toContain('width="24"');
        expect(plain).toContain('fill="currentColor"');

        wrapper.setSymbolDefaults(D);
        const html = await render();
        expect(html).toContain(`d="${withD}"`);
        expect(html).toContain('width="32"');
        expect(html).toContain('fill="crimson"');

        const over = await render({ weight: 700, fill: false, color: 'navy' });
        expect(over).toContain(`d="${override}"`);
        expect(over).toContain('fill="navy"');
      } finally {
        wrapper.setSymbolDefaults(clear);
      }
    });
  }

  it('vue plugin: defaults are optional', async () => {
    const { createSSRApp, h, resolveComponent } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { MaterialSymbolsPlugin } = await import('@material-symbols-dynamic/vue');
    const render = (opts?: MaterialSymbolsOptions) => {
      const app = createSSRApp({ render: () => h(resolveComponent('MaterialSymbol'), { icon: Home }) });
      app.use(MaterialSymbolsPlugin, opts);
      return renderToString(app);
    };
    expect(await render()).toContain(`d="${iconPath(Home, { size: 24 })}"`);
    expect(await render({ defaults: D })).toContain(`d="${withD}"`);
    // Scoped per app: rendering another app without defaults afterwards is unaffected.
    expect(await render()).toContain(`d="${iconPath(Home, { size: 24 })}"`);
  });

  it('vue plugin: app defaults sit between props and setSymbolDefaults', async () => {
    const { createSSRApp, h, resolveComponent } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const { MaterialSymbolsPlugin } = await import('@material-symbols-dynamic/vue');
    try {
      setSymbolDefaults({ weight: 200, grade: 100 });
      const app = createSSRApp({
        render: () => h(resolveComponent('MaterialSymbol'), { icon: Home, fill: 1 }),
      });
      app.use(MaterialSymbolsPlugin, { defaults: { weight: 600 } });
      expect(await renderToString(app)).toContain(`d="${iconPath(Home, { weight: 600, grade: 100, fill: 1 })}"`);
    } finally {
      setSymbolDefaults({ weight: undefined, grade: undefined });
    }
  });
});

describe('in the DOM', () => {
  interface ClientProps extends SymbolProps {
    icon: IconData;
    'aria-label'?: string | undefined;
    role?: 'presentation' | undefined;
  }

  interface Mounted {
    host: HTMLElement;
    update(props: Partial<ClientProps>): Promise<void> | void;
  }

  type Mount = (props: ClientProps) => Promise<Mounted>;

  // Not an interface: Solid 2's props carry a `data-*` index signature, which interfaces don't satisfy.
  type SolidProps = { [K in keyof ClientProps]: ClientProps[K] };

  interface SolidClient extends Pick<SolidModule, 'MaterialSymbol'> {
    render: typeof solidRender;
    createComponent: typeof solidCreateComponent;
    createSignal: typeof solidCreateSignal;
    flush: typeof solidFlush;
  }

  interface Solid1Client extends Pick<Solid1Module, 'MaterialSymbol'> {
    render: typeof solid1Render;
    createComponent: typeof solid1CreateComponent;
    createSignal: typeof solid1CreateSignal;
  }

  interface PropsControl<Props extends SveltePackage.BoundProps> {
    update?: (next: Partial<Props>) => void;
  }

  interface HarnessProps<Props extends SveltePackage.BoundProps> {
    Component: SvelteComponent<Props>;
    initial: Props;
    control: PropsControl<Props>;
  }

  interface SvelteClient extends Pick<SvelteModule, 'MaterialSymbol' | 'createSymbol'> {
    mount: typeof svelteMount;
    flushSync: typeof svelteFlushSync;
    // One component under two names, typed for each kind of props.
    SymbolHarness: SvelteComponent<HarnessProps<SveltePackage.MaterialSymbolProps>>;
    BoundHarness: SvelteComponent<HarnessProps<SveltePackage.BoundProps>>;
  }

  // Renders `Component` with props the test can change afterwards.
  const HARNESS = `<script>
    let { Component, initial, control } = $props();
    let props = $state.raw(initial);
    control.update = (next) => {
      props = { ...props, ...next };
    };
  </script>
  <Component {...props} />`;

  // What async-loaded icon data looks like before it arrives; the types don't allow it.
  const notLoaded = undefined as unknown as IconData;
  const host = () => document.body.appendChild(document.createElement('div'));

  /**
   * Bundles `modules` (path below packages/ → source, entry first) for the browser and imports the result.
   * Node resolves Solid and Svelte to their server builds, which can't mount; Vite picks the `browser` condition.
   */
  const browserBundle = async (name: string, modules: Record<string, string>): Promise<unknown> => {
    const sources = new Map(Object.entries(modules).map(([path, source]) => [join(packages, path), source]));
    const [entry] = sources.keys();
    const virtual: Plugin = {
      name: 'test-sources',
      enforce: 'pre',
      resolveId: (id, importer) => {
        const path = importer && id.startsWith('.') ? resolve(dirname(importer), id) : id;
        return sources.has(path) ? path : null;
      },
      load: (id) => sources.get(id) ?? null,
    };
    const result = await build({
      configFile: false,
      logLevel: 'silent',
      root: dirname(entry),
      plugins: [virtual],
      build: { write: false, minify: false, lib: { entry, formats: ['es'] } },
    });
    const [output] = Array.isArray(result) ? result : [result];
    if (!('output' in output)) throw new Error(`no bundle for ${name}`);
    return importFile(writeTmp(`${name}.client.js`, output.output[0].code));
  };

  /** The package's own barrel, with the .svelte file swapped for its compiled client module. */
  const svelteClient = async () =>
    (await browserBundle('svelte', {
      'svelte/src/client-entry.js': [
        "export { flushSync, mount } from 'svelte';",
        "export { default as SymbolHarness, default as BoundHarness } from './Harness.svelte';",
        "export * from './index.js';",
      ].join('\n'),
      'svelte/src/Harness.svelte': await compileSvelte(HARNESS, 'client'),
      'svelte/src/MaterialSymbol.svelte': await compileSymbol('client'),
    })) as SvelteClient;

  /** Props object whose values follow `read()`, the way compiled Solid JSX passes dynamic props. */
  const tracked = (initial: ClientProps, read: () => ClientProps): SolidProps =>
    Object.defineProperties(
      {},
      Object.fromEntries(Object.keys(initial).map((k) => [k, { enumerable: true, get: () => read()[k as 'icon'] }])),
    ) as SolidProps;

  const mounts: Record<string, Mount> = {
    react: async (initial) => {
      const { act, createElement } = await import('react');
      const { createRoot } = await import('react-dom/client');
      const { MaterialSymbol } = await import('@material-symbols-dynamic/react');
      Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
      const el = host();
      const root = createRoot(el);
      let props = initial;
      const render = () =>
        act(async () => {
          root.render(createElement(MaterialSymbol, props));
          await Promise.resolve();
        });
      await render();
      return {
        host: el,
        update: (next) => {
          props = { ...props, ...next };
          return render();
        },
      };
    },
    vue: async (initial) => {
      const { createApp, h, nextTick, shallowRef } = await import('vue');
      const { MaterialSymbol } = await import('@material-symbols-dynamic/vue');
      const props = shallowRef(initial);
      const el = host();
      createApp({ render: () => h(MaterialSymbol, props.value) }).mount(el);
      return {
        host: el,
        update: (next) => {
          props.value = { ...props.value, ...next };
          return nextTick();
        },
      };
    },
    svelte: async (initial) => {
      const { mount, flushSync, SymbolHarness, MaterialSymbol } = await svelteClient();
      const el = host();
      const control: PropsControl<SveltePackage.MaterialSymbolProps> = {};
      mount(SymbolHarness, { target: el, props: { Component: MaterialSymbol, initial: { ...initial }, control } });
      return {
        host: el,
        update: (next) => {
          control.update?.(next);
          flushSync();
        },
      };
    },
    'solid-1': async (initial) => {
      const { render, createComponent, createSignal, MaterialSymbol } = (await browserBundle('solid-1', {
        'solid-1/client-entry.js': [
          "export { render, createComponent } from 'solid-js/web';",
          "export { createSignal } from 'solid-js';",
          "export { MaterialSymbol } from './dist/index.js';",
        ].join('\n'),
      })) as Solid1Client;
      const [props, setProps] = createSignal(initial);
      const el = host();
      render(() => createComponent(MaterialSymbol, tracked(initial, props)), el);
      return {
        host: el,
        update: (next) => {
          setProps((current) => ({ ...current, ...next }));
        },
      };
    },
    solid: async (initial) => {
      const { render, createComponent, createSignal, flush, MaterialSymbol } = (await browserBundle('solid', {
        'solid/client-entry.js': [
          "export { render, createComponent } from '@solidjs/web';",
          "export { createSignal, flush } from 'solid-js';",
          "export { MaterialSymbol } from './dist/index.js';",
        ].join('\n'),
      })) as SolidClient;
      const [props, setProps] = createSignal(initial);
      const el = host();
      render(() => createComponent(MaterialSymbol, tracked(initial, props)), el);
      return {
        host: el,
        update: (next) => {
          setProps((current) => ({ ...current, ...next }));
          flush();
        },
      };
    },
  };

  it('svelte: a bound symbol follows prop changes', async () => {
    const { mount, createSymbol, flushSync, BoundHarness } = await svelteClient();
    const el = host();
    const Heart = createSymbol(Favorite, { weight: 700 });
    const control: PropsControl<SveltePackage.BoundProps> = {};
    mount(BoundHarness, { target: el, props: { Component: Heart, initial: { 'aria-label': 'Like' }, control } });
    const d = () => el.querySelector('path')?.getAttribute('d');
    expect(d()).toBe(iconPath(Favorite, { weight: 700, size: 24 }));
    expect(el.querySelector('svg')?.getAttribute('aria-label')).toBe('Like');
    control.update?.({ weight: 200 });
    flushSync();
    expect(d()).toBe(iconPath(Favorite, { weight: 200, size: 24 }));
    control.update?.({ weight: undefined });
    flushSync();
    expect(d()).toBe(iconPath(Favorite, { weight: 700, size: 24 }));
  });

  it('react: forwards refs to the <svg>, from MaterialSymbol and from createSymbol', async () => {
    const { act, createElement, createRef } = await import('react');
    const { createRoot } = await import('react-dom/client');
    const { MaterialSymbol, createSymbol } = await import('@material-symbols-dynamic/react');
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const Heart = createSymbol(Favorite);
    const direct = createRef<SVGSVGElement>();
    const bound = createRef<SVGSVGElement>();
    const root = createRoot(host());
    await act(async () => {
      root.render([
        createElement(MaterialSymbol, { key: 'a', icon: Home, ref: direct }),
        createElement(Heart, { key: 'b', ref: bound }),
      ]);
      await Promise.resolve();
    });
    expect(direct.current).toBeInstanceOf(SVGSVGElement);
    expect(bound.current).toBeInstanceOf(SVGSVGElement);
    expect(bound.current).not.toBe(direct.current);
  });

  const svgOf = (mounted: Mounted) => {
    const svg = mounted.host.querySelector('svg');
    if (!svg) throw new Error('no <svg> rendered');
    return svg;
  };
  const pathOf = (mounted: Mounted) => svgOf(mounted).querySelector('path')?.getAttribute('d');

  describe.each(Object.entries(mounts))('%s', (_name, mount) => {
    it('mounts and re-renders the path when a prop changes', async () => {
      const mounted = await mount({ icon: Home, weight: 300 });
      expect(pathOf(mounted)).toBe(iconPath(Home, { weight: 300, size: 24 }));
      await mounted.update({ weight: 700 });
      expect(pathOf(mounted)).toBe(iconPath(Home, { weight: 700, size: 24 }));
      await mounted.update({ icon: Favorite });
      expect(pathOf(mounted)).toBe(iconPath(Favorite, { weight: 700, size: 24 }));
    });

    it('is hidden from assistive technology only when nothing names it', async () => {
      const plain = svgOf(await mount({ icon: Home }));
      expect(plain.getAttribute('aria-hidden')).toBe('true');
      expect(plain.hasAttribute('role')).toBe(false);

      const titled = svgOf(await mount({ icon: Home, title: 'Home' }));
      expect(titled.hasAttribute('aria-hidden')).toBe(false);
      expect(titled.getAttribute('role')).toBe('img');
      expect(titled.querySelector('title')?.textContent).toBe('Home');

      const labelled = svgOf(await mount({ icon: Home, 'aria-label': 'Close' }));
      expect(labelled.hasAttribute('aria-hidden')).toBe(false);
      expect(labelled.getAttribute('role')).toBe('img');
      expect(labelled.getAttribute('aria-label')).toBe('Close');

      // An empty title (an untranslated string, say) doesn't hide an icon that aria-label names.
      const emptyTitle = svgOf(await mount({ icon: Home, title: '', 'aria-label': 'Close' }));
      expect(emptyTitle.hasAttribute('aria-hidden')).toBe(false);
      expect(emptyTitle.getAttribute('role')).toBe('img');

      const withRole = svgOf(await mount({ icon: Home, role: 'presentation' }));
      expect(withRole.hasAttribute('aria-hidden')).toBe(false);
      expect(withRole.getAttribute('role')).toBe('presentation');
    });

    it('updates width, height and the optical-size-driven path together when size changes', async () => {
      const mounted = await mount({ icon: Home, size: 20 });
      await mounted.update({ size: 48 });
      expect(svgOf(mounted).getAttribute('width')).toBe('48');
      expect(svgOf(mounted).getAttribute('height')).toBe('48');
      expect(pathOf(mounted)).toBe(iconPath(Home, { size: 48 }));
    });

    it('takes precision', async () => {
      const mounted = await mount({ icon: Home, precision: 3 });
      expect(pathOf(mounted)).toBe(iconPath(Home, { size: 24, precision: 3 }));
      await mounted.update({ precision: 0 });
      expect(pathOf(mounted)).toBe(iconPath(Home, { size: 24, precision: 0 }));
    });

    it('renders an empty <svg> until the icon arrives', async () => {
      const mounted = await mount({ icon: notLoaded, size: 32 });
      expect(svgOf(mounted).getAttribute('width')).toBe('32');
      expect(svgOf(mounted).querySelector('path')).toBeNull();
      await mounted.update({ icon: Home });
      expect(pathOf(mounted)).toBe(iconPath(Home, { size: 32 }));
    });
  });
});
