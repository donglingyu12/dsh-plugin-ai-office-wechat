# 发布状态与上架记录

## 当前状态（2026-12-24 更新）

| 渠道 | 状态 |
|---|---|
| 公开源码仓库 | ✅ https://github.com/donglingyu12/dsh-plugin-ai-office-wechat （public，topics 含 `dsh-plugin`） |
| 社区插件市场投稿 | ✅ PR：https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26025 （`dshmarket` 与 DSH Discover 使用的索引） |
| CI | `check` 通过；`Submission gate` 目前只差 **仓库创建满 1 天**。仓库创建时间 `2026-12-24T03:38:53Z`，门槛约在 **2026-12-25T03:38:53Z（北京时间 11:38）后**自动重跑通过，无需重开 PR 或重推。 |
| npm 发布 | ⏳ 尚未发布：本机 npm 未登录（`npm whoami` 返回 ENEEDAUTH）。市场收录不依赖 npm；从 GitHub 即可安装。npm 登录后可执行下节命令发布。 |
| 源码版本 | `0.1.6`（已更名，并包含工作台 404 修复、内嵌文章预览、审核通过/发布双按钮、固定底部的细条对话入口、强制人工审核闸门和凭据配置弹窗；见 CHANGELOG） |

PR 链接里的 `Submission gate` 是自动门槛：CI 提示“repository is 0.0 days old (needs 1)… this check re-runs by itself and should clear in about 24h. No need to resubmit, push, or close and reopen”。`check`（条目格式/构建）已经成功。

## 1. 发布 npm 包（可选，但推荐）

包名 `dsh-plugin-ai-office-wechat`，版本 `0.1.6`（2026-12-24 查询 npm 官方源未占用）。本机默认 registry 是 npmmirror；**登录和发布要显式指定官方源**：

```bash
npm login --registry=https://registry.npmjs.org/
npm whoami --registry=https://registry.npmjs.org/
npm publish --access public --registry=https://registry.npmjs.org/
```

发布后验证（官方源上 `dist-tags.latest` 为 0.1.6，且 tarball 可下载）：

```bash
npm view dsh-plugin-ai-office-wechat version --registry=https://registry.npmjs.org/
npm view dsh-plugin-ai-office-wechat dist.tarball --registry=https://registry.npmjs.org/
```

新包首次发布偶尔会短暂出现 `0.0.0-stage` 占位或 tarball 404，镜像也可能滞后；如遇到，稍等重试/同步镜像，再在一个干净 profile 中验证安装：

```text
dsh plugin --profile <profile> add dsh-plugin-ai-office-wechat@0.1.6
```

本包的 `package.json` 已声明 `repository` 指回上面的 GitHub 仓库，npm 与市场收录会自动关联。

## 2. 市场收录（已完成投稿）

DSH 的可视化市场插件 `dshmarket` 的条目来自 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)；该列表也是 DSH Discover 的插件索引。投稿方式：fork → 新增一个 `data/plugins/<owner>__<repo>.yml` → 提 PR。本包已提交：

- PR：https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/26025
- 条目：`data/plugins/donglingyu12__dsh-plugin-ai-office-wechat.yml`
- 分类：`workflow`
- `icon` 指向仓库中的 `assets/icon-180.png`（GitHub 托管的 PNG）

贡献指南要求：仓库有 `dsh.bundle` manifest、公开 GitHub 仓库、仓库创建满 1 天、有 `dsh-plugin` topic、描述准确。当前仓库已满足除“满 1 天”外的全部条件；等自动重跑即可。**不要重复提 PR 或关闭重开。**

## 3. 后续发版

本地修改后：

```bash
node --check lib/client.js
node --check lib/index.js
node --test
npm pack --dry-run
```

更新 `package.json` 的版本与 `CHANGELOG.md`，推送到 GitHub 的 `main`；发布 npm 后，已收录条目会按 `repository` 自动关联版本信息，无需重复投稿。若尚无 npm 包，用户仍可从 GitHub 安装：

```text
dsh plugin --profile <profile> add https://github.com/donglingyu12/dsh-plugin-ai-office-wechat
```

## 4. 凭据与数据

插件包不包含任何 AppID/AppSecret、真实文章或用户数据。使用者按 [README.md](README.md) 自己编辑数据目录中的 `config.json` 与 `secrets.local.json`；测试夹具使用明显的假值且不进入 npm 发包。
