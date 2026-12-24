import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getWorkbenchStatus } from './status.js';

export const name = 'ai-office-wechat';
export const inject = ['skills'];

const SKILL_DIR = fileURLToPath(new URL('../skills/ai-office-wechat', import.meta.url));
// Host fetch routes are absolute paths (the client requests the same path
// relative to document.baseURI). The leading slash is required: without it
// the DSH gateway returns 404.
const STATUS_ROUTE = '/api/ai-office-wechat/status';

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
 * Host half: registers the bundled agent skill and a read-only status route
 * for the client workbench. All file configuration stays in the user's data
 * directory; this function never returns credential values.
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
    const dispose = host.connection?.fetch?.register({
      path: STATUS_ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => {
        try {
          return jsonResponse(getWorkbenchStatus());
        } catch (error) {
          return jsonResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
        }
      },
    });
    if (typeof dispose === 'function') host.effect(() => dispose);
  });
}
