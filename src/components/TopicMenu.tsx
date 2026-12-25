import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Settings,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  BookmarkRef,
  GitHubConfig,
  GitHubTopicFile,
  TopicItem,
  formatTitleFromFileName,
  toPersianDigits,
} from '../data/topics';
import {
  fetchGitHubTopicFile,
  normalizeGitHubConfig,
} from '../utils/githubTopics';
import {
  ArabicBottomMural,
  ArabicGoldBackdrop,
} from './ArabicArchitectureDecor';
import { FontSettingsControl } from './FontSettingsControl';
import { SettingsModalContent } from './SettingsModalContent';
import { AppUpdateButton } from './AppUpdateButton';
import { StudySettings } from '../types/studySettings';
import { useRotatedScroll } from '../hooks/useRotatedScroll';

interface TopicMenuProps {
  topics: TopicItem[];
  bookmarks: BookmarkRef[];
  activeFontName: string | null;
  onFontChange: (name: string | null) => void;
  orientation: 'portrait' | 'landscape';
  landscapeSide?: 'right' | 'left';
  isCssRotated?: boolean;
  onOrientationChange: (mode: 'portrait' | 'landscape') => void;
  onRotateIconTap?: () => void;
  studySettings: StudySettings;
  onStudySettingsChange: (next: StudySettings) => void;
  githubConfig: GitHubConfig;
  githubFiles: GitHubTopicFile[];
  githubListSource: 'api' | 'version.json' | null;
  loadingGithubList: boolean;
  githubListError: string;
  onRefreshGitHubFiles: (overrideCfg?: GitHubConfig) => Promise<{
    files: GitHubTopicFile[];
    source: 'api' | 'version.json' | null;
    error: string;
  }>;
  onUpdateGitHubConfig: (cfg: GitHubConfig) => void;
  onAddTopics: (incoming: TopicItem[]) => void;
  onDeleteTopic: (topicId: string) => void;
  onSelectTopic: (topic: TopicItem, sentenceIndex?: number) => void;
  onRemoveBookmark: (topicId: string, sentenceIndex: number) => void;
}

type BookmarkTab = 'chronological' | 'grouped';

export function TopicMenu({
  topics,
  bookmarks,
  activeFontName,
  onFontChange,
  orientation,
  landscapeSide = 'right',
  isCssRotated = false,
  onOrientationChange,
  onRotateIconTap,
  studySettings,
  onStudySettingsChange,
  githubConfig,
  githubFiles,
  githubListSource,
  loadingGithubList,
  githubListError,
  onRefreshGitHubFiles,
  onUpdateGitHubConfig,
  onAddTopics,
  onDeleteTopic,
  onSelectTopic,
  onRemoveBookmark,
}: TopicMenuProps) {
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [bookmarkTab, setBookmarkTab] = useState<BookmarkTab>('grouped');
  const isLandscape = orientation === 'landscape';

  // پنجره کشیدن موضوع از GitHub (بازشو با علامت + طلایی)
  const [showDrawer, setShowDrawer] = useState(false);
  const [repoInput, setRepoInput] = useState(githubConfig.repo);
  const [branchInput, setBranchInput] = useState(githubConfig.branch);
  const [folderInput, setFolderInput] = useState(githubConfig.folder);
  const [pullingFile, setPullingFile] = useState<string | null>(null);
  const [pullError, setPullError] = useState('');
  const [drawerNotice, setDrawerNotice] = useState('');

  const repoInputRef = useRef<HTMLInputElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const drawerScrollRef = useRef<HTMLDivElement | null>(null);
  const bookmarksScrollRef = useRef<HTMLDivElement | null>(null);
  const settingsScrollRef = useRef<HTMLDivElement | null>(null);

  useRotatedScroll(mainScrollRef, isCssRotated, topics.length);
  useRotatedScroll(drawerScrollRef, isCssRotated && showDrawer, showDrawer);
  useRotatedScroll(bookmarksScrollRef, isCssRotated && showBookmarks, showBookmarks);
  useRotatedScroll(settingsScrollRef, isCssRotated && showSettings, showSettings);

  const scrollTouchClass = isCssRotated ? 'touch-auto' : 'touch-pan-y';

  useEffect(() => {
    setRepoInput(githubConfig.repo);
    setBranchInput(githubConfig.branch);
    setFolderInput(githubConfig.folder);
  }, [githubConfig.repo, githubConfig.branch, githubConfig.folder]);

  useEffect(() => {
    if (!showDrawer && !showBookmarks && !showSettings) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDrawer(false);
        setShowBookmarks(false);
        setShowSettings(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDrawer, showBookmarks, showSettings]);

  const loadFilesList = async (overrideCfg?: GitHubConfig) => {
    const cfg = normalizeGitHubConfig(
      overrideCfg ?? {
        repo: repoInput,
        branch: branchInput,
        folder: folderInput,
      }
    );

    setRepoInput(cfg.repo);
    setBranchInput(cfg.branch);
    setFolderInput(cfg.folder);
    setPullError('');
    setDrawerNotice('');

    const res = await onRefreshGitHubFiles(cfg);
    if (!res.error && res.files.length === 0) {
      setDrawerNotice(`پوشه «${cfg.folder}» در مخزن «${cfg.repo}» خالی است.`);
    }
  };

  const handleOpenDrawer = () => {
    setShowBookmarks(false);
    setShowSettings(false);
    setShowDrawer(true);
    if (githubFiles.length === 0 && !loadingGithubList && !githubListError) {
      void loadFilesList();
    }
  };

  const handlePullFile = async (file: GitHubTopicFile) => {
    const cfg = normalizeGitHubConfig({
      repo: repoInput,
      branch: branchInput,
      folder: folderInput,
    });
    onUpdateGitHubConfig(cfg);

    setPullingFile(file.name);
    setPullError('');
    setDrawerNotice('');

    try {
      const pulled = await fetchGitHubTopicFile(cfg, file);
      onAddTopics(pulled);
      const pulledTopic = pulled[0];
      const baseTitle =
        pulledTopic?.title || file.title || formatTitleFromFileName(file.name) || file.name;
      const displayTitle = pulledTopic?.icon
        ? `${pulledTopic.icon} ${baseTitle}`
        : baseTitle;
      setDrawerNotice(
        `«${displayTitle}» دریافت شد و به بالای فهرست اضافه شد.`
      );
    } catch (err) {
      setPullError(
        err instanceof Error ? err.message : `خطا در دریافت فایل «${file.name}».`
      );
    } finally {
      setPullingFile(null);
    }
  };

  const activeError = pullError || githubListError;
  const emptyFolderNotice =
    !loadingGithubList && !activeError && githubFiles.length === 0
      ? drawerNotice || `پوشه «${githubConfig.folder}» خالی است یا هنوز فایل JSON ندارد.`
      : '';

  const resolvedBookmarks = bookmarks
    .map((ref) => {
      const topic = topics.find((t) => t.id === ref.topicId);
      const sentence = topic?.sentences[ref.sentenceIndex];
      if (!topic || !sentence) return null;
      return { ...ref, topic, sentence };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const groupedByTopic = topics
    .map((topic) => ({
      topic,
      items: resolvedBookmarks.filter((b) => b.topicId === topic.id),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{
        background: 'linear-gradient(160deg, #10245c 0%, #17347f 55%, #1e439c 100%)',
      }}
    >
      {/* پس‌زمینه طلایی با طرح‌های هنری کوچک و بته‌جقه */}
      <ArabicGoldBackdrop />

      {/* نوار بالا و عنوان جمع‌وجور */}
      <div className="relative z-20 mx-auto w-full max-w-6xl shrink-0 px-4 pt-3.5 pb-2 sm:px-6 sm:pt-4">
        <header className="text-center text-white">
          <div className={`flex items-center justify-between gap-1.5 ${isLandscape ? 'mb-1.5' : 'mb-2.5'}`}>
            <button
              type="button"
              onClick={() => {
                setShowDrawer(false);
                setShowSettings(false);
                setShowBookmarks(true);
              }}
              aria-expanded={showBookmarks}
              className="inline-flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#d8b44c]/40 bg-white/10 px-2 text-xs font-medium text-white transition-colors duration-150 hover:border-[#d8b44c]/75 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b44c]/70 sm:px-2.5"
            >
              <Bookmark
                className={`h-3.5 w-3.5 shrink-0 ${
                  resolvedBookmarks.length > 0
                    ? 'fill-amber-400 text-amber-300'
                    : 'text-[#f0d88b]'
                }`}
                aria-hidden="true"
              />
              <span>نشانک‌ها ({toPersianDigits(resolvedBookmarks.length)})</span>
            </button>

            {/* دکمه تغییر جهت و بروزرسانی از گیتهاب */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (onRotateIconTap) {
                    onRotateIconTap();
                  } else {
                    onOrientationChange(orientation === 'portrait' ? 'landscape' : 'portrait');
                  }
                }}
                aria-label={
                  orientation === 'portrait'
                    ? 'تغییر جهت به افقی'
                    : 'تغییر جهت به عمودی (دوبار ضربه برای افقی برعکس)'
                }
                title={
                  orientation === 'portrait'
                    ? 'حالت عمودی (برای افقی بزنید)'
                    : 'یک ضربه: عمودی | دو ضربه سریع: افقی برعکس'
                }
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#d8b44c]/40 bg-white/10 text-[#f0d88b] transition-all duration-150 hover:border-[#d8b44c]/75 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5e3a4]"
              >
                <Smartphone
                  className={`h-4 w-4 transition-transform duration-200 ${
                    orientation === 'landscape'
                      ? landscapeSide === 'left'
                        ? '-rotate-90'
                        : 'rotate-90'
                      : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              <AppUpdateButton repo={githubConfig.repo} />
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <FontSettingsControl
                activeFontName={activeFontName}
                isLandscape={isLandscape}
                isCssRotated={isCssRotated}
                onFontChange={onFontChange}
              />
              <button
                type="button"
                onClick={() => {
                  setShowDrawer(false);
                  setShowBookmarks(false);
                  setShowSettings(true);
                }}
                aria-expanded={showSettings}
                aria-label="تنظیمات"
                title="تنظیمات"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#d8b44c]/40 bg-white/10 text-white transition-colors hover:border-[#d8b44c]/75 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b44c]/70"
              >
                <Settings className="h-3.5 w-3.5 text-[#f0d88b]" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2.5">
            <img
              src="/icon-192.png"
              alt="نشان انسه"
              className="h-11 w-11 rounded-xl border border-[#d8b44c]/65 object-cover shadow-md shadow-[#08153d]/45 sm:h-12 sm:w-12"
            />
            <div className="text-right">
              <h1 className="font-arabic text-2xl font-bold leading-tight text-white sm:text-3xl">
                انسه
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-white/75 tabular-nums">
                <span>{toPersianDigits(topics.length)} موضوع</span>
                <span className="text-[#d8b44c]/70" aria-hidden="true">
                  ·
                </span>
                <span dir="ltr" className="text-[#f0d88b]/90">
                  {githubConfig.repo}
                </span>
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* بخش موضوعات + علامت + طلایی کنار موضوعات */}
      <main
        ref={mainScrollRef}
        aria-label="فهرست موضوعات"
        className={`relative z-10 mx-auto w-full max-w-6xl flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 ${scrollTouchClass} ${
          isLandscape ? 'py-2 pb-12' : 'py-3 pb-10'
        }`}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {/* دکمه + طلایی برای کشیدن موضوع از GitHub در کنار موضوعات */}
          <button
            type="button"
            onClick={handleOpenDrawer}
            aria-label="کشیدن موضوع از GitHub"
            title={
              githubFiles.length > 0
                ? `افزودن موضوع از GitHub (${toPersianDigits(githubFiles.length)} فایل)`
                : 'افزودن موضوع از GitHub'
            }
            className="flex h-[46px] cursor-pointer items-center justify-center rounded-lg border border-[#f5e3a4]/80 bg-gradient-to-br from-[#e6c45a] via-[#d8b44c] to-[#be932d] text-[#10245c] shadow-sm shadow-[#08153d]/30 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5e3a4]"
          >
            {loadingGithubList ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
            )}
          </button>

          {topics.map((topic) => (
            <div
              key={topic.id}
              className="group flex h-[46px] items-center justify-between gap-1 rounded-lg bg-white px-3 text-right text-[#16388f] shadow-sm shadow-[#08153d]/20 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onSelectTopic(topic)}
                title={topic.icon ? `${topic.icon} ${topic.title}` : topic.title}
                className="font-arabic flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-right text-base font-bold leading-snug text-[#16388f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]"
              >
                {topic.icon && (
                  <span className="shrink-0 leading-none">{topic.icon}</span>
                )}
                <span className="min-w-0 truncate">{topic.title}</span>
              </button>

              <button
                type="button"
                onClick={() => onDeleteTopic(topic.id)}
                aria-label={`حذف موضوع ${topic.title}`}
                title="حذف موضوع"
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#8699c6] opacity-70 transition-colors hover:bg-red-50 hover:text-[#b91c1c] hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {topics.length === 0 && (
          <p className="mt-4 text-center text-xs text-white/80">
            برای افزودن موضوع، روی علامت{' '}
            <span className="font-bold text-[#f0d88b]">+</span> طلایی بزنید.
          </p>
        )}
      </main>

      {/* نقاشی خانه‌های قدیمی عربی و نخل‌های زرشکی-طلایی فقط در حالت عمودی؛ نوشته پایین در هر حالت حذف شد */}
      {!isLandscape && (
        <div className="relative z-10 mt-auto w-full shrink-0">
          <ArabicBottomMural />
        </div>
      )}

      {/* پنجره دریافت فایل‌های JSON از GitHub (با نمایش کامل و اسکرول روان در حالت افقی گوشی) */}
      {showDrawer && (
        <div
          className={`absolute inset-0 z-40 flex items-center justify-center bg-[#08153d]/60 backdrop-blur-[2px] ${
            isLandscape ? 'p-1.5' : 'p-3'
          }`}
          onClick={() => setShowDrawer(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="دریافت موضوع از GitHub"
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full max-w-2xl flex-col overflow-hidden bg-white text-[#16388f] shadow-2xl shadow-[#08153d]/45 ${
              isLandscape
                ? 'h-[95%] max-h-[95%] rounded-xl'
                : 'max-h-[88%] rounded-2xl'
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-between gap-2 border-b border-[#dbe4f5] ${
                isLandscape ? 'px-3 py-1.5' : 'px-4 py-3'
              }`}
            >
              <h2 className="text-sm font-bold text-[#16388f] sm:text-base">
                دریافت موضوع از GitHub
              </h2>
              <button
                type="button"
                onClick={() => setShowDrawer(false)}
                aria-label="بستن"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#dbe4f5] text-[#4560a3] transition-colors hover:bg-[#f2f6fd] hover:text-[#16388f]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className={`shrink-0 border-b border-[#e6edf9] bg-[#f8faff]/70 ${
                isLandscape ? 'px-3 py-2' : 'p-4 pb-3'
              }`}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadFilesList();
                }}
                className={`grid gap-2 ${
                  isLandscape ? 'grid-cols-12' : 'grid-cols-1 sm:grid-cols-12'
                }`}
              >
                <label className={`flex flex-col gap-0.5 text-right ${isLandscape ? 'col-span-5' : 'sm:col-span-5'}`}>
                  <span className="text-[10.5px] font-medium text-[#4560a3]">
                    مخزن (user/repo)
                  </span>
                  <input
                    ref={repoInputRef}
                    type="text"
                    dir="ltr"
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder="Cordonn/Ansah"
                    className={`rounded-lg border border-[#cddaf2] bg-white px-2.5 text-left text-xs text-[#16388f] placeholder:text-[#8699c6] focus:border-[#16388f] focus:outline-none focus:ring-2 focus:ring-[#16388f]/20 ${
                      isLandscape ? 'h-8' : 'h-9'
                    }`}
                  />
                </label>

                <label className={`flex flex-col gap-0.5 text-right ${isLandscape ? 'col-span-2' : 'sm:col-span-2'}`}>
                  <span className="text-[10.5px] font-medium text-[#4560a3]">شاخه</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={branchInput}
                    onChange={(e) => setBranchInput(e.target.value)}
                    placeholder="main"
                    className={`rounded-lg border border-[#cddaf2] bg-white px-2.5 text-left text-xs text-[#16388f] placeholder:text-[#8699c6] focus:border-[#16388f] focus:outline-none focus:ring-2 focus:ring-[#16388f]/20 ${
                      isLandscape ? 'h-8' : 'h-9'
                    }`}
                  />
                </label>

                <label className={`flex flex-col gap-0.5 text-right ${isLandscape ? 'col-span-3' : 'sm:col-span-3'}`}>
                  <span className="text-[10.5px] font-medium text-[#4560a3]">
                    نام پوشه
                  </span>
                  <input
                    type="text"
                    value={folderInput}
                    onChange={(e) => setFolderInput(e.target.value)}
                    placeholder="موضوعات"
                    className={`rounded-lg border border-[#cddaf2] bg-white px-2.5 text-right text-xs text-[#16388f] placeholder:text-[#8699c6] focus:border-[#16388f] focus:outline-none focus:ring-2 focus:ring-[#16388f]/20 ${
                      isLandscape ? 'h-8' : 'h-9'
                    }`}
                  />
                </label>

                <div className={`flex items-end ${isLandscape ? 'col-span-2' : 'sm:col-span-2'}`}>
                  <button
                    type="submit"
                    disabled={loadingGithubList}
                    className={`inline-flex w-full cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#16388f] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1e48b3] disabled:cursor-not-allowed disabled:opacity-60 ${
                      isLandscape ? 'h-8' : 'h-9'
                    }`}
                  >
                    {loadingGithubList ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>لیست</span>
                  </button>
                </div>
              </form>
            </div>

            <div
              ref={drawerScrollRef}
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${scrollTouchClass} ${
                isLandscape ? 'px-3 pt-2 pb-8' : 'p-4 pb-6'
              }`}
            >
              {activeError && (
                <p className="mb-2.5 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#991b1b]">
                  {activeError}
                </p>
              )}

              {!activeError && drawerNotice && githubFiles.length > 0 && (
                <p className="mb-2.5 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-xs text-[#166534]">
                  {drawerNotice}
                </p>
              )}

              {!activeError && emptyFolderNotice && (
                <p className="mb-2.5 rounded-lg border border-[#e5d292] bg-[#fffbeb] px-3 py-2 text-xs text-[#854d0e]">
                  {emptyFolderNotice}
                </p>
              )}

              {loadingGithubList && githubFiles.length === 0 && (
                <div className="mt-4 flex items-center justify-center gap-2 py-3 text-xs text-[#4560a3]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>در حال دریافت فهرست از GitHub...</span>
                </div>
              )}

              {githubFiles.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#546ba3]">
                    <span>
                      {toPersianDigits(githubFiles.length)} فایل آماده دریافت
                    </span>
                    {githubListSource && (
                      <span dir="ltr">
                        {githubListSource === 'api' ? 'GitHub API' : 'version.json'}
                      </span>
                    )}
                  </div>

                  <ul className="divide-y divide-[#e6edf9] rounded-xl border border-[#dbe4f5] bg-[#f8faff]">
                    {githubFiles.map((file) => {
                      const alreadyPulled = topics.some(
                        (t) => t.sourceFile === file.name
                      );
                      const isPulling = pullingFile === file.name;

                      return (
                        <li
                          key={file.name}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                        >
                          <div className="min-w-0 flex-1 text-right">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {file.icon && (
                                <span className="shrink-0 text-base leading-none">
                                  {file.icon}
                                </span>
                              )}
                              <span className="font-arabic text-base font-bold text-[#16388f]">
                                {file.title || formatTitleFromFileName(file.name) || file.name}
                              </span>
                            </div>
                            <span
                              dir="ltr"
                              className="block text-right text-[11px] text-[#647bb3]"
                            >
                              {file.name}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handlePullFile(file)}
                            disabled={Boolean(pullingFile)}
                            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                              alreadyPulled
                                ? 'border border-[#16388f]/35 bg-white text-[#16388f] hover:bg-[#edf2fc]'
                                : 'bg-[#16388f] text-white hover:bg-[#1e48b3]'
                            }`}
                          >
                            {isPulling ? (
                              <Loader2
                                className="h-3 w-3 animate-spin"
                                aria-hidden="true"
                              />
                            ) : alreadyPulled ? (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Download className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{alreadyPulled ? 'به‌روز' : 'بکش'}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* پنجره نشانک‌ها (با نمایش کامل و اسکرول روان در حالت افقی گوشی) */}
      {showBookmarks && (
        <div
          className={`absolute inset-0 z-40 flex items-center justify-center bg-[#08153d]/60 backdrop-blur-[2px] ${
            isLandscape ? 'p-1.5' : 'p-3'
          }`}
          onClick={() => setShowBookmarks(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="فهرست نشانک‌های ذخیره‌شده"
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full max-w-2xl flex-col overflow-hidden bg-white text-[#16388f] shadow-2xl shadow-[#08153d]/45 ${
              isLandscape
                ? 'h-[95%] max-h-[95%] rounded-xl'
                : 'max-h-[88%] rounded-2xl'
            }`}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#dbe4f5] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#16388f] sm:text-base">
                  <Bookmark
                    className="h-4 w-4 fill-[#d97706] text-[#b45309]"
                    aria-hidden="true"
                  />
                  <span>نشانک‌ها</span>
                </h2>

                {resolvedBookmarks.length > 0 && (
                  <div
                    role="tablist"
                    aria-label="نحوه نمایش نشانک‌ها"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#eef3fc] p-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={bookmarkTab === 'grouped'}
                      onClick={() => setBookmarkTab('grouped')}
                      className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        bookmarkTab === 'grouped'
                          ? 'bg-white text-[#16388f] shadow-xs'
                          : 'text-[#4560a3] hover:text-[#16388f]'
                      }`}
                    >
                      بر اساس موضوع
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={bookmarkTab === 'chronological'}
                      onClick={() => setBookmarkTab('chronological')}
                      className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        bookmarkTab === 'chronological'
                          ? 'bg-white text-[#16388f] shadow-xs'
                          : 'text-[#4560a3] hover:text-[#16388f]'
                      }`}
                    >
                      همه به ترتیب
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowBookmarks(false)}
                aria-label="بستن فهرست نشانک‌ها"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#dbe4f5] text-[#4560a3] transition-colors hover:bg-[#f2f6fd] hover:text-[#16388f]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              ref={bookmarksScrollRef}
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${scrollTouchClass} ${
                isLandscape ? 'p-3 pb-8' : 'p-4 pb-6'
              }`}
            >
              {resolvedBookmarks.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#546ba3]">
                  هنوز جمله‌ای نشانک‌گذاری نکرده‌اید.
                </p>
              ) : bookmarkTab === 'grouped' ? (
                <div className="space-y-4">
                  {groupedByTopic.map(({ topic, items }) => (
                    <div key={topic.id}>
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                        {topic.icon && (
                          <span className="shrink-0 text-base leading-none">
                            {topic.icon}
                          </span>
                        )}
                        <span className="font-arabic text-base font-bold text-[#16388f]">
                          {topic.title}
                        </span>
                        <span className="text-[11px] text-[#647bb3] tabular-nums">
                          ({toPersianDigits(items.length)})
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {items.map((item) => (
                          <div
                            key={`${item.topicId}-${item.sentenceIndex}`}
                            className="flex items-start justify-between gap-2 rounded-xl border border-[#dbe4f5] bg-[#f8faff] p-2.5 transition-colors hover:border-[#adc2eb]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onSelectTopic(item.topic, item.sentenceIndex)
                              }
                              className="min-w-0 flex-1 cursor-pointer text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]"
                            >
                              <div className="text-[10.5px] text-[#546ba3] tabular-nums">
                                جمله {toPersianDigits(item.sentenceIndex + 1)}
                              </div>
                              <p
                                lang="ar"
                                className="font-arabic truncate text-lg font-bold leading-snug text-[#16388f]"
                              >
                                {item.sentence.arabic}
                              </p>
                              {item.sentence.meaning && (
                                <p className="truncate text-[11px] text-[#991b1b]">
                                  {item.sentence.meaning}
                                </p>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onRemoveBookmark(item.topicId, item.sentenceIndex)
                              }
                              aria-label="حذف نشانک"
                              title="حذف نشانک"
                              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#647bb3] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {resolvedBookmarks.map((item, orderIdx) => (
                    <div
                      key={`${item.topicId}-${item.sentenceIndex}`}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#dbe4f5] bg-[#f8faff] p-2.5 transition-colors hover:border-[#adc2eb]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSelectTopic(item.topic, item.sentenceIndex)
                        }
                        className="min-w-0 flex-1 cursor-pointer text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#546ba3] tabular-nums">
                          <span className="font-semibold text-[#16388f]">
                            {toPersianDigits(orderIdx + 1)}.
                          </span>
                          {item.topic.icon && (
                            <span className="shrink-0 leading-none">
                              {item.topic.icon}
                            </span>
                          )}
                          <span className="font-semibold text-[#16388f]">
                            {item.topic.title}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>جمله {toPersianDigits(item.sentenceIndex + 1)}</span>
                        </div>
                        <p
                          lang="ar"
                          className="font-arabic truncate text-lg font-bold leading-snug text-[#16388f]"
                        >
                          {item.sentence.arabic}
                        </p>
                        {item.sentence.meaning && (
                          <p className="truncate text-[11px] text-[#991b1b]">
                            {item.sentence.meaning}
                          </p>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onRemoveBookmark(item.topicId, item.sentenceIndex)
                        }
                        aria-label="حذف نشانک"
                        title="حذف نشانک"
                        className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#647bb3] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* پنجره تنظیمات کامل برنامه */}
      {showSettings && (
        <div
          className={`absolute inset-0 z-40 flex items-center justify-center bg-[#08153d]/60 backdrop-blur-[2px] ${
            isLandscape ? 'p-1.5' : 'p-3'
          }`}
          onClick={() => setShowSettings(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="تنظیمات برنامه"
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full flex-col overflow-hidden bg-white text-[#16388f] shadow-2xl shadow-[#08153d]/45 ${
              isLandscape
                ? 'h-[95%] max-h-[95%] max-w-3xl rounded-xl'
                : 'max-h-[88%] max-w-md rounded-2xl'
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-between gap-2 border-b border-[#dbe4f5] ${
                isLandscape ? 'px-3 py-1.5' : 'px-4 py-3'
              }`}
            >
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#16388f] sm:text-base">
                <Settings className="h-4 w-4 text-[#16388f]" aria-hidden="true" />
                <span>تنظیمات</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="بستن تنظیمات"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#dbe4f5] text-[#4560a3] transition-colors hover:bg-[#f2f6fd] hover:text-[#16388f]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              ref={settingsScrollRef}
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${scrollTouchClass} ${
                isLandscape ? 'p-2.5 pb-8' : 'p-3.5 pb-8'
              }`}
            >
              <SettingsModalContent
                settings={studySettings}
                isLandscape={isLandscape}
                onChange={onStudySettingsChange}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
