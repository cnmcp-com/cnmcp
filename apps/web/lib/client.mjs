import { API_PREFIX } from '@cnmcp/contracts';

export async function api(path, options = {}) {
  const { method = 'GET', body, requestKey, signal } = options;
  const url = path.startsWith('/auth/') ? path : API_PREFIX + path;
  const headers = {};
  const binary = body instanceof Blob;
  if (body !== undefined) headers['Content-Type'] = binary ? body.type : 'application/json';
  if (requestKey) headers['Idempotency-Key'] = requestKey;
  const response = await fetch(url, { method, headers, body: body === undefined ? undefined : (binary ? body : JSON.stringify(body)), signal });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.error?.message || '请求失败，请稍后重试。');
    error.status = response.status;
    throw error;
  }
  return result;
}
