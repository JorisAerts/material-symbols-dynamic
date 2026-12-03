// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { iconPath, setSymbolDefaults as setCoreDefaults, type IconData } from '@material-symbols-dynamic/core';
import { AccessAlarm, Alarm, Home, Delete, Icon10k } from '@material-symbols-dynamic/outlined';
import { Home as RoundedHome } from '@material-symbols-dynamic/rounded';
import {
  defineMaterialSymbol,
  registerIcons,
  setIconLoader,
  type MaterialSymbolErrorDetail,
} from '@material-symbols-dynamic/elements';
import { loadIcon } from '@material-symbols-dynamic/outlined/dynamic';

defineMaterialSymbol();
const tick = () => new Promise((r) => setTimeout(r, 0));
/** Lets queued renders and loader promises settle. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await tick();
};
const pathOf = (el: Element) => el.shadowRoot!.querySelector('path')!.getAttribute('d');
/** Creates a <material-symbol> with `attrs` (Home registered) and attaches it, which triggers the first render. */
const make = (attrs: Record<string, string> = {}) => {
  registerIcons({ Home });
  const el = document.createElement('material-symbol');
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
};
/** Collects the `detail` of every `symbol-error` event `el` fires. */
const errorsOf = (el: HTMLElementTagNameMap['material-symbol']) => {
  const errors: MaterialSymbolErrorDetail[] = [];
  el.addEventListener('symbol-error', (e) => errors.push(e.detail));
  return errors;
};

afterEach(() => {
  setIconLoader(null);
  document.body.replaceChildren();
});

describe('<material-symbol>', () => {
  it('renders registered icons by name and reacts to attribute changes', async () => {
    registerIcons({ Delete });
    const el = make({ name: 'home', weight: '300' });
    expect(pathOf(el)).toBe(iconPath(Home, { weight: 300, size: 24 }));
    expect(el.getAttribute('aria-hidden')).toBe('true');

    el.setAttribute('fill', '');
    el.setAttribute('size', '40');
    el.setAttribute('label', 'Home');
    await tick();
    expect(pathOf(el)).toBe(iconPath(Home, { weight: 300, fill: 1, size: 40 }));
    expect(el.style.width).toBe('40px');
    expect(el.getAttribute('aria-label')).toBe('Home');

    el.setAttribute('name', 'delete');
    await tick();
    expect(pathOf(el)).toBe(iconPath(Delete, { weight: 300, fill: 1, size: 40 }));
  });

  it('distinguishes styles via the variant attribute', () => {
    registerIcons(RoundedHome);
    const el = make({ name: 'home', variant: 'rounded' });
    expect(pathOf(el)).toBe(iconPath(RoundedHome, { size: 24 }));
  });

  it('finds alias exports by their own name (incl. the Icon prefix of digit names)', () => {
    expect(AccessAlarm).toBe(Alarm); // alias modules re-export the canonical icon
    registerIcons({ AccessAlarm, Icon10k });
    expect(pathOf(make({ name: 'access_alarm' }))).toBe(iconPath(Alarm, { size: 24 }));
    expect(pathOf(make({ name: 'access_alarm', variant: 'outlined' }))).toBe(iconPath(Alarm, { size: 24 }));
    expect(pathOf(make({ name: '10k' }))).toBe(iconPath(Icon10k, { size: 24 }));
  });

  it('lazy-loads unknown names through the loader', async () => {
    setIconLoader((name) => loadIcon(name));
    const el = make({ name: 'rocket_launch' });
    expect(pathOf(el)).toBe('');
    await settle();
    expect(pathOf(el)).toMatch(/^M/);
  });

  it('accepts icon data via the icon property', async () => {
    const el = make();
    el.icon = Delete;
    await tick();
    expect(pathOf(el)).toBe(iconPath(Delete, { size: 24 }));
  });

  it('keeps an icon property set before the element was defined', async () => {
    const el = document.createElement('late-symbol') as HTMLElement & { icon: unknown };
    el.icon = Home;
    document.body.append(el);
    defineMaterialSymbol('late-symbol');
    expect(Object.hasOwn(el, 'icon')).toBe(false);
    expect(el.icon).toBe(Home);
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
    el.icon = Delete;
    await tick();
    expect(pathOf(el)).toBe(iconPath(Delete, { size: 24 }));
  });

  it('takes over an existing (declarative) shadow root', () => {
    const el = document.createElement('dsd-symbol');
    el.attachShadow({ mode: 'open' }).innerHTML = '<span>server-rendered</span>';
    el.setAttribute('name', 'home');
    document.body.append(el);
    registerIcons({ Home });
    defineMaterialSymbol('dsd-symbol');
    expect(el.shadowRoot!.querySelector('span')).toBeNull();
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
  });
});

describe('<material-symbol> properties', () => {
  it('reflect to and from the attributes', async () => {
    registerIcons(RoundedHome);
    const el = make({ name: 'home' });
    expect([el.name, el.variant, el.size, el.weight, el.fill, el.grade, el.opticalSize, el.label]).toEqual([
      'home',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    el.weight = 700;
    el.fill = true;
    el.grade = -25;
    el.opticalSize = 48;
    el.size = 40;
    el.variant = 'rounded';
    el.label = 'Home';
    await tick();
    expect(el.getAttribute('weight')).toBe('700');
    expect(el.getAttribute('fill')).toBe('');
    expect(el.getAttribute('optical-size')).toBe('48');
    expect(el.getAttribute('aria-label')).toBe('Home');
    expect(el.style.width).toBe('40px');
    expect(pathOf(el)).toBe(iconPath(RoundedHome, { weight: 700, fill: 1, grade: -25, opticalSize: 48, size: 40 }));
    expect([el.size, el.weight, el.fill, el.grade, el.opticalSize, el.variant]).toEqual([
      40,
      700,
      true,
      -25,
      48,
      'rounded',
    ]);

    el.fill = false;
    expect(el.getAttribute('fill')).toBe('false');
    expect(el.fill).toBe(false);
    el.fill = 0.5;
    expect(el.fill).toBe(0.5);
    el.size = '2em';
    expect(el.size).toBe('2em');
    el.setAttribute('size', '32px');
    expect(el.size).toBe(32);

    el.weight = null;
    el.fill = undefined;
    el.size = null;
    el.variant = null;
    el.label = null;
    el.grade = null;
    el.opticalSize = undefined;
    await tick();
    for (const a of ['weight', 'fill', 'size', 'variant', 'label', 'grade', 'optical-size']) {
      expect(el.hasAttribute(a)).toBe(false);
    }
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
  });

  it('return null for invalid attribute values', () => {
    const el = make({ name: 'home', weight: '0x10', fill: 'yes', size: 'big', grade: '1e2' });
    expect([el.weight, el.fill, el.size, el.grade]).toEqual([null, null, null, null]);
  });

  it('keeps properties set before the element was defined', () => {
    registerIcons({ Home });
    const el = document.createElement('early-symbol') as HTMLElement & Record<string, unknown>;
    Object.assign(el, { name: 'home', weight: 300, fill: true, size: 32, opticalSize: 40, label: 'Home' });
    document.body.append(el);
    defineMaterialSymbol('early-symbol');
    for (const prop of ['name', 'weight', 'fill', 'size', 'opticalSize', 'label']) {
      expect(Object.hasOwn(el, prop)).toBe(false);
    }
    expect(el.getAttribute('weight')).toBe('300');
    expect(el.getAttribute('optical-size')).toBe('40');
    expect(el.getAttribute('aria-label')).toBe('Home');
    expect(pathOf(el)).toBe(iconPath(Home, { weight: 300, fill: 1, opticalSize: 40, size: 32 }));
  });
});

describe('<material-symbol> icon loader', () => {
  it('loads nothing before connecting, and batches name + variant into one call', async () => {
    const loader = vi.fn(() => Home);
    setIconLoader(loader);
    const el = document.createElement('material-symbol');
    el.setAttribute('name', 'batch_a');
    el.setAttribute('variant', 'rounded');
    await settle();
    expect(loader).not.toHaveBeenCalled();
    document.body.append(el);
    await settle();
    expect(loader.mock.calls).toEqual([['batch_a', 'rounded']]);

    el.setAttribute('name', 'batch_b');
    el.setAttribute('variant', 'sharp');
    await settle();
    expect(loader.mock.calls).toEqual([
      ['batch_a', 'rounded'],
      ['batch_b', 'sharp'],
    ]);
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
  });

  it('clears the icon and fires symbol-error once when loading fails, without retrying', async () => {
    const error = new Error('not found');
    const loader = vi.fn(() => Promise.reject(error));
    setIconLoader(loader);
    const el = make({ name: 'home' });
    const errors = errorsOf(el);
    expect(pathOf(el)).toMatch(/^M/);
    el.setAttribute('name', 'missing_a');
    await settle();
    expect(pathOf(el)).toBe('');
    expect(errors).toEqual([{ name: 'missing_a', variant: null, error }]);

    // Re-renders and other elements with the same name hit the cached failure.
    el.refresh();
    setCoreDefaults({ weight: 300 });
    setCoreDefaults({ weight: undefined });
    const other = document.createElement('material-symbol');
    other.setAttribute('name', 'missing_a');
    document.body.append(other);
    const otherErrors = errorsOf(other);
    await settle();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(1);
    // Each element reports the failure once, the later one from the cache.
    expect(otherErrors).toEqual([{ name: 'missing_a', variant: null, error }]);

    // A new loader or a registry change clears the cache.
    setIconLoader(loader);
    await settle();
    expect(loader).toHaveBeenCalledTimes(2);
    registerIcons({ Delete });
    await settle();
    expect(loader).toHaveBeenCalledTimes(3);
  });

  it('treats a synchronously throwing loader as a failure', async () => {
    const error = new Error('sync');
    setIconLoader(() => {
      throw error;
    });
    const el = document.createElement('material-symbol');
    const errors = errorsOf(el);
    el.setAttribute('name', 'throws_sync');
    expect(() => document.body.append(el)).not.toThrow();
    await settle();
    expect(errors).toEqual([{ name: 'throws_sync', variant: null, error }]);
    expect(pathOf(el)).toBe('');
  });

  it('treats a loader result that is not icon data as a failure', async () => {
    setIconLoader(() => undefined as unknown as IconData);
    const el = document.createElement('material-symbol');
    const errors = errorsOf(el);
    el.setAttribute('name', 'returns_nothing');
    document.body.append(el);
    await settle();
    expect(errors).toHaveLength(1);
    expect(errors[0].error).toBeInstanceOf(TypeError);
  });

  it('ignores a late result from a loader that was replaced', async () => {
    let resolveOld!: (icon: IconData) => void;
    setIconLoader(() => new Promise<IconData>((r) => (resolveOld = r)));
    const el = make({ name: 'swapped' });
    await settle();
    setIconLoader(() => Delete);
    await settle();
    resolveOld(Home);
    await settle();
    expect(pathOf(el)).toBe(iconPath(Delete, { size: 24 }));
    expect(pathOf(make({ name: 'swapped' }))).toBe(iconPath(Delete, { size: 24 }));
  });

  it('fires no symbol-error when an explicit icon was set in the meantime', async () => {
    let rejectLoad!: (err: Error) => void;
    setIconLoader(() => new Promise<IconData>((_, reject) => (rejectLoad = reject)));
    const el = make({ name: 'explicit_wins' });
    const errors = errorsOf(el);
    await settle();
    el.icon = Delete;
    rejectLoad(new Error('late'));
    await settle();
    expect(errors).toEqual([]);
    expect(pathOf(el)).toBe(iconPath(Delete, { size: 24 }));
  });
});

describe('<material-symbol> reconnecting', () => {
  it('picks up icons registered while it was detached', () => {
    const el = document.createElement('material-symbol');
    el.setAttribute('name', 'reattach_me');
    document.body.append(el);
    expect(pathOf(el)).toBe('');
    el.remove();
    registerIcons({ reattach_me: Delete });
    document.body.append(el);
    expect(pathOf(el)).toBe(iconPath(Delete, { size: 24 }));
  });

  it('asks a loader set while it was detached, not the old one', async () => {
    let resolveOld!: (icon: IconData) => void;
    setIconLoader(() => new Promise<IconData>((r) => (resolveOld = r)));
    const el = make({ name: 'detached_load' });
    await settle();
    el.remove();
    setIconLoader(() => Delete);
    resolveOld(Home);
    document.body.append(el);
    await settle();
    expect(pathOf(el)).toBe(iconPath(Delete, { size: 24 }));
  });
});

describe('<material-symbol> icon property', () => {
  it('falls back to name for undefined as well as null', async () => {
    const el = make({ name: 'home' });
    el.icon = Delete;
    await tick();
    expect(pathOf(el)).toBe(iconPath(Delete, { size: 24 }));
    el.icon = undefined;
    await settle();
    expect(el.icon).toBe(Home);
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
  });

  it('rejects a value that is not icon data, keeping the current icon', async () => {
    const el = make({ name: 'home' });
    expect(() => {
      el.icon = { name: 'bogus' } as unknown as IconData;
    }).toThrow(TypeError);
    await settle();
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
  });
});

describe('<material-symbol> optional defaults', () => {
  it('applies defaults (also to elements already on the page); attributes win', async () => {
    const { setSymbolDefaults } = await import('@material-symbols-dynamic/elements');
    const el = make({ name: 'home' });
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
    try {
      setSymbolDefaults({ size: 32, weight: 300, fill: 1, color: 'crimson' });
      await tick();
      expect(pathOf(el)).toBe(iconPath(Home, { weight: 300, fill: 1, size: 32 }));
      // Defaults go through :host, not inline width, so page CSS still wins.
      expect(el.style.width).toBe('');
      expect(el.style.getPropertyValue('--_material-symbol-size')).toBe('32px');
      expect(el.shadowRoot!.querySelector('svg')!.getAttribute('fill')).toBe('crimson');
      el.setAttribute('weight', '700');
      el.setAttribute('fill', 'false');
      await tick();
      expect(pathOf(el)).toBe(iconPath(Home, { weight: 700, fill: 0, size: 32 }));
    } finally {
      setSymbolDefaults({ size: undefined, weight: undefined, fill: undefined, color: undefined });
    }
    await tick();
    expect(pathOf(el)).toBe(iconPath(Home, { weight: 700, size: 24 }));
  });

  it("re-renders on core's setSymbolDefaults too", async () => {
    const el = make({ name: 'home' });
    try {
      setCoreDefaults({ weight: 200 });
      await tick();
      expect(pathOf(el)).toBe(iconPath(Home, { weight: 200, size: 24 }));
    } finally {
      setCoreDefaults({ weight: undefined });
    }
  });
});

describe('<material-symbol> sizing and styles', () => {
  it('shares one adopted stylesheet instead of a <style> per instance', () => {
    const a = make({ name: 'home' });
    const b = make({ name: 'home' });
    expect(a.shadowRoot!.querySelector('style')).toBeNull();
    expect(a.shadowRoot!.adoptedStyleSheets).toHaveLength(1);
    expect(a.shadowRoot!.adoptedStyleSheets[0]).toBe(b.shadowRoot!.adoptedStyleSheets[0]);
    const css = [...a.shadowRoot!.adoptedStyleSheets[0].cssRules].map((r) => r.cssText).join('');
    expect(css).toContain('--_material-symbol-size');
  });

  it('sets no inline size without a size attribute, and clears it when the attribute goes', async () => {
    const el = make({ name: 'home' });
    expect(el.style.width).toBe('');
    el.setAttribute('size', '40');
    await tick();
    expect(el.style.width).toBe('40px');
    expect(el.style.height).toBe('40px');
    el.removeAttribute('size');
    await tick();
    expect(el.style.width).toBe('');
    expect(el.style.height).toBe('');
  });

  it('keeps an inline size the author set, also with a size attribute', async () => {
    const el = document.createElement('material-symbol');
    el.style.width = '3em';
    el.setAttribute('name', 'home');
    document.body.append(el);
    expect(el.style.width).toBe('3em');
    el.setAttribute('size', '40');
    await tick();
    expect(el.style.width).toBe('3em');
    expect(el.style.height).toBe('40px');
    expect(pathOf(el)).toBe(iconPath(Home, { size: 40 }));
  });

  it('treats "32px" like "32" (px, drives optical size)', () => {
    expect(pathOf(make({ name: 'home', size: '32px' }))).toBe(iconPath(Home, { size: 32 }));
  });

  it('ignores empty or non-numeric axis attributes instead of reading them as 0', () => {
    expect(pathOf(make({ name: 'home', weight: '', grade: 'abc', 'optical-size': ' ' }))).toBe(
      iconPath(Home, { size: 24 }),
    );
  });

  it('accepts only plain decimal numbers for the axes', () => {
    expect(pathOf(make({ name: 'home', weight: '0x10', grade: '1e2', 'optical-size': 'Infinity', fill: '0x1' }))).toBe(
      iconPath(Home, { size: 24 }),
    );
    expect(pathOf(make({ name: 'home', weight: ' 300 ', grade: '-25', fill: '.5' }))).toBe(
      iconPath(Home, { weight: 300, grade: -25, fill: 0.5, size: 24 }),
    );
  });

  it('uses the precision attribute over the default, and the default when it is missing or invalid', async () => {
    const el = make({ name: 'home', precision: '3' });
    expect(el.precision).toBe(3);
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24, precision: 3 }));
    try {
      setCoreDefaults({ precision: 0 });
      await tick();
      expect(pathOf(el)).toBe(iconPath(Home, { size: 24, precision: 3 }));
      el.precision = null;
      await tick();
      expect(el.hasAttribute('precision')).toBe(false);
      expect(pathOf(el)).toBe(iconPath(Home, { size: 24, precision: 0 }));
      el.setAttribute('precision', '1e2');
      await tick();
      expect(el.precision).toBeNull();
      expect(pathOf(el)).toBe(iconPath(Home, { size: 24, precision: 0 }));
    } finally {
      setCoreDefaults({ precision: undefined });
    }
  });

  it('ignores an invalid app-wide default size instead of writing it into the host style', async () => {
    const el = make({ name: 'home' });
    try {
      setCoreDefaults({ size: 'not a length' });
      await tick();
      expect(el.style.getPropertyValue('--_material-symbol-size')).toBe('');
      expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
    } finally {
      setCoreDefaults({ size: undefined });
    }
  });

  it('treats an invalid size attribute as missing, so the default size still applies', async () => {
    const el = make({ name: 'home', size: '0x10' });
    expect(el.style.width).toBe('');
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
    try {
      setCoreDefaults({ size: 32 });
      await tick();
      expect(el.style.getPropertyValue('--_material-symbol-size')).toBe('32px');
      expect(pathOf(el)).toBe(iconPath(Home, { size: 32 }));
      for (const size of ['1e2', '-5', 'big']) {
        el.setAttribute('size', size);
        await tick();
        expect(el.style.width).toBe('');
        expect(pathOf(el)).toBe(iconPath(Home, { size: 32 }));
      }
      el.setAttribute('size', '2em');
      await tick();
      expect(el.style.width).toBe('2em');
      expect(el.style.getPropertyValue('--_material-symbol-size')).toBe('');
    } finally {
      setCoreDefaults({ size: undefined });
    }
  });
});

describe('<material-symbol> accessibility', () => {
  it('is aria-hidden without a label, and role="img" with one', async () => {
    const el = make({ name: 'home' });
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.hasAttribute('role')).toBe(false);
    el.setAttribute('label', 'Home');
    await tick();
    expect(el.getAttribute('role')).toBe('img');
    expect(el.getAttribute('aria-label')).toBe('Home');
    expect(el.hasAttribute('aria-hidden')).toBe(false);
    el.removeAttribute('label');
    await tick();
    expect(el.hasAttribute('role')).toBe(false);
    expect(el.hasAttribute('aria-label')).toBe(false);
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  it("leaves the author's role and name alone and doesn't hide a named control", async () => {
    const el = make({ name: 'close', role: 'button', tabindex: '0', 'aria-label': 'Close' });
    expect(el.getAttribute('role')).toBe('button');
    expect(el.getAttribute('aria-label')).toBe('Close');
    expect(el.hasAttribute('aria-hidden')).toBe(false);
    el.setAttribute('weight', '700'); // forces a re-render
    await tick();
    expect(el.getAttribute('role')).toBe('button');
    expect(el.getAttribute('aria-label')).toBe('Close');
  });

  it('un-hides when the author names it later, and hides again when the name goes', async () => {
    const el = make({ name: 'home' });
    expect(el.getAttribute('aria-hidden')).toBe('true');
    el.setAttribute('aria-label', 'Go home');
    await tick();
    expect(el.hasAttribute('aria-hidden')).toBe(false);
    el.removeAttribute('aria-label');
    await tick();
    expect(el.getAttribute('aria-hidden')).toBe('true');
    el.setAttribute('aria-labelledby', 'x');
    await tick();
    expect(el.hasAttribute('aria-hidden')).toBe(false);
  });

  it("respects the author's aria-hidden", () => {
    const el = make({ name: 'home', 'aria-hidden': 'false' });
    expect(el.getAttribute('aria-hidden')).toBe('false');
  });
});

describe('defineMaterialSymbol(tagName)', () => {
  it('registers the element under a custom name', () => {
    registerIcons({ Home });
    const cls = defineMaterialSymbol('app-icon');
    expect(customElements.get('app-icon')).toBe(cls);
    expect(defineMaterialSymbol('app-icon')).toBe(cls); // idempotent
    const el = document.createElement('app-icon');
    el.setAttribute('name', 'home');
    document.body.append(el);
    expect(pathOf(el)).toBe(iconPath(Home, { size: 24 }));
  });

  it('returns undefined (and warns) when another element holds the tag', () => {
    customElements.define('foreign-icon', class extends HTMLElement {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      expect(defineMaterialSymbol('foreign-icon')).toBeUndefined();
      expect(warn).toHaveBeenCalledOnce();
    } finally {
      warn.mockRestore();
    }
  });
});
