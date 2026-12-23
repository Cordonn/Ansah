import { GitHubConfig } from '../data/topics';
import {
  AslahBookItem,
  DEFAULT_ASLAH_GITHUB_CONFIG,
  GitHubBookFile,
  formatBookTitleFromFileName,
} from '../types/aslah';
import {
  buildContentsApiUrl,
  buildRawBaseUrl,
} from './githubTopics';

export function normalizeBooksGitHubConfig(cfg?: Partial<GitHubConfig>): GitHubConfig {
  const repo = (cfg?.repo ?? '').trim().replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  const ghMatch = repo.match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  const cleanRepo = ghMatch ? `${ghMatch[1]}/${ghMatch[2].replace(/\.git$/i, '')}` : repo;
  return {
    repo: cleanRepo || DEFAULT_ASLAH_GITHUB_CONFIG.repo,
    branch: (cfg?.branch ?? '').trim() || DEFAULT_ASLAH_GITHUB_CONFIG.branch,
    folder: (cfg?.folder ?? '').trim().replace(/^\/+|\/+$/g, '') || DEFAULT_ASLAH_GITHUB_CONFIG.folder,
  };
}

/**
 * دریافت فهرست فایل‌های TXT داخل پوشه «کتب» از مخزن GitHub.
 */
export async function fetchGitHubBookList(
  config: GitHubConfig
): Promise<GitHubBookFile[]> {
  const norm = normalizeBooksGitHubConfig(config);
  const apiUrl = buildContentsApiUrl(norm);

  const res = await fetch(apiUrl, {
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json' },
  });

  if (res.ok) {
    const json = await res.json();
    if (!Array.isArray(json)) {
      throw new Error(`پاسخ پوشه «${norm.folder}» به‌صورت فهرست فایل نیست.`);
    }
    return json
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
          typeof entry.download_url === 'string' ? entry.download_url : undefined,
      }))
      .filter((f) => f.name.toLowerCase().endsWith('.txt'));
  }

  if (res.status === 404) {
    throw new Error(
      `پوشه «${norm.folder}» در مخزن «${norm.repo}» (شاخه ${norm.branch}) پیدا نشد.`
    );
  }
  if (
    res.status === 403 ||
    res.status === 429 ||
    res.headers.get('X-RateLimit-Remaining') === '0'
  ) {
    throw new Error(
      'سقف درخواست موقت GitHub API تکمیل شده است. چند دقیقه دیگر دوباره تلاش کنید.'
    );
  }
  throw new Error(`خطا در دریافت فهرست کتب از GitHub (کد ${res.status}).`);
}

/**
 * دریافت متن ساده TXT از GitHub و ساخت عنوان کتاب منحصراً از نام فایل.
 */
export async function fetchGitHubBookFile(
  config: GitHubConfig,
  file: GitHubBookFile
): Promise<AslahBookItem> {
  const norm = normalizeBooksGitHubConfig(config);
  const rawUrl = `${buildRawBaseUrl(norm)}${encodeURIComponent(file.name)}`;
  const urls = file.downloadUrl ? [rawUrl, encodeURI(file.downloadUrl)] : [rawUrl];

  let lastStatus = 0;
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      lastStatus = res.status;
      if (!res.ok) continue;
      const rawText = await res.text();
      const content = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
      if (!content) {
        throw new Error(`فایل «${file.name}» خالی است.`);
      }
      const title = formatBookTitleFromFileName(file.name) || file.name;
      return {
        id: `book:${file.name}`,
        title,
        sourceFile: file.name,
        content,
        fetchedAt: Date.now(),
      };
    } catch (err) {
      if (err instanceof Error && err.message.includes('خالی است')) {
        throw err;
      }
    }
  }

  if (lastStatus === 404) {
    throw new Error(`فایل «${file.name}» در پوشه «${norm.folder}» پیدا نشد.`);
  }
  throw new Error(`دریافت فایل «${file.name}» ناموفق بود.`);
}
