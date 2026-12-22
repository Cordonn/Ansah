import {
  GitHubConfig,
  GitHubTopicFile,
  SentenceItem,
  TopicItem,
  WordAnalysis,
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

function normalizeWords(rawWords: unknown, fallbackText: string): WordAnalysis[] {
  if (Array.isArray(rawWords) && rawWords.length > 0) {
    return rawWords
      .filter((w): w is Record<string, unknown> => Boolean(w) && typeof w === 'object')
      .map((w) => ({
        word: String(w.word ?? '').trim(),
        role: String(w.role ?? '').trim() || '—',
        syntax: typeof w.syntax === 'string' && w.syntax.trim() ? w.syntax.trim() : undefined,
        morphology:
          typeof w.morphology === 'string' && w.morphology.trim()
            ? w.morphology.trim()
            : undefined,
        meaning:
          typeof w.meaning === 'string' && w.meaning.trim()
            ? w.meaning.trim()
            : undefined,
      }))
      .filter((w) => w.word.length > 0);
  }

  return fallbackText
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => ({ word, role: '—' }));
}

function normalizeSingleTopic(
  raw: unknown,
  fileName: string,
  indexSuffix = 0
): TopicItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawSentences = obj.sentences;
  if (!Array.isArray(rawSentences)) return null;

  const baseName = fileName.replace(/\.json$/i, '').trim();
  const titleAr = String(obj.titleAr ?? obj.title ?? baseName).trim() || baseName;
  const titleFa = String(obj.titleFa ?? obj.subtitle ?? '').trim();

  const sentences: SentenceItem[] = rawSentences
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
    .map((s) => {
      const text = String(s.text ?? s.arabic ?? '').trim();
      const translation = String(s.translation ?? s.meaning ?? s.fa ?? '').trim();
      return {
        text,
        translation,
        words: normalizeWords(s.words, text),
      };
    })
    .filter((s) => s.text.length > 0 && s.words.length > 0);

  if (sentences.length === 0) return null;

  const rawId = obj.id !== undefined && obj.id !== null ? String(obj.id).trim() : '';
  const id =
    rawId && indexSuffix === 0
      ? `gh:${rawId}`
      : indexSuffix > 0
        ? `file:${fileName}:${indexSuffix}`
        : `file:${fileName}`;

  return {
    id,
    titleAr,
    titleFa,
    sourceFile: fileName,
    sentences,
  };
}

export function normalizeTopicsFromJson(data: unknown, fileName: string): TopicItem[] {
  if (Array.isArray(data)) {
    return data
      .map((item, idx) => normalizeSingleTopic(item, fileName, idx))
      .filter((t): t is TopicItem => t !== null);
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.topics)) {
      return normalizeTopicsFromJson(obj.topics, fileName);
    }
    const single = normalizeSingleTopic(data, fileName, 0);
    return single ? [single] : [];
  }
  return [];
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
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      lastStatus = res.status;
      if (!res.ok) continue;
      const json = await res.json();
      const topics = normalizeTopicsFromJson(json, file.name);
      if (topics.length === 0) {
        throw new Error(`ساختار فایل «${file.name}» فاقد جملات معتبر است.`);
      }
      return topics;
    } catch (err) {
      if (err instanceof Error && err.message.includes('فاقد جملات')) {
        throw err;
      }
    }
  }

  if (lastStatus === 404) {
    throw new Error(`فایل «${file.name}» در مسیر «${norm.folder}» پیدا نشد (404).`);
  }
  if (lastStatus === 403 || lastStatus === 429) {
    throw new Error('سقف درخواست GitHub (Rate Limit) تکمیل شده است.');
  }
  throw new Error(`دریافت فایل «${file.name}» ناموفق بود.`);
}
