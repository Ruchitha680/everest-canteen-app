/**
 * Importing the real `expo-image-picker` pulls in `expo-constants`, which needs
 * a dev-client runtime that a test runner does not have. Services that merely
 * transitively import it must still load, so the module resolves to this stub.
 *
 * Tests that exercise the picker override these with their own `jest.mock`.
 */
module.exports = {
  MediaType: { Images: 'images', Video: 'video', LivePhotos: 'livePhotos' },
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({
    granted: false,
    status: 'denied',
  })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: true,
    assets: null,
  })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
};
