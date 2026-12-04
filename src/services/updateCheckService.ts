import { APP_CHANGELOG } from '../data/changelog';
import { isTauri, isNeutralino } from './nativeService';

export const DEFAULT_GITHUB_UPDATE_REPO = 'ultrapositivec0de/ulrtstmvisu';
const UPDATE_REPO_STORAGE_KEY = 'steem_update_repo_slug';
const LAST_CHECK_STORAGE_KEY = 'steem_last_update_check_v1';

export function getCurrentAppVersion(): string {
  const latestLog = APP_CHANGELOG[0]?.version || '4.8.18';
  return latestLog.replace(/^v/i, '').trim() || '4.8.18';
}

export function getRuntimePlatformLabel(): 'tauri' | 'neutralino' | 'web' {
  if (isTauri()) return 'tauri';
  if (isNeutralino()) return 'neutralino';
  return 'web';
}

export function normalizeRepoSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleaned)) {
    return cleaned;
  }
  return DEFAULT_GITHUB_UPDATE_REPO;
}

export function getConfiguredUpdateRepo(): string {
  if (typeof localStorage === 'undefined') return DEFAULT_GITHUB_UPDATE_REPO;
  try {
    const saved = localStorage.getItem(UPDATE_REPO_STORAGE_KEY);
    return saved ? normalizeRepoSlug(saved) : DEFAULT_GITHUB_UPDATE_REPO;
  } catch {
    return DEFAULT_GITHUB_UPDATE_REPO;
  }
}

export function setConfiguredUpdateRepo(repo: string): string {
  const normalized = repo.trim() ? normalizeRepoSlug(repo) : DEFAULT_GITHUB_UPDATE_REPO;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(UPDATE_REPO_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }
  return normalized;
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
}

export function parseSemver(versionStr: string): ParsedSemver | null {
  const clean = versionStr.trim().replace(/^v/i, '');
  const match = clean.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || null,
  };
}

/**
 * Compares two semantic version strings.
 * Returns 1 if a > b, -1 if a < b, 0 if equal (or unparseable fallback equality).
 */
export function compareSemverVersions(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) {
    const na = a.trim().replace(/^v/i, '');
    const nb = b.trim().replace(/^v/i, '');
    if (na === nb) return 0;
    return na > nb ? 1 : -1;
  }
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (!pa.prerelease && pb.prerelease) return 1;
  if (pa.prerelease && !pb.prerelease) return -1;
  if (pa.prerelease && pb.prerelease && pa.prerelease !== pb.prerelease) {
    return pa.prerelease > pb.prerelease ? 1 : -1;
  }
  return 0;
}

export type UpdateCheckStatus = 'up-to-date' | 'update-available' | 'error';

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  currentVersion: string;
  latestVersion?: string;
  releaseUrl?: string;
  releaseName?: string;
  publishedAt?: string;
  notes?: string;
  source: 'tauri-updater' | 'github-releases';
  checkedAt: number;
  errorMessage?: string;
}

export function getLastCachedUpdateCheck(): UpdateCheckResult | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_CHECK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.checkedAt === 'number' && typeof parsed.currentVersion === 'string') {
      return parsed as UpdateCheckResult;
    }
    return null;
  } catch {
    return null;
  }
}

function saveLastUpdateCheck(result: UpdateCheckResult): void {
  if (typeof localStorage === 'undefined' || result.status === 'error') return;
  try {
    localStorage.setItem(LAST_CHECK_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // ignore storage errors
  }
}

async function tryTauriNativeUpdateCheck(currentVersion: string): Promise<UpdateCheckResult | null> {
  if (!isTauri() || typeof window === 'undefined') return null;
  try {
    const tauriInternals = (window as any).__TAURI_INTERNALS__;
    if (!tauriInternals || typeof tauriInternals.invoke !== 'function') return null;
    // Only invokes if tauri-plugin-updater is registered in Rust; otherwise fails silently to GitHub fallback
    const nativeRes = await tauriInternals.invoke('plugin:updater|check');
    if (nativeRes && typeof nativeRes === 'object' && nativeRes.version) {
      const latestVersion = String(nativeRes.version).replace(/^v/i, '');
      const hasUpdate = compareSemverVersions(latestVersion, currentVersion) > 0;
      return {
        status: hasUpdate ? 'update-available' : 'up-to-date',
        currentVersion,
        latestVersion,
        releaseName: `v${latestVersion}`,
        notes: typeof nativeRes.body === 'string' ? nativeRes.body : undefined,
        publishedAt: typeof nativeRes.date === 'string' ? nativeRes.date : undefined,
        source: 'tauri-updater',
        checkedAt: Date.now(),
      };
    }
  } catch {
    // Native updater plugin not compiled/configured -> fall through cleanly to GitHub Releases API
  }
  return null;
}

export async function checkForAppUpdates(repoOverride?: string): Promise<UpdateCheckResult> {
  const currentVersion = getCurrentAppVersion();

  const nativeResult = await tryTauriNativeUpdateCheck(currentVersion);
  if (nativeResult) {
    saveLastUpdateCheck(nativeResult);
    return nativeResult;
  }

  const repo = normalizeRepoSlug(repoOverride || getConfiguredUpdateRepo());
  const apiUrl = `https://api.github.com/repos/${repo}/releases/latest`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(apiUrl, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        source: 'github-releases',
        checkedAt: Date.now(),
        errorMessage: `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const rawTag = String(data?.tag_name || data?.name || '').trim();
    const latestVersion = rawTag.replace(/^v/i, '');
    if (!latestVersion) {
      return {
        status: 'up-to-date',
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: typeof data?.html_url === 'string' ? data.html_url : `https://github.com/${repo}/releases`,
        source: 'github-releases',
        checkedAt: Date.now(),
      };
    }

    const cmp = compareSemverVersions(latestVersion, currentVersion);
    const result: UpdateCheckResult = {
      status: cmp > 0 ? 'update-available' : 'up-to-date',
      currentVersion,
      latestVersion,
      releaseUrl: typeof data?.html_url === 'string' ? data.html_url : `https://github.com/${repo}/releases`,
      releaseName: typeof data?.name === 'string' ? data.name : rawTag,
      publishedAt: typeof data?.published_at === 'string' ? data.published_at : undefined,
      notes: typeof data?.body === 'string' ? data.body.slice(0, 600) : undefined,
      source: 'github-releases',
      checkedAt: Date.now(),
    };
    saveLastUpdateCheck(result);
    return result;
  } catch (err: any) {
    clearTimeout(timeoutId);
    return {
      status: 'error',
      currentVersion,
      source: 'github-releases',
      checkedAt: Date.now(),
      errorMessage: err?.name === 'AbortError' ? 'Timeout' : (err?.message || 'Network error'),
    };
  }
}
