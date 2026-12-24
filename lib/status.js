import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

/** Environment variable shared with scripts/office.py. */
export const DATA_DIR_ENV = 'WECHAT_AI_OFFICE_HOME';

const DEFAULTS = {
  publishMode: 'draft',
  accountName: '',
  author: '',
  needOpenComment: 1,
  onlyFansCanComment: 0,
};

/**
 * Resolve the same default data directory as the skill's CLI:
 * WECHAT_AI_OFFICE_HOME, otherwise ~/wechat-ai-office.
 */
export function resolveDataDir(env = process.env, home = homedir()) {
  const configured = typeof env[DATA_DIR_ENV] === 'string' ? env[DATA_DIR_ENV].trim() : '';
  return configured ? path.resolve(configured) : path.join(home, 'wechat-ai-office');
}

function readJsonFile(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function isFile(file) {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

function isDirectory(dir) {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

// Keep this order and byte framing identical to APPROVAL_FILES/issue_content_hash
// in the skill's scripts/office.py. Both sides must accept the same approval.
export const REVIEWED_FILES = ['article.md', 'meta.json', 'cover.png', 'preview.html'];

export function issueContentHash(issueDir) {
  try {
    const hash = createHash('sha256');
    for (const name of REVIEWED_FILES) {
      hash.update(name, 'utf8');
      hash.update('\0', 'utf8');
      hash.update(readFileSync(path.join(issueDir, name)));
      hash.update('\0', 'utf8');
    }
    return hash.digest('hex');
  } catch {
    return null;
  }
}

export function readIssueReview(issueDir) {
  const current = issueContentHash(issueDir);
  const raw = readJsonFile(path.join(issueDir, 'approval.json'));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { approved: false, stale: false, approvedAt: null };
  }
  const stored = typeof raw.content_hash === 'string' ? raw.content_hash : null;
  const approved = Boolean(current && stored && stored === current);
  return {
    approved,
    stale: Boolean(stored && !approved),
    approvedAt: stringOrNull(raw.approved_at),
  };
}

function countImages(dir) {
  try {
    return readdirSync(dir).filter((name) => /\.(png|jpe?g|gif|webp)$/i.test(name)).length;
  } catch {
    return 0;
  }
}

function stringOrNull(value) {
  return typeof value === 'string' && value.trim() ? value : null;
}

function numberOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readActiveIssue(issuesDir, date) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return null;
  const issueDir = path.join(issuesDir, String(date));
  if (!isDirectory(issueDir)) return null;
  const meta = readJsonFile(path.join(issueDir, 'meta.json'));
  const topic = readJsonFile(path.join(issueDir, 'topic.json'));
  return {
    date: String(date),
    title: stringOrNull(meta?.title) ?? stringOrNull(topic?.title_hint) ?? '',
    category: stringOrNull(meta?.category) ?? stringOrNull(topic?.category) ?? '',
    hasArticle: isFile(path.join(issueDir, 'article.md')),
    hasCover: isFile(path.join(issueDir, 'cover.png')),
    hasPreview: isFile(path.join(issueDir, 'preview.html')),
    imageCount: countImages(path.join(issueDir, 'images')),
    hasResult: isFile(path.join(issueDir, 'result.json')),
  };
}

/**
 * Read the local workbench snapshot. This function is pure with respect to the
 * filesystem and never returns AppID/AppSecret contents.
 */
export function readWorkbenchStatus(dataDir, env = process.env) {
  const resolvedDir = path.resolve(dataDir);
  const statePath = path.join(resolvedDir, 'state.json');
  const configPath = path.join(resolvedDir, 'config.json');
  const secretsPath = path.join(resolvedDir, 'secrets.local.json');
  const issuesDir = path.join(resolvedDir, 'issues');
  const warnings = [];

  const stateRaw = readJsonFile(statePath);
  let state = stateRaw && typeof stateRaw === 'object' && !Array.isArray(stateRaw) ? stateRaw : null;
  if (existsSync(statePath) && !state) warnings.push('state.json 无法解析');
  if (state && !state.next_due_date) {
    warnings.push('state.json 缺少 next_due_date');
    state = null;
  }
  const initialized = Boolean(state);

  const configRaw = readJsonFile(configPath);
  const configExists = configRaw !== null && typeof configRaw === 'object';
  if (existsSync(configPath) && !configExists) warnings.push('config.json 无法解析');
  const cfg = configExists ? configRaw : {};

  const secretEnv = {
    appid: Boolean(typeof env.WECHAT_APPID === 'string' && env.WECHAT_APPID.trim()),
    secret: Boolean(typeof env.WECHAT_APPSECRET === 'string' && env.WECHAT_APPSECRET.trim()),
  };
  let source = secretEnv.appid && secretEnv.secret ? 'env' : null;
  let secretsFilePresent = false;
  let secretsFileComplete = false;
  if (existsSync(secretsPath)) {
    secretsFilePresent = true;
    const raw = readJsonFile(secretsPath);
    if (raw && typeof raw === 'object') {
      secretsFileComplete = Boolean(
        typeof raw.appid === 'string' && raw.appid.trim() &&
        typeof raw.secret === 'string' && raw.secret.trim()
      );
    } else {
      warnings.push('secrets.local.json 无法解析');
    }
  }
  if (!source && secretsFileComplete) source = 'file';
  const credentialsConfigured = source !== null;

  const rawIssues = state && state.issues && typeof state.issues === 'object' ? state.issues : {};
  const issues = Object.values(rawIssues)
    .filter((record) => record && typeof record === 'object' && typeof record.date === 'string')
    .map((record) => {
      const issueDir = path.join(issuesDir, record.date);
      const review = readIssueReview(issueDir);
      return {
        date: record.date,
        title: stringOrNull(record.title) ?? '',
        category: stringOrNull(record.category) ?? '',
        topicId: stringOrNull(record.topic_id) ?? stringOrNull(record.topicId) ?? '',
        status: stringOrNull(record.status) ?? 'local_ready',
        publishStatus: numberOrNull(record.publish_status ?? record.publishStatus),
        articleUrl: stringOrNull(record.article_url ?? record.articleUrl),
        updatedAt: stringOrNull(record.updated_at ?? record.updatedAt),
        hasArticle: isFile(path.join(issueDir, 'article.md')),
        hasPreview: isFile(path.join(issueDir, 'preview.html')),
        hasCover: isFile(path.join(issueDir, 'cover.png')),
        approval: review,
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const activeDate = state && typeof state.active_issue_date === 'string' ? state.active_issue_date : null;
  const activeIssue = initialized ? readActiveIssue(issuesDir, activeDate) : null;
  const published = issues.filter((issue) => issue.status === 'published').length;
  const draftUploaded = issues.filter((issue) => issue.status === 'draft_uploaded').length;

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    dataDir: resolvedDir,
    exists: isDirectory(resolvedDir),
    initialized,
    publishRequiresApproval: true,
    warnings,
    paths: {
      state: statePath,
      config: configPath,
      secrets: secretsPath,
      issues: issuesDir,
    },
    files: {
      state: isFile(statePath),
      config: isFile(configPath),
      secrets: secretsFilePresent,
      topics: isFile(path.join(resolvedDir, 'topics.json')),
    },
    config: {
      exists: configExists,
      publishMode: stringOrNull(cfg.publish_mode) ?? DEFAULTS.publishMode,
      accountName: typeof cfg.account_name === 'string' ? cfg.account_name : DEFAULTS.accountName,
      author: typeof cfg.author === 'string' ? cfg.author : DEFAULTS.author,
      needOpenComment: numberOrNull(cfg.need_open_comment) ?? DEFAULTS.needOpenComment,
      onlyFansCanComment: numberOrNull(cfg.only_fans_can_comment) ?? DEFAULTS.onlyFansCanComment,
    },
    credentials: {
      configured: credentialsConfigured,
      source,
      secretsFilePresent,
      envAppIdPresent: secretEnv.appid,
      envSecretPresent: secretEnv.secret,
    },
    schedule: initialized
      ? {
          nextDueDate: stringOrNull(state.next_due_date),
          intervalDays: numberOrNull(state.interval_days) ?? 2,
          lastIssueDate: stringOrNull(state.last_issue_date),
          activeIssueDate: activeDate,
          topicCursor: numberOrNull(state.topic_cursor) ?? 0,
        }
      : null,
    activeIssue,
    issues,
    counts: {
      issues: issues.length,
      published,
      draftUploaded,
    },
  };
}

export function getWorkbenchStatus(env = process.env) {
  return readWorkbenchStatus(resolveDataDir(env), env);
}
