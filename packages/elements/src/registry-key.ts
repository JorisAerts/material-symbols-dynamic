/** Registry key of `name`: `style/name` with a variant, else the bare name. */
export function registryKey(name: string, variant: string | null): string {
  return variant ? `${variant}/${name}` : name;
}
