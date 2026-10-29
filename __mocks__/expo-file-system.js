class File {
  constructor(uri) {
    this.uri = uri;
  }

  async bytes() {
    return new Uint8Array([1, 2, 3]);
  }

  bytesSync() {
    return new Uint8Array([1, 2, 3]);
  }
}

module.exports = { File };
