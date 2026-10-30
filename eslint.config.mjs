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
  {
    files: ['client/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.*', 'client/src/theme/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "Property[key.name='fontSize'] > Literal",
          message:
            'Use the shared typography size scale instead of a raw font size.',
        },
        {
          selector: "Property[key.name='lineHeight'] > Literal",
          message:
            'Use the shared typography line-height scale instead of a raw line height.',
        },
        {
          selector:
            "JSXAttribute[name.name='fontSize'] JSXExpressionContainer Literal",
          message:
            'Use the shared typography size scale instead of a raw font size.',
        },
        {
          selector:
            "JSXAttribute[name.name='lineHeight'] JSXExpressionContainer Literal",
          message:
            'Use the shared typography line-height scale instead of a raw line height.',
        },
        {
          selector: "MemberExpression[object.name='fonts']",
          message:
            'Use typography.family tokens instead of importing theme/fonts.',
        },
        {
          selector: "MemberExpression[object.property.name='fonts']",
          message: 'Use theme.typography.family tokens instead of theme.fonts.',
        },
      ],
    },
  },
];
