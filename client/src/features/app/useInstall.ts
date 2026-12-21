import { useEffect, useState } from 'react';
import { getInstallPrompt, isIOS, isStandalone, onInstallPromptChange } from './platform';

/** Install state for the "Install app" UI. */
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => onInstallPromptChange(() => force((n) => n + 1)), []);
  const prompt = getInstallPrompt();
  return {
    installed: isStandalone(),
    canPrompt: !!prompt,
    ios: isIOS(),
    async install() {
      if (!prompt) return false;
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      return outcome === 'accepted';
    },
  };
}
