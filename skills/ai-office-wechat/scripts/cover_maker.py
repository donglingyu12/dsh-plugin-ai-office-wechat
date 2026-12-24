"""Render a 2.35:1 WeChat cover image with Pillow (optional dependency).

If Pillow or a CJK font is unavailable, make_cover falls back to the bundled
assets/default-cover.png so the publishing flow never breaks because of an
image library.
"""
from __future__ import annotations

import shutil
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = SKILL_DIR / "assets"
DEFAULT_COVER = ASSETS_DIR / "default-cover.png"

WIDTH, HEIGHT = 900, 383

CATEGORY_LABELS = {
    "shizhan": "实操",
    "dongtai": "动态",
    "gongju": "工具",
}

_BOLD_FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
    r"C:\Windows\Fonts\Deng.ttf",
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def _first_existing(candidates: list[str]) -> str | None:
    for candidate in candidates:
        if Path(candidate).is_file():
            return candidate
    return None


def _wrap_text(text: str, font, max_width: int) -> list[str]:
    """Character-level wrap that also works for Chinese without spaces."""
    lines: list[str] = []
    current = ""
    for char in text:
        if char == "\n":
            if current:
                lines.append(current)
            current = ""
            continue
        trial = current + char
        if current and font.getlength(trial) > max_width:
            lines.append(current)
            current = char
        else:
            current = trial
    if current:
        lines.append(current)
    return lines


def _fallback(out_path: Path) -> dict:
    if not DEFAULT_COVER.is_file():
        raise FileNotFoundError(
            f"Pillow/中文字体不可用，且找不到备用封面 {DEFAULT_COVER}；"
            "请安装 Pillow 或把一张 900x383 的 PNG 放到该路径。"
        )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(DEFAULT_COVER, out_path)
    return {
        "path": str(out_path),
        "width": WIDTH,
        "height": HEIGHT,
        "fallback": True,
        "message": "未找到可用的 Pillow 或中文字体，已使用内置默认封面。",
    }


def make_cover(
    out_path: str | Path,
    title: str,
    category: str,
    account: str = "AI办公效率局",
    issue_label: str = "",
) -> dict:
    """Generate a 900x383 PNG cover and return metadata about the result."""
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    try:
        from PIL import Image, ImageDraw, ImageFont
    except Exception:
        return _fallback(out_path)

    font_path = _first_existing(_BOLD_FONT_CANDIDATES)
    if not font_path:
        return _fallback(out_path)

    try:
        def font(size: int):
            return ImageFont.truetype(font_path, size)

        # --- background: deep navy -> ocean blue horizontal gradient -------
        # Fill with a fast diagonal-friendly gradient (per-column strip).
        img = Image.new("RGB", (WIDTH, HEIGHT))
        px = img.load()
        for y in range(HEIGHT):
            t = y / (HEIGHT - 1)
            left = (int(7 + 3 * t), int(16 + 30 * t), int(33 + 41 * t))
            right = (int(12 + 8 * t), int(48 + 38 * t), int(86 + 35 * t))
            for x in range(WIDTH):
                u = x / (WIDTH - 1)
                px[x, y] = (
                    int(left[0] + (right[0] - left[0]) * u),
                    int(left[1] + (right[1] - left[1]) * u),
                    int(left[2] + (right[2] - left[2]) * u),
                )

        layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
        draw = ImageDraw.Draw(layer)
        draw.ellipse((560, -210, 1120, 350), fill=(37, 99, 235, 60))
        draw.ellipse((690, 160, 1060, 520), fill=(6, 182, 212, 42))
        draw.ellipse((790, -70, 1010, 150), outline=(147, 197, 253, 55), width=2)
        draw.ellipse((840, -20, 980, 120), outline=(147, 197, 253, 35), width=2)
        # faint dot grid on the right
        for gx in range(700, WIDTH - 30, 28):
            for gy in range(38, HEIGHT - 30, 28):
                draw.ellipse((gx, gy, gx + 3, gy + 3), fill=(255, 255, 255, 25))
        img = Image.alpha_composite(img.convert("RGBA"), layer)
        draw = ImageDraw.Draw(img)

        # --- top badge + account name -------------------------------------
        label = CATEGORY_LABELS.get(category, "AI 办公")
        badge_font = font(24)
        pad_x, badge_h = 16, 38
        text_w = int(badge_font.getlength(label))
        bbox = draw.textbbox((0, 0), label, font=badge_font)
        text_h = bbox[3] - bbox[1]
        badge = (54, 42, 54 + text_w + pad_x * 2, 42 + badge_h)
        draw.rounded_rectangle(badge, radius=19, fill=(47, 111, 237, 255))
        draw.text(
            (54 + pad_x, 42 + (badge_h - text_h) / 2 - bbox[1]),
            label,
            font=badge_font,
            fill=(255, 255, 255, 255),
        )
        meta_font = font(21)
        draw.text(
            (badge[2] + 16, 48),
            account,
            font=meta_font,
            fill=(219, 234, 254, 215),
        )

        # --- title: shrink until it fits in at most three lines ------------
        max_text_width = WIDTH - 108
        chosen_size = 34
        chosen_lines = _wrap_text(title, font(34), max_text_width)
        for size in (54, 50, 46, 42, 38, 34):
            candidate_font = font(size)
            candidate_lines = _wrap_text(title, candidate_font, max_text_width)
            line_height = int(size * 1.28)
            if len(candidate_lines) <= 3 and len(candidate_lines) * line_height <= 206:
                chosen_size = size
                chosen_lines = candidate_lines
                break
        if len(chosen_lines) > 3:
            chosen_lines = chosen_lines[:3]
            chosen_lines[-1] = chosen_lines[-1][:-1] + "…"

        title_font = font(chosen_size)
        line_height = int(chosen_size * 1.28)
        y = 103
        for line in chosen_lines:
            draw.text((54, y), line, font=title_font, fill=(248, 250, 252, 255))
            y += line_height

        # --- footer --------------------------------------------------------
        footer_font = font(20)
        footer_y = 334
        left_text = "AI 办公 · 可复制的提效方法"
        draw.text((54, footer_y), left_text, font=footer_font, fill=(147, 197, 253, 195))
        if issue_label:
            w = int(footer_font.getlength(issue_label))
            draw.text(
                (WIDTH - 54 - w, footer_y),
                issue_label,
                font=footer_font,
                fill=(147, 197, 253, 195),
            )

        img = img.convert("RGB")
        img.save(out_path, format="PNG", optimize=True)
        return {
            "path": str(out_path),
            "width": WIDTH,
            "height": HEIGHT,
            "fallback": False,
            "title_font_size": chosen_size,
            "title_lines": chosen_lines,
        }
    except Exception as exc:  # noqa: BLE001 - optional dependency path
        result = _fallback(out_path)
        result["message"] = f"生成封面时出错，已使用默认封面：{exc}"
        return result
