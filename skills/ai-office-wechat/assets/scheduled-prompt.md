# 定时任务提示词模板

把下面整段作为定时任务的 prompt；把 `{{SKILL_DIR}}`（技能目录绝对路径）和 `{{DATA_DIR}}`（数据目录绝对路径）替换掉。不要在 prompt 里写任何密钥。

```text
执行今天的 AI 办公公众号发刊任务。
先完整阅读并遵循：{{SKILL_DIR}}/SKILL.md
数据目录是：{{DATA_DIR}}
脚本入口：python "{{SKILL_DIR}}/scripts/office.py"

严格按 SKILL.md 的「定时任务流程」：
1) 运行 start --data-dir "{{DATA_DIR}}"；若 due=false，只简短说明未到发刊日并结束。
2) 若新建或恢复了一期，撰写 article.md 与 meta.json，生成 cover.png，运行 validate 直到 ok=true，再 finalize。
3) finalize 后立即停下，进入“待审核”：不要运行 publish，也不要在对话里替用户确认。告诉用户到左侧「自动化公众号文章生成和发布」→ 查看文章 → 勾选“我已核对这篇，确认没有问题”→“确认无误并投递”。定时任务只负责写作和预览，投递必须由用户在 DSH 工作台确认触发。
4) 用一段话汇报：标题、成稿位置、到期/待审核状态、以及用户下一步要点的按钮。

硬性要求：不编造新闻、数据或实测；动态必须有真实可核验来源；标题≤32字、摘要≤120字；
保留 AI 辅助创作标识；不得写或改 approval.json，不得绕过 approval_required；凭据缺失或无发布权限时如实报告，不要反复重试或假装已发布。
不要自行改动定时设置、凭据或 config，除非用户明确要求。
```
