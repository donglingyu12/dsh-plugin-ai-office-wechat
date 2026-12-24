import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { apply, parseSkillFile } from '../lib/index.js';
import { readWorkbenchStatus, resolveDataDir } from '../lib/status.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function tempDataDir(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'aiow-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('manifest exposes bundle, client, locale and skill files', () => {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'dsh-plugin-ai-office-wechat');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.ok(pkg.exports['./client']);
  assert.ok(readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8').includes(pkg.name));
  for (const locale of ['zh', 'en']) {
    const data = JSON.parse(readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8'));
    assert.ok(data.meta.title.length > 0);
    assert.ok(data.meta.description.length > 40);
  }
  const skill = readFileSync(path.join(root, 'skills', 'ai-office-wechat', 'SKILL.md'), 'utf8');
  const parsed = parseSkillFile(skill);
  assert.equal(parsed.name, 'ai-office-wechat');
  assert.match(parsed.description, /公众号/);
  assert.ok(!parsed.content.startsWith('---'));
  assert.match(parsed.content, /^# AI 办公公众号/);
});

test('data dir defaults follow the shared environment variable', () => {
  assert.equal(resolveDataDir({ WECHAT_AI_OFFICE_HOME: '' }, 'C:/Users/test'), path.join('C:/Users/test', 'wechat-ai-office'));
  assert.equal(resolveDataDir({ WECHAT_AI_OFFICE_HOME: 'D:/data/ai-office' }, 'C:/Users/test'), path.resolve('D:/data/ai-office'));
});

test('host plugin registers the skill and an absolute status route', () => {
  let registeredSkill = null;
  let registeredRoute = null;
  let disposedRoute = false;
  const disposers = [];
  const fakeCtx = {
    skills: {
      register(skill) {
        registeredSkill = skill;
        return () => {};
      },
    },
    effect(fn) {
      disposers.push(fn);
    },
    inject(names, callback) {
      assert.deepEqual(names, ['connection']);
      callback({
        connection: {
          fetch: {
            register(route) {
              registeredRoute = route;
              return () => { disposedRoute = true; };
            },
          },
        },
        effect(fn) { disposers.push(fn); },
      });
    },
  };
  apply(fakeCtx);
  assert.equal(registeredSkill.name, 'ai-office-wechat');
  assert.equal(registeredSkill.content.includes('# AI 办公公众号'), true);
  assert.ok(registeredSkill.resourceBase.path.replace(/\\/g, '/').endsWith('/skills/ai-office-wechat'));
  // Fetch routes are matched against the request path: the leading slash is required.
  // Without it the UI receives HTTP 404 from the gateway.
  assert.equal(registeredRoute.path, '/api/ai-office-wechat/status');
  assert.deepEqual(registeredRoute.methods, ['GET']);
  assert.equal(registeredRoute.requestBody, 'buffered');
  assert.equal(typeof registeredRoute.fetch, 'function');
});

test('reads status, active issue and never exposes secret values', (t) => {
  const dir = tempDataDir(t);
  mkdirSync(path.join(dir, 'issues', '2026-12-24'), { recursive: true });
  writeFileSync(path.join(dir, 'issues', '2026-12-24', 'meta.json'), JSON.stringify({
    title: '爆火的 WorkBuddy，打工人到底该怎么用？',
    category: 'gongju'
  }));
  mkdirSync(path.join(dir, 'issues', '2026-12-24', 'images'), { recursive: true });
  writeFileSync(path.join(dir, 'issues', '2026-12-24', 'article.md'), '# hi');
  writeFileSync(path.join(dir, 'issues', '2026-12-24', 'cover.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  writeFileSync(path.join(dir, 'issues', '2026-12-24', 'images', 'a.png'), Buffer.from([1]));
  mkdirSync(path.join(dir, 'issues', '2026-12-26'), { recursive: true });
  writeFileSync(path.join(dir, 'issues', '2026-12-26', 'meta.json'), JSON.stringify({
    title: '下一期：WorkBuddy 进阶用法',
    category: 'shizhan'
  }));
  writeFileSync(path.join(dir, 'issues', '2026-12-26', 'article.md'), '# next');

  writeFileSync(path.join(dir, 'state.json'), JSON.stringify({
    version: 1,
    interval_days: 2,
    next_due_date: '2026-12-26',
    topic_cursor: 1,
    last_issue_date: '2026-12-24',
    active_issue_date: '2026-12-26',
    issues: {
      '2026-12-24': {
        date: '2026-12-24',
        title: '爆火的 WorkBuddy，打工人到底该怎么用？',
        category: 'gongju',
        topic_id: 'T10',
        status: 'local_ready',
        publish_status: null,
        article_url: null,
        updated_at: '2026-12-24T08:02:00+08:00'
      }
    }
  }));
  writeFileSync(path.join(dir, 'config.json'), JSON.stringify({
    publish_mode: 'draft',
    account_name: '测试账号',
    author: '测试作者'
  }));
  writeFileSync(path.join(dir, 'secrets.local.json'), JSON.stringify({
    appid: 'wx_TEST_APPID',
    secret: 'SUPER_SECRET_VALUE_123'
  }));

  const status = readWorkbenchStatus(dir, {});
  assert.equal(status.ok, true);
  assert.equal(status.initialized, true);
  assert.equal(status.config.publishMode, 'draft');
  assert.equal(status.config.accountName, '测试账号');
  assert.equal(status.credentials.configured, true);
  assert.equal(status.credentials.source, 'file');
  assert.equal(status.schedule.nextDueDate, '2026-12-26');
  assert.equal(status.schedule.intervalDays, 2);
  assert.equal(status.issues.length, 1);
  assert.equal(status.issues[0].title, '爆火的 WorkBuddy，打工人到底该怎么用？');
  assert.equal(status.issues[0].status, 'local_ready');
  assert.equal(status.activeIssue.date, '2026-12-26');
  assert.equal(status.activeIssue.title, '下一期：WorkBuddy 进阶用法');
  assert.equal(status.activeIssue.hasArticle, true);
  assert.equal(status.activeIssue.hasCover, false);
  assert.equal(status.activeIssue.imageCount, 0);
  const serialized = JSON.stringify(status);
  assert.ok(!serialized.includes('SUPER_SECRET_VALUE_123'));
  assert.ok(!serialized.includes('wx_TEST_APPID'));
  assert.ok(serialized.includes('secrets.local.json'));
});

test('environment credentials take precedence and uninitialized data is reported', (t) => {
  const dir = tempDataDir(t);
  const empty = readWorkbenchStatus(dir, {});
  assert.equal(empty.initialized, false);
  assert.equal(empty.credentials.configured, false);
  assert.equal(empty.issues.length, 0);
  assert.equal(empty.exists, true);

  writeFileSync(path.join(dir, 'state.json'), JSON.stringify({
    interval_days: 2,
    next_due_date: '2026-12-24',
    issues: {}
  }));
  writeFileSync(path.join(dir, 'secrets.local.json'), JSON.stringify({ appid: 'wx_FILE', secret: 'file-secret' }));
  const fromFile = readWorkbenchStatus(dir, {});
  assert.equal(fromFile.credentials.source, 'file');
  const fromEnv = readWorkbenchStatus(dir, { WECHAT_APPID: 'wx_ENV', WECHAT_APPSECRET: 'env-secret' });
  assert.equal(fromEnv.credentials.source, 'env');
  assert.ok(!JSON.stringify(fromEnv).includes('env-secret'));
});
