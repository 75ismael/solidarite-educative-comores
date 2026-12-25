export type NotificationSeverity = 'error' | 'warning' | 'success' | 'info';

export interface AppNotification {
  id: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  status?: number;
  code?: string;
  referenceId?: string;
  durationMs: number;
}

export interface ParsedApiError {
  title: string;
  message: string;
  status?: number;
  code?: string;
  referenceId?: string;
}

type Listener = (notifications: AppNotification[]) => void;

const listeners = new Set<Listener>();
let activeNotifications: AppNotification[] = [];

const FIELD_LABELS: Record<string, string> = {
  email: 'Adresse e-mail',
  password: 'Mot de passe',
  new_password: 'Nouveau mot de passe',
  first_name: 'Prénom',
  last_name: 'Nom',
  phone: 'Téléphone',
  gender: 'Sexe',
  birth_date: 'Date de naissance',
  mission: 'Mission',
  subject: 'Matière',
  title: 'Titre',
  amount: 'Montant',
  donor_name: 'Nom du donateur',
  donor_email: 'E-mail du donateur',
  non_field_errors: 'Erreur',
};

function notifyListeners() {
  const snapshot = [...activeNotifications];
  listeners.forEach((listener) => listener(snapshot));
}

export function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener);
  listener([...activeNotifications]);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissNotification(id: string): void {
  activeNotifications = activeNotifications.filter((item) => item.id !== id);
  notifyListeners();
}

export function clearNotifications(): void {
  activeNotifications = [];
  notifyListeners();
}

function isHtmlPayload(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.includes('<body') ||
    trimmed.includes('<head>')
  );
}

function defaultTitleForStatus(status?: number): string {
  if (!status) return 'Connexion interrompue';
  if (status === 400 || status === 422) return 'Vérifiez votre saisie';
  if (status === 401) return 'Session expirée';
  if (status === 403) return 'Accès non autorisé';
  if (status === 404) return 'Élément introuvable';
  if (status === 413) return 'Fichier trop volumineux';
  if (status === 429) return 'Trop de tentatives';
  if (status >= 500) return 'Incident serveur temporaire';
  return 'Erreur applicative';
}

function defaultMessageForStatus(status?: number): string {
  if (status === 401) return 'Votre session a expiré. Veuillez vous reconnecter.';
  if (status === 403) return "Vous n'avez pas les autorisations nécessaires pour cette action.";
  if (status === 404) return "La ressource demandée est introuvable ou a été supprimée.";
  if (status === 413) return 'Le fichier envoyé dépasse la taille maximale autorisée.';
  if (status === 429) return 'Trop de tentatives. Veuillez patienter quelques instants avant de réessayer.';
  if (status === 502 || status === 504) {
    return 'Le serveur met plus de temps que prévu à répondre. Veuillez réessayer dans quelques secondes.';
  }
  if (status === 503) {
    return 'La plateforme est momentanément en maintenance.';
  }
  if (status && status >= 500) {
    return 'Une erreur technique temporaire est survenue sur le serveur. Veuillez réessayer dans un instant.';
  }
  return '';
}

export function parseApiError(err: any, fallbackMessage: string): ParsedApiError {
  if (!err) {
    return { title: 'Erreur', message: fallbackMessage };
  }

  // Erreur réseau / hors-ligne / timeout Axios (aucune réponse HTTP reçue)
  if (!err.response) {
    if (err.code === 'ECONNABORTED' || String(err.message || '').toLowerCase().includes('timeout')) {
      return {
        title: 'Délai dépassé',
        message: 'Le serveur met trop de temps à répondre. Vérifiez votre connexion et réessayez.',
        code: 'TIMEOUT',
      };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        title: 'Hors connexion',
        message: 'Aucune connexion internet détectée. Vérifiez votre réseau puis réessayez.',
        code: 'OFFLINE',
      };
    }
    if (err.request) {
      return {
        title: 'Serveur inaccessible',
        message: 'Impossible de joindre le serveur pour le moment. Vérifiez votre connexion ou réessayez dans un instant.',
        code: 'NETWORK_ERROR',
      };
    }
    if (typeof err.message === 'string' && err.message.trim() && !isHtmlPayload(err.message)) {
      return { title: 'Erreur applicative', message: err.message.trim() };
    }
    return { title: 'Erreur', message: fallbackMessage };
  }

  const status: number | undefined = err.response.status;
  const data = err.response.data;
  const title = defaultTitleForStatus(status);

  // Ne jamais afficher du HTML brut (ex. page 502/504 Nginx ou 500 Django debug)
  if (typeof data === 'string') {
    const clean = data.trim();
    if (!clean || isHtmlPayload(clean)) {
      return {
        title,
        message: defaultMessageForStatus(status) || fallbackMessage,
        status,
      };
    }
    return { title, message: clean, status };
  }

  if (data && typeof data === 'object') {
    const referenceId = typeof data.reference_id === 'string' ? data.reference_id : undefined;
    const code = typeof data.code === 'string' ? data.code : undefined;

    if (typeof data.detail === 'string' && data.detail.trim()) {
      return {
        title,
        message: data.detail.trim(),
        status,
        code,
        referenceId,
      };
    }

    const messages: string[] = [];
    for (const [key, val] of Object.entries(data)) {
      if (key === 'code' || key === 'status' || key === 'reference_id' || key === 'errors') {
        continue;
      }
      const fieldName = FIELD_LABELS[key] || key;
      if (Array.isArray(val)) {
        const joined = val.join(' ').trim();
        if (joined) {
          messages.push(key === 'non_field_errors' ? joined : `${fieldName} : ${joined}`);
        }
      } else if (typeof val === 'string' && val.trim()) {
        messages.push(val.trim());
      }
    }

    if (messages.length > 0) {
      return {
        title,
        message: messages.join(' — '),
        status,
        code,
        referenceId,
      };
    }
  }

  return {
    title,
    message: defaultMessageForStatus(status) || fallbackMessage,
    status,
  };
}

export function pushNotification(input: {
  severity: NotificationSeverity;
  title: string;
  message: string;
  status?: number;
  code?: string;
  referenceId?: string;
  durationMs?: number;
}): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const durationMs = input.durationMs ?? (input.severity === 'error' ? 7500 : 4500);

  // Éviter d'empiler des doublons identiques simultanément
  const duplicate = activeNotifications.find(
    (n) => n.severity === input.severity && n.message === input.message
  );
  if (duplicate) {
    return duplicate.id;
  }

  activeNotifications = [
    ...activeNotifications.slice(-3),
    {
      id,
      severity: input.severity,
      title: input.title,
      message: input.message,
      status: input.status,
      code: input.code,
      referenceId: input.referenceId,
      durationMs,
    },
  ];
  notifyListeners();
  return id;
}

export function notifyError(errOrMessage: unknown, fallbackMessage = 'Une erreur est survenue.'): string {
  if (typeof errOrMessage === 'string') {
    return pushNotification({
      severity: 'error',
      title: 'Erreur',
      message: errOrMessage,
    });
  }
  const parsed = parseApiError(errOrMessage, fallbackMessage);
  return pushNotification({
    severity: 'error',
    title: parsed.title,
    message: parsed.message,
    status: parsed.status,
    code: parsed.code,
    referenceId: parsed.referenceId,
  });
}

export function notifySuccess(message: string, title = 'Confirmation'): string {
  return pushNotification({
    severity: 'success',
    title,
    message,
  });
}

export function notifyWarning(message: string, title = 'Attention'): string {
  return pushNotification({
    severity: 'warning',
    title,
    message,
  });
}

export function notifyInfo(message: string, title = 'Information'): string {
  return pushNotification({
    severity: 'info',
    title,
    message,
  });
}
