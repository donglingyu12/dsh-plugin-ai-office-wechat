# ai-office-wechat · AI 办公公众号发刊技能

一个可移植的 Agent Skill + 本地 CLI：按「隔日 08:00」节奏，让 Agent 领取选题、写一篇可落地的 AI 办公实操或经核验的 AI 动态，生成封面、校验成稿并提交审核；**只有用户在 DSH 工作台看完预览并依次点“审核通过”和“发布”后**，才通过微信公众号官方接口投递到草稿箱或提交发布。

> 不含任何账号凭据。没有配置凭据时，脚本只交付本地成稿与预览，不会假装已发布。

## 30 秒了解

- **定位**：AI 办公实操 50% + AI 动态 25% + 工具/方法 25%，面向不写代码的职场人。
- **节奏**：默认 2 天一期，北京时间 08:00；由 `state.json` 的 `next_due_date` 决定是否到期。
- **防重复**：`result.json` 记住已上传的封面、图片、草稿 ID、发布 ID；重跑 `publish` 不会重复建草稿/重复提交。
- **人工闸门**：定时任务在 `finalize` 后停下；“审核通过”和“发布”只由用户在 DSH 工作台依次点击。`publish` 没有与当前文章/封面/预览匹配的 `approval.json` 会返回 `approval_required`（退出码 3）。默认 `publish_mode: draft` 只写进草稿箱，仍需你到公众号后台确认发布。
- **跨 harness**：创作流程写在 `SKILL.md` + `references/`，调度见 `references/scheduling.md`；脚本为纯 Python 标准库，Pillow 可选。

## 目录结构

```text
ai-office-wechat/
├── SKILL.md                      # Agent 入口：触发条件与每次发刊步骤
├── README.md
├── assets/
│   ├── topic-bank.json           # 40 个种子选题（实操/动态/工具混排）
│   ├── default-cover.png         # Pillow/中文字体缺失时的备用封面
│   └── scheduled-prompt.md       # 可复制到任何 harness 的定时任务提示
├── references/
│   ├── editorial-playbook.md     # 读者、标题、结构、提示词模板、核验清单
│   ├── wechat-api.md             # 接口、字段限制、账号权限与常见错误
│   └── scheduling.md             # DSH / cron / Windows Task Scheduler / 其他 harness
├── scripts/
│   ├── office.py                 # 状态机 CLI（唯一需要记的入口）
│   ├── render_md.py              # Markdown → 微信内联样式 HTML
│   ├── cover_maker.py            # 900×383 封面生成（Pillow 可选）
│   └── wechat_client.py          # 微信官方 API 客户端（无第三方依赖）
└── tests/
    └── test_office.py            # 离线单元/集成测试（模拟微信接口）
```

## 快速开始

要求：Python **3.10+**；想生成每期定制封面时安装 Pillow 与一款中文字体（Windows 通常自带微软雅黑；没有时用内置默认封面）。

```bash
# 1) 初始化数据目录（放到你想长期保存的位置，不要用临时目录）
python scripts/office.py init --data-dir "D:/ai-office-data" --start-date 2026-12-24 --interval-days 2

# 2) 凭据：二选一（不要把 AppSecret 发到聊天/提交到 git）
#    A. 环境变量 WECHAT_APPID / WECHAT_APPSECRET
#    B. 本地密钥文件（AppSecret 交互输入不回显）
python scripts/office.py set-credentials --data-dir "D:/ai-office-data" --appid wx你的AppID

# 3) 体检
python scripts/office.py doctor --data-dir "D:/ai-office-data" --online
```

之后每次发刊（可由 Agent 按 `SKILL.md` 执行，也可手动）：

```bash
PY="scripts/office.py"; DATA="D:/ai-office-data"
python $PY start    --data-dir "$DATA"
# ...[Agent 写 article.md、meta.json；生成封面；validate 通过]...
python $PY cover    "$ISSUE" --data-dir "$DATA"
python $PY validate "$ISSUE" --data-dir "$DATA"
python $PY finalize "$ISSUE" --data-dir "$DATA"
# 在 DSH 工作台看完预览，先点“审核通过”，再点“发布”
# 之后才允许 publish（需要用其他 harness 时，自行提供等效的人工审核界面）
```

## 账号权限：先看这条，避免预期错位

微信官方[发布能力说明](https://developers.weixin.qq.com/doc/subscription/guide/product/publish.html)写明：**2025 年 7 月起，个人主体账号、企业主体未认证账号及不支持认证的账号将被回收 `freepublish` 发布接口权限**。因此：

| 账号 | 自动写稿，确认后进草稿箱 (`draft`) | 确认后 API 直接发布 (`submit`) |
|---|---|---|
| 个人主体订阅号 / 未认证企业号 | 通常可用（以账号实际接口为准） | ❌ 常见 `48001`，需在后台/公众号助手手动发 |
| 已认证企业主体公众号/服务号 | 可用 | ✅ 需有接口权限并配好 IP 白名单 |

默认配置是 `draft`；它不会替你点“群发”。要改成 `submit` 仅建议在确认账号有权限并测试通过后操作。细节与官方文档链接见 `references/wechat-api.md`。

## 配置（`$DATA/config.json`）

`init` 会生成一份，可编辑：

| 字段 | 默认 | 说明 |
|---|---|---|
| `publish_mode` | `draft` | `local` 只落盘 / `draft` 写草稿箱 / `submit` 提交发布 |
| `account_name` | `AI办公效率局` | 只用于封面展示，改成你的账号名 |
| `author` | `""` | 文章作者（≤16 字）；meta.author 优先 |
| `need_open_comment` | `1` | 打开评论 |
| `only_fans_can_comment` | `0` | 0 所有人可评，1 仅粉丝 |
| `ai_disclosure` | `true` | 保留 AI 辅助创作声明；meta 必须 true |
| `ai_disclosure_text` | 见默认 | 文末说明文字，可自定义但建议保留“AI 辅助生成”字样 |
| `poll_attempts` / `poll_interval_seconds` | `6` / `3` | submit 后查询发布状态的次数与间隔 |

`state.json`、`topics.json`、`issues/` 都在 `$DATA`：`state.json` 不要手改；`topics.json` 可自行增删选题（保持 id 唯一、category 为 `shizhan`/`dongtai`/`gongju`）。

## 一期成稿长什么样

`$DATA/issues/2026-12-24/`：

```text
article.md      # 正文 Markdown（由 Agent 写）
meta.json       # 标题、摘要、类别、topic_id、来源、ai_disclosure 等
cover.png       # 900×383 封面（cover 命令生成）
preview.html    # validate 生成的本地预览，可用浏览器打开检查
topic.json      # start 时领到的选题
approval.json   # 只由 DSH 工作台确认按钮写入：确认时间 + 所审内容的 SHA-256
result.json     # publish 后生成：微信 media_id/publish_id/status/错误（不含 token）
images/         # 可选：正文本地图片（png/jpg，<1MB）
```

`meta.json` 示例：

```json
{
  "title": "周报别再硬憋：丢给 AI 10 分钟出一版",
  "digest": "一个五段式提示词，把本周流水账变成领导能看懂的周报；附检查清单。",
  "author": "",
  "category": "shizhan",
  "topic_id": "S01",
  "cover_title": "AI 帮你写周报",
  "ai_disclosure": true,
  "sources": []
}
```

动态类文章（`category: dongtai`）的 `sources` 至少 1 条真实可核验链接（优先官方公告/文档）。无法联网核验时，Agent 会按技能说明改选长青实操题，而不是编新闻。

## CLI 一览

| 命令 | 作用 |
|---|---|
| `init` | 初始化 `$DATA`：state、config、topics、issues/ |
| `start` | 检查到期；到期创建/恢复当期并分配选题。`--no-news` 跳过需实时核验的题；`--date YYYY-MM-DD` 便于测试 |
| `cover <issue>` | 生成 `cover.png`；可 `--out` 指定路径 |
| `validate <issue>` | 校验标题/摘要/作者长度、字数、HTML 字符数、标题结构、占位符、来源、图片、封面、是否重复；写出 `preview.html` |
| `finalize <issue>` | 校验通过后锁定当期、推进 `next_due_date` 与选题游标（幂等） |
| `publish <issue>` | 按 `publish_mode` 或 `--mode local|draft|submit` 投递（幂等续跑）；无有效人工确认时返回 `approval_required` |
| `status` | 查看日程、各期状态 |
| `doctor [--online]` | 检查环境、Pillow、state 与凭据；`--online` 真实换 token（不调用发布） |
| `set-credentials` | 安全写入 `$DATA/secrets.local.json` |

所有命令都接受 `--data-dir`；默认 `WECHAT_AI_OFFICE_HOME`，否则 `~/wechat-ai-office`。Windows 可用 `py -3` 或 `python`。

## 投递状态怎么读

- `approval_required`（退出码 3）：还没审核，或审核后文章/封面/预览有改动。请用户到工作台查看文章并重新点“审核通过”；不要伪造 `approval.json`。
- `draft_uploaded`：已上传草稿箱，**未发布**；到公众平台后台/公众号助手确认后发布。
- `published`：微信确认发布成功（`publish_status: 0`，可能带 `article_url`）。
- `publishing`：任务已提交但仍在处理中；稍后重跑同一 `publish` 命令查询，不会重复提交。
- `publish_failed`：微信最终失败（`publish_status` 2/3/4/5/6），看 `result.json` 里 `fail_idx` 并去后台确认。
- `credentials_missing`（退出码 2）：没有凭据，成稿只在本地。
- `48001` / `submit_blocked`：账号无发布接口权限；草稿还在草稿箱，手动发布或把 `publish_mode` 改回 `draft`。

## 定时

- DSH：安装 `dsh-plugin-ai-office-wechat`（自带技能），用 DSH 定时任务在 Asia/Shanghai 08:00 投递 `assets/scheduled-prompt.md` 替换路径后的提示。支持 RRULE 时可以隔日；否则每天触发由 state 闸门判断。定时任务只写稿并停在“待审核”，投递由用户在工作台先点“审核通过”、再点“发布”触发。
- 其他 harness：把技能目录放到它的 Agent Skills 目录，或把 `SKILL.md` 当固定工作流提示；用 cron / Windows 任务计划程序 / 平台 trigger 每天 08:00 Asia/Shanghai 投递同一提示。详见 `references/scheduling.md`。
- 调度器只负责“叫醒 Agent”；就算多触发了几次，`start` 的到期闸门和 `publish` 的幂等 ID 都会防止多发。

## 测试

```bash
python -m unittest discover -s tests -v
```

测试全部离线：状态机（到期/恢复/幂等 finalize）、校验规则、Markdown 渲染、封面生成、人工审核闸门与哈希失效、用 Fake 微信客户端模拟草稿上传、submit 轮询、48001 权限拒绝与不重复提交。**没有真实账号凭据，所以未在此环境做真实网络发布验证**；上线前按 `references/wechat-api.md` §5 用测试稿验证。

## 安全与边界

- 只用微信公众号官方服务端 API；不模拟登录、不逆向、不绕过平台审核、不自动群发非授权内容。
- 不收集/外传你的稿件和凭据；全部在本地 `$DATA` 中。`secrets.local.json` 已被 `.gitignore` 忽略。
- 生成内容为 AI 辅助创作，必须保留标识；发布前请在 DSH 工作台查看文章预览并确认，事实、价格、政策类信息以官方最新说明为准。
- 本技能不是微信官方产品；平台规则变化时以官方文档与账号后台为准。
