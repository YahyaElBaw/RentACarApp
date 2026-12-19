/**
 * Dynamic Server Connection Configuration
 * Allows seamless switching between:
 * - Localhost (http://localhost:3000)
 * - LAN host (e.g. http://192.168.1.128:3000)
 * - Remote Cloud Deployment (e.g. https://your-server.com)
 * 
 * Includes intelligent multi-port and multi-host Auto-Discovery for LAN servers.
 */

const STORAGE_KEY = 'rentacar_server_url';
export const DEFAULT_PORT = 3000;

/**
 * Primary LAN host IP for the backend server.
 * Prioritized during auto-discovery and initial fallback.
 */
export const PRIMARY_LAN_IP = '192.168.1.172';

/**
 * Common candidate ports used to host the backend server
 */
export const CANDIDATE_PORTS = [3000, 3001, 3002, 3003, 4000, 5000, 8000, 8080];

export interface ServerOption {
  id: 'localhost' | 'lan' | 'custom';
  label: string;
  url: string;
  description: string;
}

export interface DiscoveredServer {
  url: string;
  host: string;
  port: number;
  latencyMs: number;
  version?: string;
  isCurrent: boolean;
}

// Auto-detect server configuration from server-config.json on initial load
if (typeof window !== 'undefined') {
  fetch('/server-config.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : null))
    .then((cfg) => {
      if (cfg && cfg.apiUrl) {
        const saved = localStorage.getItem(STORAGE_KEY);
        // If no user override or if current override is default localhost or a stale virtual IP (e.g. 172.16.x), apply the detected LAN API!
        if (!saved || saved === 'http://localhost:3000' || saved === 'http://127.0.0.1:3000' || saved.includes('172.16.')) {
          console.log('[ServerConfig] Auto-configured LAN backend from server-config.json:', cfg.apiUrl);
          localStorage.setItem(STORAGE_KEY, cfg.apiUrl.replace(/\/+$/, ''));
          window.dispatchEvent(new CustomEvent('server-url-changed', { detail: { url: cfg.apiUrl } }));
        }
      }
    })
    .catch(() => {});

  // Proactive background auto-detection on startup if current URL is unreachable
  setTimeout(() => {
    const current = getApiBaseUrl();
    testServerConnection(current, 1200).then((res) => {
      if (!res.ok) {
        console.log(`[ServerConfig] Current server (${current}) unreachable, auto-discovering on LAN (primary: ${PRIMARY_LAN_IP})...`);
        autoDiscoverAndApply({ preferredHost: PRIMARY_LAN_IP });
      }
    });
  }, 150);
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
      return `${protocol}//${host}:${DEFAULT_PORT}`;
    }
  }

  // 3. Build-time environment variable fallback
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  // 4. Default fallback: fallback to PRIMARY_LAN_IP (192.168.1.172)
  return `http://${PRIMARY_LAN_IP}:${DEFAULT_PORT}`;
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
export async function testServerConnection(url: string, timeoutMs = 4000): Promise<{
  ok: boolean;
  latencyMs: number;
  version?: string;
  error?: string;
}> {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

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
      return { ok: false, latencyMs, error: `Délai d’attente dépassé (Timeout > ${timeoutMs}ms)` };
    }
    return { ok: false, latencyMs, error: 'Serveur inaccessible ou CORS bloqué' };
  }
}

/**
 * Test a specific host and port for an active Djerba Rent A Car backend.
 */
export async function testHostPort(host: string, port: number, timeoutMs = 1500): Promise<DiscoveredServer | null> {
  const cleanHost = host.trim().replace(/^https?:\/\//, '').replace(/:.*$/, '').replace(/\/+$/, '');
  if (!cleanHost) return null;
  const url = `http://${cleanHost}:${port}`;
  const res = await testServerConnection(url, timeoutMs);
  if (res.ok) {
    return {
      url,
      host: cleanHost,
      port,
      latencyMs: res.latencyMs,
      version: res.version,
      isCurrent: url === getApiBaseUrl().replace(/\/+$/, '')
    };
  }
  return null;
}

/**
 * Run async tasks with a bounded concurrency pool and early exit on first truthy result.
 */
async function runWithConcurrency<T>(
  tasks: Array<() => Promise<T | null>>,
  concurrency: number
): Promise<T | null> {
  let nextIndex = 0;
  let winner: T | null = null;

  const worker = async () => {
    while (winner === null && nextIndex < tasks.length) {
      const idx = nextIndex++;
      try {
        const res = await tasks[idx]();
        if (res && winner === null) {
          winner = res;
          return;
        }
      } catch {
        // ignore individual probe failures
      }
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker());
  await Promise.all(workers);
  return winner;
}

/**
 * Intelligent Auto-Discovery of the active server host and port on LAN / Local machine.
 * Phase 1: Probes priority hosts (saved, local IPs, server-config.json, localhost) across all candidate ports.
 * Phase 2 (when scanSubnet=true): Scans the entire /24 LAN subnet (.1 to .254) on the primary ports.
 */
export async function autoDiscoverServer(options?: {
  preferredHost?: string;
  preferredPort?: number;
  candidatePorts?: number[];
  timeoutMs?: number;
  scanSubnet?: boolean;
}): Promise<DiscoveredServer | null> {
  const ports = [...(options?.candidatePorts || CANDIDATE_PORTS)];
  if (options?.preferredPort && !ports.includes(options.preferredPort)) {
    ports.unshift(options.preferredPort);
  }
  const fastTimeout = Math.min(options?.timeoutMs || 1200, 1500);

  const priorityHosts = new Set<string>();

  // 1. Preferred host if specified
  if (options?.preferredHost) {
    const clean = options.preferredHost.trim().replace(/^https?:\/\//, '').replace(/:.*$/, '');
    if (clean) priorityHosts.add(clean);
  }

  // 2. Currently configured URL in localStorage
  if (typeof window !== 'undefined') {
    const currentSaved = localStorage.getItem(STORAGE_KEY);
    if (currentSaved) {
      const m = currentSaved.match(/https?:\/\/([^:/]+)/);
      if (m && m[1]) priorityHosts.add(m[1]);
    }

    // 3. Current browser hostname
    if (window.location && window.location.hostname) {
      const h = window.location.hostname;
      if (h && h !== 'localhost' && h !== '127.0.0.1') {
        priorityHosts.add(h);
      }
    }
  }

  // 4. Probe /server-config.json
  try {
    const cfgRes = await fetch('/server-config.json', { cache: 'no-cache' });
    if (cfgRes.ok) {
      const cfg = await cfgRes.json();
      if (cfg?.lanIp) priorityHosts.add(cfg.lanIp);
      if (cfg?.apiUrl) {
        const match = cfg.apiUrl.match(/https?:\/\/([^:/]+)(?::(\d+))?/);
        if (match) {
          if (match[1]) priorityHosts.add(match[1]);
          if (match[2]) {
            const p = parseInt(match[2], 10);
            if (!ports.includes(p)) ports.unshift(p);
          }
        }
      }
    }
  } catch {}

  // 5. Electron local IPs (if running in desktop app)
  const localLanIps: string[] = [];
  if (typeof window !== 'undefined' && (window as any).electronAPI?.getLocalIps) {
    try {
      const ips: string[] = await (window as any).electronAPI.getLocalIps();
      for (const ip of ips) {
        priorityHosts.add(ip);
        localLanIps.push(ip);
      }
    } catch {}
  }

  // 6. Common LAN and Localhost fallbacks
  priorityHosts.add(PRIMARY_LAN_IP);
  priorityHosts.add('192.168.1.128');
  priorityHosts.add('127.0.0.1');
  priorityHosts.add('localhost');

  // Phase 1: Fast probe on priority hosts across all candidate ports
  const phase1Tasks: Array<() => Promise<DiscoveredServer | null>> = [];
  for (const h of priorityHosts) {
    for (const p of ports) {
      phase1Tasks.push(() => testHostPort(h, p, fastTimeout));
    }
  }

  const phase1Winner = await runWithConcurrency(phase1Tasks, 24);
  if (phase1Winner) {
    console.log(`[AutoDiscover] Phase 1 found active server: ${phase1Winner.url}`);
    return phase1Winner;
  }

  // Phase 2: Full /24 subnet scan (.1 .. .254) on the primary ports
  if (options?.scanSubnet) {
    const subnets = new Set<string>();
    const seedIps = [...localLanIps, ...Array.from(priorityHosts)];
    for (const h of seedIps) {
      if (/^\d+\.\d+\.\d+\.\d+$/.test(h) && !h.startsWith('127.')) {
        subnets.add(h.substring(0, h.lastIndexOf('.') + 1));
      }
    }
    if (subnets.size === 0) {
      subnets.add('192.168.1.');
      subnets.add('192.168.0.');
    }

    const scanPorts = Array.from(
      new Set([options?.preferredPort || DEFAULT_PORT, DEFAULT_PORT, 3001].filter(Boolean))
    );

    const subnetTasks: Array<() => Promise<DiscoveredServer | null>> = [];
    for (const subnet of subnets) {
      for (let i = 1; i <= 254; i++) {
        const ip = `${subnet}${i}`;
        if (priorityHosts.has(ip)) continue;
        for (const p of scanPorts) {
          subnetTasks.push(() => testHostPort(ip, p, 700));
        }
      }
    }

    const phase2Winner = await runWithConcurrency(subnetTasks, 48);
    if (phase2Winner) {
      console.log(`[AutoDiscover] Phase 2 subnet scan found active server: ${phase2Winner.url}`);
      return phase2Winner;
    }
  }

  return null;
}

/**
 * Automatically find the active server port/host and apply it directly.
 */
export async function autoDiscoverAndApply(options?: { preferredHost?: string }): Promise<DiscoveredServer | null> {
  const found = await autoDiscoverServer(options);
  if (found) {
    setApiBaseUrl(found.url);
    console.log(`[AutoDiscover] Auto-applied active server on port ${found.port}: ${found.url}`);
  }
  return found;
}
