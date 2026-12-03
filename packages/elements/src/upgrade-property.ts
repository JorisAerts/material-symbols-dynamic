/** Moves a property set on the instance before the element was defined to its accessor. */
export function upgradeProperty(el: HTMLElement, prop: string): void {
  if (!Object.prototype.hasOwnProperty.call(el, prop)) return;
  const value: unknown = Reflect.get(el, prop);
  Reflect.deleteProperty(el, prop);
  Reflect.set(el, prop, value);
}
