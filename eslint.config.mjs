import tseslint from 'typescript-eslint';

export default [
  {
    ignores: ['node_modules/', 'dist/', 'build/', 'coverage/', '.ci-android-bundle/', '**/*.min.js'],
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.config.js', '**/*.config.mjs'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
