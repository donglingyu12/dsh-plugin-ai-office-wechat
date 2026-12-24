# 把发刊任务挂到定时器上（可移植到其他 harness）

这个技能把**创作**、**人工审核**和**投递**分开：

- 负责创作的是你的 Agent（按 `SKILL.md` + `references/editorial-playbook.md` 写稿、审稿）。
- 负责节奏、审核闸门与投递的是 `scripts/office.py`：`state.json` 决定今天是否到期，`approval.json` 记录用户对已审内容的确认，`result.json` 保证草稿/发布不重复。
- `publish` 是硬闸门：没有与当前 `article.md`、`meta.json`、`cover.png`、`preview.html` 匹配的确认时，返回 `approval_required`，不会调用微信接口。

因此换 harness 只需要两件事：**让技能目录可被发现** + **每天/隔日固定时间把同一段任务提示交给 Agent**。

## 1. 安装技能

技能目录是本文件夹（内有 `SKILL.md`、`scripts/`、`references/`、`assets/`）。

- **DSH（DeepSeek Harness）**：复制整个目录到 `~/.dsh/skills/ai-office-wechat/`（Windows：`%USERPROFILE%\.dsh\skills\ai-office-wechat`）。重启/刷新技能目录后，agent 可按名字 `ai-office-wechat` 加载；也可在任务提示里直接给出 `SKILL.md` 的绝对路径，保证不依赖技能索引刷新。
- **其他支持 Agent Skills（`SKILL.md`）的 harness**：把同一目录放进该 harness 的技能目录（具体位置以该 harness 文档为准）。`name`、`description` 已在 frontmatter 中按 Agent Skills 约定写好。
- **没有技能机制的 harness**：把 `SKILL.md` 作为固定的工作流/系统提示词提供给 Agent，保留 `scripts/` 与它的相对位置；或把 `SKILL.md` 全文粘进它的固定任务提示。脚本本身是纯 Python CLI，不依赖 DSH 专有 API。

数据目录 `$DATA` 与技能目录分开（默认 `WECHAT_AI_OFFICE_HOME`，未设置时 `~/wechat-ai-office`）。先初始化一次：

```bash
python "<技能目录>/scripts/office.py" init \
  --data-dir "<DATA>" --start-date 2026-12-24 --interval-days 2
```

## 2. 固定任务提示（所有 harness 通用）

把下面这段（替换 `{{SKILL_DIR}}`、`{{DATA_DIR}}` 为绝对路径）作为每个触发日的 prompt：

```text
执行今天的 AI 办公公众号发刊任务。
先完整阅读并遵循：{{SKILL_DIR}}/SKILL.md
数据目录是：{{DATA_DIR}}
脚本入口：python "{{SKILL_DIR}}/scripts/office.py"

严格按 SKILL.md 的「定时任务流程」：
1) 运行 start --data-dir "{{DATA_DIR}}"；若 due=false，只简短说明未到发刊日并结束。
2) 若新建或恢复了一期，撰写 article.md 与 meta.json，生成 cover.png，运行 validate 直到 ok=true，再 finalize。
3) finalize 后立即停下，进入“待审核”：不要运行 publish，也不要在对话里替用户确认。告诉用户到左侧「自动化公众号文章生成和发布」→ 查看文章 → 先点“审核通过”→“发布”。
4) 用一段话汇报：标题、成稿位置、到期/待审核状态、以及用户下一步要点的按钮。

硬性要求：不编造新闻、数据或实测；动态必须有真实可核验来源；标题≤32字、摘要≤120字；
保留 AI 辅助创作标识；不得写或改 approval.json，不得绕过 approval_required；凭据缺失或无发布权限时如实报告，不要反复重试或假装已发布。
不要自行改动定时设置、凭据或 config，除非用户明确要求。
```

文件版见 `assets/scheduled-prompt.md`，复制后替换占位符即可。

> 人工确认闸门：DSH 插件在文章旁和预览下提供“审核通过”按钮，只有该按钮会写入 `approval.json`；“发布”按钮只有审核通过后才可点。若把技能用于没有 DSH 工作台的其他 harness，需要你自己提供等效的人工审核界面；不要让 Agent 自动写、改或删除 `approval.json` 或代替用户确认。

## 3. 各调度方式

### DSH

用 DSH 的定时任务能力创建一条任务（界面/调度工具，名称和入口以当前版本为准），建议属性：

- 时间：Asia/Shanghai，08:00。
- 频率：若调度器支持 RFC 5545 RRULE，可用隔日规则（`DTSTART;TZID=Asia/Shanghai:20261224T080000` + `FREQ=DAILY;INTERVAL=2`）；也可以每天 08:00 触发，由脚本的 `next_due_date` 闸门决定今天是否发刊（错过后次日可补上）。
- 目标：能加载此技能的 agent 会话/工作区。
- 提示：上面的固定任务提示（把路径换成绝对路径）。
- 触发时机器需开机、DSH 需运行；睡眠/关机期间不会执行。错过的到期日，下次手动或自动运行时 `start` 仍会判定 `due=true`，以运行当天为发刊日期继续（不会补写过去日期的文章）。

### cron（macOS / Linux / WSL）

为了规避“按日号每两天一次”在月末复位的问题，**建议每天 08:00 触发**，由 `start` 的 `next_due_date` 保证实际隔日发刊：

```cron
CRON_TZ=Asia/Shanghai
0 8 * * * cd "<工作目录>" && WECHAT_AI_OFFICE_HOME="<DATA>" <你的agent无头命令> "{{此处填入上面的固定任务提示}}" >> "<工作目录>/ai-office-cron.log" 2>&1
```

- `<你的agent无头命令>` 按你用的 harness 填写；cron 环境变量很少，务必显式设置 `WECHAT_AI_OFFICE_HOME`、`PATH`，凭据推荐用 `$DATA/secrets.local.json`（chmod 600）。
- macOS 上 cron 可能受“完全磁盘访问”等权限影响；Linux 服务器更稳定。也可以写 systemd timer 每天 `08:00 Asia/Shanghai` 调用同一个 agent 命令。
- 如果你的调度器有可靠的隔日触发器，也可以直接隔日触发；`start` 仍会兜底判断。

### Windows 任务计划程序

新建每日 08:00（时区用本机北京时间）的基本任务，操作为启动一个 `.ps1`：

```powershell
Set-Location "C:\path\to\workdir"
$env:WECHAT_AI_OFFICE_HOME = "C:\path\to\data"
# 下面是示例占位：换成你的 harness 无头命令与上面固定任务提示
& "C:\path\to\agent-cli.exe" "读取 C:\path\to\skills\ai-office-wechat\SKILL.md 并执行今天的发刊流程，数据目录 C:\path\to\data"
```

需要勾选“无论用户是否登录都运行”（或保证用户会话已登录）、不要勾选“仅交流电时运行”（否则断电后不跑），并允许唤醒/错过后尽快运行（按需）。定时任务运行时必须能访问技能目录与数据目录。

### 云端/其他 harness

如果放到云端 agent 或自动化平台：把技能目录与数据目录放到持久磁盘（不要用临时容器磁盘，否则 `state.json`/`result.json` 丢失会破坏隔日节奏和幂等），设置好时区、出网 IP（加入公众号 IP 白名单）与凭据环境变量/本地密钥文件，然后用平台的 cron/trigger 每天 08:00（Asia/Shanghai）投递同一个任务提示。数据目录需要可写并持久。

## 4. 运行与排查

```bash
PY="<技能目录>/scripts/office.py"
python "$PY" status --data-dir "$DATA"
python "$PY" doctor --data-dir "$DATA" --online
python "$PY" start --data-dir "$DATA"        # 手动检查/领取（到期才创建）
python "$PY" validate "$ISSUE" --data-dir "$DATA"
python "$PY" publish "$ISSUE" --data-dir "$DATA"   # 先由用户在工作台确认；否则返回 approval_required
```

- 错过的到期日：下次手动/自动触发时 `start` 会以当天为发刊日创建新期；`next_due_date` 从当天重新按间隔推进。想完全按原计划补错过的期，请手动运行并遵守“一次只处理一个 active 期”。
- 查看最近一次投递：`status` 输出每期 `status`；详细看 `$DATA/issues/<date>/result.json`（不含 token）。
- 不要并发触发同一数据目录；如果一个实例仍在写稿，另一个实例会被 `active_issue_date` 拦住并提示恢复同一期，但请尽量保证同一时刻只有一个运行。
- 日志只打印 JSON，不要打印环境变量或密钥。
