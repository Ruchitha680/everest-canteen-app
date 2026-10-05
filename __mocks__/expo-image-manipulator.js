/**
 * Same reason as `expo-image-picker`: the real module cannot be imported outside
 * a native runtime, and services that transitively import it must still load.
 *
 * Tests that exercise compression override this with their own `jest.mock`.
 */
module.exports = {
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
  manipulateAsync: jest.fn(async (uri) => ({ uri, width: 0, height: 0 })),
};
