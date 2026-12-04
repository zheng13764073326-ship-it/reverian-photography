# 万物生灵与云端视角

页面：`/wild/`（03 · 万物生灵）与 `/above/`（04 · 云端视角）。全站作品集导航为精选作品、光影存档、万物生灵、云端视角、胶片来信。

作品数据独立保存：

- `wild-encounters.json` 保存万物生灵的编排顺序。分类值为 `birds`、`beneath-the-blue`、`living-portraits`。ALL 按文件顺序混排 `featured: true` 的已发布作品。
- 每张作品配置 `seriesId`、`aspectRatio`、`layoutSpan`、`featured`、`metaLeft`、`metaRight` 和 `caption`。独立照片提供 WebP 列表图 `src` 和灯箱图 `fullSrc`。来自光影存档的作品用 `photoId` 引用，随原作品的公开状态生效。未补写的配文留空。
- `wild-series.json` 定义 LIVING PORTRAITS 的章节标题、导语和次序。新系列插在末尾的 `fragments`（偶遇散页）之前。没有作品的章节自动隐藏。系列视图完整展示，其他分类每页 12 张。旧分类网址 `beneath` 和 `portraits` 仍可访问。
- `from-above.json` 保存云端视角的 9 个胶片占位。分类为 `aerial`、`window`，每组依次为 `wide, half, half`，宽幅为 21:9，半幅为 3:2。填入图片时核实地点、航线及高度。

筛选使用 `?category=birds` 等网址参数，支持直达、刷新和浏览器后退；Lightbox 的上一张 / 下一张仅遍历当前筛选且已显示的作品。支持方向键、Escape、背景点击关闭，关闭后恢复原卡片焦点。

## 街巷观察下线

已移除首页区块、静态页面生成、导航与 sitemap。`/street`、`/street/` 及分页旧址在 Cloudflare 301 转到 `/works/`，旧 `#/street` 也转到精选作品。Sanity 中原有照片、素材和历史 `street` 分类值保留，避免损坏其他作品集引用；它们不再生成独立街巷观察页面。

新增字体与样式仅由两个新页面加载，不增加首页的 Noto Serif SC / JetBrains Mono 请求。继续保留旧手机媒体查询编译目标、首页内联 CSS 和屏外图片延迟策略。
