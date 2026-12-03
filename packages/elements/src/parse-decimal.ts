const DECIMAL = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;

/** A plain decimal number ("300", "-25", "0.5"); undefined for anything else, like "", "0x10" or "1e2". */
export function parseDecimal(text: string | null | undefined): number | undefined {
  const trimmed = text?.trim();
  return trimmed !== undefined && DECIMAL.test(trimmed) ? Number(trimmed) : undefined;
}
