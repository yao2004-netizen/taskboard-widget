"""用 Playwright + 本机 Edge 做任务板页面冒烟测试。"""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.on("console", lambda msg: errors.append(f"console {msg.type}: {msg.text}") if msg.type in ("error", "warning") else None)
    page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))

    page.goto("http://127.0.0.1:8000/", wait_until="networkidle")
    print("title:", page.title())
    print("h1:", page.locator("h1").inner_text())

    page.fill("#titleInput", "冒烟测试任务")
    page.fill("#dueInput", "2026-12-31")
    page.select_option("#prioritySelect", "3")
    page.click("button[type=submit]")
    page.wait_for_timeout(400)
    print("active tasks:", page.locator("#taskList .task-item").count())
    print("first title:", page.locator("#taskList .task-title").first.inner_text())
    print("first due:", page.locator("#taskList .due").first.inner_text())

    page.check("#taskList .task-check")
    page.wait_for_timeout(400)
    print("done count:", page.locator("#doneCount").inner_text())
    print("done visible:", page.locator("#completedSection").is_visible())

    page.wait_for_timeout(2000)
    registered = page.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r)")
    print("service worker registered:", registered)
    if not registered:
        errors.append("Service Worker 未注册")

    page.screenshot(path=str(ROOT / "ui-smoke.png"), full_page=True)
    browser.close()

if errors:
    print("ERRORS:")
    for error in errors:
        print(" -", error)
    raise SystemExit(1)
print("PASS: UI smoke test")
