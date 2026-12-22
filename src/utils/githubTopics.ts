import {
  ArrowEntry,
  DEFAULT_ARROW_META,
  GitHubConfig,
  GitHubTopicFile,
  SentenceItem,
  TopicItem,
  WordItem,
  formatTitleFromFileName,
  makeEmptyArrows,
  toPersianDigits,
} from '../data/topics';

export const DEFAULT_GITHUB_CONFIG: GitHubConfig = {
  repo: 'Cordonn/Ansah',
  branch: 'main',
  folder: 'موضوعات',
};

function cleanRepoInput(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (match) {
    return `${match[1]}/${match[2].replace(/\.git$/i, '')}`;
  }
  return trimmed.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
}

function cleanFolderInput(raw: string): string {
  return raw.trim().replace(/^\/+|\/+$/g, '');
}

function encodePathSegments(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function normalizeGitHubConfig(cfg?: Partial<GitHubConfig>): GitHubConfig {
  const repo = cleanRepoInput(cfg?.repo ?? '') || DEFAULT_GITHUB_CONFIG.repo;
  const branch = (cfg?.branch ?? '').trim() || DEFAULT_GITHUB_CONFIG.branch;
  const folder = cleanFolderInput(cfg?.folder ?? '') || DEFAULT_GITHUB_CONFIG.folder;
  return { repo, branch, folder };
}

function parseRepoParts(repoInput: string): { owner: string; repo: string } {
  const clean = cleanRepoInput(repoInput);
  const parts = clean.split('/').filter(Boolean);
  if (parts.length !== 2) {
    throw new Error('آدرس مخزن را به فرمت owner/repo وارد کنید (مثلاً Cordonn/Ansah).');
  }
  return { owner: parts[0], repo: parts[1] };
}

export function buildContentsApiUrl(config: GitHubConfig): string {
  const norm = normalizeGitHubConfig(config);
  const { owner, repo } = parseRepoParts(norm.repo);
  const encodedFolder = encodePathSegments(norm.folder);
  const folderSegment = encodedFolder ? `/${encodedFolder}` : '';
  return `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${folderSegment}?ref=${encodeURIComponent(norm.branch)}`;
}

export function buildRawBaseUrl(config: GitHubConfig): string {
  const norm = normalizeGitHubConfig(config);
  const { owner, repo } = parseRepoParts(norm.repo);
  const encodedFolder = encodePathSegments(norm.folder);
  const folderSegment = encodedFolder ? `${encodedFolder}/` : '';
  return `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(norm.branch)}/${folderSegment}`;
}

function parseVersionJsonFiles(data: unknown, folder: string): GitHubTopicFile[] {
  const out: GitHubTopicFile[] = [];
  const pushFile = (rawName: string) => {
    const cleanName = rawName.trim().replace(/^\/+/, '');
    if (!cleanName || !cleanName.toLowerCase().endsWith('.json')) return;
    if (cleanName.toLowerCase() === 'version.json') return;
    const baseName = cleanName.split('/').pop() || cleanName;
    const path = cleanName.includes('/')
      ? cleanName
      : folder
        ? `${folder}/${baseName}`
        : baseName;
    out.push({ name: baseName, path });
  };

  if (Array.isArray(data)) {
    data.forEach((item) => {
      if (typeof item === 'string') pushFile(item);
      else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const candidate = obj.file ?? obj.path ?? obj.name;
        if (typeof candidate === 'string') pushFile(candidate);
      }
    });
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const list = obj.files ?? obj.topics ?? obj.items;
    if (Array.isArray(list)) {
      return parseVersionJsonFiles(list, folder);
    }
  }

  return out;
}

/**
 * دریافت فهرست فایل‌های JSON داخل پوشه «موضوعات» از مخزن GitHub.
 * پیش‌فرض: Cordonn/Ansah (شاخه main، پوشه موضوعات).
 * با encodeURIComponent برای مسیر فارسی و cache: 'no-store'.
 * در صورت Rate Limit یا 404، به‌صورت پشتیبان version.json نیز بررسی می‌شود.
 */
export async function fetchGitHubTopicList(
  config: GitHubConfig
): Promise<{ files: GitHubTopicFile[]; source: 'api' | 'version.json' }> {
  const norm = normalizeGitHubConfig(config);
  const { owner, repo } = parseRepoParts(norm.repo);
  const apiUrl = buildContentsApiUrl(norm);
  const rawBase = buildRawBaseUrl(norm);

  let apiErrorMessage = '';
  try {
    const res = await fetch(apiUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json)) {
        const files: GitHubTopicFile[] = json
          .filter(
            (entry): entry is Record<string, unknown> =>
              Boolean(entry) &&
              typeof entry === 'object' &&
              (entry as Record<string, unknown>).type === 'file' &&
              typeof (entry as Record<string, unknown>).name === 'string'
          )
          .map((entry) => ({
            name: String(entry.name),
            path: String(entry.path || `${norm.folder}/${entry.name}`),
            downloadUrl:
              typeof entry.download_url === 'string'
                ? entry.download_url
                : undefined,
          }))
          .filter(
            (f) =>
              f.name.toLowerCase().endsWith('.json') &&
              f.name.toLowerCase() !== 'version.json'
          );
        return { files, source: 'api' };
      }
      apiErrorMessage = `پاسخ پوشه «${norm.folder}» به‌صورت فهرست فایل نیست.`;
    } else if (res.status === 404) {
      apiErrorMessage = `مخزن «${norm.repo}» یا پوشه «${norm.folder}» در شاخه «${norm.branch}» پیدا نشد (خطای 404).`;
    } else if (
      res.status === 403 ||
      res.status === 429 ||
      res.headers.get('X-RateLimit-Remaining') === '0'
    ) {
      apiErrorMessage =
        'سقف درخواست موقت GitHub API (Rate Limit) تکمیل شده است. چند دقیقه دیگر دوباره تلاش کنید.';
    } else {
      apiErrorMessage = `خطا در ارتباط با GitHub (کد ${res.status}).`;
    }
  } catch {
    apiErrorMessage =
      'ارتباط با GitHub برقرار نشد. اتصال اینترنت را بررسی کنید.';
  }

  // پشتیبان: version.json در پوشه موضوعات یا ریشه مخزن
  const versionCandidates = [
    `${rawBase}version.json`,
    `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(norm.branch)}/version.json`,
  ];

  for (const url of versionCandidates) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      const data = await res.json();
      const files = parseVersionJsonFiles(data, norm.folder);
      if (files.length > 0) {
        return { files, source: 'version.json' };
      }
    } catch {
      // ادامه به گزینه بعدی
    }
  }

  throw new Error(
    apiErrorMessage || `فهرست فایل‌های JSON در پوشه «${norm.folder}» یافت نشد.`
  );
}

function normalizeArrowEntry(
  rawEntry: unknown,
  defaultLabel: string
): ArrowEntry {
  if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
    return { label: defaultLabel, value: '' };
  }
  const entry = rawEntry as Record<string, unknown>;
  const label =
    typeof entry.label === 'string' && entry.label.trim()
      ? entry.label.trim()
      : defaultLabel;
  const value =
    typeof entry.value === 'string' && entry.value.trim()
      ? entry.value.trim()
      : '';
  return { label, value };
}

function normalizeWordItem(rawWord: unknown): WordItem | null {
  if (typeof rawWord === 'string') {
    const text = rawWord.trim();
    return text ? { text, arrows: makeEmptyArrows() } : null;
  }
  if (!rawWord || typeof rawWord !== 'object' || Array.isArray(rawWord)) {
    return null;
  }

  const w = rawWord as Record<string, unknown>;
  const text =
    typeof w.text === 'string' && w.text.trim()
      ? w.text.trim()
      : typeof w.word === 'string' && w.word.trim()
        ? w.word.trim()
        : '';
  if (!text) return null;

  const rawArrows =
    w.arrows && typeof w.arrows === 'object' && !Array.isArray(w.arrows)
      ? (w.arrows as Record<string, unknown>)
      : null;

  if (rawArrows) {
    return {
      text,
      arrows: {
        b: normalizeArrowEntry(rawArrows.b, DEFAULT_ARROW_META.b.label),
        r: normalizeArrowEntry(rawArrows.r, DEFAULT_ARROW_META.r.label),
        g: normalizeArrowEntry(rawArrows.g, DEFAULT_ARROW_META.g.label),
      },
    };
  }

  // مدیریت فایل JSON قدیمی بدون arrows (بدون کرش)
  const legacySyntax =
    typeof w.syntax === 'string' && w.syntax.trim()
      ? w.syntax.trim()
      : typeof w.role === 'string' && w.role.trim() && w.role.trim() !== '—'
        ? w.role.trim()
        : '';
  const legacyMorphology =
    typeof w.morphology === 'string' && w.morphology.trim()
      ? w.morphology.trim()
      : '';
  const legacyMeaning =
    typeof w.meaning === 'string' && w.meaning.trim() ? w.meaning.trim() : '';

  return {
    text,
    arrows: {
      b: { label: DEFAULT_ARROW_META.b.label, value: legacySyntax },
      r: { label: DEFAULT_ARROW_META.r.label, value: legacyMorphology },
      g: { label: DEFAULT_ARROW_META.g.label, value: legacyMeaning },
    },
  };
}

export function normalizeWordsFromSentence(
  rawWords: unknown,
  arabic: string
): WordItem[] {
  if (Array.isArray(rawWords) && rawWords.length > 0) {
    const parsed = rawWords
      .map((item) => normalizeWordItem(item))
      .filter((item): item is WordItem => item !== null);
    if (parsed.length > 0) return parsed;
  }

  return arabic
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((text) => ({ text, arrows: makeEmptyArrows() }));
}

/**
 * استخراج عنوان و ایموجی موضوع از داخل JSON:
 * - اولویت عنوان: data.title سپس data.topicTitle؛ فقط در نبودن آن نام فایل (بدون .json)
 * - ایموجی: data.icon سپس data.emoji به‌صورت کامل و بدون هیچ برش/حذف ایموجی‌های اضافه
 */
export function extractTopicMetaFromJson(
  raw: unknown,
  fileName: string
): { title: string; icon?: string } {
  const fileTitle = formatTitleFromFileName(fileName) || fileName.trim();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { title: fileTitle };
  }

  const obj = raw as Record<string, unknown>;
  const rawTitle =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : typeof obj.topicTitle === 'string' && obj.topicTitle.trim()
        ? obj.topicTitle.trim()
        : '';

  const rawIcon =
    typeof obj.icon === 'string' && obj.icon.trim()
      ? obj.icon.trim()
      : typeof obj.emoji === 'string' && obj.emoji.trim()
        ? obj.emoji.trim()
        : '';

  return {
    title: rawTitle || fileTitle,
    ...(rawIcon ? { icon: rawIcon } : {}),
  };
}

function normalizeSingleTopic(raw: unknown, fileName: string): TopicItem {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`فایل «${fileName}»: ساختار JSON باید یک آبجکت معتبر باشد.`);
  }

  const obj = raw as Record<string, unknown>;
  const rawSentences = obj.sentences;

  // نبودن title خطا نیست؛ فقط نبودن/خالی بودن sentences یا خالی بودن arabic/meaning بررسی می‌شود
  if (!Array.isArray(rawSentences) || rawSentences.length === 0) {
    throw new Error(`فایل «${fileName}»: فیلد sentences باید یک آرایه غیرخالی باشد.`);
  }

  const sentences: SentenceItem[] = rawSentences.map((entry, idx) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(
        `فایل «${fileName}»: جمله ${toPersianDigits(idx + 1)} ساختار آبجکت معتبر ندارد.`
      );
    }

    const s = entry as Record<string, unknown>;
    const arabic = typeof s.arabic === 'string' ? s.arabic.trim() : '';
    if (!arabic) {
      throw new Error(
        `فایل «${fileName}»: فیلد arabic در جمله ${toPersianDigits(idx + 1)} خالی است.`
      );
    }

    const meaning = typeof s.meaning === 'string' ? s.meaning.trim() : '';
    if (!meaning) {
      throw new Error(
        `فایل «${fileName}»: فیلد meaning در جمله ${toPersianDigits(idx + 1)} خالی است.`
      );
    }

    const id: string | number =
      typeof s.id === 'number' && Number.isFinite(s.id)
        ? s.id
        : typeof s.id === 'string' && s.id.trim()
          ? s.id.trim()
          : idx + 1;

    const note =
      typeof s.note === 'string' && s.note.trim() ? s.note.trim() : undefined;

    return {
      id,
      arabic,
      meaning,
      ...(note ? { note } : {}),
      words: normalizeWordsFromSentence(s.words, arabic),
    };
  });

  const { title, icon } = extractTopicMetaFromJson(obj, fileName);
  const level =
    typeof obj.level === 'string' && obj.level.trim()
      ? obj.level.trim()
      : undefined;

  // فیلدهای اضافی روی آبجکت موضوع نیز نادیده گرفته می‌شوند
  return {
    id: `file:${fileName}`,
    title,
    ...(icon ? { icon } : {}),
    ...(level ? { level } : {}),
    sourceFile: fileName,
    sentences,
  };
}

/**
 * خواندن و اعتبارسنجی JSON پوشه «موضوعات»:
 * - title یا topicTitle (اختیاری؛ نبودن آن خطا نیست و از نام فایل به‌عنوان fallback استفاده می‌شود)
 * - icon یا emoji (اختیاری؛ کل رشته بدون برش حفظ می‌شود)
 * - level (رشته، اختیاری)
 * - sentences (آرایه غیرخالی از { id, arabic, meaning, note? })
 * فقط نبودن/خالی بودن sentences یا خالی بودن arabic/meaning خطا می‌دهد و فیلدهای اضافی نادیده گرفته می‌شوند.
 */
export function normalizeTopicsFromJson(data: unknown, fileName: string): TopicItem[] {
  return [normalizeSingleTopic(data, fileName)];
}

/**
 * دریافت سبک عنوان و ایموجی داخل فایل JSON از مسیر raw برای نمایش در لیست GitHub.
 * در صورت خطا یا JSON نامعتبر، بدون کرش کردن خروجی خالی برمی‌گرداند.
 */
export async function fetchGitHubTopicPreview(
  config: GitHubConfig,
  file: GitHubTopicFile
): Promise<{ title?: string; icon?: string }> {
  const norm = normalizeGitHubConfig(config);
  const rawUrl = `${buildRawBaseUrl(norm)}${encodeURIComponent(file.name)}`;
  const urls = file.downloadUrl ? [rawUrl, encodeURI(file.downloadUrl)] : [rawUrl];

  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      const json: unknown = await res.json();
      const meta = extractTopicMetaFromJson(json, file.name);
      return {
        ...(meta.title ? { title: meta.title } : {}),
        ...(meta.icon ? { icon: meta.icon } : {}),
      };
    } catch {
      // ادامه به URL بعدی یا fallback به نام فایل
    }
  }

  return {};
}

/**
 * دریافت و پارس یک فایل JSON مشخص از مسیر raw پیش‌فرض:
 * https://raw.githubusercontent.com/Cordonn/Ansah/main/موضوعات/<نام_فایل>.json
 */
export async function fetchGitHubTopicFile(
  config: GitHubConfig,
  file: GitHubTopicFile
): Promise<TopicItem[]> {
  const norm = normalizeGitHubConfig(config);
  const rawUrl = `${buildRawBaseUrl(norm)}${encodeURIComponent(file.name)}`;
  const urls = file.downloadUrl ? [rawUrl, encodeURI(file.downloadUrl)] : [rawUrl];

  let lastStatus = 0;
  let sawParseError = false;
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      lastStatus = res.status;
      if (!res.ok) continue;

      let json: unknown;
      try {
        json = await res.json();
      } catch {
        sawParseError = true;
        throw new Error(`فایل «${file.name}» JSON معتبر نیست.`);
      }

      return normalizeTopicsFromJson(json, file.name);
    } catch (err) {
      if (
        err instanceof Error &&
        (err.message.startsWith(`فایل «${file.name}»:`) ||
          err.message.includes('JSON معتبر نیست'))
      ) {
        throw err;
      }
    }
  }

  if (sawParseError) {
    throw new Error(`فایل «${file.name}» JSON معتبر نیست.`);
  }
  if (lastStatus === 404) {
    throw new Error(`فایل «${file.name}» در مسیر «${norm.folder}» پیدا نشد (404).`);
  }
  if (lastStatus === 403 || lastStatus === 429) {
    throw new Error('سقف درخواست GitHub (Rate Limit) تکمیل شده است.');
  }
  throw new Error(`دریافت فایل «${file.name}» ناموفق بود.`);
}
