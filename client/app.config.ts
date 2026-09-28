import type { ExpoConfig } from 'expo/config';

import appJson from './app.json';

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
const usesCleartextTraffic = apiBaseUrl.startsWith('http://');

const appConfig = appJson.expo as unknown as ExpoConfig;
const config: ExpoConfig = {
  ...appConfig,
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
