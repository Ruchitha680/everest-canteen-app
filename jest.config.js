module.exports = {
  testTimeout: 60000,
  projects: [
    {
      displayName: 'client',
      preset: 'jest-expo',
      testEnvironment: 'jsdom',
      resolver: '<rootDir>/jest.client.resolver.js',
      roots: ['<rootDir>/client'],
      setupFiles: ['<rootDir>/jest.client.setup.js'],
      moduleNameMapper: {
        '^@react-native-async-storage/async-storage$':
          '@react-native-async-storage/async-storage/jest/async-storage-mock',
        '^lucide-react-native$': '<rootDir>/__mocks__/lucide-react-native.js',
        '^expo-image-picker$': '<rootDir>/__mocks__/expo-image-picker.js',
        '^expo-image-manipulator$':
          '<rootDir>/__mocks__/expo-image-manipulator.js',
        '^expo-file-system$': '<rootDir>/__mocks__/expo-file-system.js',
      },
      testPathIgnorePatterns: ['/node_modules/', '/dist/'],
      collectCoverageFrom: [
        'client/src/**/*.{ts,tsx}',
        'client/app/**/*.{ts,tsx}',
      ],
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|lucide-react-native|react-native-reanimated|react-native-worklets)',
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
