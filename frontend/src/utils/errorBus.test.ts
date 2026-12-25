import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearNotifications,
  notifyError,
  notifySuccess,
  parseApiError,
  subscribeNotifications,
} from './errorBus';
import { formatApiError } from '../api/client';

describe('Système de gestion d’erreurs (errorBus & formatApiError)', () => {
  beforeEach(() => {
    clearNotifications();
  });

  it('masque les réponses HTML brutes (ex: 502 Bad Gateway Nginx) derrière un message professionnel', () => {
    const htmlErr = {
      response: {
        status: 502,
        data: '<html><head><title>502 Bad Gateway</title></head><body>nginx</body></html>',
      },
    };
    const msg = formatApiError(htmlErr, 'Erreur générique');
    expect(msg).not.toContain('<html>');
    expect(msg).toContain('plus de temps que prévu');
  });

  it('ajoute la référence d’incident ERR-... quand le backend la renvoie', () => {
    const serverErr = {
      response: {
        status: 500,
        data: {
          detail: 'Une erreur technique temporaire est survenue sur le serveur.',
          code: 'SERVER_ERROR',
          reference_id: 'ERR-12AB34CD',
        },
      },
    };
    const parsed = parseApiError(serverErr, 'Erreur');
    expect(parsed.referenceId).toBe('ERR-12AB34CD');
    expect(parsed.title).toBe('Incident serveur temporaire');
    expect(formatApiError(serverErr, 'Erreur')).toContain('Réf. ERR-12AB34CD');
  });

  it('détecte les coupures réseau et timeouts sans exposer de message technique brut', () => {
    const timeoutErr = { code: 'ECONNABORTED', message: 'timeout of 30000ms exceeded' };
    expect(parseApiError(timeoutErr, 'Erreur').code).toBe('TIMEOUT');

    const netErr = { request: {}, message: 'Network Error' };
    expect(parseApiError(netErr, 'Erreur').code).toBe('NETWORK_ERROR');
  });

  it('publie et déduplique les notifications dans le bus global', () => {
    let snapshots: any[] = [];
    const unsub = subscribeNotifications((items) => {
      snapshots = items;
    });

    notifyError('Champ invalide');
    notifyError('Champ invalide');
    notifySuccess('Opération enregistrée');

    expect(snapshots).toHaveLength(2);
    expect(snapshots[0].severity).toBe('error');
    expect(snapshots[1].severity).toBe('success');

    unsub();
  });
});
