import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { apply, approveIssue, parseSkillFile, readArticlePreview, readIssueAsset, saveCredentials } from '../lib/index.js';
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
  const registeredRoutes = [];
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
              registeredRoutes.push(route);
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
  const byPath = Object.fromEntries(registeredRoutes.map((route) => [route.path, route]));
  assert.deepEqual(Object.keys(byPath).sort(), [
    '/api/ai-office-wechat/approve',
    '/api/ai-office-wechat/article',
    '/api/ai-office-wechat/asset',
    '/api/ai-office-wechat/credentials',
    '/api/ai-office-wechat/publish',
    '/api/ai-office-wechat/status',
  ]);
  for (const route of registeredRoutes) {
    assert.ok(route.path.startsWith('/'));
    const isAction = route.path.endsWith('/approve') || route.path.endsWith('/publish') || route.path.endsWith('/credentials');
    assert.deepEqual(route.methods, isAction ? ['POST'] : ['GET']);
    assert.equal(route.requestBody, 'buffered');
    assert.equal(typeof route.fetch, 'function');
  }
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
  writeFileSync(path.join(dir, 'issues', '2026-12-24', 'preview.html'), '<html><body><p>Article</p><img src="images/a.png"></body></html>');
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
  assert.equal(status.issues[0].hasArticle, true);
  assert.equal(status.issues[0].hasPreview, true);
  assert.equal(status.issues[0].hasCover, true);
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

test('article preview rewrites images and assets are read safely', (t) => {
  const dir = tempDataDir(t);
  const issueDir = path.join(dir, 'issues', '2026-12-24');
  mkdirSync(path.join(issueDir, 'images'), { recursive: true });
  writeFileSync(path.join(issueDir, 'preview.html'), '<!doctype html><html><body><p>Hot</p><img src="images/a.png" alt="a"><img src="./images/b.jpg"></body></html>');
  writeFileSync(path.join(issueDir, 'images', 'a.png'), Buffer.from([1, 2, 3]));
  writeFileSync(path.join(issueDir, 'images', 'b.jpg'), Buffer.from([4, 5]));

  const preview = readArticlePreview(dir, '2026-12-24');
  assert.ok(preview);
  assert.ok(preview.html.includes('/api/ai-office-wechat/asset?date=2026-12-24&name=a.png'));
  assert.ok(preview.html.includes('/api/ai-office-wechat/asset?date=2026-12-24&name=b.jpg'));
  assert.equal(preview.html.includes('src="images/'), false);
  assert.equal(readArticlePreview(dir, '../2026-12-24'), null);
  assert.equal(readArticlePreview(dir, '2026-12-25'), null);

  const asset = readIssueAsset(dir, '2026-12-24', 'a.png');
  assert.equal(asset.contentType, 'image/png');
  assert.deepEqual([...asset.bytes], [1, 2, 3]);
  assert.equal(readIssueAsset(dir, '2026-12-24', '../a.png'), null);
  assert.equal(readIssueAsset(dir, '2026-12-24', 'a.txt'), null);
});

test('approval is tied to the reviewed files and becomes stale after edits', (t) => {
  const dir = tempDataDir(t);
  const issueDir = path.join(dir, 'issues', '2026-12-24');
  mkdirSync(issueDir, { recursive: true });
  writeFileSync(path.join(dir, 'state.json'), JSON.stringify({
    interval_days: 2,
    next_due_date: '2026-12-26',
    issues: { '2026-12-24': { date: '2026-12-24', title: 'Test', status: 'local_ready' } },
  }));
  writeFileSync(path.join(issueDir, 'article.md'), '# Test\n');
  writeFileSync(path.join(issueDir, 'meta.json'), JSON.stringify({ title: 'Test' }));
  writeFileSync(path.join(issueDir, 'cover.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  writeFileSync(path.join(issueDir, 'preview.html'), '<html><body><p>Test</p></body></html>');

  const before = readWorkbenchStatus(dir, {});
  assert.equal(before.issues[0].approval.approved, false);
  assert.equal(before.issues[0].approval.stale, false);
  assert.equal(before.publishRequiresApproval, true);

  const approved = approveIssue(dir, '2026-12-24');
  assert.equal(approved.ok, true);
  const after = readWorkbenchStatus(dir, {});
  assert.equal(after.issues[0].approval.approved, true);
  assert.ok(after.issues[0].approval.approvedAt);

  writeFileSync(path.join(issueDir, 'article.md'), '# Test\nChanged after approval.\n');
  const changed = readWorkbenchStatus(dir, {});
  assert.equal(changed.issues[0].approval.approved, false);
  assert.equal(changed.issues[0].approval.stale, true);
});

test('the config dialog API saves credentials locally without echoing them', (t) => {
  const dir = tempDataDir(t);
  const invalid = saveCredentials(dir, { appid: 'not-a-real-appid', secret: 'f'.repeat(32) });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.status, 'appid_invalid');

  const appid = 'wx1234567890abcdef';
  const secret = 'a'.repeat(32);
  const saved = saveCredentials(dir, { appid, secret });
  assert.equal(saved.ok, true);
  assert.equal(saved.status, 'saved');
  assert.equal(JSON.stringify(saved).includes(appid), false);
  assert.equal(JSON.stringify(saved).includes(secret), false);
  assert.deepEqual(JSON.parse(readFileSync(path.join(dir, 'secrets.local.json'), 'utf8')), { appid, secret });

  // Correcting just the AppID keeps the stored secret when the secret field is blank.
  const newAppId = 'wxabcdef1234567890';
  const corrected = saveCredentials(dir, { appid: newAppId, secret: '' });
  assert.equal(corrected.ok, true);
  assert.deepEqual(JSON.parse(readFileSync(path.join(dir, 'secrets.local.json'), 'utf8')), { appid: newAppId, secret });
  assert.equal(JSON.stringify(corrected).includes(secret), false);

  const missing = saveCredentials(tempDataDir(t), { appid: newAppId, secret: '' });
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 'secret_required');
});

test('client plugin registers its slots and injects the chat workspace service', async () => {
  const previousWindow = globalThis.window;
  let definition;
  globalThis.window = { __ModuleLoader__: { load(loaded) { definition = loaded; } } };
  try {
    await import(pathToFileURL(path.join(root, 'lib', 'client.js')).href + '?test=' + Date.now());
    assert.ok(definition);
    assert.equal(definition.id, 'dsh-plugin-ai-office-wechat');
    const fakeReact = { createElement() { return null; } };
    const plugin = definition.factory((name) => {
      assert.equal(name, 'react');
      return fakeReact;
    });
    assert.ok(plugin.inject.includes('slots'));
    assert.ok(plugin.inject.includes('locale'));
    assert.ok(plugin.inject.includes('uiWorkspace'));

    const registered = [];
    const injectedOwners = [];
    plugin.apply({
      locale: { register() { return () => {}; }, bind() { return (key) => key; } },
      effect() {},
      slots: {
        inject(owner, callback) {
          injectedOwners.push(owner);
          callback();
        },
        register(options) {
          registered.push(options);
          return () => {};
        },
      },
    });
    assert.deepEqual(injectedOwners.sort(), ['main', 'sidebar.panellist']);
    assert.ok(registered.some((entry) => entry.id === 'ai-office-wechat'));
    assert.ok(registered.some((entry) => entry.name === 'main' && entry.key === 'ai-office-wechat'));
  } finally {
    globalThis.window = previousWindow;
  }
});
