"""静态检查：JSON、清单引用、图片尺寸、HTML 本地资源。"""
import json
import re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
errors = []
warnings = []


def require_file(rel, label):
    path = ROOT / rel
    if not path.exists():
        errors.append(f"{label} 缺少文件: {rel}")
    return path


manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
for icon in manifest.get("icons", []):
    require_file(icon["src"], "manifest icons")
for shot in manifest.get("screenshots", []):
    require_file(shot["src"], "manifest screenshots")

widgets = manifest.get("widgets", [])
if len(widgets) != 1:
    errors.append(f"widgets 数量应为 1，实际 {len(widgets)}")
for widget in widgets:
    for key in ("name", "description", "tag", "ms_ac_template", "screenshots"):
        if not widget.get(key):
            errors.append(f"widget 缺少字段 {key}")
    require_file(widget["ms_ac_template"], "widget ms_ac_template")
    if widget.get("data"):
        require_file(widget["data"], "widget data")
    for shot in widget.get("screenshots", []):
        require_file(shot["src"], "widget screenshots")

template = json.loads((ROOT / "widgets/taskboard.json").read_text(encoding="utf-8"))
if template.get("type") != "AdaptiveCard":
    errors.append("模板 type 不是 AdaptiveCard")
if template.get("version") != "1.6":
    warnings.append("模板版本不是 1.6")
if len(template.get("body", [])) != 3:
    errors.append("模板 body 应为 3 个尺寸块")

data = json.loads((ROOT / "widgets/data.json").read_text(encoding="utf-8"))
required_data_keys = [
    "total", "doneCount", "activeCount", "progress", "isEmpty", "hasNext",
    "nextTitle", "nextMeta", "openUrl",
]
for key in required_data_keys:
    if key not in data:
        errors.append(f"data.json 缺少 {key}")
for i in range(1, 9):
    for suffix in ("Id", "Title", "Meta", "Priority"):
        key = f"task{i}{suffix}"
        if key not in data:
            errors.append(f"data.json 缺少 {key}")
for i in range(1, 4):
    for suffix in ("Id", "Title"):
        key = f"done{i}{suffix}"
        if key not in data:
            errors.append(f"data.json 缺少 {key}")

image_expectations = {
    "icons/icon-192.png": (192, 192),
    "icons/icon-512.png": (512, 512),
    "icons/icon-maskable-512.png": (512, 512),
    "icons/icon-180.png": (180, 180),
    "icons/widget-preview.png": (600, 400),
}
for rel, expected in image_expectations.items():
    path = require_file(rel, "image")
    if path.exists():
        with Image.open(path) as image:
            if image.size != expected:
                errors.append(f"{rel} 尺寸 {image.size}，期望 {expected}")

html = (ROOT / "index.html").read_text(encoding="utf-8")
for match in re.findall(r'(?:src|href)="(\./[^"]+)"', html):
    require_file(match[2:].split("?")[0], "index.html")

sw = (ROOT / "sw.js").read_text(encoding="utf-8")
shell_match = re.search(r"const APP_SHELL = \[(.*?)\];", sw, re.S)
if not shell_match:
    errors.append("sw.js 找不到 APP_SHELL")
else:
    for item in re.findall(r"'([^']+)'", shell_match.group(1)):
        rel = item[2:] if item.startswith("./") else item
        if rel and rel != "":
            require_file(rel, "APP_SHELL")

if errors:
    print("FAIL")
    for error in errors:
        print(" -", error)
    raise SystemExit(1)

print("PASS: manifest / template / data / icons / html / APP_SHELL")
if warnings:
    for warning in warnings:
        print(" WARN:", warning)
