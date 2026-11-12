/**
 * Dynamic Server Connection Configuration
 * Allows seamless switching between:
 * - Localhost (http://localhost:3000)
 * - LAN host (e.g. http://192.168.1.128:3000)
 * - Remote Cloud Deployment (e.g. https://your-server.com)
 */

const STORAGE_KEY = 'rentacar_server_url';
const DEFAULT_PORT = 3000;

// Auto-detect server configuration from server-config.json if not already manually configured
if (typeof window !== 'undefined') {
  fetch('/server-config.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : null))
    .then((cfg) => {
      if (cfg && cfg.apiUrl) {
        const saved = localStorage.getItem(STORAGE_KEY);
        // If no user override or if current override is default localhost, apply the detected LAN API!
        if (!saved || saved === 'http://localhost:3000' || saved === 'http://127.0.0.1:3000') {
          console.log('[ServerConfig] Auto-configured LAN backend:', cfg.apiUrl);
          localStorage.setItem(STORAGE_KEY, cfg.apiUrl.replace(/\/+$/, ''));
          window.dispatchEvent(new CustomEvent('server-url-changed', { detail: { url: cfg.apiUrl } }));
        }
      }
    })
    .catch(() => {});
}

export interface ServerOption {
  id: 'localhost' | 'lan' | 'custom';
  label: string;
  url: string;
  description: string;
}

/**
 * Returns the currently active backend API URL.
 */
export function getApiBaseUrl(): string {
  // 1. User manual override in localStorage
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/+$/, '');
    }
  }

  // 2. Dynamic browser LAN detection:
  // If opened in a browser from a LAN IP (e.g. http://192.168.1.128:5173),
  // automatically point to the backend on that same LAN IP!
  if (typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.endsWith('.local')) {
      const protocol = window.location.protocol || 'http:';
      // In development / standard LAN, backend is on port 3000
      return `${protocol}//${host}:${DEFAULT_PORT}`;
    }
  }

  // 3. Build-time environment variable fallback
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  // 4. Default fallback
  return `http://localhost:${DEFAULT_PORT}`;
}

/**
 * Save a new backend API URL and notify the app (axios & socket.io).
 */
export function setApiBaseUrl(url: string): void {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, cleanUrl);
    window.dispatchEvent(new CustomEvent('server-url-changed', { detail: { url: cleanUrl } }));
  }
}

/**
 * Reset to default (auto-detect / localhost)
 */
export function resetApiBaseUrl(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
    const defaultUrl = getApiBaseUrl();
    window.dispatchEvent(new CustomEvent('server-url-changed', { detail: { url: defaultUrl } }));
  }
}

/**
 * Test connectivity to a given backend server URL.
 * Returns status, latency in ms, or error message.
 */
export async function testServerConnection(url: string): Promise<{
  ok: boolean;
  latencyMs: number;
  version?: string;
  error?: string;
}> {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`${cleanUrl}/ping`, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    const latencyMs = Date.now() - start;

    if (res.ok) {
      let version: string | undefined;
      try {
        const vRes = await fetch(`${cleanUrl}/version`, { signal: AbortSignal.timeout(2000) });
        if (vRes.ok) {
          const vData = await vRes.json();
          version = vData?.version;
        }
      } catch {}
      return { ok: true, latencyMs, version };
    }
    return { ok: false, latencyMs, error: `Erreur HTTP ${res.status}` };
  } catch (err: any) {
    clearTimeout(timer);
    const latencyMs = Date.now() - start;
    if (err?.name === 'AbortError') {
      return { ok: false, latencyMs, error: 'Délai d’attente dépassé (Timeout > 4s)' };
    }
    return { ok: false, latencyMs, error: 'Serveur inaccessible ou CORS bloqué' };
  }
}

