# 相机选购指南维护说明

页面位于 `/lab/guides/camera/`。2026 年 12 月更新。原有六个章节锚点保留，新增 `#finder` 和 `#types`。页面沿用五档预算，只列区间，不显示单机价格或购物入口。

## 维护入口

- `apps/web/src/data/guide-data.json` 保存四类设备、画幅、品牌、九个题材、预算、验机和决策内容。原有 74 条相机记录仍放在 `cameras` 中，摄影排版室也会读取它们。新增云台与运动设备放在 `recorders` 中，仅用于本指南。合计 79 条机型记录对应 103 个卡片位置。通过 `placements` 记录不同成色或套装的档位。
- `apps/web/src/data/guide01CameraData.ts` 定义机型字段、画幅和设备类型标签以及八章目录。
- `apps/web/src/lib/camera-finder.ts` 保存四组问题和本地选机规则。预算是整套开销的上限。优先按场景匹配，保留用手机和短租的选项。结果通过机型 ID 关联已有卡片，跳转到实际档位。变更档位后请运行 `tests/camera-finder.test.ts` 检查 432 种组合。
- `apps/web/src/lib/camera-guide.ts` 控制题材、画幅、预算、选机、验机进度和阅读导航。验机保留浏览器本地键 `reverian_guide01_checklist_v1`。交易前四项共用，其余按设备单独计算，重置只影响当前可见项目。
- 模板在 `apps/web/src/pages/lab/guides/camera.astro`，样式限定在 `apps/web/src/styles/camera-guide.css` 的 `.camera-guide` 内。

## 图片与资料

`CameraImage.astro` 读取本地 4:3 图片并计算版本号。旧有 74 张 WebP 产品图保持不变。新增五张 800 × 600 SVG 为本站编写的器材外观示意图，未使用第三方商品图、商标图形或嵌入的外部资源。对应机型、规格页与本地路径见 `camera-image-sources.json`。新增型号请同时维护记录，明确图像授权。

以下按厂商规格页核对，照片为单张输出，视频区分普通录像与慢动作。视角和数码裁切不等同于光学变焦。

| 机型 | 传感器与镜头 | 照片和录像 | 中国大陆预算依据 |
| --- | --- | --- | --- |
| [Osmo Pocket 3](https://www.dji.com/osmo-pocket-3/specs) | 1 英寸，等效 20 mm | 约 940 万，4K/60，4K/120 慢动作 | [标准版及全能套装](https://store.dji.com/cn/product/osmo-pocket-3) |
| [Osmo Pocket 4](https://www.dji.com/uk/osmo-pocket-4/specs?set_region=GB) | 1 英寸，等效 20 mm | 约 3700 万，4K/60，最高 4K/240 慢动作 | [标准套装](https://store.dji.com/cn/product/osmo-pocket-4)与[全能套装](https://store.dji.com/cn/product/osmo-pocket-4-creator-combo) |
| [Osmo Action 5 Pro](https://www.dji.com/osmo-action-5-pro/specs) | 1/1.3 英寸，视场角 155° | 约 4000 万，最高 4K/120 | [大陆标准套装](https://store.dji.com/cn/product/osmo-action-5-pro) |
| [HERO13 Black](https://gopro.com/en/us/shop/cameras/buy/hero13black/CHDHX-131-master.html?tab=tech-specs) | 1/1.9 英寸，按数码视角等效 12–39 mm | 约 2700 万，5.3K/60 | [京东标准版行情](https://m.smzdm.com/p/186996615/) |
| [Ace Pro 2](https://www.insta360.com/cn/specs/ace-pro2) | 1/1.3 英寸，等效 13 mm | 最高 5000 万，8K/30 | [大陆标准套装行情](https://m.smzdm.com/p/185816682/) |

Pocket 两代的基础版和全能套装分别归第一、第二档。三款运动机按标准版归第一档。配件、地区库存和促销会影响到手价。三款运动设备使用小尺寸传感器标签，不向原有画幅比例图添加未经核实的物理尺寸。

## 验证

使用项目生产构建、Astro 类型检查和自动化测试。浏览器检查 320、390、768、1440 像素视口、横向目录、画幅与题材、预算锚点、电子取景器筛选、图片解码、设备清单恢复和重置。
