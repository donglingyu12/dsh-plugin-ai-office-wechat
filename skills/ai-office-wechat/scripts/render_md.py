"""Zero-dependency Markdown -> WeChat-safe HTML renderer.

Only a deliberately small Markdown subset is supported so the output stays
predictable and safe for the WeChat Official Account draft API:
  - ATX headings (# .. ####)
  - paragraphs, hard line breaks, blockquotes
  - unordered / ordered lists (one level)
  - fenced code blocks and inline code
  - bold, italic, strikethrough, links, images
  - simple pipe tables
  - horizontal rules

Raw HTML in the source is escaped. Every element gets an inline style because
the WeChat editor strips <style> blocks and class names.
"""
from __future__ import annotations

import html
import re
from typing import Callable, Mapping

FONT_STACK = "-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif"

P_STYLE = (
    "margin:0 0 18px;line-height:1.85;color:#1f2937;font-size:16px;"
    "letter-spacing:0.3px;word-break:break-word;"
)
H_STYLES = {
    2: (
        "margin:30px 0 14px;padding-left:10px;border-left:4px solid #2563eb;"
        "font-size:19px;line-height:1.45;font-weight:700;color:#0f172a;"
    ),
    3: (
        "margin:24px 0 10px;padding-left:9px;border-left:3px solid #60a5fa;"
        "font-size:17px;line-height:1.5;font-weight:700;color:#0f172a;"
    ),
    4: "margin:20px 0 8px;font-size:16px;line-height:1.5;font-weight:700;color:#0f172a;",
}
PRE_STYLE = (
    "margin:18px 0;padding:14px 16px;background:#f6f8fa;border-radius:8px;"
    "overflow-x:auto;font-size:13px;line-height:1.65;color:#24292f;"
    "white-space:pre-wrap;word-break:break-word;"
)
CODE_STYLE = (
    "padding:2px 5px;border-radius:4px;background:#f1f5f9;font-size:14px;"
    "color:#be123c;font-family:Consolas,Menlo,monospace;"
)
LI_STYLE = "margin:0 0 8px;line-height:1.8;color:#1f2937;"
LIST_STYLE = "margin:0 0 18px;padding-left:24px;color:#1f2937;"
QUOTE_STYLE = (
    "margin:18px 0;padding:12px 16px;border-left:3px solid #93c5fd;"
    "background:#eff6ff;color:#334155;border-radius:0 6px 6px 0;"
)
IMG_STYLE = (
    "max-width:100%;height:auto;border-radius:8px;display:block;margin:12px auto;"
)
TABLE_STYLE = "width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;"
TH_STYLE = (
    "border:1px solid #dbeafe;background:#eff6ff;padding:8px;text-align:left;"
    "color:#1e3a8a;font-weight:700;"
)
TD_STYLE = "border:1px solid #e5e7eb;padding:8px;vertical-align:top;color:#374151;"

_IMAGE_RE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)\)")
_HEADING_RE = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
_UL_RE = re.compile(r"^\s{0,3}[-+*]\s+(.+)$")
_OL_RE = re.compile(r"^\s{0,3}(\d+)[.)]\s+(.+)$")
_HR_RE = re.compile(r"^\s{0,3}([-*_])(?:\s*\1){2,}\s*$")
_FENCE_RE = re.compile(r"^\s{0,3}(`{3,}|~{3,})\s*([\w+-]*)\s*$")
_TABLE_SEP_RE = re.compile(r"^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$")


def _join_lines(parts: list[str]) -> str:
    """Join soft-wrapped lines; do not insert spaces between CJK characters."""
    out = ""
    for part in parts:
        part = part.strip()
        if not part:
            continue
        if out and not (_is_cjk(out[-1]) or _is_cjk(part[0])):
            out += " "
        out += part
    return out


def _is_cjk(ch: str) -> bool:
    return ord(ch) >= 0x2E80


def _inline(text: str, image_resolver: Callable[[str], str] | None = None) -> str:
    """Render inline Markdown and escape everything that is not Markdown."""
    placeholders: dict[str, str] = {}

    def stash(fragment: str) -> str:
        key = f"\x00{len(placeholders)}\x00"
        placeholders[key] = fragment
        return key

    def code_sub(m: re.Match) -> str:
        return stash(f'<code style="{CODE_STYLE}">{html.escape(m.group(1), quote=False)}</code>')

    text = re.sub(r"`([^`\n]+)`", code_sub, text)

    def image_sub(m: re.Match) -> str:
        alt = html.escape(m.group(1), quote=False)
        src = m.group(2).strip()
        if image_resolver is not None:
            src = image_resolver(src)
        src_attr = html.escape(src, quote=True)
        return stash(
            f'<img src="{src_attr}" alt="{alt}" style="{IMG_STYLE}">'
        )

    text = _IMAGE_RE.sub(image_sub, text)
    text = html.escape(text, quote=False)

    def link_sub(m: re.Match) -> str:
        label, url = m.group(1), m.group(2)
        return (
            f'<a href="{url}" style="color:#2563eb;text-decoration:none;'
            f'border-bottom:1px solid #bfdbfe;">{label}</a>'
        )

    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link_sub, text)
    text = re.sub(
        r"\*\*(.+?)\*\*",
        r'<strong style="font-weight:700;color:#111827;">\1</strong>',
        text,
    )
    text = re.sub(
        r"__(.+?)__",
        r'<strong style="font-weight:700;color:#111827;">\1</strong>',
        text,
    )
    text = re.sub(
        r"(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)",
        r'<em style="font-style:italic;color:#374151;">\1</em>',
        text,
    )
    text = re.sub(
        r"~~(.+?)~~",
        r'<span style="text-decoration:line-through;color:#9ca3af;">\1</span>',
        text,
    )
    text = re.sub(r" {2,}\n", "<br>", text)
    for key, fragment in placeholders.items():
        text = text.replace(key, fragment)
    return text


def _split_table_row(line: str) -> list[str]:
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    return [cell.strip().replace("\\|", "|") for cell in line.split("|")]


def _render_table(header: list[str], rows: list[list[str]]) -> str:
    def cell(tag: str, style: str, value: str) -> str:
        return f'<{tag} style="{style}">{_inline(value)}</{tag}>'

    parts = [f'<table style="{TABLE_STYLE}"><thead><tr>']
    width = max(len(header), max((len(r) for r in rows), default=0))
    header = header + [""] * (width - len(header))
    parts.append("".join(cell("th", TH_STYLE, value) for value in header))
    parts.append("</tr></thead><tbody>")
    for row in rows:
        row = row + [""] * (width - len(row))
        parts.append("<tr>" + "".join(cell("td", TD_STYLE, value) for value in row) + "</tr>")
    parts.append("</tbody></table>")
    return "".join(parts)


def render_markdown(
    markdown_text: str,
    image_map: Mapping[str, str] | None = None,
) -> str:
    """Render Markdown into inline-styled HTML suitable for a WeChat draft."""
    resolver: Callable[[str], str] | None = None
    if image_map is not None:
        def resolver(src: str) -> str:
            return image_map.get(src, image_map.get(src.lstrip("./"), src))

    lines = markdown_text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[str] = []
    para: list[str] = []
    i = 0
    n = len(lines)

    def flush_para() -> None:
        if para:
            joined = _join_lines(para)
            if joined:
                out.append(f'<p style="{P_STYLE}">{_inline(joined, resolver)}</p>')
            para.clear()

    while i < n:
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            flush_para()
            i += 1
            continue

        # Fenced code block
        fence = _FENCE_RE.match(line)
        if fence:
            flush_para()
            marker = fence.group(1)[0]
            fence_len = len(fence.group(1))
            i += 1
            code_lines: list[str] = []
            while i < n:
                candidate = lines[i]
                if re.match(rf"^\s{{0,3}}{re.escape(marker)}{{{fence_len},}}\s*$", candidate):
                    break
                code_lines.append(candidate)
                i += 1
            i += 1  # closing fence (or EOF)
            code = html.escape("\n".join(code_lines))
            out.append(f'<pre style="{PRE_STYLE}"><code>{code}</code></pre>')
            continue

        # Heading
        heading = _HEADING_RE.match(line)
        if heading:
            flush_para()
            level = len(heading.group(1))
            tag_level = 2 if level <= 2 else (3 if level == 3 else 4)
            tag = f"h{tag_level}"
            out.append(
                f'<{tag} style="{H_STYLES[tag_level]}">{_inline(heading.group(2), resolver)}</{tag}>'
            )
            i += 1
            continue

        # Horizontal rule
        if _HR_RE.match(line):
            flush_para()
            out.append(
                '<hr style="margin:26px 0;border:none;border-top:1px solid #e5e7eb;">'
            )
            i += 1
            continue

        # Blockquote (collect consecutive > lines, render recursively)
        if stripped.startswith(">"):
            flush_para()
            quote_lines: list[str] = []
            while i < n and lines[i].strip().startswith(">"):
                raw = lines[i].strip()[1:]
                quote_lines.append(raw[1:] if raw.startswith(" ") else raw)
                i += 1
            inner = render_markdown("\n".join(quote_lines), image_map)
            out.append(f'<blockquote style="{QUOTE_STYLE}">{inner}</blockquote>')
            continue

        # Table
        if "|" in line and i + 1 < n and _TABLE_SEP_RE.match(lines[i + 1]):
            flush_para()
            header = _split_table_row(line)
            i += 2
            rows: list[list[str]] = []
            while i < n and lines[i].strip() and "|" in lines[i]:
                rows.append(_split_table_row(lines[i]))
                i += 1
            out.append(_render_table(header, rows))
            continue

        # Unordered list
        if _UL_RE.match(line):
            flush_para()
            items: list[str] = []
            while i < n and _UL_RE.match(lines[i]):
                item = _UL_RE.match(lines[i]).group(1).strip()
                items.append(item)
                i += 1
            out.append(
                f'<ul style="{LIST_STYLE}">'
                + "".join(f'<li style="{LI_STYLE}">{_inline(it, resolver)}</li>' for it in items)
                + "</ul>"
            )
            continue

        # Ordered list
        if _OL_RE.match(line):
            flush_para()
            items = []
            while i < n and _OL_RE.match(lines[i]):
                items.append(_OL_RE.match(lines[i]).group(2).strip())
                i += 1
            out.append(
                f'<ol style="{LIST_STYLE}">'
                + "".join(f'<li style="{LI_STYLE}">{_inline(it, resolver)}</li>' for it in items)
                + "</ol>"
            )
            continue

        para.append(line)
        i += 1

    flush_para()
    return "\n".join(out)


def extract_image_sources(markdown_text: str) -> list[str]:
    """Return image sources in document order (duplicates preserved)."""
    return [m.group(2) for m in _IMAGE_RE.finditer(markdown_text)]


def strip_markdown(markdown_text: str) -> str:
    """Rough plain-text extraction, used only for length / placeholder checks."""
    text = re.sub(r"(?ms)^\s*(`{3,}|~{3,}).*?^\s*\1\s*$", "", markdown_text)
    text = _IMAGE_RE.sub("", text)
    text = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"(?m)^\s{0,3}#{1,6}\s+", "", text)
    text = re.sub(r"(?m)^\s{0,3}>\s?", "", text)
    text = re.sub(r"(?m)^\s{0,3}([-+*]|\d+[.)])\s+", "", text)
    text = re.sub(r"(?m)^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*$", "", text)
    text = re.sub(r"(?m)^\s*[-*_]{3,}\s*$", "", text)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"[*_~]{1,3}", "", text)
    text = text.replace("|", " ")
    text = re.sub(r"<[^>]+>", "", text)
    return text


def count_plain_chars(markdown_text: str) -> int:
    """Count non-whitespace characters after stripping Markdown syntax."""
    return len(re.sub(r"\s+", "", strip_markdown(markdown_text)))


def preview_document(title: str, content_html: str) -> str:
    """Full HTML page for local browser preview (not sent to WeChat)."""
    safe_title = html.escape(title or "预览")
    return "\n".join(
        [
            "<!doctype html>",
            '<html lang="zh-CN">',
            "<head>",
            '<meta charset="utf-8">',
            '<meta name="viewport" content="width=device-width, initial-scale=1">',
            f"<title>{safe_title}</title>",
            "</head>",
            '<body style="margin:0;background:#eef2f7;">',
            '<div style="max-width:680px;margin:0 auto;background:#ffffff;padding:30px 24px 42px;'
            'box-sizing:border-box;box-shadow:0 2px 18px rgba(15,23,42,.06);">',
            f'<h1 style="margin:0 0 24px;font-size:25px;line-height:1.45;color:#0f172a;'
            f'font-family:{FONT_STACK};">{safe_title}</h1>',
            content_html,
            "</div>",
            "</body>",
            "</html>",
        ]
    )
