class File {
  static sizes = new Map();
  static deletedUris = [];

  constructor(uri) {
    this.uri = uri;
  }

  static __setSize(uri, size) {
    File.sizes.set(uri, size);
  }

  static __reset() {
    File.sizes.clear();
    File.deletedUris.length = 0;
  }

  static __getDeletedUris() {
    return [...File.deletedUris];
  }

  get size() {
    return File.sizes.get(this.uri) ?? 1024;
  }

  async bytes() {
    return new Uint8Array([1, 2, 3]);
  }

  bytesSync() {
    return new Uint8Array([1, 2, 3]);
  }

  delete() {
    File.deletedUris.push(this.uri);
  }
}

module.exports = { File };
