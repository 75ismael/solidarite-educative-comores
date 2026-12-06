declare global {
  interface Window {
    tarteaucitron?: {
      state?: Record<string, boolean | 'wait'>;
      userInterface?: {
        openPanel: () => void;
        closePanel?: () => void;
      };
    };
  }
}

export function openCookiePreferences(): void {
  if (typeof window !== 'undefined' && window.tarteaucitron?.userInterface?.openPanel) {
    window.tarteaucitron.userInterface.openPanel();
  } else if (typeof window !== 'undefined') {
    window.location.hash = '#tarteaucitron';
  }
}

export function hasServiceConsent(serviceKey: 'jementore_preferences' | 'jementore_audience'): boolean {
  if (typeof window === 'undefined') return false;
  return window.tarteaucitron?.state?.[serviceKey] === true;
}
