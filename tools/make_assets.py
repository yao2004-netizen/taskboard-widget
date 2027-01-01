"""生成任务板 PWA 图标与商店/安装预览图。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "icons"
ICONS.mkdir(exist_ok=True)

FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
FONT_REG = "C:/Windows/Fonts/msyh.ttc"
FONT_FALLBACK = "C:/Windows/Fonts/simhei.ttf"


def font(size, bold=False):
    path = FONT_BOLD if bold else FONT_REG
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        try:
            return ImageFont.truetype(FONT_FALLBACK, size)
        except Exception:
            return ImageFont.load_default()


def gradient(size, top=(37, 99, 235), bottom=(29, 78, 216)):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    for y in range(size):
        t = y / max(1, size - 1)
        color = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
        draw.line([(0, y), (size, y)], fill=color)
    return image


def draw_icon(size, maskable=False):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if maskable:
        bg = gradient(size)
        content_scale = 0.78
    else:
        bg = gradient(size)
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255
        )
        bg.putalpha(mask)
        content_scale = 1.0

    canvas.alpha_composite(bg)
    draw = ImageDraw.Draw(canvas)

    # 内容按 safe area 缩放居中
    cx = cy = size / 2
    scale = size / 1024 * content_scale
    def pt(x, y):
        return (cx + (x - 512) * scale, cy + (y - 512) * scale)

    line_w = max(3, int(44 * scale))
    for idx, y in enumerate((330, 512, 694)):
        circle_r = 30 * scale
        x0, y0 = pt(190, y)
        draw.ellipse(
            [x0 - circle_r, y0 - circle_r, x0 + circle_r, y0 + circle_r],
            outline=(255, 255, 255, 235),
            width=max(2, int(12 * scale)),
        )
        sx, sy = pt(268, y)
        ex, ey = pt(806, y)
        draw.rounded_rectangle(
            [sx, sy - line_w / 2, ex, sy + line_w / 2],
            radius=line_w / 2,
            fill=(255, 255, 255, 240),
        )

    # 右下角一个小勾徽章
    badge_r = 112 * scale
    bx, by = pt(812, 812)
    draw.ellipse([bx - badge_r, by - badge_r, bx + badge_r, by + badge_r], fill=(16, 185, 129, 255))
    check_w = max(3, int(18 * scale))
    draw.line([(bx - 48 * scale, by + 2 * scale), (bx - 10 * scale, by + 42 * scale)], fill=(255, 255, 255, 255), width=check_w)
    draw.line([(bx - 10 * scale, by + 42 * scale), (bx + 56 * scale, by - 40 * scale)], fill=(255, 255, 255, 255), width=check_w)

    return canvas


def rounded_card(size, radius, fill, outline=None, width=1):
    image = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=fill, outline=outline, width=width)
    return image


def draw_widget_preview():
    """小组件商店/选择器截图：600x400 RGB。"""
    W, H = 600, 400
    image = Image.new("RGB", (W, H), (235, 238, 244))
    card = rounded_card((540, 340), 26, (255, 255, 255, 255), (229, 231, 235, 255), 1)
    image.paste(card, (30, 30), card)
    d = ImageDraw.Draw(image)

    d.text((62, 54), "任务板", font=font(30, True), fill=(22, 24, 29))
    d.text((446, 62), "剩 3", font=font(19), fill=(107, 114, 128))
    d.text((62, 98), "已完成 1 / 4", font=font(17), fill=(107, 114, 128))
    d.line([(62, 130), (538, 130)], fill=(229, 231, 235), width=2)

    rows = [
        ("写开题报告初稿", "今天 · 高", (220, 38, 38)),
        ("跑一组 MVS 对比实验", "明天 · 中", (217, 119, 6)),
        ("整理本周组会 PPT", "周五 · 低", (107, 114, 128)),
    ]
    y = 150
    for title, meta, color in rows:
        d.rounded_rectangle([62, y, 88, y + 26], radius=6, outline=(156, 163, 175), width=3)
        d.text((104, y - 4), title, font=font(21, True), fill=(22, 24, 29))
        d.text((104, y + 28), meta, font=font(15), fill=color)
        d.line([(62, y + 62), (538, y + 62)], fill=(243, 244, 246), width=2)
        y += 78

    d.text((244, 326), "打开任务板", font=font(16), fill=(37, 99, 235))
    return image


def draw_app_preview():
    W, H = 1280, 720
    image = Image.new("RGBA", (W, H), (244, 244, 246, 255))
    d = ImageDraw.Draw(image)

    # 背景装饰
    d.ellipse([-120, -160, 380, 260], fill=(219, 234, 254, 255))
    d.ellipse([980, 480, 1420, 900], fill=(224, 231, 255, 255))

    card = rounded_card((900, 560), 24, (255, 255, 255, 255), (229, 231, 235, 255), 1)
    image.alpha_composite(card, (190, 80))
    d = ImageDraw.Draw(image)

    d.text((230, 118), "任务板", font=font(38, True), fill=(22, 24, 29, 255))
    d.text((230, 170), "剩余 3 项 · 已完成 1 项", font=font(16), fill=(107, 114, 128, 255))

    d.rounded_rectangle([230, 210, 1050, 268], radius=12, fill=(250, 250, 250, 255), outline=(229, 231, 235, 255), width=1)
    d.text((248, 228), "添加任务，例如：周三前交实验报告", font=font(15), fill=(156, 163, 175, 255))

    d.rounded_rectangle([828, 218, 1032, 260], radius=9, fill=(37, 99, 235, 255))
    d.text((900, 230), "添加", font=font(15, True), fill=(255, 255, 255, 255))

    rows = [
        ("写开题报告初稿", "今天 · 高", (220, 38, 38, 255)),
        ("跑一组 MVS 对比实验", "明天 · 中", (217, 119, 6, 255)),
        ("整理本周组会 PPT", "周五 · 低", (107, 114, 128, 255)),
    ]
    y = 292
    for title, meta, color in rows:
        d.rounded_rectangle([230, y, 1050, y + 74], radius=12, fill=(255, 255, 255, 255), outline=(229, 231, 235, 255), width=1)
        d.rounded_rectangle([230, y, 236, y + 74], radius=3, fill=color)
        d.rounded_rectangle([252, y + 27, 272, y + 47], radius=5, outline=(156, 163, 175, 255), width=2)
        d.text((290, y + 14), title, font=font(17, True), fill=(22, 24, 29, 255))
        d.text((290, y + 43), meta, font=font(12), fill=color)
        y += 86

    return image


if __name__ == "__main__":
    for size in (512, 256, 192, 180, 128, 96, 48, 32):
        draw_icon(size).save(ICONS / ("icon-%d.png" % size))
    draw_icon(512, maskable=True).save(ICONS / "icon-maskable-512.png")
    draw_widget_preview().save(ICONS / "widget-preview.png")
    draw_app_preview().save(ICONS / "app-preview.png")
    print("Generated icons:", sorted(p.name for p in ICONS.glob("*.png")))
