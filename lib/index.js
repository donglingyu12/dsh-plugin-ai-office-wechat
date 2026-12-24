import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getWorkbenchStatus, issueContentHash, readWorkbenchStatus, resolveDataDir } from './status.js';

export const name = 'ai-office-wechat';
export const inject = ['skills'];

const SKILL_DIR = fileURLToPath(new URL('../skills/ai-office-wechat', import.meta.url));
// Host fetch routes are absolute paths (the client requests the same path
// relative to document.baseURI). The leading slash is required: without it
// the DSH gateway returns 404.
const STATUS_ROUTE = '/api/ai-office-wechat/status';
const ARTICLE_ROUTE = '/api/ai-office-wechat/article';
const ASSET_ROUTE = '/api/ai-office-wechat/asset';
const APPROVE_ROUTE = '/api/ai-office-wechat/approve';
const PUBLISH_ROUTE = '/api/ai-office-wechat/publish';
const CREDENTIALS_ROUTE = '/api/ai-office-wechat/credentials';

const IMAGE_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

function safeIssueDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/**
 * Read the already-generated preview and turn it into a fragment that can be
 * rendered by the React workbench. Images are rewritten to the authenticated
 * asset route because the fragment lives inside the DSH document, not in the
 * preview file's directory.
 */
export function readArticlePreview(dataDir, date) {
  const safeDate = safeIssueDate(date);
  if (!safeDate) return null;
  const previewFile = path.join(dataDir, 'issues', safeDate, 'preview.html');
  let full;
  try {
    full = readFileSync(previewFile, 'utf8');
  } catch {
    return null;
  }
  const body = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(full);
  let html = body ? body[1] : full;
  html = html.replace(
    /(<img\b[^>]*?\bsrc=)(["'])(?:\.\/|\/)?images\/([^"']+)\2/gi,
    (_match, prefix, quote, name) => {
      const asset = `${ASSET_ROUTE}?date=${encodeURIComponent(safeDate)}&name=${encodeURIComponent(name)}`;
      return `${prefix}${quote}${asset}${quote}`;
    }
  );
  // Links in the preview must open outside the single-page app.
  html = html.replace(/<a\b([^>]*)>/gi, (match, attributes) => {
    if (/\btarget\s*=/i.test(attributes)) return match;
    return `<a${attributes} target="_blank" rel="noopener noreferrer">`;
  });
  // The renderer escapes article HTML already; strip script tags defensively
  // in case a preview file was produced or edited by another tool.
  html = html.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  return { date: safeDate, html };
}

/** Read one image from an issue's images/ directory. No path traversal. */
export function readIssueAsset(dataDir, date, name) {
  const safeDate = safeIssueDate(date);
  if (!safeDate || typeof name !== 'string' || !name) return null;
  if (name !== path.basename(name) || !/^[A-Za-z0-9._-]+$/.test(name)) return null;
  const type = IMAGE_TYPES[path.extname(name).toLowerCase()];
  if (!type) return null;
  try {
    const bytes = readFileSync(path.join(dataDir, 'issues', safeDate, 'images', name));
    return { bytes, contentType: type };
  } catch {
    return null;
  }
}

/**
 * Record the owner's explicit confirmation for the exact bytes they reviewed
 * (article, metadata, cover and preview). Any later change invalidates it.
 * There is intentionally no CLI command or agent tool that writes this file.
 */
export function approveIssue(dataDir, date) {
  const safeDate = safeIssueDate(date);
  if (!safeDate) return { ok: false, status: 'invalid_date', message: '日期格式无效' };
  const snapshot = readWorkbenchStatus(dataDir, process.env);
  const issue = snapshot.issues.find((entry) => entry.date === safeDate);
  if (!issue) return { ok: false, status: 'issue_not_found', message: '这一期还没有定稿，不能确认投递。' };
  if (!issue.hasPreview) return { ok: false, status: 'preview_not_found', message: '这一期还没有预览，先让 Agent 运行 validate。' };
  const issueDir = path.join(dataDir, 'issues', safeDate);
  const contentHash = issueContentHash(issueDir);
  if (!contentHash) return { ok: false, status: 'content_missing', message: '文章、封面或预览文件不完整，无法确认。' };
  const approvedAt = new Date().toISOString();
  try {
    writeFileSync(
      path.join(issueDir, 'approval.json'),
      JSON.stringify({ version: 1, approved_at: approvedAt, content_hash: contentHash, source: 'dsh-workbench' }, null, 2) + '\n',
      'utf8'
    );
  } catch (error) {
    return { ok: false, status: 'approval_write_failed', message: error instanceof Error ? error.message : String(error) };
  }
  return { ok: true, approved: true, date: safeDate, approvedAt };
}

/**
 * Save the account AppID/AppSecret into the local secrets file. The response
 * never echoes either value. An empty field preserves the value already saved
 * on disk, so a typo in the AppID can be corrected without re-entering the
 * AppSecret.
 */
export function saveCredentials(dataDir, input) {
  const secretFile = path.join(dataDir, 'secrets.local.json');
  let existing = {};
  try {
    const parsed = JSON.parse(readFileSync(secretFile, 'utf8').replace(/^\uFEFF/, ''));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) existing = parsed;
  } catch { /* first configuration or an unreadable file is replaced after validation */ }
  const providedAppId = typeof input?.appid === 'string' ? input.appid.trim() : '';
  const providedSecret = typeof input?.secret === 'string' ? input.secret.trim() : '';
  const appid = providedAppId || (typeof existing.appid === 'string' ? existing.appid.trim() : '');
  const secret = providedSecret || (typeof existing.secret === 'string' ? existing.secret.trim() : '');
  if (!appid) return { ok: false, status: 'appid_required', message: '请输入公众号 AppID。' };
  if (!/^wx[0-9A-Za-z]{14,}$/.test(appid)) {
    return {
      ok: false,
      status: 'appid_invalid',
      message: 'AppID 格式不对：请从公众号后台「设置与开发 → 基本配置」复制以 wx 开头的开发者ID（AppID）。',
    };
  }
  if (!secret) return { ok: false, status: 'secret_required', message: '请输入公众号 AppSecret。' };
  try {
    writeFileSync(secretFile, JSON.stringify({ appid, secret }, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  } catch (error) {
    return { ok: false, status: 'write_failed', message: error instanceof Error ? error.message : String(error) };
  }
  return { ok: true, status: 'saved', configured: true, message: '凭据已保存到本机 secrets.local.json，AppSecret 不会回显。' };
}

function readRequestJson(request) {
  return request.text().then((text) => {
    if (!text) return {};
    try {
      const value = JSON.parse(text);
      return value && typeof value === 'object' ? value : {};
    } catch {
      return {};
    }
  }).catch(() => ({}));
}

function runOfficePublish(dataDir, date) {
  const python = process.env.WECHAT_AI_OFFICE_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const office = path.join(SKILL_DIR, 'scripts', 'office.py');
  return new Promise((resolve) => {
    execFile(
      python,
      [office, 'publish', path.join(dataDir, 'issues', date), '--data-dir', dataDir],
      {
        timeout: 180000,
        windowsHide: true,
        maxBuffer: 4 * 1024 * 1024,
        encoding: 'utf8',
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      },
      (error, stdout, stderr) => {
        let payload = null;
        try { payload = stdout.trim() ? JSON.parse(stdout.trim()) : null; } catch { /* handled below */ }
        if (!payload || typeof payload !== 'object') {
          const detail = String(stderr || (error && error.message) || 'office.py 没有返回 JSON').trim();
          payload = { ok: false, status: 'host_error', error: detail.slice(0, 2000) };
        }
        resolve(payload);
      }
    );
  });
}

/**
 * Parse the small YAML-frontmatter shape used by agent skills. Only scalar
 * `name:` and `description:` are needed; the body is everything after the
 * closing delimiter.
 */
export function parseSkillFile(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!match) throw new Error('SKILL.md 缺少 YAML frontmatter');
  const read = (key) => {
    const line = new RegExp(`^${key}:\\s*(.+?)\\s*$`, 'm').exec(match[1]);
    return line ? line[1].replace(/^(['"])(.*)\\1$/, '$2').trim() : '';
  };
  const name = read('name');
  const description = read('description');
  if (!name || !description) throw new Error('SKILL.md 的 name/description 不能为空');
  return { name, description, content: text.slice(match[0].length).trimStart() };
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

/**
 * Host half: registers the bundled agent skill, read-only preview routes and
 * the explicit approve/publish actions for the client workbench. All file
 * configuration stays in the user's data directory; this module never returns
 * credential values.
 */
export function apply(ctx) {
  const skill = parseSkillFile(readFileSync(new URL('../skills/ai-office-wechat/SKILL.md', import.meta.url), 'utf8'));
  const removeSkill = ctx.skills.register({
    name: skill.name,
    description: skill.description,
    content: skill.content,
    resourceBase: { kind: 'directory', path: SKILL_DIR },
    source: 'runtime',
  });
  ctx.effect(() => removeSkill);

  ctx.inject(['connection'], (host) => {
    const routes = [
      {
        path: STATUS_ROUTE,
        fetch: async () => {
          try {
            return jsonResponse(getWorkbenchStatus());
          } catch (error) {
            return jsonResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
          }
        },
      },
      {
        path: ARTICLE_ROUTE,
        fetch: async (request) => {
          try {
            const date = new URL(request.url).searchParams.get('date') || '';
            const preview = readArticlePreview(resolveDataDir(), date);
            if (!preview) return jsonResponse({ ok: false, error: 'preview_not_found' }, 404);
            return jsonResponse({ ok: true, ...preview });
          } catch (error) {
            return jsonResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
          }
        },
      },
      {
        path: ASSET_ROUTE,
        fetch: async (request) => {
          try {
            const url = new URL(request.url);
            const asset = readIssueAsset(resolveDataDir(), url.searchParams.get('date') || '', url.searchParams.get('name') || '');
            if (!asset) return jsonResponse({ ok: false, error: 'asset_not_found' }, 404);
            return new Response(asset.bytes, {
              status: 200,
              headers: {
                'content-type': asset.contentType,
                'cache-control': 'no-store',
                'x-content-type-options': 'nosniff',
              },
            });
          } catch (error) {
            return jsonResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
          }
        },
      },
      {
        path: APPROVE_ROUTE,
        methods: ['POST'],
        fetch: async (request) => {
          try {
            const body = await readRequestJson(request);
            const result = approveIssue(resolveDataDir(), body.date);
            return jsonResponse(result, result.ok ? 200 : 409);
          } catch (error) {
            return jsonResponse({ ok: false, status: 'host_error', error: error instanceof Error ? error.message : String(error) }, 500);
          }
        },
      },
      {
        path: PUBLISH_ROUTE,
        methods: ['POST'],
        fetch: async (request) => {
          try {
            const body = await readRequestJson(request);
            const date = safeIssueDate(body.date);
            if (!date) return jsonResponse({ ok: false, status: 'invalid_date', message: '日期格式无效' }, 400);
            const dataDir = resolveDataDir();
            const snapshot = readWorkbenchStatus(dataDir, process.env);
            const issue = snapshot.issues.find((entry) => entry.date === date);
            if (!issue) return jsonResponse({ ok: false, status: 'issue_not_found', message: '这一期还没有定稿。' }, 404);
            if (!issue.approval || issue.approval.approved !== true) {
              return jsonResponse({
                ok: false,
                status: 'approval_required',
                message: '请先在本期文章旁点“审核通过”，再点“发布”；审核前不会投递。',
              }, 409);
            }
            return jsonResponse(await runOfficePublish(dataDir, date), 200);
          } catch (error) {
            return jsonResponse({ ok: false, status: 'host_error', error: error instanceof Error ? error.message : String(error) }, 500);
          }
        },
      },
      {
        path: CREDENTIALS_ROUTE,
        methods: ['POST'],
        fetch: async (request) => {
          try {
            const body = await readRequestJson(request);
            const result = saveCredentials(resolveDataDir(), body);
            return jsonResponse(result, result.ok ? 200 : 400);
          } catch (error) {
            return jsonResponse({ ok: false, status: 'host_error', error: error instanceof Error ? error.message : String(error) }, 500);
          }
        },
      },
    ];
    for (const route of routes) {
      const dispose = host.connection?.fetch?.register({
        path: route.path,
        methods: route.methods || ['GET'],
        requestBody: route.requestBody || 'buffered',
        fetch: route.fetch,
      });
      if (typeof dispose === 'function') host.effect(() => dispose);
    }
  });
}
