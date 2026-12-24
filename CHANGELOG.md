# Changelog

## 0.1.6 — 2026-12-24

- Turns the bottom composer into a slim, borderless input bar instead of a large card.
- Pins the composer below the scrolling area so it stays fixed at the bottom of the workbench while articles scroll above it; content no longer hides behind it.
- Removes the composer heading, explanation paragraph and hint from the visible UI; the placeholder and the single “带入对话 / Open in chat” action carry it.

## 0.1.5 — 2026-12-24

- Replaces the verbose configuration block with a top-right **配置 / Configure** button.
- Adds a credential dialog: the user enters the Official Account AppID/AppSecret, and the Host writes them directly to the local `secrets.local.json` (password input, never echoed back; blank fields keep stored values).
- Validates the AppID shape before saving and does not return either credential in the API response.
- Removes the usage/config text panels; the bottom composer already explains the chat entry.

## 0.1.4 — 2026-12-24

- Splits the review flow into two explicit buttons: **审核通过 / Approve** and **发布 / Publish**. Publish stays disabled until approval and configured credentials.
- Shows these actions both on each reviewable issue row and at the bottom of the article reader.
- Moves the Ask Agent composer to the bottom of the workbench as a sticky panel.
- Makes the new-chat prompt self-contained: it now prepends the workbench name, `ai-office-wechat` skill instruction, data directory, current article context and the approval rule.

## 0.1.3 — 2026-12-24

- Renames the workbench and its sidebar entry to **自动化公众号文章生成和发布** (English: Automated WeChat article generation & publishing).
- Keeps the npm package id and the bundled skill name unchanged for compatibility.

## 0.1.2 — 2026-12-24

- Adds a mandatory human approval gate before any WeChat delivery. `publish` refuses with `approval_required` unless an `approval.json` matches the SHA-256 of the current article, metadata, cover and preview.
- Adds “You approve before delivery” to the workbench article reader: review the preview, tick the confirmation checkbox and press “Approve and deliver”.
- Scheduled runs now stop after `finalize` at “Needs your review”; the SKILL, scheduled prompt and docs no longer tell the agent to publish automatically.
- Adds tests for the Node/Python shared hash, stale-approval invalidation and the publish gate.

## 0.1.1 — 2026-12-24

- Adds an in-workbench article reader with the validated issue preview and its images (no iframe, rendered as part of the React panel).
- Adds an “Ask the agent / assign a task” box that opens a DSH chat with the prompt prefilled as a draft via `uiWorkspace.startSession`.
- Shows the in-progress issue in the issue list when it has been written, and marks finalized issues that have a preview.
- Fixes the status endpoint's host route path (leading slash), which caused HTTP 404 in the workbench.

## 0.1.0 — 2026-12-24

- First release of the DSH AI office WeChat workbench.
- Bundles the `ai-office-wechat` agent skill (editorial workflow, Python CLI, references and assets).
- Adds a left-sidebar workbench with due date, current issue, issue history, publish/credential status and file-configuration paths.
- Reads credentials only to report configured/not configured; never returns secrets to the UI.
