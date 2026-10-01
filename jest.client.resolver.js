/**
 * `react-native-worklets` ships a Jest resolver that strips `.native`
 * extensions while resolving that package. Without it, `NativeWorklets.native.ts`
 * loads and dereferences an absent native module
 * ("Cannot read properties of undefined (reading 'loadUnpackers')"), so every
 * suite importing Reanimated fails to run.
 *
 * The preset's own resolver is kept in the chain: it relaxes the `react-native`
 * package `exports` map so subpath imports such as `react-native/jest/...`
 * still resolve.
 */
const presetResolver = require('@react-native/jest-preset/jest/resolver.js');

/** @type {import('jest-resolve').SyncResolver} */
module.exports = (request, options) => {
  const next = { ...options };

  if (
    options.basedir.includes('react-native-worklets') ||
    request.includes('react-native-worklets')
  ) {
    next.extensions = next.extensions?.filter((ext) => !ext.includes('native'));
  }

  // Keep Jest's real resolver last; `presetResolver` reads `defaultResolver`.
  return presetResolver(request, {
    ...next,
    defaultResolver: options.defaultResolver,
  });
};
