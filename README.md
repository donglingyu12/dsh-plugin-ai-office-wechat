# 自动化公众号文章生成和发布（DSH 插件）

把公众号文章的「选题 → 成稿 → 审核 → 发布」整套流程带进 DeepSeek Harness：一个左侧栏工作台 + 一个内置 Agent 技能 `ai-office-wechat`。

适用 DSH `^0.3.0-rc.3`。插件本体零依赖；实际写稿、校验和投递由随包的 Python 脚本完成，需要 **Python 3.10+**（想生成每期定制封面另需 Pillow，没有时用内置默认封面）。

## 功能

- **内置技能 `ai-office-wechat`**：启用插件后自动进入 DSH 技能目录。它让 Agent 完成「领题 → 写稿 → 生成封面 → 校验 → finalize → 等你确认 → 投递微信草稿箱/提交发布」，并带有编辑手册、微信接口说明、40 个种子选题与跨 harness 调度文档。
- **左侧栏工作台**：显示下次发刊日期、当前期、发布模式、微信凭据是否已配置，以及各期成稿/投递状态。可复制数据目录和配置文件路径。
- **发布前必须由你确认**：定时任务只写稿并停在「待你审核」，不会自动调用微信接口。你在每期旁或「查看文章」底部先点 **「审核通过」**，再点 **「发布」**，才会投递；确认与文章、封面和预览的内容哈希绑定，改动后旧审核自动失效，需要重新审核。
- **直接看已写好的文章**：点击任一期（包括进行中的）的「查看文章」，在工作台里读到已校验的预览和配图，不需要离开当前页；预览会按公众号排版显示。
- **工作台底部直接问 Agent**：输入框是固定在页面底部的一条细输入栏（不随文章滚动、不遮挡正文）。点「带入对话」会新开对话，并自动带上 `ai-office-wechat` 技能说明、数据目录和当前文章信息，再附上你写的要求；到新对话里按 Enter 发送。之后回到工作台即可看改好的文章。
- **图形化配置，界面不回显密钥**：点工作台右上角的 **配置**，在弹窗里填写公众号 AppID 和 AppSecret，插件直接写入本机 `secrets.local.json`。AppSecret 使用密码输入框、保存后不再回显；留空会保留已有的本机值。`config.json` 仍用于账号名和发布模式等设置。
- **幂等投递**：投稿进度记在每期的 `result.json`；重复运行不会重复建草稿或重复提交。支持 `local`（只落盘）、`draft`（进草稿箱）、`submit`（直接提交发布，需要账号有接口权限）。

## 安装

### 从本地目录安装

1. 下载或克隆本包到任意目录。
2. 打开 DSH → **插件（Plugins）** → **添加插件**，选择本目录。DSH 会把它作为可插拔的 profile bundle 安装并在支持热加载的页面立即生效。
3. 在插件列表中确认 **自动化公众号文章生成和发布** 已启用。左侧栏会出现同名入口，点击进入工作台。

命令行也可以安装已发布的 npm 包或本地目录（具体参数以当前 DSH 版本为准）：

```text
dsh plugin --profile <profile> add dsh-plugin-ai-office-wechat
dsh plugin --profile <profile> add <本地目录绝对路径>
```

### 从插件市场安装

插件发布到 npm 并被一个 DSH 插件市场索引收录后，可在 DSH 的插件市场搜索 `自动化公众号文章生成和发布` 或包名 `dsh-plugin-ai-office-wechat` 一键安装。当前包的发布状态请查看包的 npm 页面或仓库 README 顶部说明。

## 第一次使用

1. 点击左侧栏的 **自动化公众号文章生成和发布**，查看并复制数据目录（默认是 `~/wechat-ai-office`；可用环境变量 `WECHAT_AI_OFFICE_HOME` 指定其他位置）。
2. 初始化数据目录：在 DSH 聊天里对 Agent 说 “**用 ai-office-wechat 技能初始化发刊数据**”，或运行：

   ```bash
   python "<插件目录>/skills/ai-office-wechat/scripts/office.py" init --data-dir "<数据目录>" --start-date 2026-12-24 --interval-days 2
   ```

3. 点工作台右上角 **配置**，在弹窗里填入公众号 AppID 和 AppSecret，点 **保存到本机**。插件会直接写入数据目录里的 `secrets.local.json`，不需要手动编辑文件。
4. 在 DSH 左侧 **定时任务** 里设置触发时间（例如每 2 天 08:00 Asia/Shanghai），提示词写明“用 ai-office-wechat 技能执行本期发刊流程”，或直接和 Agent 对话：

   > 用 ai-office-wechat 技能，按当前选题写下一期，先给我预览。

## 配置

### 微信凭据：点工作台的「配置」按钮

从公众号后台「设置与开发 → 基本配置」取得 **AppID / AppSecret**（不是公众号登录账号密码），并把运行机器的公网出口 IP 加进 IP 白名单。

1. 点工作台右上角 **配置**。
2. 在弹窗里填入 **公众号 AppID** 和 **AppSecret**，点 **保存到本机**。
3. 插件直接写入数据目录的 `secrets.local.json`；页面只显示“已配置 / 未配置”，不会回显 AppSecret。

弹窗里的字段留空会保留已保存的本机值，所以只改 AppID 时 **不用重新填写 AppSecret**。也可以设置环境变量 `WECHAT_APPID` 与 `WECHAT_APPSECRET`（环境变量优先）。**不要把 AppSecret 发到聊天或提交到 git。**

### 其他设置：`config.json`

账号名、发布模式等仍由数据目录里的 `config.json` 控制；初始化时生成，可手工修改：

| 字段 | 默认 | 说明 |
|---|---|---|
| `publish_mode` | `draft` | `local` 仅落盘 / `draft` 上传草稿箱 / `submit` 提交发布 |
| `account_name` | `AI办公效率局` | 封面展示的账号名，可改成你的号 |
| `author` | `""` | 作者名（≤16 字），`meta.author` 优先 |
| `need_open_comment` | `1` | 是否打开评论 |
| `only_fans_can_comment` | `0` | 仅粉丝可评论 |
| `ai_disclosure` | `true` | 保留 AI 辅助创作标识 |
| `poll_attempts` / `poll_interval_seconds` | `6` / `3` | `submit` 后查询发布状态的次数与间隔 |

## 发布前的人工确认

运行 `office.py publish`（除 `--mode local` 外）必须有一份与当前 `article.md`、`meta.json`、`cover.png`、`preview.html` 完全匹配的 `issues/<date>/approval.json`。这份文件只由工作台里的确认按钮写入；脚本会把它与当前内容做 SHA-256 比对。缺确认或确认后内容有改动，`publish` 会返回 `status: approval_required`（退出码 3），不会调用微信接口。

操作顺序：定时/Agent 写稿并 `finalize` → 工作台点本期「查看文章」→ 看完点 **「审核通过」** → 再点 **「发布」**。即使当前是 `submit` 模式，也必须先过这道确认；`draft` 模式下投递后仍需到公众号后台确认发布。

## 账号权限说明

微信自 2025 年 7 月起收回个人主体、未认证企业主体等账号的 `freepublish` 发布接口权限。建议保持 `publish_mode: draft`：Agent 写稿并准备待审核，你在工作台确认后才上传到公众号草稿箱，随后到公众号后台或公众号助手确认发布。只有已认证、具备接口权限的账号才建议尝试 `submit`。详见随包技能 `references/wechat-api.md`。

## 开发与验证

```bash
node --check lib/client.js
node --check lib/index.js
node --test
npm pack --dry-run
```

工作台通过宿主注册的路由读取数据：`GET /api/ai-office-wechat/status` 返回状态和路径（不返回凭据内容）；`GET /api/ai-office-wechat/article?date=YYYY-MM-DD` 返回该期预览；`GET /api/ai-office-wechat/asset?date=...&name=...` 只读返回该期 `images/` 里的配图。POST 动作有：`/api/ai-office-wechat/approve`（审核通过并写入确认哈希）、`/api/ai-office-wechat/publish`（当前审核有效时才调用 `office.py publish`）和 `/api/ai-office-wechat/credentials`（把弹窗里填写的 AppID/AppSecret 直接写入本机 `secrets.local.json`，响应不回显密钥）。聊天入口通过 DSH Client 的 `uiWorkspace.startSession` 打开对话草稿，并将技能、数据目录、当前文章和审核规则一起带进新对话。技能的实际运行依赖 Python；`node --test` 覆盖 manifest、技能解析、状态读取、路由路径、文章预览、客户端注册、凭据保存和确认哈希失效。

## 数据与隐私

- 插件不包含任何真实账号、AppID、AppSecret、稿件或统计信息。
- 数据只保存在你指定的数据目录，不上传到插件作者或第三方；只有 Agent 使用微信 API 时才会把草稿内容发给你配置的公众号账号。
- `skills/ai-office-wechat/scripts/wechat_client.py` 把访问 token 只保存在内存中，不写日志、不写状态文件。
- 卸载插件不会删除你的数据目录。

## License

MIT
