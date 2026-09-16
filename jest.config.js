module.exports = {
  testTimeout: 60000,
  projects: [
    {
      displayName: 'client',
      preset: 'jest-expo',
      testEnvironment: 'jsdom',
      roots: ['<rootDir>/client'],
      setupFiles: ['<rootDir>/jest.client.setup.js'],
      moduleNameMapper: {
        '^@react-native-async-storage/async-storage$':
          '@react-native-async-storage/async-storage/jest/async-storage-mock',
        '^lucide-react-native$':
          '<rootDir>/__mocks__/lucide-react-native.js',
      },
      testPathIgnorePatterns: ['/node_modules/', '/dist/'],
      collectCoverageFrom: [
        'client/src/**/*.{ts,tsx}',
        'client/app/**/*.{ts,tsx}',
      ],
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|lucide-react-native)',
      ],
    },
    {
      displayName: 'server',
      testEnvironment: 'node',
      roots: ['<rootDir>/server'],
      testPathIgnorePatterns: ['/node_modules/', '/dist/'],
      collectCoverageFrom: ['server/src/**/*.ts'],
      transform: {
        '^.+\\.[tj]sx?$': [
          'babel-jest',
          { configFile: './babel.server.config.js' },
        ],
      },
    },
  ],
};
