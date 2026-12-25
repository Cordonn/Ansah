import { DEFAULT_GITHUB_CONFIG } from './githubTopics';

export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'installing'
  | 'permission-needed'
  | 'up-to-date'
  | 'error';

export interface AppUpdateState {
  status: AppUpdateStatus;
  /** درصد پیشرفت دانلود (۰ تا ۱۰۰) */
  progress: number;
  /** پیام کوتاه اختیاری برای نمایش لحظه‌ای */
  message: string;
  /** نسخه جدید پیداشده (در صورت وجود) */
  latestVersion: string | null;
}

interface NativeUpdaterBridge {
  isNativeUpdaterAvailable?: () => boolean;
  getVersionCode?: () => number;
  getVersionName?: () => string;
  downloadAndInstall?: (apkUrl: string, fileName: string) => void;
  downloadAndInstallWithCache?: (
    apkUrl: string,
    fileName: string,
    expectedSize: number,
    expectedBuild: number
  ) => void;
}

declare global {
  interface Window {
    AnsahUpdater?: NativeUpdaterBridge;
    __onAnsahUpdateProgress?: (
      status: string,
      progress: number,
      message?: string
    ) => void;
  }
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  draft?: boolean;
  prerelease?: boolean;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

interface ResolvedApkRelease {
  tag: string;
  assetName: string;
  downloadUrl: string;
  size: number;
  buildNumber: number;
  publishedAtMs: number;
}

const INITIAL_STATE: AppUpdateState = {
  status: 'idle',
  progress: 0,
  message: '',
  latestVersion: null,
};

let currentState: AppUpdateState = { ...INITIAL_STATE };
const listeners = new Set<(state: AppUpdateState) => void>();
let resetTimer: number | null = null;
let bridgeRegistered = false;

function notify() {
  for (const fn of listeners) {
    fn(currentState);
  }
}

function setState(patch: Partial<AppUpdateState>) {
  currentState = { ...currentState, ...patch };
  notify();
}

function scheduleReset(delayMs = 3500) {
  if (resetTimer !== null) {
    window.clearTimeout(resetTimer);
  }
  resetTimer = window.setTimeout(() => {
    resetTimer = null;
    if (
      currentState.status === 'up-to-date' ||
      currentState.status === 'error' ||
      currentState.status === 'permission-needed' ||
      currentState.status === 'installing'
    ) {
      setState({ ...INITIAL_STATE });
    }
  }, delayMs);
}

function cancelReset() {
  if (resetTimer !== null) {
    window.clearTimeout(resetTimer);
    resetTimer = null;
  }
}

function ensureNativeCallbackBridge() {
  if (bridgeRegistered || typeof window === 'undefined') return;
  bridgeRegistered = true;
  window.__onAnsahUpdateProgress = (
    status: string,
    progress: number,
    message?: string
  ) => {
    const safePct = Number.isFinite(progress)
      ? Math.min(100, Math.max(0, Math.round(progress)))
      : 0;
    if (status === 'downloading') {
      cancelReset();
      setState({ status: 'downloading', progress: safePct, message: '' });
    } else if (status === 'installing') {
      setState({
        status: 'installing',
        progress: 100,
        message: message || 'در حال باز کردن نصب‌کننده...',
      });
      scheduleReset(6000);
    } else if (status === 'permission-needed') {
      setState({
        status: 'permission-needed',
        progress: 100,
        message: message || 'اجازه نصب را فعال کنید و برگردید.',
      });
      scheduleReset(8000);
    } else if (status === 'error') {
      setState({
        status: 'error',
        progress: 0,
        message: message || 'خطا در دانلود نسخه جدید.',
      });
      scheduleReset(4200);
    }
  };
}

function getNativeUpdater(): NativeUpdaterBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = window.AnsahUpdater;
  if (bridge && typeof bridge.downloadAndInstall === 'function') {
    return bridge;
  }
  return null;
}

function parseBuildNumber(
  tag: string,
  assetName: string,
  releaseName = ''
): number {
  const fromAsset = assetName.match(/build[-_# ]?(\d+)/i);
  if (fromAsset) return parseInt(fromAsset[1], 10);
  const fromReleaseName = releaseName.match(/build[-_# ]?(\d+)/i);
  if (fromReleaseName) return parseInt(fromReleaseName[1], 10);
  const fromTagParts = tag.match(/(\d+)\s*$/);
  if (fromTagParts) return parseInt(fromTagParts[1], 10);
  return 0;
}

function normalizeVersionText(v?: string | null): string {
  return String(v || '')
    .trim()
    .replace(/^v/i, '')
    .toLowerCase();
}

function extractApkRelease(
  release: GitHubReleasePayload | null | undefined
): ResolvedApkRelease | null {
  if (!release || release.draft) return null;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const apkAsset = assets.find(
    (a) =>
      typeof a.name === 'string' &&
      a.name.toLowerCase().endsWith('.apk') &&
      typeof a.browser_download_url === 'string' &&
      a.browser_download_url.length > 0
  );
  if (!apkAsset || !apkAsset.browser_download_url) return null;
  const tag = String(release.tag_name || '').trim();
  const assetName = String(apkAsset.name || 'ansah-latest.apk');
  const buildNumber = parseBuildNumber(tag, assetName, String(release.name || ''));
  const publishedAtMs = release.published_at ? Date.parse(release.published_at) || 0 : 0;
  return {
    tag,
    assetName,
    downloadUrl: apkAsset.browser_download_url,
    size: Number(apkAsset.size || 0),
    buildNumber,
    publishedAtMs,
  };
}

async function fetchLatestApkRelease(repo: string): Promise<ResolvedApkRelease> {
  // پارامتر زمانی برای دور زدن کش ۶۰ ثانیه‌ای CDN گیتهاب و کش WebView اندروید
  const bust = `t=${Date.now()}`;
  const reqInit: RequestInit = {
    headers: {
      Accept: 'application/vnd.github+json',
    },
    cache: 'no-store',
  };

  // ۱) بررسی لیست انتشارها و انتخاب بالاترین شماره بیلد دارای فایل APK
  try {
    const listRes = await fetch(
      `https://api.github.com/repos/${repo}/releases?per_page=20&${bust}`,
      reqInit
    );
    if (listRes.ok) {
      const list = (await listRes.json()) as unknown;
      if (Array.isArray(list)) {
        const candidates = list
          .map((item) => extractApkRelease(item as GitHubReleasePayload))
          .filter((r): r is ResolvedApkRelease => r !== null);
        if (candidates.length > 0) {
          candidates.sort((a, b) => {
            if (b.buildNumber !== a.buildNumber) return b.buildNumber - a.buildNumber;
            return b.publishedAtMs - a.publishedAtMs;
          });
          return candidates[0];
        }
      }
    }
  } catch {
    // Fallback to /releases/latest below
  }

  // ۲) پشتیبان: endpoint آخرین انتشار
  const latestRes = await fetch(
    `https://api.github.com/repos/${repo}/releases/latest?${bust}`,
    reqInit
  );
  if (!latestRes.ok) {
    throw new Error('بررسی نسخه جدید از گیتهاب ناموفق بود.');
  }
  const latest = (await latestRes.json()) as GitHubReleasePayload;
  const resolved = extractApkRelease(latest);
  if (!resolved) {
    throw new Error('فایل APK در آخرین انتشار گیتهاب پیدا نشد.');
  }
  return resolved;
}

function normalizeRepoPath(repoInput?: string): string {
  const raw = (repoInput || '').trim();
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(raw)) return raw;
  return DEFAULT_GITHUB_CONFIG.repo;
}

export function getAppUpdateState(): AppUpdateState {
  return currentState;
}

export function subscribeAppUpdate(
  listener: (state: AppUpdateState) => void
): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

async function downloadApkInBrowser(
  url: string,
  fileName: string,
  expectedSize: number
): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('دانلود فایل APK ناموفق بود.');
  }

  const totalHeader = Number(response.headers.get('content-length') || 0);
  const totalBytes = totalHeader > 0 ? totalHeader : expectedSize;
  const reader = response.body?.getReader();

  if (!reader) {
    const blob = await response.blob();
    setState({ status: 'downloading', progress: 100 });
    triggerBrowserBlobDownload(blob, fileName);
    return;
  }

  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      if (totalBytes > 0) {
        const pct = Math.min(99, Math.round((received / totalBytes) * 100));
        setState({ status: 'downloading', progress: pct, message: '' });
      }
    }
  }

  setState({ status: 'downloading', progress: 100 });
  const blobParts: BlobPart[] = chunks.map((chunk) =>
    chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer
  );
  const blob = new Blob(blobParts, {
    type: 'application/vnd.android.package-archive',
  });
  triggerBrowserBlobDownload(blob, fileName);
}

function triggerBrowserBlobDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName || 'ansah-latest.apk';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
}

export async function startAppUpdateFromGitHub(
  repoOverride?: string
): Promise<void> {
  if (
    currentState.status === 'checking' ||
    currentState.status === 'downloading'
  ) {
    return;
  }

  ensureNativeCallbackBridge();
  cancelReset();
  setState({
    status: 'checking',
    progress: 0,
    message: '',
    latestVersion: null,
  });

  const repo = normalizeRepoPath(repoOverride);

  try {
    const latest = await fetchLatestApkRelease(repo);
    const nativeUpdater = getNativeUpdater();

    if (nativeUpdater && typeof nativeUpdater.getVersionCode === 'function') {
      const currentBuild = Number(nativeUpdater.getVersionCode() || 0);
      const currentVerName =
        typeof nativeUpdater.getVersionName === 'function'
          ? normalizeVersionText(nativeUpdater.getVersionName())
          : '';
      const latestVerName = normalizeVersionText(latest.tag);
      const sameVersionName =
        Boolean(currentVerName) &&
        Boolean(latestVerName) &&
        currentVerName === latestVerName;

      if (
        latest.buildNumber > 0 &&
        currentBuild > 0 &&
        (currentBuild > latest.buildNumber ||
          (currentBuild === latest.buildNumber &&
            (!currentVerName || !latestVerName || sameVersionName)))
      ) {
        const verLabel = latest.tag || `#${latest.buildNumber}`;
        setState({
          status: 'up-to-date',
          progress: 100,
          latestVersion: latest.tag || null,
          message: `به‌روز است (${verLabel})`,
        });
        scheduleReset(3600);
        return;
      }
    }

    setState({
      status: 'downloading',
      progress: 1,
      latestVersion: latest.tag || null,
      message: '',
    });

    if (
      nativeUpdater &&
      typeof nativeUpdater.downloadAndInstallWithCache === 'function'
    ) {
      nativeUpdater.downloadAndInstallWithCache(
        latest.downloadUrl,
        latest.assetName,
        latest.size || 0,
        latest.buildNumber || 0
      );
      return;
    }

    if (nativeUpdater && typeof nativeUpdater.downloadAndInstall === 'function') {
      nativeUpdater.downloadAndInstall(latest.downloadUrl, latest.assetName);
      return;
    }

    // حالت وب: دانلود فایل APK با نمایش پیشرفت روی نوار سبز دور دکمه
    await downloadApkInBrowser(latest.downloadUrl, latest.assetName, latest.size);
    setState({
      status: 'installing',
      progress: 100,
      message: `نسخه ${latest.tag || 'جدید'} دانلود شد.`,
    });
    scheduleReset(4500);
  } catch (err) {
    setState({
      status: 'error',
      progress: 0,
      message:
        err instanceof Error && err.message
          ? err.message
          : 'خطا در دریافت بروزرسانی.',
    });
    scheduleReset(4200);
  }
}
