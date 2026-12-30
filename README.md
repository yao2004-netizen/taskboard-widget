# 任务板 · Windows 11 PWA 小组件

一个只在本机使用的单清单任务板。安装在 Edge 后，可以添加到 Windows 11 的 **Win+W 小组件面板**，和其他小组件放在一起。

## 安装

1. 用 Edge 打开：`https://yao2004-netizen.github.io/taskboard-widget/`。
2. 地址栏右侧出现「应用可用」图标时，点击安装；或打开 Edge 菜单 → 应用 → 将此站点作为应用安装。
3. 按 **Win+W** 打开小组件面板 → **添加小组件** → 找到「任务板」→ 添加。
4. 首次添加后，小组件会从浏览器 IndexedDB 读取任务并渲染。

## 使用

- **添加任务**：在输入框写标题，选截止日期和优先级（高/中/低），点「添加」。
- **排序**：按截止日期升序，无日期的任务沉底；同一天按优先级高→低。
- **完成**：勾选左侧复选框，任务进入「已完成」折叠区；取消勾选可恢复。
- **删除**：点任务右侧的 ×，会二次确认。
- **备份**：「导出」下载 JSON；「导入」用 JSON 替换当前全部任务。
- **清理**：已完成任务保留 30 天，之后自动清理。

## 小组件

小组件支持三档尺寸：

| 尺寸 | 内容 |
|---|---|
| 小 | 完成进度 + 下一条任务 |
| 中 | 前 5 条任务 + 勾选 |
| 大 | 前 8 条任务 + 已完成折叠区（最多 3 条，可恢复） |

点击任务行或「打开任务板」会打开 PWA 窗口；点击 ✓ 会直接勾选完成并回写 IndexedDB。

## 数据存放

任务保存在浏览器 **IndexedDB**（数据库名 `taskboard`，对象仓库 `tasks`），不会上传到 GitHub 或任何服务器。清除浏览器站点数据、卸载 PWA 或换域名都会导致数据不可见；请定期用「导出」备份。

## 本地开发

```bash
cd taskboard-widget
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

重新生成小组件模板：

```bash
python tools/build_widget_template.py
```

重新生成图标与预览图：

```bash
python tools/make_assets.py
```

## 文件结构

```
taskboard-widget/
├── index.html               # 应用界面
├── style.css                # 浅色/深色样式
├── app.js                   # 表单、列表、导入导出
├── db.js                    # IndexedDB 共享数据层
├── sw.js                    # 静态缓存 + 小组件生命周期
├── manifest.json            # PWA 与 widgets 定义
├── widgets/
│   ├── taskboard.json       # Adaptive Card 三档模板
│   └── data.json            # 首次渲染兜底数据
├── icons/
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-512.png
│   ├── icon-180.png
│   ├── app-preview.png
│   └── widget-preview.png
└── tools/
    ├── build_widget_template.py
    └── make_assets.py
```

## 更新发布

修改静态文件后，把 `sw.js` 里的 `CACHE_NAME` 版本号加一（例如 `taskboard-v2`），再 push 到 GitHub。Edge 会在下次打开应用时更新 Service Worker 和小组件模板。
