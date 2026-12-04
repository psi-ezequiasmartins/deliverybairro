import api from '../config/apiAxios';

export function normalizeImageUrl(uri) {
  const imageUrl = typeof uri === 'string' ? uri.trim() : '';
  const apiHost = /^https:\/\/([^/]+)/i.exec(api.defaults.baseURL || '')?.[1];
  const httpUrl = /^http:\/\/([^/]+)(\/.*)?$/i.exec(imageUrl);

  if (apiHost && httpUrl && httpUrl[1].toLowerCase() === apiHost.toLowerCase()) {
    return `https://${httpUrl[1]}${httpUrl[2] || ''}`;
  }

  return imageUrl;
}
