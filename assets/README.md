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

- `icon.png` 为 1024 像素瓷白底图标，用于应用入口与关于页。
- `adaptive-icon.png` 为 Android 透明前景，底色由 `app.config.ts` 指定。
- `splash.png` 以透明背景叠在瓷白启动屏上。
