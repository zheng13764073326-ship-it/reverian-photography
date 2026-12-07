# 摄影指南入口维护

入口为 `/lab/`。`PhotographyGuides.astro` 负责首屏、阅读顺序、四张指南卡片及工具入口；样式仅作用于 `.photography-guides`，不修改公共导航、页脚或其他实验室面板。

- 标题、导语、收获点、价值标签：`apps/web/src/data/lab/guides.json`。
- 相机选购：`/lab/guides/camera/`。
- 其余三篇沿用原有大纲抽屉，可直接访问 `/lab/?guide=lens`、`/lab/?guide=focal-length`、`/lab/?guide=exposure`，支持刷新及浏览器前进/后退。
