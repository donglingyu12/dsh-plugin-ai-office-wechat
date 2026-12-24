#!/usr/bin/env python3
"""ai-office-wechat: stateful publishing workflow for an AI-office WeChat account.

Run ``python office.py --help`` for commands. The CLI is intentionally made of
small JSON-returning steps so an agent (or a human) can supply the creative
work between ``start`` and ``finalize`` while the state machine guarantees the
every-other-day cadence.
"""
from __future__ import annotations

import argparse
import getpass
import hashlib
import json
import os
import re
import shutil
import sys
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from cover_maker import make_cover  # noqa: E402
from render_md import (  # noqa: E402
    count_plain_chars,
    extract_image_sources,
    preview_document,
    render_markdown,
)
from wechat_client import DEFAULT_API_BASE, WeChatClient, WeChatError  # noqa: E402

__version__ = "1.0.0"

SKILL_DIR = SCRIPT_DIR.parent
ASSETS_DIR = SKILL_DIR / "assets"
TZ = timezone(timedelta(hours=8), "Asia/Shanghai")

ALLOWED_CATEGORIES = ("shizhan", "dongtai", "gongju")
CATEGORY_NAMES = {"shizhan": "实操", "dongtai": "动态", "gongju": "工具"}
TITLE_MAX = 32
DIGEST_MAX = 120
AUTHOR_MAX = 16
WECHAT_HTML_MAX = 20000
RECOMMENDED_PLAIN_MIN = 1500
RECOMMENDED_PLAIN_MAX = 3500
MIN_PLAIN = 1000
MAX_PLAIN = 5200

DEFAULT_CONFIG: dict[str, Any] = {
    "publish_mode": "draft",
    "account_name": "AI办公效率局",
    "author": "",
    "need_open_comment": 1,
    "only_fans_can_comment": 0,
    "ai_disclosure": True,
    "ai_disclosure_text": "说明：本文含 AI 辅助生成内容，已尽力核对信息来源；工具功能、价格与活动请以官方最新说明为准。",
    "poll_attempts": 6,
    "poll_interval_seconds": 3,
}

TITLE_CLICKBAIT_RE = re.compile(r"震惊|速看|紧急通知|不转不是|疯传|全网都|彻底沸腾|看完沉默")
PLACEHOLDER_RE = re.compile(r"\bTODO\b|\bTBD\b|待补充|待完善|\[占位\]|\[在此填写\]|xxx", re.IGNORECASE)
DATE_DIR_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class OfficeError(Exception):
    """Expected, user-actionable workflow error."""


# --------------------------------------------------------------------- utils
def emit(obj: Any) -> None:
    print(json.dumps(obj, ensure_ascii=False, indent=2))


def now_iso() -> str:
    return datetime.now(TZ).replace(microsecond=0).isoformat()


def data_dir_default() -> str:
    return os.environ.get("WECHAT_AI_OFFICE_HOME") or str(Path.home() / "wechat-ai-office")


def read_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as exc:
        raise OfficeError(f"{path} 不是合法 JSON：{exc}") from None


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def apply_date_override(args: argparse.Namespace) -> str:
    value = getattr(args, "date", None)
    if value:
        try:
            return date.fromisoformat(value).isoformat()
        except ValueError:
            raise OfficeError(f"--date 需要 YYYY-MM-DD 格式，收到：{value}") from None
    return datetime.now(TZ).date().isoformat()


def normalize_date(value: str, field: str = "date") -> str:
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        raise OfficeError(f"{field} 需要 YYYY-MM-DD 格式，收到：{value}") from None


# ---------------------------------------------------------------------- state
def load_state(data_dir: Path) -> dict:
    state_path = data_dir / "state.json"
    if not state_path.exists():
        raise OfficeError(
            f"数据目录尚未初始化：{data_dir}。先运行：office.py init --data-dir \"{data_dir}\""
        )
    state = read_json(state_path, {})
    if not isinstance(state, dict) or "next_due_date" not in state:
        raise OfficeError(f"state.json 结构异常：{state_path}")
    state.setdefault("issues", {})
    state.setdefault("topic_cursor", 0)
    state.setdefault("active_issue_date", None)
    state.setdefault("active_topic_index", None)
    state.setdefault("last_issue_date", None)
    return state


def save_state(data_dir: Path, state: dict) -> None:
    write_json(data_dir / "state.json", state)


def load_config(data_dir: Path) -> dict:
    cfg = dict(DEFAULT_CONFIG)
    path = data_dir / "config.json"
    if path.exists():
        raw = read_json(path, {})
        if not isinstance(raw, dict):
            raise OfficeError("config.json 必须是 JSON 对象")
        cfg.update(raw)
    if cfg.get("publish_mode") not in ("local", "draft", "submit"):
        raise OfficeError("config.publish_mode 只能是 local / draft / submit")
    return cfg


def load_topics(data_dir: Path) -> list[dict]:
    for candidate in (data_dir / "topics.json", ASSETS_DIR / "topic-bank.json"):
        if candidate.exists():
            data = read_json(candidate, [])
            if isinstance(data, list) and data:
                return data
    raise OfficeError("找不到选题库（data/topics.json 或 assets/topic-bank.json）")


def load_meta(issue_dir: Path) -> dict:
    raw = read_json(issue_dir / "meta.json", {})
    return raw if isinstance(raw, dict) else {}


def _read_article(issue_dir: Path) -> str:
    path = issue_dir / "article.md"
    return path.read_text(encoding="utf-8-sig") if path.exists() else ""


# ------------------------------------------------------------------ HTML
def build_content_html(
    article_md: str,
    meta: dict,
    config: dict,
    image_map: dict | None = None,
) -> str:
    """Compose the final WeChat draft content: disclosure + body + disclaimer."""
    body = render_markdown(article_md, image_map=image_map)
    disclosure = str(config.get("ai_disclosure_text") or DEFAULT_CONFIG["ai_disclosure_text"])
    top = (
        '<p style="margin:0 0 18px;"><span style="display:inline-block;padding:2px 9px;'
        'border-radius:4px;background:#eff6ff;color:#2563eb;font-size:12px;'
        'letter-spacing:0.5px;">AI 辅助创作</span></p>'
    )
    footer = (
        '<hr style="margin:26px 0 14px;border:none;border-top:1px solid #e5e7eb;">'
        '<p style="margin:0;font-size:12px;line-height:1.7;color:#8b95a1;letter-spacing:0.2px;">'
        f"{_escape_inline(disclosure)}</p>"
    )
    return (
        '<section style="font-family:-apple-system,BlinkMacSystemFont,\'PingFang SC\','
        "'Microsoft YaHei',sans-serif;font-size:16px;line-height:1.85;color:#1f2937;"
        'letter-spacing:0.3px;word-break:break-word;">'
        + top
        + "\n"
        + body
        + "\n"
        + footer
        + "</section>"
    )


def _escape_inline(text: str) -> str:
    return (
        text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
    )


# ---------------------------------------------------------------- validation
def validate_issue(
    issue_dir: Path,
    data_dir: Path,
    state: dict | None = None,
    topics: list[dict] | None = None,
    write_preview: bool = True,
) -> tuple[list[str], list[str], dict]:
    """Validate an issue folder; returns (errors, warnings, info)."""
    issue_dir = Path(issue_dir)
    errors: list[str] = []
    warnings: list[str] = []
    info: dict[str, Any] = {}
    if not issue_dir.is_dir():
        return [f"期目录不存在：{issue_dir}"], [], info

    meta = load_meta(issue_dir)
    if not (issue_dir / "meta.json").exists():
        errors.append("缺少 meta.json")
    elif not meta:
        errors.append("meta.json 为空或不是 JSON 对象")

    title = meta.get("title")
    if not isinstance(title, str) or not title.strip():
        errors.append("meta.title 不能为空")
        title = ""
    else:
        title = title.strip()
        if "\n" in title or "\r" in title:
            errors.append("meta.title 不能换行")
        if len(title) > TITLE_MAX:
            errors.append(f"标题 {len(title)} 字，超过微信上限 {TITLE_MAX} 字：{title}")
        if TITLE_CLICKBAIT_RE.search(title):
            warnings.append("标题含标题党/夸张词，建议改成具体收益或场景")

    digest = meta.get("digest")
    if not isinstance(digest, str) or not digest.strip():
        errors.append("meta.digest 不能为空")
        digest = ""
    else:
        digest = digest.strip()
        if len(digest) > DIGEST_MAX:
            errors.append(f"摘要 {len(digest)} 字，超过微信上限 {DIGEST_MAX} 字")

    author = meta.get("author", "")
    if author is None:
        author = ""
    if not isinstance(author, str):
        errors.append("meta.author 必须是字符串")
        author = ""
    else:
        author = author.strip()
        if len(author) > AUTHOR_MAX:
            errors.append(f"作者名 {len(author)} 字，超过微信上限 {AUTHOR_MAX} 字")

    category = meta.get("category")
    if category not in ALLOWED_CATEGORIES:
        errors.append("meta.category 必须是 shizhan / dongtai / gongju")
        category = ""

    topic_id = meta.get("topic_id")
    topic_map = {str(t.get("id")): t for t in (topics or []) if isinstance(t, dict)}
    if not isinstance(topic_id, str) or not topic_id.strip():
        errors.append("meta.topic_id 不能为空（必须是选题库中的 id）")
        topic_id = ""
    else:
        topic_id = topic_id.strip()
        if topic_map and topic_id not in topic_map:
            errors.append(f"meta.topic_id={topic_id} 不在选题库中")
        elif topic_id in topic_map and category and topic_map[topic_id].get("category") != category:
            errors.append(
                f"meta.category={category} 与选题 {topic_id} 的类别 "
                f"{topic_map[topic_id].get('category')} 不一致"
            )

    ai_disclosure = meta.get("ai_disclosure")
    if ai_disclosure is not True:
        errors.append("meta.ai_disclosure 必须为 true（保留 AI 生成内容标识）")

    cover_title = meta.get("cover_title", "")
    if cover_title is not None and not isinstance(cover_title, str):
        errors.append("meta.cover_title 必须是字符串（可省略）")
    elif isinstance(cover_title, str) and len(cover_title.strip()) > 20:
        warnings.append("cover_title 超过 20 字，封面上可能显示不全")

    content_source_url = meta.get("content_source_url", "")
    if content_source_url:
        if not isinstance(content_source_url, str) or not re.match(r"^https?://", content_source_url):
            errors.append("meta.content_source_url 必须是 http(s) 链接或留空")
        elif len(content_source_url) > 1024:
            errors.append("meta.content_source_url 超过 1024 字符")

    sources = meta.get("sources", [])
    valid_sources = 0
    if not isinstance(sources, list):
        errors.append("meta.sources 必须是数组")
        sources = []
    for idx, source in enumerate(sources, 1):
        if not isinstance(source, dict):
            errors.append(f"meta.sources[{idx}] 必须是对象")
            continue
        st = source.get("title")
        su = source.get("url")
        if not isinstance(st, str) or not st.strip():
            errors.append(f"meta.sources[{idx}].title 不能为空")
        if not isinstance(su, str) or not re.match(r"^https?://", su):
            errors.append(f"meta.sources[{idx}].url 必须是 http(s) 链接")
        if isinstance(st, str) and st.strip() and isinstance(su, str) and re.match(r"^https?://", su):
            valid_sources += 1
    if category == "dongtai" and valid_sources < 1:
        errors.append("动态类文章必须提供至少 1 条可核验来源（meta.sources，优先官方公告/文档）")

    # ---- article ---------------------------------------------------------
    article_path = issue_dir / "article.md"
    article = ""
    content_html = ""
    if not article_path.exists():
        errors.append("缺少 article.md")
    else:
        article = _read_article(issue_dir)
        if not article.strip():
            errors.append("article.md 为空")
        plain_chars = count_plain_chars(article)
        info["plain_chars"] = plain_chars
        if article.strip():
            if plain_chars < MIN_PLAIN:
                errors.append(f"正文偏短：{plain_chars} 字（去空白），至少 {MIN_PLAIN} 字；目标 1500–3000 字")
            elif plain_chars > MAX_PLAIN:
                errors.append(f"正文过长：{plain_chars} 字（去空白），请压缩到 {MAX_PLAIN} 字以内")
            elif not (RECOMMENDED_PLAIN_MIN <= plain_chars <= RECOMMENDED_PLAIN_MAX):
                warnings.append(
                    f"正文 {plain_chars} 字，不在推荐的 {RECOMMENDED_PLAIN_MIN}–{RECOMMENDED_PLAIN_MAX} 字区间"
                )
            headings = re.findall(r"(?m)^#{1,3}\s+\S", article)
            info["headings"] = len(headings)
            if len(headings) < 2:
                errors.append("正文至少需要 2 个 Markdown 小标题（建议用 ##），方便手机阅读")
            match = PLACEHOLDER_RE.search(article)
            if match:
                errors.append(f"正文含有未完成的占位标记：{match.group(0)}")

            image_sources = extract_image_sources(article)
            info["image_count"] = len(image_sources)
            for src in image_sources:
                if src.startswith(("http://", "https://", "//", "data:")):
                    errors.append(
                        f"正文图片必须是期目录内的本地文件（微信只接受经上传接口得到的 URL）：{src}"
                    )
                    continue
                path = (issue_dir / src).resolve()
                try:
                    path.relative_to(issue_dir.resolve())
                except ValueError:
                    errors.append(f"正文图片路径越界：{src}")
                    continue
                if not path.is_file():
                    errors.append(f"正文图片不存在：{src}")
                elif path.suffix.lower() not in (".png", ".jpg", ".jpeg"):
                    errors.append(f"正文图片只支持 png/jpg：{src}")
                elif path.stat().st_size >= 1024 * 1024:
                    errors.append(f"正文图片必须小于 1MB（uploadimg 限制）：{src}")

            try:
                content_html = build_content_html(article, meta, load_config(data_dir))
                info["html_chars"] = len(content_html)
                if len(content_html) >= WECHAT_HTML_MAX:
                    errors.append(
                        f"渲染后的微信正文 HTML 为 {len(content_html)} 字符，必须少于 {WECHAT_HTML_MAX}；"
                        "请精简内容或减少重复格式"
                    )
            except Exception as exc:  # noqa: BLE001
                errors.append(f"渲染正文失败：{exc}")

    # ---- cover -----------------------------------------------------------
    cover = issue_dir / "cover.png"
    if not cover.exists():
        errors.append("缺少 cover.png：先运行 office.py cover <期目录>")
    else:
        try:
            if cover.read_bytes()[:8] != b"\x89PNG\r\n\x1a\n":
                errors.append("cover.png 不是有效的 PNG 文件")
        except OSError as exc:
            errors.append(f"无法读取 cover.png：{exc}")

    issue_date = issue_dir.name
    if not DATE_DIR_RE.match(issue_date):
        warnings.append("期目录名建议使用 YYYY-MM-DD（state 使用目录名作为发刊日期）")
    if state:
        for other_date, record in state.get("issues", {}).items():
            if other_date != issue_date and record.get("title") == title and title:
                errors.append(f"标题与已发期 {other_date} 重复：{title}")

    info.update(
        {
            "title": title,
            "digest": digest,
            "author": author,
            "category": category,
            "topic_id": topic_id,
            "issue_date": issue_date,
            "sources": valid_sources,
        }
    )

    if write_preview and article.strip():
        try:
            (issue_dir / "preview.html").write_text(
                preview_document(title or "预览", content_html), encoding="utf-8"
            )
        except OSError as exc:
            warnings.append(f"写入 preview.html 失败：{exc}")

    return errors, warnings, info


# -------------------------------------------------------------------- init
def cmd_init(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    state_path = data_dir / "state.json"
    if state_path.exists():
        state = load_state(data_dir)
        emit(
            {
                "ok": True,
                "already_initialized": True,
                "data_dir": str(data_dir.resolve()),
                "next_due_date": state.get("next_due_date"),
                "interval_days": state.get("interval_days"),
            }
        )
        return 0
    start_date = normalize_date(args.start_date) if args.start_date else datetime.now(TZ).date().isoformat()
    if args.interval_days < 1:
        raise OfficeError("--interval-days 必须 >= 1")
    data_dir.mkdir(parents=True, exist_ok=True)
    (data_dir / "issues").mkdir(exist_ok=True)
    if not (data_dir / "config.json").exists():
        write_json(data_dir / "config.json", DEFAULT_CONFIG)
    if not (data_dir / "topics.json").exists():
        shutil.copyfile(ASSETS_DIR / "topic-bank.json", data_dir / "topics.json")
    state = {
        "version": 1,
        "interval_days": args.interval_days,
        "next_due_date": start_date,
        "topic_cursor": 0,
        "active_issue_date": None,
        "active_topic_index": None,
        "last_issue_date": None,
        "issues": {},
    }
    save_state(data_dir, state)
    cfg = load_config(data_dir)
    topics = load_topics(data_dir)
    emit(
        {
            "ok": True,
            "created": True,
            "data_dir": str(data_dir.resolve()),
            "next_due_date": start_date,
            "interval_days": args.interval_days,
            "topics": len(topics),
            "publish_mode": cfg.get("publish_mode"),
            "account_name": cfg.get("account_name"),
        }
    )
    return 0


# ------------------------------------------------------------------- start
def _issue_payload(state: dict, data_dir: Path, issue_dir: Path, date_str: str, topic: dict) -> dict:
    cfg = load_config(data_dir)
    return {
        "due": True,
        "date": date_str,
        "issue_dir": str(issue_dir.resolve()),
        "topic": topic,
        "interval_days": state.get("interval_days"),
        "next_due_date": state.get("next_due_date"),
        "publish_mode": cfg.get("publish_mode"),
        "account_name": cfg.get("account_name"),
        "has_article": (issue_dir / "article.md").exists(),
    }


def cmd_start(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    state = load_state(data_dir)
    today = apply_date_override(args)
    topics = load_topics(data_dir)
    issues_dir = data_dir / "issues"
    issues_dir.mkdir(exist_ok=True)

    active = state.get("active_issue_date")
    if active:
        active_dir = issues_dir / str(active)
        if active_dir.exists():
            topic = read_json(active_dir / "topic.json", None)
            if not isinstance(topic, dict):
                idx = state.get("active_topic_index")
                if idx is None:
                    idx = state.get("topic_cursor", 0)
                topic = topics[int(idx) % len(topics)]
            payload = _issue_payload(state, data_dir, active_dir, str(active), topic)
            payload["resumed"] = True
            payload["message"] = "有一期尚未 finalize 的活动期，先处理完这一期。"
            emit(payload)
            return 0
        state["active_issue_date"] = None
        state["active_topic_index"] = None
        save_state(data_dir, state)

    if today < str(state["next_due_date"]):
        emit(
            {
                "due": False,
                "today": today,
                "next_due_date": state["next_due_date"],
                "message": "未到发刊日，本次无需操作。",
            }
        )
        return 0

    idx = int(state.get("topic_cursor", 0)) % len(topics)
    if getattr(args, "no_news", False):
        for offset in range(len(topics)):
            candidate = (idx + offset) % len(topics)
            t = topics[candidate]
            if t.get("category") != "dongtai" and not t.get("needs_news"):
                idx = candidate
                break
    topic = topics[idx]
    issue_dir = issues_dir / today
    issue_dir.mkdir(parents=True, exist_ok=True)
    topic_file = issue_dir / "topic.json"
    if topic_file.exists():
        topic = read_json(topic_file, topic)
    else:
        write_json(topic_file, topic)
    state["active_issue_date"] = today
    state["active_topic_index"] = idx
    save_state(data_dir, state)
    payload = _issue_payload(state, data_dir, issue_dir, today, topic)
    payload["resumed"] = False
    payload["message"] = "新的一期已创建。请撰写 article.md / meta.json，生成封面并通过 validate 后 finalize。"
    emit(payload)
    return 0


# ------------------------------------------------------------------- cover
def cmd_cover(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    state = load_state(data_dir)
    cfg = load_config(data_dir)
    issue_dir = Path(args.issue)
    meta = load_meta(issue_dir)
    title = str(meta.get("cover_title") or meta.get("title") or "").strip()
    if not title:
        raise OfficeError("meta.title（或 cover_title）为空，无法生成封面")
    category = str(meta.get("category") or "shizhan")
    issue_date = issue_dir.name
    finalized = issue_date in state.get("issues", {})
    issue_no = len(state.get("issues", {})) if finalized else len(state.get("issues", {})) + 1
    label = f"第{issue_no:02d}期 · {issue_date}"
    out_path = Path(args.out) if getattr(args, "out", None) else issue_dir / "cover.png"
    result = make_cover(
        out_path,
        title=title,
        category=category,
        account=str(cfg.get("account_name") or ""),
        issue_label=label,
    )
    result["path"] = str(Path(result["path"]).resolve())
    result["ok"] = True
    result["issue_label"] = label
    emit(result)
    return 0


# ----------------------------------------------------------------- validate
def cmd_validate(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    state = load_state(data_dir)
    topics = load_topics(data_dir)
    errors, warnings, info = validate_issue(Path(args.issue), data_dir, state, topics)
    emit(
        {
            "ok": not errors,
            "errors": errors,
            "warnings": warnings,
            "info": info,
            "preview": str((Path(args.issue) / "preview.html").resolve()),
        }
    )
    return 0 if not errors else 1


# ----------------------------------------------------------------- finalize
def cmd_finalize(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    state = load_state(data_dir)
    topics = load_topics(data_dir)
    issue_dir = Path(args.issue)
    issue_date = issue_dir.name

    if issue_date in state.get("issues", {}) and state.get("active_issue_date") != issue_date:
        rec = state["issues"][issue_date]
        emit(
            {
                "ok": True,
                "already_finalized": True,
                "date": issue_date,
                "title": rec.get("title"),
                "next_due_date": state.get("next_due_date"),
            }
        )
        return 0
    if state.get("active_issue_date") != issue_date:
        raise OfficeError(
            f"{issue_date} 不是当前活动期（active_issue_date={state.get('active_issue_date')}）。"
            "请先运行 start，并只对返回的 issue_dir 操作。"
        )

    errors, warnings, info = validate_issue(issue_dir, data_dir, state, topics)
    if errors:
        emit({"ok": False, "errors": errors, "warnings": warnings, "info": info})
        return 1
    meta = load_meta(issue_dir)
    topics_by_id = {str(t.get("id")): i for i, t in enumerate(topics)}
    idx = topics_by_id.get(str(meta.get("topic_id")), state.get("active_topic_index") or 0)
    state.setdefault("issues", {})[issue_date] = {
        "date": issue_date,
        "title": info["title"],
        "category": info["category"],
        "topic_id": info["topic_id"],
        "status": "local_ready",
        "finalized_at": now_iso(),
        "draft_media_id": None,
        "publish_id": None,
        "publish_status": None,
        "article_url": None,
    }
    interval = int(state.get("interval_days") or 2)
    state["last_issue_date"] = issue_date
    state["next_due_date"] = (date.fromisoformat(issue_date) + timedelta(days=interval)).isoformat()
    state["topic_cursor"] = (int(idx) + 1) % len(topics)
    state["active_issue_date"] = None
    state["active_topic_index"] = None
    save_state(data_dir, state)
    emit(
        {
            "ok": True,
            "finalized": True,
            "date": issue_date,
            "title": info["title"],
            "category": info["category"],
            "plain_chars": info.get("plain_chars"),
            "html_chars": info.get("html_chars"),
            "next_due_date": state["next_due_date"],
            "warnings": warnings,
            "next_step": "运行 publish <期目录> 按 config.publish_mode 投递。",
        }
    )
    return 0


# ------------------------------------------------------------------ publish
def resolve_credentials(data_dir: Path) -> tuple[str, str, str | None]:
    appid = os.environ.get("WECHAT_APPID", "").strip()
    secret = os.environ.get("WECHAT_APPSECRET", "").strip()
    source = "env" if appid and secret else None
    if not (appid and secret):
        secret_file = data_dir / "secrets.local.json"
        if secret_file.exists():
            data = read_json(secret_file, {}) or {}
            if not appid and isinstance(data.get("appid"), str):
                appid = data["appid"].strip()
            if not secret and isinstance(data.get("secret"), str):
                secret = data["secret"].strip()
            if appid and secret:
                source = "file"
    return appid, secret, source


APPROVAL_FILES = ("article.md", "meta.json", "cover.png", "preview.html")


def issue_content_hash(issue_dir: Path) -> str | None:
    """Hash exactly what the user reviewed; the Host uses the same order/bytes."""
    digest = hashlib.sha256()
    for name in APPROVAL_FILES:
        try:
            data = (issue_dir / name).read_bytes()
        except OSError:
            return None
        digest.update(name.encode("utf-8"))
        digest.update(b"\0")
        digest.update(data)
        digest.update(b"\0")
    return digest.hexdigest()


def review_approval(issue_dir: Path) -> dict[str, Any]:
    """Return the current approval state; any reviewed-file change invalidates it."""
    current = issue_content_hash(issue_dir)
    approval_path = issue_dir / "approval.json"
    if not approval_path.is_file():
        return {"approved": False, "stale": False, "approved_at": None, "content_hash": current}
    data = read_json(approval_path, {}) or {}
    stored = data.get("content_hash") if isinstance(data, dict) else None
    approved = bool(current and isinstance(stored, str) and stored == current)
    return {
        "approved": approved,
        "stale": bool(stored and not approved),
        "approved_at": data.get("approved_at") if isinstance(data, dict) else None,
        "content_hash": current,
    }


def _save_publish_result(issue_dir: Path, data_dir: Path, state: dict, result: dict) -> None:
    result["updated_at"] = now_iso()
    write_json(issue_dir / "result.json", result)
    record = state.get("issues", {}).get(issue_dir.name)
    if isinstance(record, dict):
        for key in (
            "status",
            "draft_media_id",
            "publish_id",
            "publish_status",
            "article_url",
            "article_id",
            "cover_media_id",
        ):
            if key in result and result[key] is not None:
                record[key] = result[key]
        record["updated_at"] = result["updated_at"]
        save_state(data_dir, state)


def _build_draft_article(
    meta: dict, config: dict, content_html: str, result: dict
) -> dict:
    article: dict[str, Any] = {
        "article_type": "news",
        "title": str(meta.get("title") or "").strip(),
        "author": str(meta.get("author") or config.get("author") or "").strip(),
        "digest": str(meta.get("digest") or "").strip(),
        "content": content_html,
        "thumb_media_id": result["cover_media_id"],
        "need_open_comment": int(config.get("need_open_comment", 1)),
        "only_fans_can_comment": int(config.get("only_fans_can_comment", 0)),
    }
    source_url = str(meta.get("content_source_url") or "").strip()
    if source_url:
        article["content_source_url"] = source_url
    return article


def _publish_status_int(value: Any) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return -1


def _apply_publish_response(result: dict, response: dict) -> None:
    status = _publish_status_int(response.get("publish_status"))
    result["publish_status"] = status
    if response.get("article_id"):
        result["article_id"] = response["article_id"]
    detail = response.get("article_detail")
    if isinstance(detail, dict):
        items = detail.get("item")
        if isinstance(items, list) and items and isinstance(items[0], dict):
            if items[0].get("article_url"):
                result["article_url"] = items[0]["article_url"]
    if response.get("fail_idx"):
        result["fail_idx"] = response["fail_idx"]
    if status == 0:
        result["status"] = "published"
        result["published_at"] = now_iso()
    elif status == 1:
        result["status"] = "publishing"
    else:
        result["status"] = "publish_failed"


_PUBLISH_STATUS_LABELS = {
    0: "发布成功",
    1: "发布中",
    2: "原创校验失败",
    3: "常规失败",
    4: "平台审核不通过",
    5: "成功后文章被用户删除",
    6: "成功后文章被系统封禁",
}


def _publish_summary(issue_dir: Path, result: dict, mode: str) -> dict:
    status = result.get("status") or "unknown"
    ok = status in ("draft_uploaded", "publishing", "published")
    messages = {
        "local_only": "本地模式：成稿、封面、预览已就绪，未调用微信接口。",
        "draft_uploaded": "已上传到公众号草稿箱（尚未发布）。请到公众号后台或公众号助手确认后发布。",
        "publishing": "发布任务已提交，微信仍在处理中。稍后再次运行 publish 可查询结果；不会重复提交。",
        "published": "微信确认发布成功。",
        "publish_failed": "微信返回发布失败，请查看 publish_status 与 fail_idx，并到公众号后台确认。",
    }
    out = {
        "ok": ok,
        "mode": mode,
        "status": status,
        "draft_media_id": result.get("draft_media_id"),
        "publish_id": result.get("publish_id"),
        "publish_status": result.get("publish_status"),
        "publish_status_label": _PUBLISH_STATUS_LABELS.get(
            _publish_status_int(result.get("publish_status")), ""
        )
        if result.get("publish_status") is not None
        else None,
        "article_url": result.get("article_url"),
        "result_file": str((issue_dir / "result.json").resolve()),
        "message": messages.get(status, ""),
    }
    if result.get("last_error"):
        out["last_error"] = result["last_error"]
    return out


def cmd_publish(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    state = load_state(data_dir)
    config = load_config(data_dir)
    issue_dir = Path(args.issue)
    issue_date = issue_dir.name
    if issue_date not in state.get("issues", {}):
        raise OfficeError(
            f"{issue_date} 尚未 finalize（或期目录名不是发刊日期），请先运行 finalize <期目录>。"
        )
    mode = args.mode or config.get("publish_mode") or "draft"
    if mode not in ("local", "draft", "submit"):
        raise OfficeError("--mode 只能是 local / draft / submit")

    errors, warnings, info = validate_issue(
        issue_dir, data_dir, state, load_topics(data_dir)
    )
    if errors:
        emit({"ok": False, "stage": "validate", "errors": errors, "warnings": warnings})
        return 1
    meta = load_meta(issue_dir)
    result = read_json(issue_dir / "result.json", {})
    if not isinstance(result, dict):
        result = {}

    if mode == "local":
        emit(
            {
                "ok": True,
                "mode": "local",
                "status": result.get("status", "local_only"),
                "issue_dir": str(issue_dir.resolve()),
                "message": "本地模式：成稿、封面、预览已就绪，未调用微信接口。",
            }
        )
        return 0

    approval = review_approval(issue_dir)
    if not approval["approved"]:
        message = (
            "文章在上次确认后又有改动，原确认已失效。请在左侧 AI 办公公众号 → 查看文章，重新核对并确认后投递。"
            if approval["stale"]
            else "发布前必须由你本人确认：请在左侧 AI 办公公众号 → 查看文章，勾选“我已核对这篇，确认没有问题”，再点“确认无误并投递”。确认前不会调用微信接口。"
        )
        emit(
            {
                "ok": False,
                "mode": mode,
                "stage": "approval",
                "status": "approval_required",
                "approval_stale": approval["stale"],
                "message": message,
            }
        )
        return 3

    appid, secret, credential_source = resolve_credentials(data_dir)
    if not (appid and secret):
        emit(
            {
                "ok": False,
                "mode": mode,
                "status": "credentials_missing",
                "message": (
                    "未配置微信凭据：成稿已保存在本地，但没有上传到公众号。"
                    "请设置环境变量 WECHAT_APPID / WECHAT_APPSECRET，或运行 "
                    "office.py set-credentials 写入 data/secrets.local.json（不要把密钥发到聊天里）。"
                ),
            }
        )
        return 2

    client = WeChatClient(
        appid,
        secret,
        api_base=os.environ.get("WECHAT_API_BASE", DEFAULT_API_BASE).strip() or DEFAULT_API_BASE,
    )
    stage = "token"
    try:
        token = client.get_access_token()
        article_text = _read_article(issue_dir)

        if not result.get("publish_id"):
            if not result.get("cover_media_id"):
                stage = "cover_upload"
                cover_resp = client.upload_cover(issue_dir / "cover.png")
                result["cover_media_id"] = cover_resp["media_id"]
                if cover_resp.get("url"):
                    result["cover_url"] = cover_resp["url"]
                _save_publish_result(issue_dir, data_dir, state, result)

            stage = "image_upload"
            image_map = result.setdefault("image_map", {})
            if not isinstance(image_map, dict):
                image_map = {}
                result["image_map"] = image_map
            for src in extract_image_sources(article_text):
                if src not in image_map:
                    uploaded = client.upload_article_image(issue_dir / src)
                    image_map[src] = uploaded["url"]
                    _save_publish_result(issue_dir, data_dir, state, result)

            if not result.get("draft_media_id"):
                stage = "draft_add"
                content_html = build_content_html(article_text, meta, config, image_map=image_map)
                draft_article = _build_draft_article(meta, config, content_html, result)
                draft_resp = client.add_draft(draft_article)
                result["draft_media_id"] = draft_resp["media_id"]
                result["status"] = "draft_uploaded"
                result["draft_created_at"] = now_iso()
                result["mode"] = mode
                result.pop("last_error", None)
                _save_publish_result(issue_dir, data_dir, state, result)

        if mode == "draft":
            if result.get("status") not in ("publishing", "published", "publish_failed"):
                result["status"] = "draft_uploaded"
            _save_publish_result(issue_dir, data_dir, state, result)
            emit(_publish_summary(issue_dir, result, mode))
            return 0

        # ---- submit (only certified accounts have this API permission) ----
        stage = "submit"
        if not result.get("publish_id"):
            submit_resp = client.submit_publish(str(result["draft_media_id"]))
            result["publish_id"] = str(submit_resp["publish_id"])
            result["status"] = "publishing"
            result["mode"] = mode
            result["submitted_at"] = now_iso()
            result.pop("last_error", None)
            _save_publish_result(issue_dir, data_dir, state, result)

        stage = "status_poll"
        attempts = max(1, int(config.get("poll_attempts", 6)))
        interval = max(0.0, float(config.get("poll_interval_seconds", 3)))
        for attempt in range(attempts):
            status_resp = client.get_publish_status(result["publish_id"])
            _apply_publish_response(result, status_resp)
            _save_publish_result(issue_dir, data_dir, state, result)
            status_value = _publish_status_int(result.get("publish_status"))
            if status_value == 1 and attempt < attempts - 1:
                time.sleep(interval)
                continue
            break
        emit(_publish_summary(issue_dir, result, mode))
        return 0 if result.get("status") in ("published", "publishing") else 1

    except WeChatError as exc:
        blocked = exc.errcode == 48001 and stage == "submit"
        result["last_error"] = {
            "errcode": exc.errcode,
            "message": exc.errmsg or str(exc),
            "stage": stage,
            "at": now_iso(),
        }
        if blocked:
            result["submit_blocked"] = True
            if result.get("draft_media_id"):
                result["status"] = "draft_uploaded"
        _save_publish_result(issue_dir, data_dir, state, result)
        out: dict[str, Any] = {
            "ok": False,
            "mode": mode,
            "status": result.get("status"),
            "stage": stage,
            "errcode": exc.errcode,
            "error": exc.errmsg or str(exc),
            "last_error": result["last_error"],
        }
        if blocked:
            out["message"] = (
                "当前账号没有发布接口权限（errcode 48001，常见于个人主体/未认证账号）。"
                "草稿已经进入公众号草稿箱，请到公众号后台或公众号助手手动发布；"
                "为避免以后每期都无效尝试 submit，请把 data/config.json 的 publish_mode 改为 draft。"
            )
            out["hint_action"] = "manual_publish_from_draft_box_or_switch_mode_to_draft"
        elif exc.errcode in (40001, 40014, 42001):
            out["message"] = "access_token 无效或已过期；检查凭据与 IP 白名单后重跑 publish。"
        elif exc.errcode == 40164:
            ip_match = re.search(r"invalid ip\s+([0-9A-Fa-f:.]+)", exc.errmsg or "")
            ip_hint = f"（微信看到的出口 IP：{ip_match.group(1)}）" if ip_match else ""
            out["message"] = (
                f"调用 IP 不在公众号 API IP 白名单{ip_hint}。"
                "到微信开发者平台 → 我的业务 → 公众号/服务号 → 基础信息 → 开发密钥 → API IP 白名单，"
                "添加此 IP 后重试。"
            )
        elif exc.errcode in (40013, 40125):
            out["message"] = "AppID 或 AppSecret 不正确；请在工作台右上角「配置」中核对公众号 AppID / AppSecret 后重试。"
        else:
            out["message"] = "微信接口调用失败，已保存阶段与错误信息；排查后可重跑 publish（脚本会复用已上传的素材和草稿，不会重复发布）。"
        emit(out)
        return 2 if blocked else 1


# ------------------------------------------------------------- status/doctor
def cmd_status(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    state = load_state(data_dir)
    cfg = load_config(data_dir)
    issues = []
    for issue_date in sorted(state.get("issues", {})):
        rec = state["issues"][issue_date]
        approval = review_approval(data_dir / "issues" / issue_date)
        issues.append(
            {
                "date": issue_date,
                "title": rec.get("title"),
                "category": rec.get("category"),
                "status": rec.get("status"),
                "draft_media_id": rec.get("draft_media_id"),
                "publish_id": rec.get("publish_id"),
                "publish_status": rec.get("publish_status"),
                "article_url": rec.get("article_url"),
                "approved": approval["approved"],
                "approval_stale": approval["stale"],
                "approved_at": approval["approved_at"],
            }
        )
    emit(
        {
            "ok": True,
            "data_dir": str(data_dir.resolve()),
            "account_name": cfg.get("account_name"),
            "publish_mode": cfg.get("publish_mode"),
            "interval_days": state.get("interval_days"),
            "next_due_date": state.get("next_due_date"),
            "last_issue_date": state.get("last_issue_date"),
            "active_issue_date": state.get("active_issue_date"),
            "topic_cursor": state.get("topic_cursor"),
            "issue_count": len(issues),
            "issues": issues,
        }
    )
    return 0


def cmd_doctor(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    problems: list[str] = []
    notes: list[str] = []
    info: dict[str, Any] = {
        "version": __version__,
        "python": sys.version.split()[0],
        "data_dir": str(data_dir.resolve()),
        "pillow_available": False,
    }
    try:
        import PIL  # type: ignore

        info["pillow_available"] = True
        info["pillow_version"] = getattr(PIL, "__version__", "")
    except Exception:
        notes.append("未安装 Pillow：封面仍可用内置默认图生成（安装 pillow 可获得每期定制封面）")

    try:
        state = load_state(data_dir)
        cfg = load_config(data_dir)
        topics = load_topics(data_dir)
        info.update(
            {
                "state_ok": True,
                "next_due_date": state.get("next_due_date"),
                "interval_days": state.get("interval_days"),
                "topics": len(topics),
                "publish_mode": cfg.get("publish_mode"),
            }
        )
    except OfficeError as exc:
        problems.append(str(exc))
        info["state_ok"] = False

    appid, secret, source = resolve_credentials(data_dir)
    info["credentials"] = {
        "configured": bool(appid and secret),
        "source": source,
        "appid_prefix": (appid[:6] + "…") if appid else "",
        "secret_present": bool(secret),
    }
    if not (appid and secret):
        problems.append("未配置 WECHAT_APPID / WECHAT_APPSECRET（或 data/secrets.local.json）")
    elif getattr(args, "online", False):
        try:
            client = WeChatClient(
                appid,
                secret,
                api_base=os.environ.get("WECHAT_API_BASE", DEFAULT_API_BASE).strip() or DEFAULT_API_BASE,
            )
            token = client.get_access_token()
            info["online"] = {"token_ok": bool(token), "message": "已成功获取 access_token"}
        except WeChatError as exc:
            info["online"] = {"token_ok": False, "errcode": exc.errcode, "error": exc.errmsg or str(exc)}
            hint = ""
            ip_match = re.search(r"invalid ip\s+([0-9A-Fa-f:.]+)", exc.errmsg or "")
            if ip_match:
                hint = f"（微信看到的出口 IP：{ip_match.group(1)}）"
            problems.append("在线获取 access_token 失败：检查 AppID/AppSecret、IP 白名单与网络" + hint)

    emit({"ok": not problems, "info": info, "warnings_or_problems": problems, "notes": notes})
    return 0 if not problems else 1


def cmd_set_credentials(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir).expanduser()
    if not (data_dir / "state.json").exists():
        raise OfficeError("先运行 init 初始化数据目录，再保存凭据")
    appid = (args.appid or "").strip()
    if not appid:
        if sys.stdin.isatty():
            appid = input("AppID: ").strip()
        else:
            raise OfficeError("非交互环境请用 --appid 提供 AppID")
    if not appid:
        raise OfficeError("AppID 不能为空")
    if args.secret_stdin:
        secret = sys.stdin.readline().strip()
    elif sys.stdin.isatty():
        secret = getpass.getpass("AppSecret（输入不回显）: ").strip()
    else:
        raise OfficeError("非交互环境请用 --secret-stdin 从标准输入传入 AppSecret")
    if not secret:
        raise OfficeError("AppSecret 不能为空")
    path = data_dir / "secrets.local.json"
    write_json(path, {"appid": appid, "secret": secret})
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    emit(
        {
            "ok": True,
            "path": str(path.resolve()),
            "appid_prefix": appid[:6] + "…",
            "message": "凭据只保存在本地，请勿提交到 git、网盘或发到聊天里。",
        }
    )
    return 0


# ---------------------------------------------------------------------- CLI
def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="office.py",
        description="AI 办公公众号：隔日发刊状态机 + 微信草稿/发布客户端",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    sub = parser.add_subparsers(dest="command", required=True)

    def add_data_dir(sp: argparse.ArgumentParser) -> None:
        sp.add_argument(
            "--data-dir",
            default=data_dir_default(),
            help="数据目录（默认：$WECHAT_AI_OFFICE_HOME 或 ~/wechat-ai-office）",
        )

    sp = sub.add_parser("init", help="初始化数据目录、state、选题库")
    add_data_dir(sp)
    sp.add_argument("--start-date", help="首次到期日 YYYY-MM-DD（默认今天）")
    sp.add_argument("--interval-days", type=int, default=2)
    sp.set_defaults(func=cmd_init)

    sp = sub.add_parser("start", help="检查是否到期；到期则创建本期目录与选题")
    add_data_dir(sp)
    sp.add_argument("--date", help="覆盖北京时间的今日日期（测试用）")
    sp.add_argument("--no-news", action="store_true", help="跳过需要实时联网核验的动态/工具题")
    sp.set_defaults(func=cmd_start)

    sp = sub.add_parser("cover", help="根据 meta 生成 900x383 封面 cover.png")
    add_data_dir(sp)
    sp.add_argument("issue")
    sp.add_argument("--out", help="可选输出路径（默认 <期目录>/cover.png）")
    sp.set_defaults(func=cmd_cover)

    sp = sub.add_parser("validate", help="校验 meta/article/封面/长度/图片/来源并输出 preview.html")
    add_data_dir(sp)
    sp.add_argument("issue")
    sp.set_defaults(func=cmd_validate)

    sp = sub.add_parser("finalize", help="校验通过后锁定本期并推进到下一个到期日（幂等）")
    add_data_dir(sp)
    sp.add_argument("issue")
    sp.set_defaults(func=cmd_finalize)

    sp = sub.add_parser("publish", help="按配置投递到本地/草稿箱/提交发布（幂等，不重复提交）")
    add_data_dir(sp)
    sp.add_argument("issue")
    sp.add_argument("--mode", choices=["local", "draft", "submit"], help="覆盖 config.publish_mode")
    sp.set_defaults(func=cmd_publish)

    sp = sub.add_parser("status", help="查看日程、各期与发布状态")
    add_data_dir(sp)
    sp.set_defaults(func=cmd_status)

    sp = sub.add_parser("doctor", help="检查环境、凭据是否存在（--online 会真实换取 token）")
    add_data_dir(sp)
    sp.add_argument("--online", action="store_true")
    sp.set_defaults(func=cmd_doctor)

    sp = sub.add_parser("set-credentials", help="安全写入 data/secrets.local.json（AppSecret 不回显）")
    add_data_dir(sp)
    sp.add_argument("--appid", help="公众号 AppID；省略则交互输入")
    sp.add_argument("--secret-stdin", action="store_true", help="从 stdin 第一行读取 AppSecret")
    sp.set_defaults(func=cmd_set_credentials)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return int(args.func(args) or 0)
    except OfficeError as exc:
        emit({"ok": False, "error": str(exc)})
        return 1
    except WeChatError as exc:
        emit({"ok": False, "error": str(exc), "errcode": exc.errcode})
        return 1
    except KeyboardInterrupt:
        emit({"ok": False, "error": "已取消"})
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
