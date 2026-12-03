import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import solid1 from 'eslint-plugin-solid/configs/recommended';
import solid from 'eslint-plugin-solid/configs/v2';
import svelte from 'eslint-plugin-svelte';
import unicorn from 'eslint-plugin-unicorn';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/dist/',
    '_site/',
    'coverage/',
    'fonts/',
    'test/fixtures/',
    'packages/{outlined,rounded,sharp}/',
    'packages/svelte/.test-tmp/',
    'release-notes/',
    '.claude/worktrees/',
  ]),
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  { languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
  {
    plugins: { unicorn },
    rules: {
      'unicorn/prefer-node-protocol': 'error',
      'unicorn/prefer-at': 'error',
      'unicorn/prefer-string-replace-all': 'error',
      'unicorn/prefer-string-starts-ends-with': 'error',
      'unicorn/prefer-string-slice': 'error',
      'unicorn/prefer-includes': 'error',
      'unicorn/prefer-array-flat-map': 'error',
      'unicorn/prefer-array-flat': 'error',
      'unicorn/prefer-array-some': 'error',
      'unicorn/prefer-array-find': 'error',
      'unicorn/prefer-object-from-entries': 'error',
      'unicorn/prefer-structured-clone': 'error',
      'unicorn/prefer-number-properties': 'error',
      'unicorn/prefer-modern-math-apis': 'error',
      'unicorn/prefer-regexp-test': 'error',
      'unicorn/prefer-top-level-await': 'error',
      'unicorn/prefer-optional-catch-binding': 'error',
      'unicorn/no-instanceof-builtins': 'error',
      'unicorn/no-new-array': 'error',
      'unicorn/no-useless-spread': 'error',
      'unicorn/no-useless-promise-resolve-reject': 'error',
      'unicorn/throw-new-error': 'error',
      'unicorn/error-message': 'error',
    },
  },
  {
    rules: {
      '@typescript-eslint/array-type': ['error', { default: 'array-simple' }],
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': { descriptionFormat: '^ .{3,}$' } }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ['scripts/**', 'playground/*.ts', 'test/**', 'packages/solid*/build.mjs', '*.{js,ts}'],
    languageOptions: { globals: globals.node },
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['scripts/**'],
    rules: { 'unicorn/prefer-top-level-await': 'off' },
  },
  {
    files: ['packages/*/src/**'],
    languageOptions: { globals: globals.browser },
    rules: { 'unicorn/prefer-string-replace-all': 'off', 'unicorn/prefer-at': 'off' },
  },
  { files: ['packages/react/src/**'], ...reactHooks.configs.flat.recommended },
  { files: ['packages/solid/src/**/*.{jsx,d.ts}'], ...solid },
  { files: ['packages/solid-1/src/**/*.{jsx,d.ts}'], ...solid1 },
  {
    files: ['packages/svelte/**/*.svelte', 'packages/svelte/**/*.svelte.{js,ts}'],
    extends: [svelte.configs.recommended],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    // Not in any tsconfig.
    files: ['**/*.{js,mjs,jsx,svelte}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  prettier,
  svelte.configs.prettier,
);
