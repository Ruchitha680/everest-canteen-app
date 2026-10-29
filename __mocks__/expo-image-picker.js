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
