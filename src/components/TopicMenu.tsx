import { useCallback, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Download,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  BookmarkRef,
  GitHubConfig,
  GitHubTopicFile,
  TopicItem,
  toPersianDigits,
} from '../data/topics';
import {
  fetchGitHubTopicFile,
  fetchGitHubTopicList,
  normalizeGitHubConfig,
} from '../utils/githubTopics';

interface TopicMenuProps {
  topics: TopicItem[];
  bookmarks: BookmarkRef[];
  progress: Record<string, number>;
  githubConfig: GitHubConfig;
  onUpdateGitHubConfig: (cfg: GitHubConfig) => void;
  onAddTopics: (incoming: TopicItem[]) => void;
  onDeleteTopic: (topicId: string) => void;
  onSelectTopic: (topic: TopicItem, sentenceIndex?: number) => void;
  onRemoveBookmark: (topicId: string, sentenceIndex: number) => void;
  onDownloadStandalone: () => void;
}

type BookmarkTab = 'chronological' | 'grouped';

export function TopicMenu({
  topics,
  bookmarks,
  progress,
  githubConfig,
  onUpdateGitHubConfig,
  onAddTopics,
  onDeleteTopic,
  onSelectTopic,
  onRemoveBookmark,
  onDownloadStandalone,
}: TopicMenuProps) {
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [bookmarkTab, setBookmarkTab] = useState<BookmarkTab>('grouped');

  // کشوی بازشونده دریافت موضوع از GitHub
  const [showDrawer, setShowDrawer] = useState(false);
  const [repoInput, setRepoInput] = useState(githubConfig.repo);
  const [branchInput, setBranchInput] = useState(githubConfig.branch || 'main');
  const [folderInput, setFolderInput] = useState(githubConfig.folder || 'موضوعات');
  const [files, setFiles] = useState<GitHubTopicFile[]>([]);
  const [listSource, setListSource] = useState<'api' | 'version.json' | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [pullingFile, setPullingFile] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState('');
  const [drawerNotice, setDrawerNotice] = useState('');

  const repoInputRef = useRef<HTMLInputElement | null>(null);

  const loadFilesList = useCallback(
    async (overrideCfg?: GitHubConfig) => {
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
      onUpdateGitHubConfig(cfg);

      if (!cfg.repo) {
        setDrawerError('آدرس مخزن GitHub را وارد کنید (مثلاً user/repo).');
        setFiles([]);
        setListSource(null);
        repoInputRef.current?.focus();
        return;
      }

      setLoadingList(true);
      setDrawerError('');
      setDrawerNotice('');

      try {
        const res = await fetchGitHubTopicList(cfg);
        setFiles(res.files);
        setListSource(res.source);
        if (res.files.length === 0) {
          setDrawerNotice(`فایل JSON در پوشه «${cfg.folder}» پیدا نشد.`);
        }
      } catch (err) {
        setFiles([]);
        setListSource(null);
        setDrawerError(
          err instanceof Error ? err.message : 'دریافت فهرست فایل‌ها ناموفق بود.'
        );
      } finally {
        setLoadingList(false);
      }
    },
    [branchInput, folderInput, onUpdateGitHubConfig, repoInput]
  );

  const handleToggleDrawer = () => {
    const nextOpen = !showDrawer;
    setShowDrawer(nextOpen);
    if (nextOpen) {
      const cfg = normalizeGitHubConfig({
        repo: repoInput,
        branch: branchInput,
        folder: folderInput,
      });
      if (cfg.repo) {
        void loadFilesList(cfg);
      } else {
        setTimeout(() => repoInputRef.current?.focus(), 60);
      }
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
    setDrawerError('');
    setDrawerNotice('');

    try {
      const pulled = await fetchGitHubTopicFile(cfg, file);
      onAddTopics(pulled);
      setDrawerNotice(
        `«${file.name.replace(/\.json$/i, '')}» دریافت شد و به بالای فهرست اضافه شد.`
      );
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : `خطا در دریافت فایل «${file.name}».`
      );
    } finally {
      setPullingFile(null);
    }
  };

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
      className="min-h-screen w-full"
      style={{
        background: 'linear-gradient(160deg, #10245c 0%, #17347f 55%, #1e439c 100%)',
      }}
    >
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        {/* نوار بالای صفحه شامل کشوی بازشونده کشیدن موضوع از GitHub */}
        <header className="mb-8 text-center text-white sm:mb-10">
          <div className="mb-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggleDrawer}
              aria-expanded={showDrawer}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-white/30 bg-white/14 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                  showDrawer ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
              <span>کشیدن موضوع از GitHub</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBookmarks((open) => !open)}
              aria-expanded={showBookmarks}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <Bookmark
                className={`h-4 w-4 shrink-0 ${
                  resolvedBookmarks.length > 0 ? 'fill-amber-400 text-amber-300' : ''
                }`}
                aria-hidden="true"
              />
              <span>
                نشانک‌های من ({toPersianDigits(resolvedBookmarks.length)})
              </span>
            </button>
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl [text-wrap:balance]">
            آموزش زبان عربی
          </h1>
          <div className="mt-2.5 text-sm text-white/75 tabular-nums">
            {toPersianDigits(topics.length)} موضوع ذخیره‌شده
          </div>
        </header>

        {/* کشوی دریافت موضوعات از GitHub */}
        {showDrawer && (
          <section
            aria-label="کشیدن موضوع از GitHub"
            className="mb-8 rounded-2xl bg-white p-5 text-[#16388f] shadow-xl shadow-[#08153d]/30 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#dbe4f5] pb-3">
              <h2 className="text-base font-bold text-[#16388f] sm:text-lg">
                دریافت فایل‌های JSON از GitHub
              </h2>
              <button
                type="button"
                onClick={() => setShowDrawer(false)}
                aria-label="بستن"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#dbe4f5] text-[#4560a3] transition-colors hover:bg-[#f2f6fd] hover:text-[#16388f]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadFilesList();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-12"
            >
              <label className="flex flex-col gap-1 text-right sm:col-span-5">
                <span className="text-xs font-medium text-[#4560a3]">
                  مخزن (user/repo)
                </span>
                <input
                  ref={repoInputRef}
                  type="text"
                  dir="ltr"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="username/repo"
                  className="h-10 rounded-lg border border-[#cddaf2] bg-[#f8faff] px-3 text-left text-sm text-[#16388f] placeholder:text-[#8699c6] focus:border-[#16388f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16388f]/20"
                />
              </label>

              <label className="flex flex-col gap-1 text-right sm:col-span-2">
                <span className="text-xs font-medium text-[#4560a3]">شاخه</span>
                <input
                  type="text"
                  dir="ltr"
                  value={branchInput}
                  onChange={(e) => setBranchInput(e.target.value)}
                  placeholder="main"
                  className="h-10 rounded-lg border border-[#cddaf2] bg-[#f8faff] px-3 text-left text-sm text-[#16388f] placeholder:text-[#8699c6] focus:border-[#16388f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16388f]/20"
                />
              </label>

              <label className="flex flex-col gap-1 text-right sm:col-span-3">
                <span className="text-xs font-medium text-[#4560a3]">نام پوشه</span>
                <input
                  type="text"
                  value={folderInput}
                  onChange={(e) => setFolderInput(e.target.value)}
                  placeholder="موضوعات"
                  className="h-10 rounded-lg border border-[#cddaf2] bg-[#f8faff] px-3 text-right text-sm text-[#16388f] placeholder:text-[#8699c6] focus:border-[#16388f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16388f]/20"
                />
              </label>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={loadingList}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16388f] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#1e48b3] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loadingList ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>لیست</span>
                </button>
              </div>
            </form>

            {drawerError && (
              <p className="mt-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#991b1b]">
                {drawerError}
              </p>
            )}

            {drawerNotice && !drawerError && (
              <p className="mt-4 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-2.5 text-sm text-[#166534]">
                {drawerNotice}
              </p>
            )}

            {files.length > 0 && (
              <div className="mt-5">
                <div className="mb-2.5 flex items-center justify-between text-xs text-[#546ba3]">
                  <span>
                    {toPersianDigits(files.length)} فایل آماده دریافت
                  </span>
                  {listSource && (
                    <span dir="ltr">
                      {listSource === 'api' ? 'GitHub API' : 'version.json'}
                    </span>
                  )}
                </div>

                <ul className="divide-y divide-[#e6edf9] rounded-xl border border-[#dbe4f5] bg-[#f8faff]">
                  {files.map((file) => {
                    const alreadyPulled = topics.some(
                      (t) => t.sourceFile === file.name
                    );
                    const isPulling = pullingFile === file.name;

                    return (
                      <li
                        key={file.name}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1 text-right">
                          <span className="font-arabic text-lg font-bold text-[#16388f]">
                            {file.name.replace(/\.json$/i, '')}
                          </span>
                          <span
                            dir="ltr"
                            className="mr-2 text-xs text-[#647bb3]"
                          >
                            {file.name}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handlePullFile(file)}
                          disabled={Boolean(pullingFile)}
                          className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                            alreadyPulled
                              ? 'border border-[#16388f]/35 bg-white text-[#16388f] hover:bg-[#edf2fc]'
                              : 'bg-[#16388f] text-white hover:bg-[#1e48b3]'
                          }`}
                        >
                          {isPulling ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : alreadyPulled ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{alreadyPulled ? 'بکش (به‌روز)' : 'بکش'}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* پنل نشانک‌ها: تفکیک بر اساس موضوع + همه به ترتیب اضافه شدن */}
        {showBookmarks && (
          <section
            aria-label="فهرست نشانک‌های ذخیره‌شده"
            className="mb-8 rounded-2xl bg-white p-5 text-[#16388f] shadow-xl shadow-[#08153d]/30 sm:p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#dbe4f5] pb-3.5">
              <div className="flex flex-wrap items-center gap-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#16388f]">
                  <Bookmark
                    className="h-5 w-5 fill-[#d97706] text-[#b45309]"
                    aria-hidden="true"
                  />
                  <span>نشانک‌های ذخیره‌شده</span>
                </h2>

                {resolvedBookmarks.length > 0 && (
                  <div
                    role="tablist"
                    aria-label="نحوه نمایش نشانک‌ها"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#eef3fc] p-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={bookmarkTab === 'grouped'}
                      onClick={() => setBookmarkTab('grouped')}
                      className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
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
                      className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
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
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#dbe4f5] text-[#4560a3] transition-colors hover:bg-[#f2f6fd] hover:text-[#16388f]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {resolvedBookmarks.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#546ba3]">
                هنوز جمله‌ای نشانک‌گذاری نکرده‌اید. در صفحه مطالعه، روی علامت نشانک در بالای صفحه کلیک کنید.
              </p>
            ) : bookmarkTab === 'grouped' ? (
              <div className="space-y-6">
                {groupedByTopic.map(({ topic, items }) => (
                  <div key={topic.id}>
                    <div className="mb-2.5 flex items-center gap-2 text-sm">
                      <span className="font-arabic text-lg font-bold text-[#16388f]">
                        {topic.titleAr}
                      </span>
                      {topic.titleFa && (
                        <>
                          <span className="text-[#9cb1de]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-[#4560a3]">
                            {topic.titleFa}
                          </span>
                        </>
                      )}
                      <span className="text-xs text-[#647bb3] tabular-nums">
                        ({toPersianDigits(items.length)})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {items.map((item) => (
                        <div
                          key={`${item.topicId}-${item.sentenceIndex}`}
                          className="flex items-start justify-between gap-3 rounded-xl border border-[#dbe4f5] bg-[#f8faff] p-3.5 transition-colors hover:border-[#adc2eb]"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onSelectTopic(item.topic, item.sentenceIndex)
                            }
                            className="min-w-0 flex-1 cursor-pointer text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]"
                          >
                            <div className="mb-1 text-xs text-[#546ba3] tabular-nums">
                              جمله {toPersianDigits(item.sentenceIndex + 1)}
                            </div>
                            <p
                              lang="ar"
                              className="font-arabic truncate text-xl font-bold leading-relaxed text-[#16388f]"
                            >
                              {item.sentence.text}
                            </p>
                            {item.sentence.translation && (
                              <p className="mt-0.5 truncate text-xs text-[#991b1b]">
                                {item.sentence.translation}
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
                            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#647bb3] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {resolvedBookmarks.map((item, orderIdx) => (
                  <div
                    key={`${item.topicId}-${item.sentenceIndex}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#dbe4f5] bg-[#f8faff] p-3.5 transition-colors hover:border-[#adc2eb]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectTopic(item.topic, item.sentenceIndex)
                      }
                      className="min-w-0 flex-1 cursor-pointer text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]"
                    >
                      <div className="mb-1 flex items-center gap-2 text-xs text-[#546ba3] tabular-nums">
                        <span className="font-semibold text-[#16388f]">
                          {toPersianDigits(orderIdx + 1)}.
                        </span>
                        <span className="font-semibold text-[#16388f]">
                          {item.topic.titleAr}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>جمله {toPersianDigits(item.sentenceIndex + 1)}</span>
                      </div>
                      <p
                        lang="ar"
                        className="font-arabic truncate text-xl font-bold leading-relaxed text-[#16388f]"
                      >
                        {item.sentence.text}
                      </p>
                      {item.sentence.translation && (
                        <p className="mt-0.5 truncate text-xs text-[#991b1b]">
                          {item.sentence.translation}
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
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#647bb3] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* فهرست موضوعات دریافت‌شده از GitHub */}
        {topics.length === 0 ? (
          <main className="mx-auto max-w-xl rounded-2xl bg-white/95 px-6 py-12 text-center text-[#16388f] shadow-xl shadow-[#08153d]/25">
            <h2 className="text-xl font-bold text-[#16388f]">
              هنوز موضوعی دریافت نشده است
            </h2>
            <p className="mt-3 text-sm leading-8 text-[#4560a3]">
              روی دکمه «کشیدن موضوع از GitHub» در بالای صفحه بزنید، آدرس مخزن خود را وارد کنید و فایل‌های JSON پوشه «موضوعات» را دریافت کنید.
            </p>
            <button
              type="button"
              onClick={() => {
                setShowDrawer(true);
                if (repoInput.trim()) {
                  void loadFilesList();
                } else {
                  setTimeout(() => repoInputRef.current?.focus(), 60);
                }
              }}
              className="mt-6 inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#16388f] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1e48b3]"
            >
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>باز کردن منوی GitHub</span>
            </button>
          </main>
        ) : (
          <main
            aria-label="فهرست موضوعات"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {topics.map((topic, index) => {
              const hasData = topic.sentences.length > 0;
              const savedIdx = hasData
                ? Math.min(progress[topic.id] ?? 0, topic.sentences.length - 1)
                : 0;
              const topicBookmarkCount = bookmarks.filter(
                (b) => b.topicId === topic.id
              ).length;
              const indexLabel = toPersianDigits(
                String(index + 1).padStart(2, '0')
              );

              return (
                <div
                  key={topic.id}
                  className="group relative flex min-h-[140px] w-full flex-col rounded-xl bg-white p-5 text-right text-[#16388f] shadow-md shadow-[#08153d]/25 transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-xl"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#647bb3] tabular-nums">
                      {indexLabel}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {topicBookmarkCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309] tabular-nums">
                          <Bookmark
                            className="h-3.5 w-3.5 fill-[#d97706]"
                            aria-hidden="true"
                          />
                          {toPersianDigits(topicBookmarkCount)}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteTopic(topic.id)}
                        aria-label={`حذف موضوع ${topic.titleAr}`}
                        title="حذف موضوع"
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#7e93c4] opacity-70 transition-colors hover:bg-red-50 hover:text-[#b91c1c] hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTopic(topic)}
                    className="mt-1 flex flex-1 cursor-pointer flex-col text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]"
                  >
                    <span className="font-arabic text-[1.8rem] font-bold leading-relaxed text-[#16388f]">
                      {topic.titleAr}
                    </span>

                    {topic.titleFa && (
                      <span className="mt-0.5 text-sm font-medium text-[#4560a3]">
                        {topic.titleFa}
                      </span>
                    )}

                    <span className="mt-auto pt-3 text-xs text-[#647bb3] tabular-nums">
                      {hasData
                        ? savedIdx > 0
                          ? `ادامه از جمله ${toPersianDigits(savedIdx + 1)} از ${toPersianDigits(topic.sentences.length)}`
                          : `${toPersianDigits(topic.sentences.length)} جمله آموزشی`
                        : 'بدون جمله'}
                    </span>
                  </button>
                </div>
              );
            })}
          </main>
        )}

        <footer className="mt-12 flex flex-col items-center justify-center gap-3 border-t border-white/15 pt-8 text-center">
          <button
            type="button"
            onClick={onDownloadStandalone}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>دانلود فایل تک‌صفحه‌ای index.html برای GitHub Pages</span>
          </button>
          <p className="text-xs text-white/65">
            بدون موضوع ثابت؛ همه فایل‌ها از پوشه «موضوعات» مخزن GitHub شما خوانده و در مرورگر ذخیره می‌شوند.
          </p>
        </footer>
      </div>
    </div>
  );
}
