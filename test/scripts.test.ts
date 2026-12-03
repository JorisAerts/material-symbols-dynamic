import { describe, expect, it } from 'vitest';
import { resolveRequest } from '../playground/resolve-request.ts';
import { bump } from '../scripts/semver.ts';

describe('release version bumps', () => {
  it('follows semver, with minor as the breaking slot on 0.x', () => {
    expect(bump('0.1.4', 'breaking')).toBe('0.2.0');
    expect(bump('0.1.4', 'feature')).toBe('0.1.5');
    expect(bump('0.1.4', 'fix')).toBe('0.1.5');
    expect(bump('1.2.3', 'breaking')).toBe('2.0.0');
    expect(bump('1.2.3', 'feature')).toBe('1.3.0');
    expect(bump('1.2.3', 'fix')).toBe('1.2.4');
  });
});

describe('playground server paths', () => {
  it('serves only the page, its logo, the core runtime, icon modules and the icon metadata', () => {
    expect(resolveRequest('/')).toBe('playground/index.html');
    expect(resolveRequest('/logo.svg')).toBe('logo.svg');
    expect(resolveRequest('/fonts/metadata.json')).toBe('fonts/metadata.json');
    expect(resolveRequest('/packages/core/dist/index.js')).toBe('packages/core/dist/index.js');
    expect(resolveRequest('/packages/rounded/icons/home.js')).toBe('packages/rounded/icons/home.js');
    expect(resolveRequest('/packages/sharp/names.js')).toBe('packages/sharp/names.js');
  });

  it.each([
    '/.git/config',
    '/package.json',
    '/fonts/lock.json',
    '/fonts/outlined.ttf',
    '/.env',
    '/packages/core/src/index.ts',
    '/..%2fmaterial-symbols-dynamic-zz%2fx',
    '/packages/outlined/icons/..%2f..%2f..%2fpackage.json',
    '/packages/core/dist/..%2f..%2f..%2f.git%2fconfig',
    '/%E0%A4%A',
  ])('refuses %s', (path) => {
    expect(resolveRequest(path)).toBeNull();
  });
});
