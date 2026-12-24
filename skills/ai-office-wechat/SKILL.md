---
name: ai-office-wechat
description: 运营“AI 办公”方向微信公众号的隔日 08:00 发刊流程：从选题库领题、写可落地的 AI 办公实操或经核验的 AI 动态、生成封面、校验成稿并提交审核；只有用户在 DSH 工作台看完预览并依次点“审核通过”和“发布”后，才允许通过微信公众号官方接口投递到草稿箱或发布。Use when running the scheduled ai-office-wechat issue, writing or publishing an AI-office article for 微信公众号, or resuming an unfinished issue of this content pipeline.
---

# AI 办公公众号 · 隔日发刊

本技能把“选题 → 写稿 → 封面 → 校验 → 投递”固化为可移植的工作流。脚本只依赖 Python 3.10+ 标准库；Pillow 可选（没有时用内置默认封面）。

## 变量与命令

- `$SKILL`：本技能目录（`SKILL.md` 所在目录）。
- `$DATA`：数据目录，包含 `state.json`、`config.json`、`topics.json`、`issues/`。命令都带 `--data-dir "$DATA"`；若环境已设 `WECHAT_AI_OFFICE_HOME` 可省略。
- 统一入口：`python "$SKILL/scripts/office.py" <子命令> ... --data-dir "$DATA"`。Windows 用 `python` 或 `py`，Linux/macOS 用 `python3`。
- 所有命令输出 JSON。先看 `ok` / `errors` / `status` 再决定下一步，不要脑补成功。

## 定时任务流程（每次到期执行）

1. **领取本期**：运行 `start --data-dir "$DATA"`（无法联网核验实时信息时加 `--no-news`）。
   - 输出 `due:false` → 简短说明未到发刊日，结束，不要写稿。
   - `resumed:true` 或 `has_article:true` → 这一期已开工：读现有 `article.md` / `meta.json`，从断点继续，不要覆盖重写；未处理完前不要新开一期。
   - 新期：记住输出里的 `issue_dir`、`topic`、`publish_mode`。
2. **写稿**：按 `references/editorial-playbook.md` 写，在 `issue_dir` 保存 `article.md` 和 `meta.json`。
   - 题目是方向，不是必须照抄的标题；`meta.topic_id` / `category` 要与选题库一致。无法核验动态或时效题时，改选 `$DATA/topics.json` 里无需新闻的 `shizhan` / `gongju` 题，并把 `topic_id`、`category` 改成对应值（不要编新闻）。
   - `meta.json` 最小结构：

     ```json
     {
       "title": "不超过32字",
       "digest": "不超过120字",
       "author": "",
       "category": "shizhan | dongtai | gongju",
       "topic_id": "S01",
       "cover_title": "可选，封面短标题，≤20字",
       "ai_disclosure": true,
       "sources": [
         {"title": "来源名", "url": "https://..."}
       ]
     }
     ```

     动态类必须至少 1 条真实可核验来源；其他类用了资料也写上。
3. **生成封面**：`cover "$issue_dir" --data-dir "$DATA"` → `<issue_dir>/cover.png`（900×383，2.35:1）。
4. **自检**：`validate "$issue_dir" --data-dir "$DATA"`。按 `errors` 修改并重跑直到 `ok:true`；`warnings` 能改则改并说明。校验会写出 `preview.html`，发稿前应自己读一遍。
5. **锁定本期**：`finalize "$issue_dir" --data-dir "$DATA"`。它把 `next_due_date` 推后 `interval_days` 天并让选题游标前进；幂等，重复调用只会返回 `already_finalized`。**validate 不通过不要 finalize。**
6. **停下，等用户在 DSH 工作台确认（硬闸门）**：`finalize` 后只汇报“待审核”。**不要运行 `publish`，也不要自己创建、修改或删除 `approval.json`。** 告诉用户：
- 打开左侧「自动化公众号文章生成和发布」→ 点本期「查看文章」→ 看完预览后先点 **「审核通过」** → 再点 **「发布」**。
- 定时任务也必须在 `finalize` 后结束，由用户在工作台依次触发审核通过和发布。
7. **用户确认后的投递与汇报**：只有用户已经点了工作台的确认按钮，或明确要求重试已确认过的同一篇时，才可重跑 `publish "$issue_dir" --data-dir "$DATA"`（默认用 config 的 `publish_mode`；临时可用 `--mode local|draft|submit`）。
   - `status: approval_required`（退出码 3）→ 没有有效确认，或确认后内容被改动；把工作台确认步骤告诉用户并停下，**不要改 `approval.json`、不要重试绕过**。
   - `status: draft_uploaded` → 已进草稿箱，未群发；告诉用户去公众号后台/公众号助手确认发布。
   - `status: published` → 成功；`publishing` → 已提交处理中，稍后重跑同一命令查询，不会重复提交。
   - `status: credentials_missing`（退出码 2）→ 成稿只在本地，凭据未配置；汇报待办，不要把“没发出去”说成已发布。
   - errcode `48001` / `submit_blocked` → 账号没有 freepublish 接口权限（常见于个人主体/未认证），草稿已在草稿箱；请手动发布，并把 `config.json` 的 `publish_mode` 改成 `draft`。
   - 其他错误：读 `last_error` / `message`，按提示处理并汇报；不要盲目重试，不要改用浏览器自动化或第三方外挂。
8. **汇报**：用一段话告诉用户：本期标题、成稿位置（`article.md`、`preview.html`、`cover.png`）、到期/审核/发布状态、需要用户做的事。可附上本地预览图片链接。

## 人工审核（硬规则）

- 默认流程结束于 `finalize` 后的 **待审核**；用户未在工作台点“审核通过”前，禁止运行任何 `draft` / `submit` 模式的 `publish`。`--mode local` 不调用微信接口，可用来做本地检查。
- 审核确认与当前 `article.md`、`meta.json`、`cover.png`、`preview.html` 的字节内容绑定。任何一项改动后旧确认自动失效，需重新 `validate` 并让用户重新确认。
- 不要替用户“确认”，不要写或改 `approval.json`，不要改 `state.json` 或 `result.json` 来绕过 `approval_required` 闸门。

## 内容硬规则

- 目标 1500–3000 字，至少 2 个 `##` 小标题，开头直接给结果；步骤可执行，至少 1 个可复制模板/提示词；写完对照 playbook 的清单复查。
- **不编造**新闻、数据、价格、实测结果。动态只写有官方/一手来源且能确认日期的内容；“演示”不等于“已上线”。没有联网核验能力就写长青实操题。
- 标题 ≤32 字、摘要 ≤120 字；不写“震惊/速看/必看”等标题党；不承诺收益、录用或准确率。
- 保留 AI 辅助创作声明：`meta.ai_disclosure` 必须为 `true`，脚本会自动加“AI 辅助创作”标识和文末说明。
- 不把公司机密、客户数据、密钥、真实个人隐私写进示例；涉及法律、医疗、投资等只做信息整理，提醒咨询专业人士。
- 禁止洗稿抄长段、伪造来源、伪装真人实测；观点与数据要核对。

## 格式补充

- `article.md` 支持：`##`/`###` 标题、段落、粗体、`-`/数字列表、`>` 引用、三反引号代码块、`|表格|`、`![alt](images/xx.png)` 本地图片。不要写原始 HTML（会被转义）。
- 正文图片先放到 `issue_dir/images/`（png/jpg、<1MB）；发布时脚本自动上传并替换为微信素材 URL。不要使用外链图片。
- finalize 之前可修改；之后若改正文、封面或 meta，必须重新 `validate` 并看 `preview.html`；旧审核确认会因内容哈希变化自动失效。发布脚本按 `result.json` 幂等续跑：不重复建草稿、不重复提交。
- 状态文件：`state.json` 由脚本维护，不要手改；`issues/<date>/approval.json` **只由 DSH 工作台的确认动作写入**；`issues/<date>/result.json` 存投递详情（不含 token）；`topics.json` 可自行增删选题，保持 `id` 唯一、`category` 合法。
- 可以用 `status --data-dir "$DATA"` 查看全部期与发布状态；`doctor --data-dir "$DATA" [--online]` 检查环境与凭据。

## 首次配置（只做一次）

1. 初始化：`python "$SKILL/scripts/office.py" init --data-dir "$DATA" --start-date YYYY-MM-DD --interval-days 2`
2. 凭据二选一：设置环境变量 `WECHAT_APPID` / `WECHAT_APPSECRET`；或运行 `set-credentials --appid wx... --data-dir "$DATA"` 交互输入 AppSecret（也支持 `--secret-stdin`）。**不要让用户把 AppSecret 发到聊天里，也不要回显 `secrets.local.json`。**
3. `$DATA/config.json`：`publish_mode` 为 `local`（只落盘）/ `draft`（默认，写入草稿箱）/ `submit`（直接提交发布，只有已认证企业主体账号可用）。账号名、作者、评论开关也在这里改。
4. 微信接口能力与限制见 `references/wechat-api.md`；跨 harness 的定时方式见 `references/scheduling.md`。
