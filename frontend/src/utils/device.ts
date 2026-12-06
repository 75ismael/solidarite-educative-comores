const DEVICE_STORAGE_KEY = 'jm_device_id';

/**
 * Retourne un identifiant persistant pour ce navigateur / appareil.
 * Utilisé pour détecter les connexions depuis un nouvel appareil et déclencher l'OTP.
 */
export function getDeviceId(): string {
  try {
    let existing = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (existing && existing.trim().length >= 8) {
      return existing.trim();
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(DEVICE_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `session-${Date.now()}`;
  }
}
