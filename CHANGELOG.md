# Changelog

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
