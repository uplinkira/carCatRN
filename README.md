# 气味相册 · carCatRN

App 名称：**气味相册**（设备品牌仍叫 HaQimi 哈气咪，BLE 广播名前缀就是 `HaQimi`）。
React Native + TypeScript，一套代码同时出 **iOS / Android / Web**。
开发总纲见 [`docs/plan/dev_plan.md`](docs/plan/dev_plan.md)。

**这是独立仓库，不在 iOS 仓库里。** SwiftUI 原型在同级的
[`../catCariOS/AromaAlbum/`](../catCariOS/AromaAlbum/)，已冻结为"活的设计稿"——
抄 UI 看它，别再往里加功能。

---

## ⭐ 三端能力矩阵（先看这个）

| | iOS | Android | Web |
|---|---|---|---|
| **UI / 相册 / 香方库** | ✅ | ✅ | ✅ |
| **真实 BLE 连设备** | ✅ 需 dev build | ✅ 需 dev build | ⚠️ 仅 Chrome/Edge |
| 传输层实现 | `react-native-ble-plx` | `react-native-ble-plx` | Web Bluetooth API |
| 扫描出附近设备列表 | ✅ | ✅ | ❌ 只能弹浏览器选择器 |
| 显示信号强度 RSSI | ✅ | ✅ | ❌ API 不提供 |
| 后台保活 / 自动重连 | ✅ | ✅ | ❌ 刷新即断 |
| 本地持久化 | MMKV | MMKV | localStorage |
| 触感反馈 | ✅ | ✅ | ❌ 无 |

**一句话**：iOS / Android 是完整形态，Web 是"能连能喷但功能残缺"的补充形态，
主要用于内部快速演示和没有真机时的界面走查。

---

## 怎么跑

### 通用第一步

```bash
npm install
```

### ⚠️ 先搞清楚：`npm start` 不能单独用

```
CommandError: No development build (com.haqimi.carcatrn) for this project is installed.
```

看到这个报错，说明你直接跑了 `npm start` 然后按 `i` / `a`。

`npm start` 是 **dev-client 模式**，它只启动 JS 服务器，**前提是设备上已经装过这个 App**。
本项目用了 `react-native-ble-plx` 等原生模块，**Expo Go 跑不了**，所以必须先自己编译安装一次。

**第一次必须先 build，之后才能只用 `npm start`：**

| 目标 | 第一次（编译并安装） | 之后每天 |
|---|---|---|
| iOS 模拟器 | `npx expo run:ios` | `npm start` → 按 `i` |
| iOS 真机 | `npm run ios:device`（插线） | `npm start` |
| 安卓真机/模拟器 | `npm run android:device` | `npm start` → 按 `a` |
| 已有 apk 的安卓机 | `adb install -r <apk路径>` | `npm start` |
| 浏览器 | 不用 build | `npm run web` |

> **只想看 UI、不碰硬件的话，`npx expo run:ios` 最快。**
> 模拟器没有蓝牙，会自动切 Mock —— 而 Mock 是严格按协议写的：
> 喷香真占 10 秒、传图真分块还刻意丢包重传。所以倒计时、忙碌拒绝、
> 图片进度条、CRC 校验**全都能在模拟器上验证**，不用等固件。

---

### 🍎 iOS

| 场景 | 命令 | BLE |
|---|---|---|
| 模拟器（看 UI） | `npx expo run:ios` | ❌ 自动切 Mock |
| **真机联调** | 见下 | ✅ 真实 BLE |

真机必须出 **dev build**，因为 `react-native-ble-plx` 是原生模块，**Expo Go 跑不了**。

#### ⚠️ 先装 CocoaPods，否则会卡住

iOS 编译要 CocoaPods。没装的话 `expo run:ios` 会走到这里**看起来卡死**：

```
CocoaPods CLI not found in your PATH, installing it now.
› Attempting to install CocoaPods CLI with Gem
```

它在用 macOS 系统 Ruby 跑 `gem install cocoapods`，而系统 gem 目录
（`/Library/Ruby/Gems/2.6.0`）**需要 sudo**——它在等一个终端里看不见的密码提示。

按 `Ctrl+C` 中断，改用 Homebrew 装，不碰系统 Ruby、不要 sudo：

```bash
brew install cocoapods
pod --version      # 有输出就成了
```

装完重新跑 `npx expo run:ios` 即可。

**零成本路线：本地 Xcode 直装。** 只要 Mac + Xcode + 免费 Apple ID，不花钱：

```bash
npx expo prebuild --platform ios --clean   # 生成 ios/ 工程，只需首次
npm run ios:device                         # 编译并装到连着线的 iPhone
```

之后每天开工只要 `npm start`，改代码手机即时刷新。

免费 Apple ID 的限制：

| 限制 | 说明 |
|---|---|
| **签名 7 天过期** | 第 8 天 App 闪退，重跑 `npm run ios:device` 即可 |
| 同时最多 3 个 App | 同一免费账号 |
| 只能装到自己连线的手机 | 发给别人见下方「怎么发给别人」 |
| 不能用 TestFlight / Ad Hoc | 这两个都要付费账号（99 美元/年） |

> **EAS 云端打包（`eas build`）需要付费开发者账号**，且 `eas-cli 21.x` 与本项目的
> Expo SDK 52 有版本代差，读 `app.config.ts` 会报
> `Cannot read properties of undefined (reading 'CommonJS')`。
> 当前不用管它——本地 Xcode 路线不经过 eas-cli。
> `eas.json` 和 `build:dev:*` 脚本先留着，将来买了账号再用。

第一次调用蓝牙时系统会弹权限框，文案来自 `app.config.ts` 里的
`NSBluetoothAlwaysUsageDescription`。**这条缺了 App 会直接崩，不是报错是崩。**

### 🤖 Android

| 场景 | 命令 | BLE |
|---|---|---|
| 模拟器（看 UI） | `npx expo run:android` | ❌ 自动切 Mock |
| **真机联调** | 见下 | ✅ 真实 BLE |

Android **没有苹果那套签名限制，分发完全免费**：apk 微信、网盘、U 盘随便发，
对方点开就装，不用登记设备、不用审核、不过期。
**要给别人装 App，这是唯一的免费路径。**

#### 第一次：装构建环境（约 30 分钟，一次性）

```bash
# JDK 17 —— 用 formula 不用 cask，不需要 sudo 密码
# ⚠️ 必须 17，装 21/23 会编译失败
brew install openjdk@17

# Android 命令行工具 —— 不用装完整 Android Studio
brew install --cask android-commandlinetools
```

写进 `~/.zshrc`：

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
```

`source ~/.zshrc` 后装 SDK 组件：

```bash
yes | sdkmanager --licenses
sdkmanager --install "platform-tools" "platforms;android-35" \
  "build-tools;35.0.0" "ndk;26.1.10909125" "cmake;3.22.1"
```

> **NDK 和 CMake 不能省**——mmkv / reanimated / skia 都要编译 C++。
> NDK 版本由 RN 0.76 决定，改版本前先 `grep ndkVersion android/build.gradle`。

自查，三条都有输出才算齐：

```bash
java -version && echo $ANDROID_HOME && adb version
```

#### 出 apk

```bash
npm run android:apk
```

产物按 CPU 架构拆分（单包会有 154 MB，四种架构的原生库全塞在一起）：

| 文件 | 大小 | 发给谁 |
|---|---|---|
| `app-arm64-v8a-release.apk` | **55 MB** | **绝大多数手机发这个**（2017 年后全是 arm64） |
| `app-armeabi-v7a-release.apk` | 45 MB | 老的 32 位设备 |
| `app-x86_64-release.apk` | 59 MB | 安卓模拟器 |

都在 `android/app/build/outputs/apk/release/`。
拆分配置在 [`plugins/withAbiSplit.js`](plugins/withAbiSplit.js)，
**不要直接改 `android/app/build.gradle`**——那是生成物，prebuild 会冲掉。

apk 是**独立的**——JS 已打包进去，不需要连你的电脑，也不会过期。
对方安装时首次要允许「安装未知来源应用」。

> 签名用的是 Expo 默认的 debug keystore，装机、长期使用都没问题。
> 上 Google Play 才需要正式 keystore。

#### ⚠️ 国内网络：先换 Gradle 镜像

首次构建要下 `gradle-8.10.2-all.zip`（217MB）。**官方源 services.gradle.org 在国内实测 0 KB/s**，
而 Gradle wrapper 不支持断点续传、超时就从头再来，会无限失败。

实测速度：

| 源 | 速度 |
|---|---|
| 华为镜像 | **4~10 MB/s** ✅ |
| 腾讯镜像 | 2.2 MB/s |
| 官方 services.gradle.org | 0 KB/s ❌ |

解决办法——手动下好放进 wrapper 缓存，让它跳过下载：

```bash
# 1. 从镜像下（22 秒搞定）
curl -fL -C - --retry 8 --retry-all-errors \
  -o /tmp/gradle-8.10.2-all.zip \
  https://mirrors.huaweicloud.com/gradle/gradle-8.10.2-all.zip

# 2. 校验完整
unzip -tq /tmp/gradle-8.10.2-all.zip && echo OK

# 3. 放进缓存目录，注意文件名必须是最终名（不能是 .part）
D=$(ls -d ~/.gradle/wrapper/dists/gradle-8.10.2-all/*/ | head -1)
rm -f "$D"/*.part "$D"/*.lck
cp /tmp/gradle-8.10.2-all.zip "$D/gradle-8.10.2-all.zip"
```

> 踩过的坑：只把文件命名成 `.part` 是没用的。wrapper 只认最终的 `.zip`，
> 看到没有就重新下载，还会把你补好的 `.part` 清成 0 字节。

依赖下载慢的话，也可以在 `android/build.gradle` 的 `repositories` 里加阿里云镜像。

#### 插线直装（联调用）

```bash
npm run android:device
```

手机先开「开发者选项 → USB 调试」。走 debug 版，改代码即时刷新。

完整流程见 [安卓真机联调手册](docs/plan/android_esp32_debug_guide.md)。

Android 的蓝牙权限模型按版本分裂，代码里已经分好支
（[`src/core/ble/permissions.ts`](src/core/ble/permissions.ts)）：

| 系统版本 | 需要的权限 | 备注 |
|---|---|---|
| Android 12+ (API 31+) | `BLUETOOTH_SCAN` + `BLUETOOTH_CONNECT` | 运行时申请 |
| Android 11- (API ≤30) | `ACCESS_FINE_LOCATION` | **BLE 扫描强制要定位权限** |

⚠️ 搞错这个分支的后果是：**扫描不报错，但永远扫不到任何设备**。
Android 上扫不到时，第一件事是确认权限拿到了。

### 🌐 Web

```bash
npm run web            # http://localhost:8081
npm run web:https      # 需要 https 时用这个
npm run build:web      # 静态产物导出到 dist/
```

Web 的 BLE 走 **Web Bluetooth API**，能不能用取决于浏览器：

| 浏览器 | 能否连设备 |
|---|---|
| Chrome / Edge（桌面：Win / macOS / Linux） | ✅ |
| Chrome（Android） | ✅ |
| **Safari（任何平台）** | ❌ 不支持 |
| **iOS 上的任何浏览器** | ❌ 见下 |
| Firefox | ❌ 不支持 |

> **iOS 为什么全军覆没**：Apple 要求 iOS 上所有浏览器都用 WebKit 内核，
> 所以 iPhone 上的 Chrome 本质还是 Safari。iOS 要连设备**只能用原生 App**。

不支持的浏览器会自动退到 Mock 模式，页面上会写清楚原因，不会白屏。

#### Web BLE 的四条硬限制

这些是 API 层面的限制，不是实现没做完：

1. **必须 HTTPS**（`localhost` 除外）。`http://` 页面下 `navigator.bluetooth` 直接是 `undefined`。
   在局域网上给别人看要配证书，或用 `npm run web:https`。
2. **不能程序化扫描**。网页看不到附近设备列表，只能调 `requestDevice()`
   弹出**浏览器自带**的选择器，用户选中哪台，网页才拿到哪台。
   所以配对页在 web 上按钮写的是「选择设备」而不是「搜索设备」。
3. **必须由用户手势触发**。`requestDevice()` 只能在 click/tap 的调用栈里跑，
   页面加载即扫描、自动重连都做不到。
4. **拿不到 RSSI**，信号强度显示为「—」。刷新页面连接即断开。

排查工具：Chrome 打开 `chrome://bluetooth-internals` 看底层扫描。

---

## BLE 传输层是怎么选的

全在 [`src/core/ble/index.ts`](src/core/ble/index.ts)，规则如下：

```
EXPO_PUBLIC_FORCE_MOCK_TRANSPORT=true  ─────────────────→  Mock（演示兜底开关）
iOS/Android 真机 + dev build           ─────────────────→  BleDeviceTransport
iOS/Android 模拟器 或 Expo Go           ─────────────────→  Mock
浏览器 + Web Bluetooth 可用             ─────────────────→  WebDeviceTransport
浏览器 + Safari / iOS / http            ─────────────────→  Mock
```

**当前用的是哪个，App 里三处都会显示**：首页设备卡的「模拟」角标、
「我的」页 BLE 调试那一行的右侧、以及 BLE 调试页顶部。
演示前扫一眼，别把 Mock 当成真设备讲。

原生模块的隔离靠 Metro 的平台后缀：`platformTransport.ts`（原生）
和 `platformTransport.web.ts`（web）二选一。
**不要在 `index.ts` 里直接 import `bleTransport`**，那样
`react-native-ble-plx` 会被打进 web bundle 直接炸。
存储层同理：`storage/index.ts`（MMKV）vs `storage/index.web.ts`（localStorage）。

已验证：web bundle 里不含 `react-native-ble-plx` / `react-native-mmkv` 的任何代码。

---

## 目录

```
app/                 expo-router 路由，目录即页面
  (tabs)/            首页 / 相册 / 香水 / 我的
  device/            配对、皮肤、⭐BLE 调试
  memory/[id]        记忆详情（远程复现在这里）
  capture            捕捉流程 modal（骨架，动效见 P4）
src/
  core/ble/          ⭐蓝牙
    protocol.ts        协议唯一真源：UUID / 指令码 / base64 / 回包解析
    bleTransport.ts    iOS + Android（react-native-ble-plx）
    webTransport.ts    Web（Web Bluetooth API）
    mockTransport.ts   无蓝牙环境的仿真设备
    permissions.ts     Android 12± 权限分支
    platformTransport[.web].ts   平台二选一，隔离原生模块
  core/storage/      index.ts = MMKV / index.web.ts = localStorage
  services/          业务编排，interface 优先
  store/             Zustand，按域切 slice
  models/            类型 + zod schema
  features/          业务组件
  components/        无状态通用 UI
  theme/             设计令牌，从 Swift 版 1:1 迁移
  mock/              静态假数据
assets/images/       从 Assets.xcassets 迁入
```

---

## 联调怎么用

1. 真机装 dev build（web 上打开 Chrome），打开 App
2. 「我的」→「BLE 调试」，确认顶部传输层**不是** `MOCK`
   - iOS/Android 应显示 `react-native-ble-plx`
   - Web 应显示 `Web Bluetooth API`
3. 「我的」→「设备配对」→「搜索设备」（web 上是「选择设备」）
4. 扫不到就看 BLE 调试页的系统日志。
   **最常见的原因是固件没把 Service UUID 放进主广播包（AdvData）**，
   只放在 scan response 里的话 iOS 永远扫不到。
5. 连上后在 BLE 调试页直接点指令码按钮，绕过所有业务逻辑打到传输层
6. 每条报文都有明文 + 十六进制 + 毫秒时间戳

### 三份联调文档

| 文档 | 给谁 |
|---|---|
| [iPhone 真机联调手册](docs/plan/iphone_esp32_debug_guide.md) | 用 iPhone 调试的人 |
| [安卓真机联调手册](docs/plan/android_esp32_debug_guide.md) | 用安卓调试、或要出 apk 发给别人 |
| [**BLE 协议规范 v2**](ble_protocol.md) | **发给固件同事**（在仓库根目录，GitHub 上可直接看） |
| [**BLE 图片传输协议**](ble_photo_protocol.md) | **发给固件同事**，v2 的扩展，App 侧已实现 |
| [开发计划](dev_plan_carcat.md) | 架构、决策记录、路线图、已知欠账 |

> ⚠️ `docs/` 在 .gitignore 里，这三份不进版本库，需要共享请手动发送。

---

## 命令

| 命令 | 作用 |
|---|---|
| `npm start` | dev client 模式，**要求设备上已装过 dev build** |
| `npx expo run:ios` | 编译并装到 iOS 模拟器（首次必须先跑这个） |
| `npm run web` | 浏览器跑 |
| `npm run web:https` | 浏览器跑（https，Web BLE 需要） |
| `npm run ios:device` | 本地编译装到连线的 iPhone（免费路线） |
| `npm run android:device` | 本地编译装到连线的 Android 手机 |
| `npm run android:apk` | 产出可分发的 release apk（免费） |
| `npm run build:dev:ios` / `:android` | EAS 云端出包（**需付费账号**，暂不可用） |
| `npm run build:web` | 导出静态 web 产物到 `dist/` |
| `npm run typecheck` | `tsc --noEmit`，CI 必过 |
| `npm run lint` | ESLint + Prettier |
| `npm run prebuild` | 重新生成 `ios/` `android/` 原生工程 |

---

## 几个必须知道的坑

- **`npm start` 前必须先 build 过一次**，否则报 `No development build ... is installed`。
  这是 dev-client 模式的固有前提，不是配置错误。
- **`babel.config.js` 里 reanimated plugin 必须是最后一项**。放错位置动画静默失效，不报错。
- **`ios/` 和 `android/` 不进版本库**，由 `expo prebuild` 生成。改原生配置请改 `app.config.ts`。
  改完权限或插件**必须重新出 dev build**，热更新不生效。
- **BLE 单包默认只有 20 字节有效载荷**。当前指令都是单字符没问题，
  P5 上报 JSON 时必须分包，超了会被静默截断——不报错，只丢数据。
- **新增平台相关文件时，`.ts` 和 `.web.ts` 的导出必须完全一致**，改一个就要改另一个。
- **组件里用 selector 订阅 store**，`useStore(s => s.xxx)`，不要 `useStore()` 整包取。
- **图片 `require` 必须是静态字面量**，不能拼字符串。
  新增设备皮肤要同时改 `src/models/deviceSkin.ts` 的映射表。
- **web 上没有触感反馈**，`expo-haptics` 在浏览器里是 no-op（已静默处理，不会报错）。
- **localStorage 只有约 5MB**，web 上相册只存元数据，不要塞照片。

---

## 当前进度

| 阶段 | 状态 |
|---|---|
| P0 工程地基 | ✅ 三端都能 bundle，dev build 待出 |
| P1 令牌 + 数据 + 骨架 | ✅ |
| P2 蓝牙 | ✅ 三端传输层就绪，等固件对接 |
| P3 核心页面 | ✅ 首页/相册/香水/我的/详情/配对/调试 |
| P4 捕捉动效 | ⬜ 只有流程骨架，动效未做 |
| P5 持久化 + 设备能力 | 🟡 存储已接，设备状态上报待协议扩展 |
| P6 后端接入 | ⬜ 后端尚未存在 |
| P7 分发 | ⬜ |
