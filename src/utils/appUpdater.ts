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
  assets?: GitHubReleaseAsset[];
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

function parseBuildNumber(tag: string, assetName: string): number {
  const fromAsset = assetName.match(/build(\d+)/i);
  if (fromAsset) return parseInt(fromAsset[1], 10);
  const fromTagParts = tag.match(/(\d+)\s*$/);
  if (fromTagParts) return parseInt(fromTagParts[1], 10);
  return 0;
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
    const res = await fetch(
      `https://api.github.com/repos/${repo}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      throw new Error('بررسی نسخه جدید از گیتهاب ناموفق بود.');
    }

    const release = (await res.json()) as GitHubReleasePayload;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const apkAsset = assets.find(
      (a) =>
        typeof a.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        typeof a.browser_download_url === 'string'
    );

    if (!apkAsset || !apkAsset.browser_download_url) {
      throw new Error('فایل APK در آخرین انتشار گیتهاب پیدا نشد.');
    }

    const tag = String(release.tag_name || '').trim();
    const assetName = String(apkAsset.name || 'ansah-latest.apk');
    const latestBuild = parseBuildNumber(tag, assetName);
    const nativeUpdater = getNativeUpdater();

    if (nativeUpdater && typeof nativeUpdater.getVersionCode === 'function') {
      const currentBuild = Number(nativeUpdater.getVersionCode() || 0);
      if (latestBuild > 0 && currentBuild >= latestBuild) {
        setState({
          status: 'up-to-date',
          progress: 100,
          latestVersion: tag || null,
          message: 'نسخه فعلی به‌روز است.',
        });
        scheduleReset(3200);
        return;
      }
    }

    setState({
      status: 'downloading',
      progress: 1,
      latestVersion: tag || null,
      message: '',
    });

    if (nativeUpdater && typeof nativeUpdater.downloadAndInstall === 'function') {
      nativeUpdater.downloadAndInstall(apkAsset.browser_download_url, assetName);
      return;
    }

    // حالت وب: دانلود فایل APK با نمایش پیشرفت روی نوار سبز دور دکمه
    await downloadApkInBrowser(
      apkAsset.browser_download_url,
      assetName,
      Number(apkAsset.size || 0)
    );
    setState({
      status: 'installing',
      progress: 100,
      message: 'فایل نسخه جدید دانلود شد.',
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
