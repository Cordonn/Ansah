/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { StudyView } from './components/StudyView';
import { TopicMenu } from './components/TopicMenu';
import { HomePager, HomeSection } from './components/HomePager';
import { AslahHomeView } from './components/AslahHomeView';
import { AslahReaderView } from './components/AslahReaderView';
import {
  BookmarkRef,
  GitHubConfig,
  GitHubTopicFile,
  TopicItem,
  formatTitleFromFileName,
} from './data/topics';
import { restoreSavedCustomFont } from './utils/customFont';
import {
  DEFAULT_GITHUB_CONFIG,
  fetchGitHubTopicList,
  fetchGitHubTopicPreview,
  normalizeGitHubConfig,
  normalizeWordsFromSentence,
} from './utils/githubTopics';
import {
  AslahBookItem,
  AslahBookmark,
  AslahDwellPosition,
  AslahSettings,
  AslahVoiceNote,
  GitHubBookFile,
  loadAslahBookmarks,
  loadAslahBooks,
  loadAslahGitHubConfig,
  loadAslahPositions,
  loadAslahSettings,
  loadAslahVoiceNotes,
  saveAslahBookmarks,
  saveAslahBooks,
  saveAslahGitHubConfig,
  saveAslahPositions,
  saveAslahSettings,
  saveAslahVoiceNotes,
} from './types/aslah';
import {
  fetchGitHubBookList,
  normalizeBooksGitHubConfig,
} from './utils/githubBooks';
import {
  deleteVoiceBlobsBulk,
  requestMicrophonePermission,
} from './utils/aslahAudioDb';
import {
  StudySettings,
  loadStudySettings,
  saveStudySettings,
} from './types/studySettings';

const TOPICS_STORAGE_KEY = 'arabic_learning_topics_v1';
const BOOKMARKS_STORAGE_KEY = 'arabic_learning_bookmarks_v1';
const PROGRESS_STORAGE_KEY = 'arabic_learning_progress_v1';
const GITHUB_CONFIG_STORAGE_KEY = 'arabic_learning_github_cfg_v1';
const ORIENTATION_STORAGE_KEY = 'ansah_orientation_v1';
const LAST_HOME_SECTION_KEY = 'ansah_last_home_section_v1';
import {
  LandscapeSide,
  loadLandscapeSide,
  saveLandscapeSide,
  setCssRotateSign,
} from './utils/orientation';

function loadLastHomeSection(): HomeSection {
  try {
    return window.localStorage.getItem(LAST_HOME_SECTION_KEY) === 'aslah'
      ? 'aslah'
      : 'ansah';
  } catch {
    return 'ansah';
  }
}

export type AppOrientation = 'portrait' | 'landscape';

function getViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 390, height: 844 };
  }
  const vv = window.visualViewport;
  return {
    width: Math.round(vv?.width ?? window.innerWidth),
    height: Math.round(vv?.height ?? window.innerHeight),
  };
}

function loadOrientation(): AppOrientation {
  try {
    const saved = window.localStorage.getItem(ORIENTATION_STORAGE_KEY);
    return saved === 'landscape' ? 'landscape' : 'portrait';
  } catch {
    return 'portrait';
  }
}

function tryLockNativeOrientation(
  mode: AppOrientation,
  landscapeSide: LandscapeSide
): void {
  const target =
    mode === 'portrait'
      ? 'portrait'
      : landscapeSide === 'left'
        ? 'landscape-secondary'
        : 'landscape-primary';
  try {
    const win = window as unknown as {
      Capacitor?: {
        Plugins?: {
          ScreenOrientation?: {
            lock?: (opts: { orientation: string }) => Promise<unknown>;
          };
        };
      };
    };
    const capLock = win.Capacitor?.Plugins?.ScreenOrientation?.lock;
    if (typeof capLock === 'function') {
      void capLock({ orientation: target }).catch(() => {
        if (mode === 'landscape') {
          void capLock({ orientation: 'landscape' }).catch(() => {});
        }
      });
    }
  } catch {
    // Ignore when Capacitor plugin is unavailable
  }

  try {
    const so = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (so && typeof so.lock === 'function') {
      void so.lock(target).catch(() => {
        if (mode === 'landscape') {
          void so.lock('landscape').catch(() => {});
        }
      });
    }
  } catch {
    // Ignore when browser forbids programmatic orientation lock
  }
}

function loadTopics(): TopicItem[] {
  try {
    const raw = window.localStorage.getItem(TOPICS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => {
        const rawSentences = Array.isArray(item.sentences) ? item.sentences : [];
        const sentences = rawSentences
          .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
          .map((s, idx) => {
            const arabic =
              typeof s.arabic === 'string' && s.arabic.trim()
                ? s.arabic.trim()
                : typeof s.text === 'string'
                  ? s.text.trim()
                  : '';
            const meaning =
              typeof s.meaning === 'string' && s.meaning.trim()
                ? s.meaning.trim()
                : typeof s.translation === 'string'
                  ? s.translation.trim()
                  : '';
            if (!arabic || !meaning) return null;
            const id: string | number =
              typeof s.id === 'number' && Number.isFinite(s.id)
                ? s.id
                : typeof s.id === 'string' && s.id.trim()
                  ? s.id.trim()
                  : idx + 1;
            const note =
              typeof s.note === 'string' && s.note.trim() ? s.note.trim() : undefined;
            const words = normalizeWordsFromSentence(s.words, arabic);
            return { id, arabic, meaning, ...(note ? { note } : {}), words };
          })
          .filter((s): s is NonNullable<typeof s> => s !== null);

        const sourceFile =
          typeof item.sourceFile === 'string' && item.sourceFile.trim()
            ? item.sourceFile.trim()
            : undefined;
        const rawTitle =
          typeof item.title === 'string' && item.title.trim()
            ? item.title.trim()
            : typeof item.topicTitle === 'string' && item.topicTitle.trim()
              ? item.topicTitle.trim()
              : typeof item.titleAr === 'string' && item.titleAr.trim()
                ? item.titleAr.trim()
                : '';
        const existingJsonTitle =
          typeof item.jsonTitle === 'string' && item.jsonTitle.trim()
            ? item.jsonTitle.trim()
            : '';
        const fileTitle = sourceFile ? formatTitleFromFileName(sourceFile) : '';
        // اولویت با عنوان درون فایل JSON (حتی برای رکوردهای کش‌شده قدیمی دارای jsonTitle)
        const title = existingJsonTitle || rawTitle || fileTitle || '';
        if (!title || sentences.length === 0) return null;

        const icon =
          typeof item.icon === 'string' && item.icon.trim()
            ? item.icon.trim()
            : typeof item.emoji === 'string' && item.emoji.trim()
              ? item.emoji.trim()
              : undefined;

        const level =
          typeof item.level === 'string' && item.level.trim()
            ? item.level.trim()
            : undefined;

        return {
          id: String(item.id ?? `file:${sourceFile || title}`),
          title,
          ...(icon ? { icon } : {}),
          ...(level ? { level } : {}),
          ...(sourceFile ? { sourceFile } : {}),
          sentences,
        } satisfies TopicItem;
      })
      .filter((t): t is TopicItem => t !== null);
  } catch {
    return [];
  }
}

function loadBookmarks(): BookmarkRef[] {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          (typeof item.topicId === 'string' || typeof item.topicId === 'number') &&
          typeof item.sentenceIndex === 'number'
      )
      .map((item) => ({
        topicId: String(item.topicId),
        sentenceIndex: item.sentenceIndex,
      }));
  } catch {
    return [];
  }
}

function loadProgress(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && v >= 0) {
        clean[String(k)] = Math.floor(v);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function loadGitHubConfig(): GitHubConfig {
  try {
    const raw = window.localStorage.getItem(GITHUB_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_GITHUB_CONFIG;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_GITHUB_CONFIG;
    return normalizeGitHubConfig(parsed as Partial<GitHubConfig>);
  } catch {
    return DEFAULT_GITHUB_CONFIG;
  }
}

export default function App() {
  const [topics, setTopics] = useState<TopicItem[]>(() => loadTopics());
  const [activeTopic, setActiveTopic] = useState<TopicItem | null>(null);
  const [initialSentenceIndex, setInitialSentenceIndex] = useState(0);
  const [bookmarks, setBookmarks] = useState<BookmarkRef[]>(() =>
    loadBookmarks()
  );
  const [progress, setProgress] = useState<Record<string, number>>(() =>
    loadProgress()
  );
  const [githubConfig, setGithubConfig] = useState<GitHubConfig>(() =>
    loadGitHubConfig()
  );

  // بارگذاری خودکار لیست فایل‌های JSON از GitHub هنگام باز شدن برنامه
  const [githubFiles, setGithubFiles] = useState<GitHubTopicFile[]>([]);
  const [githubListSource, setGithubListSource] = useState<
    'api' | 'version.json' | null
  >(null);
  const [loadingGithubList, setLoadingGithubList] = useState(false);
  const [githubListError, setGithubListError] = useState('');
  const githubRequestIdRef = useRef(0);
  const [activeFontName, setActiveFontName] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<AppOrientation>(() =>
    loadOrientation()
  );
  const [landscapeSide, setLandscapeSide] = useState<LandscapeSide>(() =>
    loadLandscapeSide()
  );
  const rotateTapTimerRef = useRef<number | null>(null);
  const [studySettings, setStudySettings] = useState<StudySettings>(() =>
    loadStudySettings()
  );
  const [viewport, setViewport] = useState(() => getViewportSize());

  // وضعیت مستقل بخش اصلح (کتابخانه و مطالعه آزاد/صوتی)
  const [homeSection, setHomeSection] = useState<HomeSection>(() =>
    loadLastHomeSection()
  );
  const [activeBook, setActiveBook] = useState<AslahBookItem | null>(null);
  const [targetAslahBookmark, setTargetAslahBookmark] = useState<AslahBookmark | null>(null);
  const [aslahBooks, setAslahBooks] = useState<AslahBookItem[]>(() => loadAslahBooks());
  const [aslahBookmarks, setAslahBookmarks] = useState<AslahBookmark[]>(() => loadAslahBookmarks());
  const [aslahPositions, setAslahPositions] = useState<Record<string, AslahDwellPosition>>(
    () => loadAslahPositions()
  );
  const [aslahSettings, setAslahSettings] = useState<AslahSettings>(() =>
    loadAslahSettings()
  );
  const [aslahVoiceNotes, setAslahVoiceNotes] = useState<AslahVoiceNote[]>(() =>
    loadAslahVoiceNotes()
  );
  const [aslahGithubConfig, setAslahGithubConfig] = useState<GitHubConfig>(() =>
    loadAslahGitHubConfig()
  );
  const [aslahGithubFiles, setAslahGithubFiles] = useState<GitHubBookFile[]>([]);
  const [loadingAslahList, setLoadingAslahList] = useState(false);
  const [aslahListError, setAslahListError] = useState('');
  const aslahReqIdRef = useRef(0);
  const aslahAutoFetchedRef = useRef(false);

  useEffect(() => {
    void restoreSavedCustomFont().then((name) => {
      if (name) setActiveFontName(name);
    });
  }, []);

  useEffect(() => {
    saveStudySettings(studySettings);
  }, [studySettings]);

  useEffect(() => {
    saveAslahBooks(aslahBooks);
  }, [aslahBooks]);

  useEffect(() => {
    saveAslahPositions(aslahPositions);
  }, [aslahPositions]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveAslahSettings(aslahSettings);
    }, 220);
    return () => {
      window.clearTimeout(timer);
    };
  }, [aslahSettings]);

  useEffect(() => {
    saveAslahVoiceNotes(aslahVoiceNotes);
  }, [aslahVoiceNotes]);

  useEffect(() => {
    saveAslahBookmarks(aslahBookmarks);
  }, [aslahBookmarks]);

  useEffect(() => {
    saveAslahGitHubConfig(aslahGithubConfig);
  }, [aslahGithubConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LAST_HOME_SECTION_KEY, homeSection);
    } catch {
      // Ignore storage quota errors
    }
  }, [homeSection]);

  useEffect(() => {
    const updateViewport = () => {
      setViewport(getViewportSize());
    };
    const vv = window.visualViewport;
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    vv?.addEventListener('resize', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      vv?.removeEventListener('resize', updateViewport);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORIENTATION_STORAGE_KEY, orientation);
    } catch {
      // Ignore storage quota errors
    }
    saveLandscapeSide(landscapeSide);
    setCssRotateSign(landscapeSide);
    tryLockNativeOrientation(orientation, landscapeSide);
  }, [orientation, landscapeSide]);

  useEffect(() => {
    return () => {
      if (rotateTapTimerRef.current !== null) {
        window.clearTimeout(rotateTapTimerRef.current);
      }
    };
  }, []);

  // یک ضربه در حالت عمودی → افقی؛ یک ضربه در حالت افقی → عمودی؛ دو ضربه سریع در حالت افقی → برعکس کردن جهت افقی
  const handleRotateIconTap = useCallback(() => {
    if (orientation === 'portrait') {
      if (rotateTapTimerRef.current !== null) {
        window.clearTimeout(rotateTapTimerRef.current);
        rotateTapTimerRef.current = null;
      }
      setOrientation('landscape');
      return;
    }
    if (rotateTapTimerRef.current !== null) {
      window.clearTimeout(rotateTapTimerRef.current);
      rotateTapTimerRef.current = null;
      setLandscapeSide((prev) => (prev === 'right' ? 'left' : 'right'));
      return;
    }
    rotateTapTimerRef.current = window.setTimeout(() => {
      rotateTapTimerRef.current = null;
      setOrientation('portrait');
    }, 280);
  }, [orientation]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TOPICS_STORAGE_KEY, JSON.stringify(topics));
    } catch {
      // Ignore storage quota errors
    }
  }, [topics]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        BOOKMARKS_STORAGE_KEY,
        JSON.stringify(bookmarks)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [bookmarks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify(progress)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        GITHUB_CONFIG_STORAGE_KEY,
        JSON.stringify(githubConfig)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [githubConfig]);

  const refreshGitHubFiles = useCallback(
    async (overrideCfg?: GitHubConfig) => {
      const requestId = ++githubRequestIdRef.current;
      const cfg = normalizeGitHubConfig(overrideCfg ?? githubConfig);
      setGithubConfig(cfg);
      setLoadingGithubList(true);
      setGithubListError('');

      try {
        const res = await fetchGitHubTopicList(cfg);
        if (requestId !== githubRequestIdRef.current) {
          return { files: res.files, source: res.source, error: '' };
        }
        setGithubFiles(res.files);
        setGithubListSource(res.source);

        // خواندن سبک عنوان و ایموجی کامل از داخل هر فایل JSON (بدون مصرف سقف GitHub API)
        if (res.files.length > 0) {
          void Promise.allSettled(
            res.files.map((file) => fetchGitHubTopicPreview(cfg, file))
          ).then((results) => {
            if (requestId !== githubRequestIdRef.current) return;
            setGithubFiles((current) =>
              current.map((file) => {
                const idx = res.files.findIndex((f) => f.name === file.name);
                if (idx === -1) return file;
                const settled = results[idx];
                if (settled.status !== 'fulfilled') return file;
                const meta = settled.value;
                return {
                  ...file,
                  ...(meta.title ? { title: meta.title } : {}),
                  ...(meta.icon ? { icon: meta.icon } : {}),
                };
              })
            );
          });
        }

        return { files: res.files, source: res.source, error: '' };
      } catch (err) {
        if (requestId !== githubRequestIdRef.current) {
          return { files: [] as GitHubTopicFile[], source: null, error: '' };
        }
        const message =
          err instanceof Error
            ? err.message
            : 'دریافت فهرست فایل‌ها از GitHub ناموفق بود.';
        setGithubFiles([]);
        setGithubListSource(null);
        setGithubListError(message);
        return { files: [] as GitHubTopicFile[], source: null, error: message };
      } finally {
        if (requestId === githubRequestIdRef.current) {
          setLoadingGithubList(false);
        }
      }
    },
    [githubConfig]
  );

  // بارگذاری خودکار در اولین اجرای برنامه بدون نیاز به کلیک روی «لیست»
  useEffect(() => {
    void refreshGitHubFiles(githubConfig);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isBookmarked = useCallback(
    (topicId: string, sentenceIndex: number) =>
      bookmarks.some(
        (b) => b.topicId === topicId && b.sentenceIndex === sentenceIndex
      ),
    [bookmarks]
  );

  const toggleBookmark = useCallback((topicId: string, sentenceIndex: number) => {
    setBookmarks((prev) => {
      const exists = prev.some(
        (b) => b.topicId === topicId && b.sentenceIndex === sentenceIndex
      );
      if (exists) {
        return prev.filter(
          (b) => !(b.topicId === topicId && b.sentenceIndex === sentenceIndex)
        );
      }
      return [...prev, { topicId, sentenceIndex }];
    });
  }, []);

  const removeBookmark = useCallback((topicId: string, sentenceIndex: number) => {
    setBookmarks((prev) =>
      prev.filter(
        (b) => !(b.topicId === topicId && b.sentenceIndex === sentenceIndex)
      )
    );
  }, []);

  const handleProgressChange = useCallback(
    (topicId: string, sentenceIndex: number) => {
      setProgress((prev) => {
        if (prev[topicId] === sentenceIndex) return prev;
        return { ...prev, [topicId]: sentenceIndex };
      });
    },
    []
  );

  // موضوعات جدید همیشه از بالای لیست اضافه می‌شوند
  const handleAddTopics = useCallback((incoming: TopicItem[]) => {
    if (incoming.length === 0) return;
    setTopics((prev) => {
      const incomingIds = new Set(incoming.map((t) => t.id));
      const incomingFiles = new Set(
        incoming
          .map((t) => t.sourceFile)
          .filter((f): f is string => Boolean(f))
      );
      const remaining = prev.filter(
        (existing) =>
          !incomingIds.has(existing.id) &&
          !(existing.sourceFile && incomingFiles.has(existing.sourceFile))
      );
      return [...incoming, ...remaining];
    });
  }, []);

  const handleDeleteTopic = useCallback((topicId: string) => {
    setTopics((prev) => prev.filter((t) => t.id !== topicId));
    setBookmarks((prev) => prev.filter((b) => b.topicId !== topicId));
    setProgress((prev) => {
      const next = { ...prev };
      delete next[topicId];
      return next;
    });
  }, []);

  const handleSelectTopic = (topic: TopicItem, sentenceIdx?: number) => {
    const saved = progress[topic.id] ?? 0;
    const target =
      typeof sentenceIdx === 'number'
        ? sentenceIdx
        : topic.sentences.length > 0
          ? Math.min(saved, topic.sentences.length - 1)
          : 0;
    setInitialSentenceIndex(target);
    setActiveTopic(topic);
  };

  const handleBack = () => {
    setActiveTopic(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // دریافت فهرست فایل‌های TXT بخش اصلح از پوشه «کتب»
  const refreshAslahBooks = useCallback(
    async (overrideCfg?: GitHubConfig) => {
      const requestId = ++aslahReqIdRef.current;
      const cfg = normalizeBooksGitHubConfig(overrideCfg ?? aslahGithubConfig);
      setAslahGithubConfig(cfg);
      setLoadingAslahList(true);
      setAslahListError('');
      try {
        const files = await fetchGitHubBookList(cfg);
        if (requestId !== aslahReqIdRef.current) {
          return { files, error: '' };
        }
        setAslahGithubFiles(files);
        return { files, error: '' };
      } catch (err) {
        if (requestId !== aslahReqIdRef.current) {
          return { files: [] as GitHubBookFile[], error: '' };
        }
        const message =
          err instanceof Error
            ? err.message
            : 'دریافت فهرست کتب از GitHub ناموفق بود.';
        setAslahGithubFiles([]);
        setAslahListError(message);
        return { files: [] as GitHubBookFile[], error: message };
      } finally {
        if (requestId === aslahReqIdRef.current) {
          setLoadingAslahList(false);
        }
      }
    },
    [aslahGithubConfig]
  );

  // بارگذاری خودکار لیست کتب هنگام اولین ورود به بخش اصلح
  useEffect(() => {
    if (homeSection === 'aslah' && !aslahAutoFetchedRef.current) {
      aslahAutoFetchedRef.current = true;
      void refreshAslahBooks(aslahGithubConfig);
    }
  }, [homeSection, aslahGithubConfig, refreshAslahBooks]);

  const handleAddAslahBook = useCallback((book: AslahBookItem) => {
    setAslahBooks((prev) => {
      const remaining = prev.filter(
        (b) => b.id !== book.id && b.sourceFile !== book.sourceFile
      );
      return [book, ...remaining];
    });
  }, []);

  const handleDeleteAslahBook = useCallback((bookId: string) => {
    setAslahBooks((prev) => prev.filter((b) => b.id !== bookId));
    setAslahBookmarks((prev) => prev.filter((bm) => bm.bookId !== bookId));
    setAslahPositions((prev) => {
      const next = { ...prev };
      delete next[bookId];
      return next;
    });
    setAslahVoiceNotes((prev) => {
      const toDelete = prev.filter((n) => n.bookId === bookId).map((n) => n.id);
      void deleteVoiceBlobsBulk(toDelete);
      return prev.filter((n) => n.bookId !== bookId);
    });
  }, []);

  const handleAslahPositionSave = useCallback(
    (bookId: string, pos: AslahDwellPosition) => {
      setAslahPositions((prev) => ({ ...prev, [bookId]: pos }));
    },
    []
  );

  const handleAddAslahVoiceNote = useCallback((note: AslahVoiceNote) => {
    setAslahVoiceNotes((prev) => [...prev, note]);
  }, []);

  const handleUpdateAslahVoiceNote = useCallback(
    (noteId: string, patch: Partial<AslahVoiceNote>) => {
      setAslahVoiceNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, ...patch } : n))
      );
    },
    []
  );

  const handleDeleteAslahVoiceNote = useCallback((noteId: string) => {
    setAslahVoiceNotes((prev) => prev.filter((n) => n.id !== noteId));
  }, []);

  const handleAddAslahBookmark = useCallback((bookmark: AslahBookmark) => {
    setAslahBookmarks((prev) => [bookmark, ...prev]);
  }, []);

  const handleUpdateAslahBookmark = useCallback((bookmark: AslahBookmark) => {
    setAslahBookmarks((prev) =>
      prev.map((bm) => (bm.id === bookmark.id ? bookmark : bm))
    );
  }, []);

  const handleDeleteAslahBookmark = useCallback((bookmarkId: string) => {
    setAslahBookmarks((prev) => prev.filter((bm) => bm.id !== bookmarkId));
  }, []);

  const handleOpenAslahBookmark = useCallback(
    (bookmark: AslahBookmark) => {
      const book = aslahBooks.find((b) => b.id === bookmark.bookId);
      if (!book) return;
      void requestMicrophonePermission();
      setTargetAslahBookmark(bookmark);
      setActiveBook(book);
    },
    [aslahBooks]
  );

  const handleSelectAslahBook = useCallback((book: AslahBookItem) => {
    // درخواست مستقیم دسترسی میکروفون داخل رویداد کلیک کاربر تا مرورگر پنجره اجازه را نمایش دهد
    void requestMicrophonePermission();
    setTargetAslahBookmark(null);
    setActiveBook(book);
  }, []);

  const isViewportLandscape = viewport.width > viewport.height;
  const shouldRotateLandscape = orientation === 'landscape' && !isViewportLandscape;
  const shouldFramePortrait = orientation === 'portrait' && isViewportLandscape;

  const shellStyle: React.CSSProperties = shouldRotateLandscape
    ? {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: `${viewport.height}px`,
        height: `${viewport.width}px`,
        transform: `translate(-50%, -50%) rotate(${landscapeSide === 'left' ? -90 : 90}deg)`,
        transformOrigin: 'center center',
        overflow: 'hidden',
      }
    : shouldFramePortrait
      ? {
          position: 'relative',
          width: '100%',
          maxWidth: '430px',
          height: '100dvh',
          margin: '0 auto',
          overflow: 'hidden',
        }
      : {
          position: 'relative',
          width: '100%',
          height: '100dvh',
          overflow: 'hidden',
        };

  return (
    <div
      data-orientation={orientation}
      data-landscape-side={landscapeSide}
      className="relative h-dvh w-full overflow-hidden bg-[#0b1a46]"
    >
      <div
        style={shellStyle}
        className={
          shouldFramePortrait ? 'shadow-2xl shadow-black/50' : undefined
        }
      >
        {activeTopic ? (
          <StudyView
            topic={activeTopic}
            initialSentenceIndex={initialSentenceIndex}
            orientation={orientation}
            isCssRotated={shouldRotateLandscape}
            settings={studySettings}
            onPinchScaleChange={(scale) =>
              setStudySettings((prev) =>
                Math.abs(prev.bottomPinchScale - scale) < 0.005
                  ? prev
                  : { ...prev, bottomPinchScale: scale }
              )
            }
            isBookmarked={isBookmarked}
            onToggleBookmark={toggleBookmark}
            onProgressChange={handleProgressChange}
            onBack={handleBack}
          />
        ) : activeBook ? (
          <AslahReaderView
            book={activeBook}
            orientation={orientation}
            landscapeSide={landscapeSide}
            isCssRotated={shouldRotateLandscape}
            onOrientationChange={setOrientation}
            onRotateIconTap={handleRotateIconTap}
            settings={aslahSettings}
            savedPosition={aslahPositions[activeBook.id] ?? null}
            voiceNotes={aslahVoiceNotes.filter((n) => n.bookId === activeBook.id)}
            bookmarks={aslahBookmarks.filter((bm) => bm.bookId === activeBook.id)}
            initialBookmarkTarget={targetAslahBookmark}
            onSettingsChange={setAslahSettings}
            onPositionSave={handleAslahPositionSave}
            onAddVoiceNote={handleAddAslahVoiceNote}
            onUpdateVoiceNote={handleUpdateAslahVoiceNote}
            onDeleteVoiceNote={handleDeleteAslahVoiceNote}
            onAddBookmark={handleAddAslahBookmark}
            onUpdateBookmark={handleUpdateAslahBookmark}
            onDeleteBookmark={handleDeleteAslahBookmark}
            onBack={() => {
              setTargetAslahBookmark(null);
              setActiveBook(null);
            }}
          />
        ) : (
          <HomePager
            activeSection={homeSection}
            onSectionChange={setHomeSection}
            isCssRotated={shouldRotateLandscape}
            ansahPanel={
              <TopicMenu
                topics={topics}
                bookmarks={bookmarks}
                activeFontName={activeFontName}
                onFontChange={setActiveFontName}
                orientation={orientation}
                landscapeSide={landscapeSide}
                isCssRotated={shouldRotateLandscape}
                onOrientationChange={setOrientation}
                onRotateIconTap={handleRotateIconTap}
                studySettings={studySettings}
                onStudySettingsChange={setStudySettings}
                githubConfig={githubConfig}
                githubFiles={githubFiles}
                githubListSource={githubListSource}
                loadingGithubList={loadingGithubList}
                githubListError={githubListError}
                onRefreshGitHubFiles={refreshGitHubFiles}
                onUpdateGitHubConfig={setGithubConfig}
                onAddTopics={handleAddTopics}
                onDeleteTopic={handleDeleteTopic}
                onSelectTopic={handleSelectTopic}
                onRemoveBookmark={removeBookmark}
              />
            }
            aslahPanel={
              <AslahHomeView
                books={aslahBooks}
                bookmarks={aslahBookmarks}
                orientation={orientation}
                landscapeSide={landscapeSide}
                isCssRotated={shouldRotateLandscape}
                onOrientationChange={setOrientation}
                onRotateIconTap={handleRotateIconTap}
                githubConfig={aslahGithubConfig}
                githubFiles={aslahGithubFiles}
                loadingGithubList={loadingAslahList}
                githubListError={aslahListError}
                onRefreshGitHubBooks={refreshAslahBooks}
                onUpdateGitHubConfig={setAslahGithubConfig}
                onAddBook={handleAddAslahBook}
                onDeleteBook={handleDeleteAslahBook}
                onSelectBook={handleSelectAslahBook}
                onOpenBookmark={handleOpenAslahBookmark}
                onDeleteBookmark={handleDeleteAslahBookmark}
              />
            }
          />
        )}
      </div>
    </div>
  );
}
