# Automated WeChat article generation & publishing (DSH plugin)

An automated WeChat Official Account article generation and publishing workflow for DeepSeek Harness: a left-sidebar workbench plus the bundled `ai-office-wechat` agent skill.

Requires DSH `^0.3.0-rc.3`, Node 22.12+ and **Python 3.10+** for the actual drafting workflow. Pillow is optional (without it, uses the bundled default cover).

## What it does

- Registers the bundled `ai-office-wechat` skill automatically when enabled. The skill handles topic pickup, drafting, cover generation, validation and delivery to a WeChat draft box or publication via the official API.
- Adds an **Automated WeChat article publishing** entry in the left sidebar. The workbench shows the next due date, current issue, publish mode, whether WeChat credentials are configured, and issue/publish history.
- **Nothing is sent until you approve it**: the scheduled run drafts and finalizes an issue, then stops at “Needs your review”. Click **Approve** first, then **Publish**, on the issue row or at the bottom of the article reader. Approval is bound to the SHA-256 of the article, metadata, cover and preview; editing any of them invalidates it and requires a new approval.
- **Read finished articles in place**: click “Read article” on any issue (including the one in progress) to read its validated preview and images inside the workbench, without leaving the page.
- **Ask the agent from the bottom of the workbench**: the input is docked at the bottom. “Open in chat” opens a new conversation whose prefilled prompt already carries the `ai-office-wechat` skill, data directory and current article context, plus your request. Press Enter there to send. Nothing is sent automatically.
- Configuration is file-based: edit `config.json` and `secrets.local.json` in the data directory yourself. The workbench only reports whether secrets are configured; it never returns AppID/AppSecret contents to the browser.

## Install

1. Put this package directory on the local machine.
2. In DSH open **Plugins** → **Add plugin**, choose this directory. Once enabled, the sidebar entry and bundled skill become available.
3. Published npm versions can be installed by package name once the package is listed in a plugin-market index: `dsh-plugin-ai-office-wechat`.

## First run

1. Open **Automated WeChat article publishing** in the left sidebar and copy the data directory (default `~/wechat-ai-office`; override with `WECHAT_AI_OFFICE_HOME`).
2. In DSH chat tell the agent: “Use the ai-office-wechat skill to initialize publishing data.” Or run:

   ```bash
   python "<plugin-dir>/skills/ai-office-wechat/scripts/office.py" init --data-dir "<data-dir>" --start-date 2026-12-24 --interval-days 2
   ```

3. Click **Configure** at the top right of the workbench, enter the Official Account AppID and AppSecret, and click **Save to this machine**. The plugin writes them directly to `secrets.local.json`; no manual file edit is needed.
4. Add a DSH scheduled task (Schedules in the sidebar) or just ask: “Use the ai-office-wechat skill to write the next issue from the current topic and show me a preview first.”

## Configuration

### WeChat credentials: use the workbench Configure button

Get the **AppID / AppSecret** from the Official Account admin backend (not the login name/password) and add the machine's public outbound IP to its IP allowlist. Click **Configure**, fill in the two fields and click **Save to this machine**. The plugin writes `secrets.local.json` directly and never returns the AppSecret to the UI. Blank fields keep values already saved locally, so you can correct only the AppID without re-entering the secret. Environment variables `WECHAT_APPID` / `WECHAT_APPSECRET` also work and take precedence. Never commit or share the AppSecret.

### Other settings: `config.json`

- `config.json`: `publish_mode` (`local` | `draft` | `submit`; default `draft`), `account_name`, `author`, comment settings, `ai_disclosure`.

For personal or unverified accounts WeChat generally limits the publish API; keep `draft` (upload to draft box, confirm manually in the official-account backend). See `skills/ai-office-wechat/references/wechat-api.md`.

## Human confirmation before delivery

`office.py publish` (except `--mode local`) requires an `issues/<date>/approval.json` matching the current `article.md`, `meta.json`, `cover.png` and `preview.html`. Only the workbench **Approve** button writes this file. Without a current approval, `publish` returns `status: approval_required` (exit code 3) and makes no WeChat API call. This gate applies to both `draft` and `submit` modes. After approval, click **Publish** (or run `publish`) to deliver.

## Development

```bash
node --check lib/client.js
node --check lib/index.js
node --test
npm pack --dry-run
```

The workbench reads data through host routes: `GET /api/ai-office-wechat/status` (status and paths, never credential contents), `GET /api/ai-office-wechat/article?date=YYYY-MM-DD` (issue preview) and `GET /api/ai-office-wechat/asset?date=...&name=...` (only images from that issue's `images/` directory). POST actions are `/api/ai-office-wechat/approve`, `/api/ai-office-wechat/publish` (admin gated by a current approval hash) and `/api/ai-office-wechat/credentials` (writes the Configure dialog's AppID/AppSecret directly into local `secrets.local.json`, never echoing them). The chat entry uses DSH Client's `uiWorkspace.startSession`; the prefilled prompt carries the skill, data directory, current article and approval rule. No real credentials, articles or analytics are included. Uninstalling the plugin does not delete your data directory.

## License

MIT
