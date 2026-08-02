# 资源说明

## images/

从 SwiftUI 版 `AromaAlbum/Resources/Assets.xcassets/` 迁移而来，
原图在仓库根的 `catCariOS/image/`。

| RN 文件 | 来源 imageset | 用途 |
|---|---|---|
| `cat-black.jpg` | `Cat/Black` | 设备皮肤 · 暗夜黑 |
| `cat-orange.jpg` | `Cat/Orange` | 设备皮肤 · 橘焰橙 |
| `cat-cream.jpg` | `Cat/Cream` | 设备皮肤 · 奶油白 |
| `cat-lavender.jpg` | `Cat/Lavender` | 设备皮肤 · 薰衣紫 |
| `cat-sky.jpg` | `Cat/Sky` | 设备皮肤 · 天空蓝（默认） |
| `hero-sunset.jpg` | `Hero/Sunset` | 公路黄昏主视觉 |
| `hero-sky.jpg` | `Hero/Sky` | 天空蓝主视觉 |

引用方式见 `src/models/deviceSkin.ts` —— RN 的 `require` 必须是静态字面量，
不能拼字符串，所以那里穷举成了一张映射表。新增皮肤时两处都要改。

## icon.png / adaptive-icon.png / splash.png

⚠️ **当前是占位图**，直接从 `cat-sky.jpg` 和 `hero-sunset.jpg` 缩放而来，
只是为了让 `expo prebuild` 不报错。上架前必须替换成正经设计稿：

- `icon.png` — 1024×1024，不要透明通道（App Store 会拒）
- `adaptive-icon.png` — 1024×1024，安全区在中心 66%，边缘会被系统裁成各种形状
- `splash.png` — 建议 1284×2778 或用纯色 + 居中 logo
