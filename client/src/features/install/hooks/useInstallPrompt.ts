import { useEffect, useState } from 'react';

import {
  getInstallPromptSnapshot,
  promptPWAInstall,
  subscribeInstallPrompt,
  type InstallPromptOutcome,
  type InstallPromptSnapshot,
} from '../services/installPrompt';

interface UseInstallPromptResult extends InstallPromptSnapshot {
  install: () => Promise<InstallPromptOutcome>;
}

export function useInstallPrompt(): UseInstallPromptResult {
  const [snapshot, setSnapshot] = useState<InstallPromptSnapshot>(
    getInstallPromptSnapshot,
  );

  useEffect(
    () =>
      subscribeInstallPrompt(() => {
        setSnapshot(getInstallPromptSnapshot());
      }),
    [],
  );

  return { ...snapshot, install: promptPWAInstall };
}
