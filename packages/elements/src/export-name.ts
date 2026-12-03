/** 'home' -> 'Home', '3d_rotation' -> 'Icon3dRotation'; the export name the icon packages use. */
export function exportName(name: string): string {
  const pascal = name
    .split(/[_-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
  return /^[0-9]/.test(pascal) ? `Icon${pascal}` : pascal;
}
