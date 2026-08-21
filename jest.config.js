module.exports = {
  preset: 'jest-expo',
  testEnvironment: 'jsdom',
  collectCoverageFrom: ['client/src/**/*.{ts,tsx}', 'client/app/**/*.{ts,tsx}'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg)',
  ],
};
