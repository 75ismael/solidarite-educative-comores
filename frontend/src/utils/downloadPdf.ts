import { apiClient } from '../api/client';

/**
 * Télécharge un document PDF généré par le backend via un blob authentifié
 * et déclenche le téléchargement dans le navigateur.
 */
export async function downloadApiPdf(endpoint: string, fallbackFilename: string): Promise<void> {
  const response = await apiClient.get<Blob>(endpoint, {
    responseType: 'blob',
  });

  const blob =
    response.data instanceof Blob
      ? response.data
      : new Blob([response.data], { type: 'application/pdf' });

  const disposition = response.headers?.['content-disposition'];
  let filename = fallbackFilename;
  if (typeof disposition === 'string') {
    const match = disposition.match(/filename="?([^";]+)"?/i);
    if (match?.[1]) {
      filename = match[1];
    }
  }

  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(blobUrl);
}
