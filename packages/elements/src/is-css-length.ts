let probe: CSSStyleDeclaration | undefined;

/** Whether `value` is accepted as a CSS width (CSS.supports isn't reliable everywhere). */
export function isCssLength(value: string): boolean {
  probe ??= document.createElement('div').style;
  probe.setProperty('width', value);
  const valid = probe.getPropertyValue('width') !== '';
  probe.removeProperty('width');
  return valid;
}
