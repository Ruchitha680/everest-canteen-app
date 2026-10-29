import type { ExpoConfig } from 'expo/config';

import appJson from './app.json';
import rootPackage from '../package.json';
import { toAndroidVersionCode } from './src/utils/version.ts';

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
const usesCleartextTraffic = apiBaseUrl.startsWith('http://');

const version = rootPackage.version;

const appConfig = appJson.expo as unknown as ExpoConfig;
const config: ExpoConfig = {
  ...appConfig,
  version,
  android: {
    ...appConfig.android,
    versionCode: toAndroidVersionCode(version),
  },
  plugins: [
    ...(appConfig.plugins ?? []),
    './plugins/withAppNotificationSettings',
    [
      'expo-build-properties',
      {
        android: { usesCleartextTraffic },
      },
    ],
  ],
};

export default config;
