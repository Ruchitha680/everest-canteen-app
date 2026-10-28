export interface AppVersion {
  major: number;
  minor: number;
  patch: number;
}

const APP_VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

export function parseAppVersion(version: string): AppVersion {
  const match = APP_VERSION_PATTERN.exec(version);

  if (!match) {
    throw new Error(
      `Invalid app version "${version}". Expected a Major.Minor.Patch string.`,
    );
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

const ANDROID_MAX_VERSION_CODE = 2_147_483_647;

// Slot widths of the version code encoding below. Keeping these bounds
// explicit guarantees that segment values cannot bleed into an adjacent
// slot, which would produce colliding version codes (e.g. 1.0.10000 and
// 1.1.0 both encoding to 1010000).
const MAX_PATCH = 9_999;
const MAX_MINOR = 99;

export function toAndroidVersionCode(version: string): number {
  const { major, minor, patch } = parseAppVersion(version);

  if (minor > MAX_MINOR || patch > MAX_PATCH) {
    throw new Error(
      `Invalid app version "${version}" for Android versionCode: version segments exceed the supported encoding.`,
    );
  }

  const versionCode = major * 1_000_000 + minor * 10_000 + patch;

  if (versionCode > ANDROID_MAX_VERSION_CODE) {
    throw new Error(
      `Invalid app version "${version}" for Android versionCode: versionCode ${versionCode} exceeds the maximum of ${ANDROID_MAX_VERSION_CODE}.`,
    );
  }

  return versionCode;
}
