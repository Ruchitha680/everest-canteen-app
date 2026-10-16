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

export function toAndroidVersionCode(version: string): number {
  const { major, minor, patch } = parseAppVersion(version);
  return major * 1_000_000 + minor * 10_000 + patch;
}
