import { iconPath, VIEW_BOX, type IconData } from '@material-symbols-dynamic/core';
import { sizeInPx, symbolDefaults as D, symbolDefaultsListeners } from '@material-symbols-dynamic/core/internal';
import { adoptHostStyle } from './adopt-host-style.js';
import { SIZE_VAR } from './host-style.js';
import type { MaterialSymbolAttributes } from './material-symbol-attributes.js';
import {
  PROPERTY_ATTRIBUTES,
  type MaterialSymbolProperties,
  type MaterialSymbolVariant,
} from './material-symbol-properties.js';
import { parseDecimal } from './parse-decimal.js';
import { parseFill } from './parse-fill.js';
import { parseSize } from './parse-size.js';
import { refreshAll } from './refresh-all.js';
import { resolveIcon } from './resolve-icon.js';
import { isIconData } from './is-icon-data.js';
import { registryKey } from './registry-key.js';
import { elementClasses, failures, instances } from './state.js';
import { upgradeProperty } from './upgrade-property.js';

const ATTRS = [
  'name',
  'variant',
  'size',
  'weight',
  'fill',
  'grade',
  'optical-size',
  'precision',
  'label',
] as const satisfies ReadonlyArray<keyof MaterialSymbolAttributes>;
/** Attributes that give the host an accessible role or name; author-set ones veto aria-hidden. */
const AUTHOR_NAMING = ['role', 'aria-label', 'aria-labelledby'] as const;
const SVG_NS = 'http://www.w3.org/2000/svg';
/** Properties an app may set before the element is defined. */
const UPGRADED_PROPERTIES = ['icon', ...Object.keys(PROPERTY_ATTRIBUTES)];

/** `detail` of the `symbol-error` event, fired when the icon loader fails for `name`. */
export interface MaterialSymbolErrorDetail {
  name: string;
  variant: string | null;
  error: unknown;
}

export interface MaterialSymbolElementEventMap extends HTMLElementEventMap {
  'symbol-error': CustomEvent<MaterialSymbolErrorDetail>;
}

type Listener<K extends keyof MaterialSymbolElementEventMap> = (
  this: MaterialSymbolElement,
  ev: MaterialSymbolElementEventMap[K],
) => unknown;

/**
 * `<material-symbol name="home" weight="300" fill size="32" label="Home">`
 *
 * Attributes: see MaterialSymbolAttributes; each is also a property (MaterialSymbolProperties).
 * Named icons must be registered (registerIcons) or
 * loadable (setIconLoader); or set `icon` directly. Changes render in a microtask, batched.
 *
 * Without `size` the element is sized by its :host style (24px, or the app default), so CSS can
 * override it. With `label` it is role="img", without it aria-hidden; ARIA attributes and inline
 * width/height you set yourself are left alone.
 */
export interface MaterialSymbolElement extends HTMLElement, MaterialSymbolProperties {
  /** Icon data; takes precedence over the `name` attribute. Set `null` or `undefined` to go back to `name`. */
  get icon(): IconData | null;
  set icon(value: IconData | null | undefined);
  /** Re-resolve the icon by name and re-render (registerIcons and setIconLoader call this). */
  refresh(): void;
  addEventListener<K extends keyof MaterialSymbolElementEventMap>(
    type: K,
    listener: Listener<K>,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener<K extends keyof MaterialSymbolElementEventMap>(
    type: K,
    listener: Listener<K>,
    options?: boolean | EventListenerOptions,
  ): void;
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ): void;
}

/** The element constructor `defineMaterialSymbol` registers. */
export interface MaterialSymbolElementConstructor {
  new (): MaterialSymbolElement;
  readonly observedAttributes: readonly string[];
}

/** Takes the base class as an argument so this module loads without HTMLElement (SSR). */
export function createElementClass(Base: typeof HTMLElement): MaterialSymbolElementConstructor {
  const cls = class extends Base implements MaterialSymbolElement {
    static observedAttributes = [...ATTRS, ...AUTHOR_NAMING];
    private _icon: IconData | null = null;
    /** Set when `icon` was assigned directly; the `name` attribute is then ignored. */
    private _explicit = false;
    /** Registry key `_icon` was resolved for, so a reload of the same name keeps showing it. */
    private _key: string | null = null;
    private _svg: SVGSVGElement | null = null;
    private _path: SVGPathElement | null = null;
    private _title: SVGTitleElement | null = null;
    /** Bumped on every resolve, so a slow load can't overwrite the icon of a newer name. */
    private _token = 0;
    /** Registry key whose load failure this element already reported, so it fires `symbol-error` once. */
    private _errorKey: string | null = null;
    private _needsResolve = true;
    private _queued = false;
    /** Attributes this element wrote, with the value it wrote. */
    private _ownedAttrs = new Map<string, string>();
    /** Inline styles this element wrote, to tell them apart from an author's. */
    private _ownedStyles = new Map<string, string>();
    private _writing = false;

    constructor() {
      super();
      for (const prop of UPGRADED_PROPERTIES) upgradeProperty(this, prop);
    }

    get icon(): IconData | null {
      return this._icon;
    }
    set icon(value: IconData | null | undefined) {
      if (value != null && !isIconData(value)) throw new TypeError('material-symbol: icon must be icon data');
      this._icon = value ?? null;
      this._key = null;
      this._explicit = value != null;
      this._invalidate(!this._explicit);
    }

    get name(): string | null {
      return this.getAttribute('name');
    }
    set name(value: string | null | undefined) {
      this._reflect('name', value);
    }

    get variant(): MaterialSymbolVariant | null {
      return this.getAttribute('variant');
    }
    set variant(value: MaterialSymbolVariant | null | undefined) {
      this._reflect('variant', value);
    }

    get size(): number | string | null {
      return parseSize(this.getAttribute('size')) ?? null;
    }
    set size(value: number | string | null | undefined) {
      this._reflect('size', value);
    }

    get weight(): number | null {
      return parseDecimal(this.getAttribute('weight')) ?? null;
    }
    set weight(value: number | null | undefined) {
      this._reflect('weight', value);
    }

    get fill(): number | boolean | null {
      return parseFill(this.getAttribute('fill')) ?? null;
    }
    set fill(value: number | boolean | null | undefined) {
      this._reflect('fill', value === true ? '' : value);
    }

    get grade(): number | null {
      return parseDecimal(this.getAttribute('grade')) ?? null;
    }
    set grade(value: number | null | undefined) {
      this._reflect('grade', value);
    }

    get opticalSize(): number | null {
      return parseDecimal(this.getAttribute('optical-size')) ?? null;
    }
    set opticalSize(value: number | null | undefined) {
      this._reflect('optical-size', value);
    }

    get precision(): number | null {
      return parseDecimal(this.getAttribute('precision')) ?? null;
    }
    set precision(value: number | null | undefined) {
      this._reflect('precision', value);
    }

    get label(): string | null {
      return this.getAttribute('label');
    }
    set label(value: string | null | undefined) {
      this._reflect('label', value);
    }

    connectedCallback() {
      instances.add(this);
      symbolDefaultsListeners.add(refreshAll);
      if (!this._svg) this._build();
      // Re-resolve: the registry or loader may have changed while detached.
      this._needsResolve = true;
      this._token++;
      this._update();
    }

    disconnectedCallback() {
      instances.delete(this);
    }

    attributeChangedCallback(name: string, oldValue: string | null, value: string | null) {
      if (oldValue === value || this._writing) return;
      this._invalidate(name === 'name' || name === 'variant');
    }

    refresh() {
      this._invalidate(true);
    }

    private _reflect(name: keyof MaterialSymbolAttributes, value: string | number | boolean | null | undefined) {
      if (value === null || value === undefined) this.removeAttribute(name);
      else this.setAttribute(name, String(value));
    }

    /** Schedule a render (and a resolve) in a microtask; nothing happens until connected. */
    private _invalidate(resolve: boolean) {
      if (resolve) {
        this._needsResolve = true;
        this._token++;
      }
      if (this._queued || !this.isConnected) return;
      this._queued = true;
      queueMicrotask(() => {
        if (this._queued) this._update();
      });
    }

    private _update() {
      this._queued = false;
      if (!this.isConnected || !this._svg) return;
      if (this._needsResolve) {
        this._needsResolve = false;
        if (!this._explicit) this._resolve();
      }
      this._render();
    }

    /** Also takes over a declarative shadow root, whose content is replaced. */
    private _build() {
      const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
      root.replaceChildren();
      adoptHostStyle(root);
      this._svg = document.createElementNS(SVG_NS, 'svg');
      this._svg.setAttribute('viewBox', VIEW_BOX);
      this._svg.setAttribute('part', 'svg');
      this._path = document.createElementNS(SVG_NS, 'path');
      this._svg.append(this._path);
      this._title = null;
      root.append(this._svg);
    }

    private _resolve() {
      const token = ++this._token;
      const name = this.getAttribute('name');
      if (!name) {
        this._icon = null;
        this._key = null;
        return;
      }
      const variant = this.getAttribute('variant');
      const key = registryKey(name, variant);
      const result = resolveIcon(name, variant);
      if (result && 'then' in result) {
        if (key !== this._key) {
          this._icon = null;
          this._key = null;
        }
        result.then(
          (icon) => {
            if (token !== this._token || this._explicit) return;
            this._icon = icon;
            this._key = key;
            this._errorKey = null;
            this._invalidate(false);
          },
          (error: unknown) => {
            if (token !== this._token || this._explicit) return;
            this._icon = null;
            this._key = null;
            this._invalidate(false);
            this._reportError(key, name, variant, error);
          },
        );
      } else {
        this._icon = result;
        this._key = result ? key : null;
        if (result) this._errorKey = null;
        else if (failures.has(key) && this._errorKey !== key) {
          // A cached failure: report it too, in a microtask like a fresh one, so listeners added
          // right after connecting still hear it.
          const error = failures.get(key);
          queueMicrotask(() => {
            if (token === this._token && !this._explicit) this._reportError(key, name, variant, error);
          });
        }
      }
    }

    private _reportError(key: string, name: string, variant: string | null, error: unknown) {
      this._errorKey = key;
      const detail: MaterialSymbolErrorDetail = { name, variant, error };
      this.dispatchEvent(new CustomEvent('symbol-error', { detail }));
    }

    /** True if `name` is present and was not written by this element (or was changed since). */
    private _isAuthors(name: string): boolean {
      const value = this.getAttribute(name);
      return value !== null && this._ownedAttrs.get(name) !== value;
    }

    /** Set (or with null, remove) an attribute this element manages, never touching the author's. */
    private _manage(name: string, value: string | null) {
      if (this._isAuthors(name)) {
        this._ownedAttrs.delete(name);
        return;
      }
      this._writing = true;
      try {
        if (value === null) {
          if (this._ownedAttrs.delete(name)) this.removeAttribute(name);
        } else if (this.getAttribute(name) !== value) {
          this._ownedAttrs.set(name, value);
          this.setAttribute(name, value);
        }
      } finally {
        this._writing = false;
      }
    }

    /** Like `_manage`, for inline width/height. */
    private _manageStyle(prop: string, value: string | null) {
      const current = this.style.getPropertyValue(prop);
      if (current && this._ownedStyles.get(prop) !== current) {
        this._ownedStyles.delete(prop);
        return;
      }
      if (value === null) {
        if (this._ownedStyles.delete(prop)) this.style.removeProperty(prop);
      } else {
        this.style.setProperty(prop, value);
        this._ownedStyles.set(prop, this.style.getPropertyValue(prop));
      }
    }

    private _render() {
      if (!this._svg || !this._path) return;
      // An invalid size attribute counts as missing.
      const sizeAttr = parseSize(this.getAttribute('size')) ?? null;
      // The app default goes through the same validation, so an invalid one can't blank the width.
      const defaultSize = D.size === undefined ? undefined : parseSize(String(D.size));
      const rawSize = sizeAttr ?? defaultSize ?? 24;
      const size = sizeInPx(rawSize) ?? rawSize; // px sizes drive optical size
      const cssSize = typeof size === 'number' ? `${size}px` : size;
      // An explicit size attribute is inline; otherwise size through :host.
      this._manageStyle('width', sizeAttr === null ? null : cssSize);
      this._manageStyle('height', sizeAttr === null ? null : cssSize);
      if (sizeAttr === null && defaultSize !== undefined) this.style.setProperty(SIZE_VAR, cssSize);
      else this.style.removeProperty(SIZE_VAR);

      const label = this.getAttribute('label');
      if (label) {
        this._manage('role', 'img');
        this._manage('aria-label', label);
        this._manage('aria-hidden', null);
      } else {
        this._manage('role', null);
        this._manage('aria-label', null);
        const named = AUTHOR_NAMING.some((a) => this._isAuthors(a));
        this._manage('aria-hidden', named ? null : 'true');
      }

      // Missing or invalid attributes fall back to the default.
      const num = (a: keyof MaterialSymbolAttributes) => parseDecimal(this.getAttribute(a));
      const fillAttr = parseFill(this.getAttribute('fill'));
      const fill = typeof fillAttr === 'boolean' ? Number(fillAttr) : (fillAttr ?? D.fill);
      this._svg.setAttribute('fill', D.color ?? 'currentColor');
      this._path.setAttribute(
        'd',
        this._icon
          ? iconPath(this._icon, {
              fill,
              weight: num('weight') ?? D.weight,
              grade: num('grade') ?? D.grade,
              opticalSize: num('optical-size') ?? D.opticalSize,
              size,
              precision: num('precision') ?? D.precision,
            })
          : '',
      );
      if (label) {
        if (!this._title) {
          this._title = document.createElementNS(SVG_NS, 'title');
          this._svg.prepend(this._title);
        }
        this._title.textContent = label;
      } else if (this._title) {
        this._title.remove();
        this._title = null;
      }
    }
  };
  elementClasses.add(cls);
  return cls;
}
