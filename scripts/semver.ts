// Version helpers for the release scripts (plain x.y.z versions only).

export type Version = [number, number, number];
export const parse = (v: string): Version => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error(`unsupported version "${v}" (expected x.y.z)`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};
export const compare = (a: string, b: string) => {
  const [x, y] = [parse(a), parse(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};
export type Change = 'breaking' | 'feature' | 'fix';
/** Next version for a change, following semver's 0.x convention (minor is the breaking slot). */
export const bump = (v: string, change: Change) => {
  const [major, minor, patch] = parse(v);
  const level =
    major === 0
      ? change === 'breaking'
        ? 'minor'
        : 'patch'
      : change === 'breaking'
        ? 'major'
        : change === 'feature'
          ? 'minor'
          : 'patch';
  if (level === 'major') return `${major + 1}.0.0`;
  if (level === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
};

/** The versions from `min` (inclusive) up to `below` (exclusive). */
export interface Range {
  min: string;
  below: string;
}
export const formatRange = (r: Range) => `>=${r.min} <${r.below}`;
export const satisfies = (v: string, r: Range) => compare(v, r.min) >= 0 && compare(v, r.below) < 0;
