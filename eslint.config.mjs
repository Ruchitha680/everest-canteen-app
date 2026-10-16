import tseslint from 'typescript-eslint';

export default [
  {
    ignores: [
      'node_modules/',
      '**/node_modules/',
      '**/dist/',
      '**/build/',
      '**/coverage/',
      '.ci-android-bundle/',
      '**/*.min.js',
      'client/public/firebase-messaging-sw.js',
      'client/public/firebase-config.json',
    ],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-empty': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['**/*.config.js', '**/*.config.mjs'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
