import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { GitHubConfig, toPersianDigits } from '../data/topics';
import {
  AslahBookItem,
  AslahBookmark,
  GitHubBookFile,
  formatBookTitleFromFileName,
  getBookmarkGradientById,
} from '../types/aslah';
import {
  fetchGitHubBookFile,
  normalizeBooksGitHubConfig,
} from '../utils/githubBooks';
import { DEFAULT_PERSIAN_FONT_STACK } from '../utils/customFont';
import { AppUpdateButton } from './AppUpdateButton';
import { useRotatedScroll } from '../hooks/useRotatedScroll';

interface AslahHomeViewProps {
  books: AslahBookItem[];
  bookmarks: AslahBookmark[];
  orientation: 'portrait' | 'landscape';
  landscapeSide?: 'right' | 'left';
  isCssRotated?: boolean;
  onOrientationChange: (mode: 'portrait' | 'landscape') => void;
  onRotateIconTap?: () => void;
  githubConfig: GitHubConfig;
  githubFiles: GitHubBookFile[];
  loadingGithubList: boolean;
  githubListError: string;
  onRefreshGitHubBooks: (overrideCfg?: GitHubConfig) => Promise<{
    files: GitHubBookFile[];
    error: string;
  }>;
  onUpdateGitHubConfig: (cfg: GitHubConfig) => void;
  onAddBook: (book: AslahBookItem) => void;
  onDeleteBook: (bookId: string) => void;
  onSelectBook: (book: AslahBookItem) => void;
  onOpenBookmark: (bookmark: AslahBookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
}

type BookmarkTab = 'grouped' | 'chronological';

export function AslahHomeView({
  books,
  bookmarks,
  orientation,
  landscapeSide = 'right',
  isCssRotated = false,
  onOrientationChange,
  onRotateIconTap,
  githubConfig,
  githubFiles,
  loadingGithubList,
  githubListError,
  onRefreshGitHubBooks,
  onUpdateGitHubConfig,
  onAddBook,
  onDeleteBook,
  onSelectBook,
  onOpenBookmark,
  onDeleteBookmark,
}: AslahHomeViewProps) {
  const isLandscape = orientation === 'landscape';
  const [showDrawer, setShowDrawer] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [bookmarkTab, setBookmarkTab] = useState<BookmarkTab>('grouped');
  const [repoInput, setRepoInput] = useState(githubConfig.repo);
  const [branchInput, setBranchInput] = useState(githubConfig.branch);
  const [folderInput, setFolderInput] = useState(githubConfig.folder);
  const [pullingFile, setPullingFile] = useState<string | null>(null);
  const [pullError, setPullError] = useState('');
  const [drawerNotice, setDrawerNotice] = useState('');

  const mainScrollRef = useRef<HTMLElement | null>(null);
  const drawerScrollRef = useRef<HTMLDivElement | null>(null);
  const bookmarksScrollRef = useRef<HTMLDivElement | null>(null);
  useRotatedScroll(mainScrollRef, isCssRotated, books.length);
  useRotatedScroll(drawerScrollRef, isCssRotated && showDrawer, showDrawer);
  useRotatedScroll(bookmarksScrollRef, isCssRotated && showBookmarks, showBookmarks);
  const scrollTouchClass = isCssRotated ? 'touch-auto' : 'touch-pan-y';

  useEffect(() => {
    setRepoInput(githubConfig.repo);
    setBranchInput(githubConfig.branch);
    setFolderInput(githubConfig.folder);
  }, [githubConfig.repo, githubConfig.branch, githubConfig.folder]);

  useEffect(() => {
    if (!showDrawer && !showBookmarks) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDrawer(false);
        setShowBookmarks(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDrawer, showBookmarks]);

  const loadFilesList = async (overrideCfg?: GitHubConfig) => {
    const cfg = normalizeBooksGitHubConfig(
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

    const res = await onRefreshGitHubBooks(cfg);
    if (!res.error && res.files.length === 0) {
      setDrawerNotice(`پوشه «${cfg.folder}» هنوز فایل TXT ندارد.`);
    }
  };

  const handleOpenDrawer = () => {
    setShowDrawer(true);
    if (githubFiles.length === 0 && !loadingGithubList && !githubListError) {
      void loadFilesList();
    }
  };

  const handlePullBook = async (file: GitHubBookFile) => {
    const cfg = normalizeBooksGitHubConfig({
      repo: repoInput,
      branch: branchInput,
      folder: folderInput,
    });
    onUpdateGitHubConfig(cfg);
    setPullingFile(file.name);
    setPullError('');
    setDrawerNotice('');
    try {
      const book = await fetchGitHubBookFile(cfg, file);
      onAddBook(book);
      setDrawerNotice(`«${book.title}» دریافت شد و به بالای کتابخانه اضافه شد.`);
    } catch (err) {
      setPullError(
        err instanceof Error ? err.message : `خطا در دریافت فایل «${file.name}».`
      );
    } finally {
      setPullingFile(null);
    }
  };

  const activeError = pullError || githubListError;
  const emptyNotice =
    !loadingGithubList && !activeError && githubFiles.length === 0
      ? drawerNotice || `پوشه «${githubConfig.folder}» خالی است یا هنوز فایل TXT ندارد.`
      : '';

  const resolvedBookmarks = bookmarks.filter((bm) =>
    books.some((b) => b.id === bm.bookId)
  );

  const groupedByBook = books
    .map((book) => ({
      book,
      items: resolvedBookmarks.filter((bm) => bm.bookId === book.id),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{
        background: 'linear-gradient(160deg, #102b28 0%, #163d38 55%, #1d514a 100%)',
      }}
    >
      {/* نوار بالای اصلح: نشانک‌ها (عیناً مثل انسه) + دکمه چرخش تکی + تعداد کتب */}
      <div className="relative z-20 mx-auto w-full max-w-6xl shrink-0 px-4 pt-3.5 pb-2 sm:px-6 sm:pt-4">
        <header className="text-center text-white">
          <div className={`flex items-center justify-between gap-2 ${isLandscape ? 'mb-1.5' : 'mb-2.5'}`}>
            <button
              type="button"
              onClick={() => {
                setShowDrawer(false);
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

            <span className="text-xs text-[#d8eadf]/75 tabular-nums">
              {toPersianDigits(books.length)} کتاب
            </span>
          </div>

          <div className="flex items-center justify-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#d8b44c]/55 bg-[#0b201d]/70 text-[#f0d88b] shadow-md sm:h-12 sm:w-12">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="text-right">
              <h1 className="font-arabic text-2xl font-bold leading-tight text-white sm:text-3xl">
                اصلح
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-[#d8eadf]/80">
                <span>مطالعه آزاد و صوتی</span>
                <span className="text-[#d8b44c]/70" aria-hidden="true">
                  ·
                </span>
                <span dir="ltr" className="text-[#f0d88b]/90">
                  {githubConfig.folder}
                </span>
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* فهرست کتاب‌ها + علامت + طلایی */}
      <main
        ref={mainScrollRef}
        aria-label="فهرست کتاب‌های اصلح"
        className={`relative z-10 mx-auto w-full max-w-6xl flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-12 sm:px-6 ${scrollTouchClass} ${
          isLandscape ? 'py-2' : 'py-3'
        }`}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <button
            type="button"
            onClick={handleOpenDrawer}
            aria-label="دریافت کتاب از GitHub"
            title="دریافت فایل TXT از پوشه کتب"
            className="flex h-[48px] cursor-pointer items-center justify-center rounded-lg border border-[#f5e3a4]/80 bg-gradient-to-br from-[#e6c45a] via-[#d8b44c] to-[#be932d] text-[#102b28] shadow-sm shadow-black/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5e3a4]"
          >
            {loadingGithubList ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
            )}
          </button>

          {books.map((book) => (
            <div
              key={book.id}
              className="group flex h-[48px] items-center justify-between gap-1 rounded-lg bg-[#fbfaf6] px-3 text-right text-[#143934] shadow-sm shadow-black/20 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onSelectBook(book)}
                title={book.title}
                className="font-arabic flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-right text-base font-bold leading-snug text-[#143934] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143934]"
              >
                <span className="min-w-0 truncate">{book.title}</span>
              </button>

              <button
                type="button"
                onClick={() => onDeleteBook(book.id)}
                aria-label={`حذف کتاب ${book.title}`}
                title="حذف کتاب"
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#6b8b85] opacity-75 transition-colors hover:bg-red-50 hover:text-[#b91c1c] hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {books.length === 0 && (
          <p className="mt-5 text-center text-xs text-[#d8eadf]/80">
            برای افزودن کتاب TXT از پوشه «{githubConfig.folder}»، روی علامت{' '}
            <span className="font-bold text-[#f0d88b]">+</span> طلایی بزنید.
          </p>
        )}
      </main>

      {/* پنجره دریافت کتاب TXT از GitHub */}
      {showDrawer && (
        <div
          className={`absolute inset-0 z-40 flex items-center justify-center bg-[#061412]/65 backdrop-blur-[2px] ${
            isLandscape ? 'p-1.5' : 'p-3'
          }`}
          onClick={() => setShowDrawer(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="دریافت کتاب از GitHub"
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full max-w-2xl flex-col overflow-hidden bg-white text-[#143934] shadow-2xl ${
              isLandscape
                ? 'h-[95%] max-h-[95%] rounded-xl'
                : 'max-h-[86%] rounded-2xl'
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-between gap-2 border-b border-[#d5e4e0] ${
                isLandscape ? 'px-3 py-1.5' : 'px-4 py-3'
              }`}
            >
              <h2 className="text-sm font-bold text-[#143934] sm:text-base">
                دریافت کتاب (TXT) از GitHub
              </h2>
              <button
                type="button"
                onClick={() => setShowDrawer(false)}
                aria-label="بستن"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#d5e4e0] text-[#35625b] transition-colors hover:bg-[#eef5f3]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className={`shrink-0 border-b border-[#e3eeeb] bg-[#f6faf9] ${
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
                  <span className="text-[10.5px] font-medium text-[#35625b]">
                    مخزن (user/repo)
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder="Cordonn/Ansah"
                    className={`rounded-lg border border-[#c3d9d3] bg-white px-2.5 text-left text-xs text-[#143934] focus:border-[#143934] focus:outline-none focus:ring-2 focus:ring-[#143934]/20 ${
                      isLandscape ? 'h-8' : 'h-9'
                    }`}
                  />
                </label>

                <label className={`flex flex-col gap-0.5 text-right ${isLandscape ? 'col-span-2' : 'sm:col-span-2'}`}>
                  <span className="text-[10.5px] font-medium text-[#35625b]">شاخه</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={branchInput}
                    onChange={(e) => setBranchInput(e.target.value)}
                    placeholder="main"
                    className={`rounded-lg border border-[#c3d9d3] bg-white px-2.5 text-left text-xs text-[#143934] focus:border-[#143934] focus:outline-none focus:ring-2 focus:ring-[#143934]/20 ${
                      isLandscape ? 'h-8' : 'h-9'
                    }`}
                  />
                </label>

                <label className={`flex flex-col gap-0.5 text-right ${isLandscape ? 'col-span-3' : 'sm:col-span-3'}`}>
                  <span className="text-[10.5px] font-medium text-[#35625b]">
                    پوشه کتب
                  </span>
                  <input
                    type="text"
                    value={folderInput}
                    onChange={(e) => setFolderInput(e.target.value)}
                    placeholder="کتب"
                    className={`rounded-lg border border-[#c3d9d3] bg-white px-2.5 text-right text-xs text-[#143934] focus:border-[#143934] focus:outline-none focus:ring-2 focus:ring-[#143934]/20 ${
                      isLandscape ? 'h-8' : 'h-9'
                    }`}
                  />
                </label>

                <div className={`flex items-end ${isLandscape ? 'col-span-2' : 'sm:col-span-2'}`}>
                  <button
                    type="submit"
                    disabled={loadingGithubList}
                    className={`inline-flex w-full cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#163d38] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1e524b] disabled:opacity-60 ${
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

              {!activeError && emptyNotice && (
                <p className="mb-2.5 rounded-lg border border-[#e5d292] bg-[#fffbeb] px-3 py-2 text-xs text-[#854d0e]">
                  {emptyNotice}
                </p>
              )}

              {loadingGithubList && githubFiles.length === 0 && (
                <div className="mt-4 flex items-center justify-center gap-2 py-3 text-xs text-[#35625b]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>در حال دریافت فهرست کتب...</span>
                </div>
              )}

              {githubFiles.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[11px] text-[#456f68] tabular-nums">
                    {toPersianDigits(githubFiles.length)} فایل TXT آماده دریافت
                  </div>
                  <ul className="divide-y divide-[#e3eeeb] rounded-xl border border-[#d5e4e0] bg-[#f6faf9]">
                    {githubFiles.map((file) => {
                      const alreadyPulled = books.some((b) => b.sourceFile === file.name);
                      const isPulling = pullingFile === file.name;
                      const fileTitle = formatBookTitleFromFileName(file.name) || file.name;

                      return (
                        <li
                          key={file.name}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                        >
                          <div className="min-w-0 flex-1 text-right">
                            <span className="font-arabic block truncate text-base font-bold text-[#143934]">
                              {fileTitle}
                            </span>
                            <span dir="ltr" className="block text-right text-[11px] text-[#557e77]">
                              {file.name}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handlePullBook(file)}
                            disabled={Boolean(pullingFile)}
                            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60 ${
                              alreadyPulled
                                ? 'border border-[#163d38]/35 bg-white text-[#163d38] hover:bg-[#e8f2ef]'
                                : 'bg-[#163d38] text-white hover:bg-[#1e524b]'
                            }`}
                          >
                            {isPulling ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : alreadyPulled ? (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Download className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{alreadyPulled ? 'به‌روز' : 'دریافت'}</span>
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

      {/* پنجره نشانک‌های اصلح (تفکیک بر اساس موضوع/منبع و همه یکجا) */}
      {showBookmarks && (
        <div
          style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
          className={`absolute inset-0 z-40 flex items-center justify-center bg-[#061412]/65 backdrop-blur-[2px] ${
            isLandscape ? 'p-1.5' : 'p-3'
          }`}
          onClick={() => setShowBookmarks(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="فهرست نشانک‌های اصلح"
            style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full max-w-2xl flex-col overflow-hidden bg-white text-[#143934] shadow-2xl ${
              isLandscape
                ? 'h-[95%] max-h-[95%] rounded-xl'
                : 'max-h-[88%] rounded-2xl'
            }`}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#d5e4e0] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="flex items-center gap-1.5 text-base font-bold text-[#143934]">
                  <Bookmark
                    className="h-4.5 w-4.5 fill-[#d97706] text-[#b45309]"
                    aria-hidden="true"
                  />
                  <span>نشانک‌های اصلح</span>
                </h2>

                {resolvedBookmarks.length > 0 && (
                  <div
                    role="tablist"
                    aria-label="نحوه نمایش نشانک‌های اصلح"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#e6f0ed] p-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={bookmarkTab === 'grouped'}
                      onClick={() => setBookmarkTab('grouped')}
                      className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                        bookmarkTab === 'grouped'
                          ? 'bg-white text-[#143934] shadow-xs'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      بر اساس منبع
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={bookmarkTab === 'chronological'}
                      onClick={() => setBookmarkTab('chronological')}
                      className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                        bookmarkTab === 'chronological'
                          ? 'bg-white text-[#143934] shadow-xs'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      همه یکجا
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowBookmarks(false)}
                aria-label="بستن فهرست نشانک‌ها"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#d5e4e0] text-[#35625b] transition-colors hover:bg-[#eef5f3]"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>

            <div
              ref={bookmarksScrollRef}
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${scrollTouchClass} ${
                isLandscape ? 'p-3.5 pb-8' : 'p-4 pb-6'
              }`}
            >
              {resolvedBookmarks.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#4d756e]">
                  هنوز بخشی از کتاب‌ها را نشانک‌گذاری نکرده‌اید. در صفحه مطالعه از دکمه مکان و دفتر یادداشت استفاده کنید.
                </p>
              ) : bookmarkTab === 'grouped' ? (
                <div className="space-y-4">
                  {groupedByBook.map(({ book, items }) => (
                    <div key={book.id}>
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <BookOpen className="h-4 w-4 text-[#163d38]" aria-hidden="true" />
                        <span className="text-base font-bold text-[#143934]">
                          {book.title}
                        </span>
                        <span className="text-xs text-[#557e77] tabular-nums">
                          ({toPersianDigits(items.length)})
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {items.map((bm) => {
                          const grad = getBookmarkGradientById(bm.gradientId);
                          return (
                            <div
                              key={bm.id}
                              className="relative flex items-start justify-between gap-2 overflow-hidden rounded-xl border border-[#d5e4e0] bg-[#f7faf9] p-3 pr-3.5 transition-colors hover:border-[#8db0a7]"
                            >
                              <span
                                aria-hidden="true"
                                style={{ background: grad.lineGradient }}
                                className="absolute inset-y-0 right-0 w-1.5"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setShowBookmarks(false);
                                  onOpenBookmark(bm);
                                }}
                                className="min-w-0 flex-1 cursor-pointer text-right focus-visible:outline-none"
                              >
                                <p className="line-clamp-2 text-sm font-medium leading-relaxed text-[#143934]">
                                  {bm.excerpt}
                                </p>
                                {bm.note && (
                                  <p className="mt-1 truncate text-xs font-semibold text-[#9d174d]">
                                    یادداشت: {bm.note}
                                  </p>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeleteBookmark(bm.id)}
                                aria-label="حذف نشانک"
                                title="حذف نشانک"
                                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#557e77] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {resolvedBookmarks.map((bm, orderIdx) => {
                    const grad = getBookmarkGradientById(bm.gradientId);
                    return (
                      <div
                        key={bm.id}
                        className="relative flex items-start justify-between gap-2 overflow-hidden rounded-xl border border-[#d5e4e0] bg-[#f7faf9] p-3 pr-3.5 transition-colors hover:border-[#8db0a7]"
                      >
                        <span
                          aria-hidden="true"
                          style={{ background: grad.lineGradient }}
                          className="absolute inset-y-0 right-0 w-1.5"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setShowBookmarks(false);
                            onOpenBookmark(bm);
                          }}
                          className="min-w-0 flex-1 cursor-pointer text-right focus-visible:outline-none"
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs text-[#4d756e]">
                            <span className="font-bold text-[#143934] tabular-nums">
                              {toPersianDigits(orderIdx + 1)}.
                            </span>
                            <span className="truncate font-semibold text-[#143934]">
                              {bm.bookTitle}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-sm font-medium leading-relaxed text-[#143934]">
                            {bm.excerpt}
                          </p>
                          {bm.note && (
                            <p className="mt-1 truncate text-xs font-semibold text-[#9d174d]">
                              یادداشت: {bm.note}
                            </p>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteBookmark(bm.id)}
                          aria-label="حذف نشانک"
                          title="حذف نشانک"
                          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#557e77] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
