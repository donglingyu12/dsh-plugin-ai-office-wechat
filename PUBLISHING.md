# 发布到 npm 与插件市场

本包已通过本地安装、slot 注册与测试（见 README）。**真正发布到 npm / 插件市场需要发布者账号与公开仓库**；在本机初次准备时 `npm whoami` 返回未登录、`gh` 未安装，因此还没执行 `npm publish`。

## 0. 发布前检查

```bash
node --check lib/client.js
node --check lib/index.js
node --test
npm pack --dry-run
```

确认包内没有 `secrets.local.json`、`.env`、个人数据目录或 `test/`：

```bash
npm pack --dry-run --json
```

`files` 只包含运行时文件、技能、locale、图标与文档；`skills/ai-office-wechat/` 内不含真实文章数据。

## 1. 发布 npm 包

包名 `dsh-plugin-ai-office-wechat`（2026-12-24 在 npm 官方源查询为未占用），版本 `0.1.0`。在包目录内：

```bash
npm login --registry=https://registry.npmjs.org/
npm whoami --registry=https://registry.npmjs.org/
npm publish --access public --registry=https://registry.npmjs.org/
```

发布后验证：

```bash
npm view dsh-plugin-ai-office-wechat version --registry=https://registry.npmjs.org/
npm view dsh-plugin-ai-office-wechat dist.tarball --registry=https://registry.npmjs.org/
```

如果想在发布前先检查实际 tarball：

```bash
npm pack
tar -tzf dsh-plugin-ai-office-wechat-0.1.0.tgz
```

## 2. 公开源码仓库

插件市场通常需要一个公开仓库和标签/版本信息。本机已配置 git 身份但 **没有已确认的 GitHub 远程仓库**；建议：

1. 在 GitHub（或其他代码托管）创建公开仓库，例如 `dsh-plugin-ai-office-wechat`，**不要**把 `secrets.local.json` 或 `ai-office-wechat-data/` 放进去。
2. 在本包目录初始化并推送（仓库 URL 换成你的）：

   ```bash
   git init -b main
   git add .
   git commit -m "feat: initial dsh-plugin-ai-office-wechat 0.1.0"
   git remote add origin https://github.com/<your-account>/dsh-plugin-ai-office-wechat.git
   git push -u origin main
   ```

3. 在仓库 topics 里加 `dsh-plugin`（部分社区目录会抓取带这个 topic 的公开仓库进行静态校验）。
4. 在 `package.json` 补上真实的 `repository` / `homepage` / `bugs` 后重新 `npm publish` 一个版本（可选但推荐）。

## 3. 让插件市场收录

DSH 的 `Plugins → Discover` 读取的是**已配置的市场索引**，并没有“个人页面一键发布”的按钮。各市场的上架方式不同，以你目标市场的说明为准：

- 有些社区索引通过公开 GitHub 仓库 + `dsh-plugin` topic 自动发现；
- 有些需要在索引仓库提交 PR，为其 `catalog.json` / index 增加条目；
- 有些提供 CLI 或网络表单提交仓库/npm 包。

提交前请确认目标市场的验收要求（例如：公开仓库可访问；`package.json` 声明 `dsh.bundle.patch` 且文件存在；兼容当前 DSH 版本；有 README、图标、许可证；没有把凭据写入包）。当前包的技术前置项已满足：`dsh.bundle.patch` 指向 `./cordis.patch.yml`、`engines.dsh`、中英文 locale、图标、README/LICENSE 和可运行测试都在包内。

本机的 DSH 已安装一个第三方市场 `dshmarket`；若要提交给它，请按该项目自身的提交入口/格式操作（发布账号与仓库权限需要你自己登录）。

## 4. 安装验证

发布后，可在 DSH 的插件市场搜索 **AI 办公公众号工作台** 或包名 `dsh-plugin-ai-office-wechat` 安装；也可以在另一个 profile 用真实 npm 包验证：

```text
dsh plugin --profile <profile> add dsh-plugin-ai-office-wechat
```

安装后确认：左侧栏出现 **AI 办公公众号**；插件列表显示中英文标题描述与图标；`ai-office-wechat` 出现在技能目录中；工作台能读到数据目录的状态。

> 凭据与个人数据永远不进插件包。使用者按 [README.md](README.md) 自己编辑数据目录里的 `config.json` 与 `secrets.local.json`。
