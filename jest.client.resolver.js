const presetResolver = require('@react-native/jest-preset/jest/resolver.js');

module.exports = (request, options) => {
  const next = { ...options };

  if (
    options.basedir.includes('react-native-worklets') ||
    request.includes('react-native-worklets')
  ) {
    next.extensions = next.extensions?.filter((ext) => !ext.includes('native'));
  }

  return presetResolver(request, {
    ...next,
    defaultResolver: options.defaultResolver,
  });
};
