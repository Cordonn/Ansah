import { useEffect, useState } from 'react';
import { ArrowUp, Check } from 'lucide-react';
import {
  AppUpdateState,
  getAppUpdateState,
  startAppUpdateFromGitHub,
  subscribeAppUpdate,
} from '../utils/appUpdater';

interface AppUpdateButtonProps {
  repo?: string;
}

/**
 * دکمه بروزرسانی برنامه از گیتهاب با نوار پیشرفت سبز دور دکمه که دقیقاً از بالا وسط شروع می‌شود.
 * هم روی «انسه» و هم روی «اصلح» وضعیت مشترک را نمایش می‌دهد.
 */
export function AppUpdateButton({ repo }: AppUpdateButtonProps) {
  const [state, setState] = useState<AppUpdateState>(() => getAppUpdateState());

  useEffect(() => {
    return subscribeAppUpdate(setState);
  }, []);

  const isChecking = state.status === 'checking';
  const isDownloading = state.status === 'downloading';
  const isInstalling = state.status === 'installing';
  const isUpToDate = state.status === 'up-to-date';
  const isError = state.status === 'error';
  const isPermissionNeeded = state.status === 'permission-needed';
  const showGreenRing =
    isChecking || isDownloading || isInstalling || isUpToDate || isPermissionNeeded;

  // مسیر دور دکمه مربعی‌گرد که دقیقاً از نقطه بالا وسط (16, 1.5) شروع و ساعت‌گرد بسته می‌شود
  const ringPath =
    'M 16 1.5 H 24 A 6.5 6.5 0 0 1 30.5 8 V 24 A 6.5 6.5 0 0 1 24 30.5 H 8 A 6.5 6.5 0 0 1 1.5 24 V 8 A 6.5 6.5 0 0 1 8 1.5 Z';

  const progress =
    isInstalling || isUpToDate || isPermissionNeeded
      ? 100
      : isDownloading
        ? Math.min(100, Math.max(0, state.progress))
        : 0;

  const title = isDownloading
    ? `در حال دانلود بروزرسانی (${progress}%)`
    : isChecking
      ? 'در حال بررسی نسخه جدید...'
      : isInstalling
        ? 'در حال نصب نسخه جدید...'
        : isUpToDate
          ? 'برنامه به‌روز است'
          : isPermissionNeeded
            ? 'اجازه نصب برنامه را فعال کنید'
            : isError
              ? state.message || 'خطا در بروزرسانی'
              : 'بروزرسانی برنامه از گیتهاب';

  return (
    <div className="relative inline-flex shrink-0 items-center">
      <button
        type="button"
        onClick={() => void startAppUpdateFromGitHub(repo)}
        disabled={isChecking || isDownloading}
        aria-label={title}
        title={title}
        className={`relative inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5e3a4] disabled:cursor-wait ${
          isError
            ? 'border-red-400/75 bg-red-500/20 text-red-200'
            : showGreenRing
              ? 'border-[#22c55e]/35 bg-white/12 text-[#86efac]'
              : 'border-[#d8b44c]/40 bg-white/10 text-[#f0d88b] hover:border-[#d8b44c]/75 hover:bg-white/20'
        }`}
      >
        {/* نوار پیشرفت سبز دور دکمه، شروع دقیق از بالا وسط */}
        {showGreenRing && (
          <svg
            viewBox="0 0 32 32"
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-[1px] h-[calc(100%+2px)] w-[calc(100%+2px)] overflow-visible ${
              isChecking || isInstalling ? 'animate-pulse' : ''
            }`}
          >
            <path
              d={ringPath}
              fill="none"
              stroke="rgba(34, 197, 94, 0.22)"
              strokeWidth="2.4"
            />
            <path
              d={ringPath}
              fill="none"
              stroke="#22c55e"
              strokeWidth="2.4"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={isChecking ? '24 76' : '100 100'}
              strokeDashoffset={isChecking ? 0 : 100 - progress}
              className="transition-[stroke-dashoffset] duration-150 ease-linear"
            />
          </svg>
        )}

        {isUpToDate || isInstalling ? (
          <Check className="h-4 w-4 stroke-[2.5] text-[#4ade80]" aria-hidden="true" />
        ) : (
          <ArrowUp
            className={`h-4 w-4 transition-transform duration-200 ${
              isChecking || isDownloading ? 'animate-bounce text-[#4ade80]' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      {/* پیام کوتاه و گذرا زیر دکمه برای نتیجه بررسی / خطا / نیاز به مجوز نصب */}
      {state.message && (
        <span
          role="status"
          dir="rtl"
          className="pointer-events-none absolute top-full left-1/2 z-50 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/15 bg-black/82 px-2 py-0.5 text-[10px] font-medium text-white shadow-lg"
        >
          {state.message}
        </span>
      )}
    </div>
  );
}
