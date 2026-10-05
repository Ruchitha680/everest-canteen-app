module.exports = {
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
  manipulateAsync: jest.fn(async (uri) => ({ uri, width: 0, height: 0 })),
};
