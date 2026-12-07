const clientOrigin = typeof window !== 'undefined' ? window.location.origin : '';

// Empty in local development (Vite proxies /api to the backend). In a split
// deployment (Vercel frontend + Node backend) set VITE_API_BASE_URL to the
// backend origin, e.g. https://quickshare-api.up.railway.app
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

function baseHeaders(extra = {}) {
  return { 'X-Client-Origin': clientOrigin, ...extra };
}

async function parseResponse(response) {
  let data = {};

  try {
    data = await response.json();
  } catch {
    // Some failures (proxy errors, aborted downloads) have no JSON body.
  }

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return data;
}

async function apiGet(path) {
  const response = await fetch(apiUrl(path), {
    headers: baseHeaders(),
    cache: 'no-store',
  });
  return parseResponse(response);
}

async function apiPost(path) {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    headers: baseHeaders(),
  });
  return parseResponse(response);
}

export function uploadWithProgress(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', apiUrl(path));
    xhr.setRequestHeader('X-Client-Origin', clientOrigin);
    xhr.responseType = 'json';

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.total > 0 ? event.loaded / event.total : 0);
      }
    };

    xhr.onload = () => {
      let data = xhr.response;

      if (!data) {
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          data = {};
        }
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        const error = new Error(data.error || `Upload failed (${xhr.status}).`);
        error.status = xhr.status;
        reject(error);
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection.'));
    xhr.ontimeout = () => reject(new Error('The upload timed out.'));
    xhr.onabort = () => reject(new Error('The upload was cancelled.'));

    xhr.send(formData);
  });
}

export function getConfig() {
  return apiGet('/api/config');
}

export function createSendSession(formData, onProgress) {
  return uploadWithProgress('/api/sessions/send', formData, onProgress);
}

export function createReceiveSession() {
  return apiPost('/api/sessions/receive');
}

export function getSession(sessionId) {
  return apiGet(`/api/sessions/${encodeURIComponent(sessionId)}`);
}

export function uploadToReceiveSession(sessionId, formData, onProgress) {
  return uploadWithProgress(
    `/api/sessions/${encodeURIComponent(sessionId)}/files`,
    formData,
    onProgress,
  );
}

export function fileDownloadUrl(sessionId, fileId) {
  return apiUrl(
    `/api/sessions/${encodeURIComponent(sessionId)}/files/${encodeURIComponent(fileId)}`,
  );
}

export function archiveDownloadUrl(sessionId) {
  return apiUrl(`/api/sessions/${encodeURIComponent(sessionId)}/archive`);
}
