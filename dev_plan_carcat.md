# 气味相册 · carCatRN 开发计划

> 项目唯一的对外开发计划。放在仓库根目录，随代码走版本控制。
>
> 相关文档：
> [BLE 控制协议 v2](ble_protocol.md) ·
> [BLE 图片传输协议](ble_photo_protocol.md) ·
> [README](README.md)
>
> 最后更新：2026-08-03

---

## 1. 这是什么

车载香氛设备「HaQimi 哈气咪」的手机 App。核心能力三件：

1. **手机蓝牙直连设备喷香**（3 个雾化器，单次 10 秒）
2. **气味记忆相册**——把一段路的风景存成卡片，随时重放当时的香
3. **设备拍照回传**（协议已定，等固件实现）

技术栈：React Native + TypeScript，一套代码出 **iOS / Android / Web**。

**手机与设备之间不经服务器**。BLE 直连，没网也能喷香。
云端同步是后期的事，目前后端一行代码都没有。

---

## 2. 当前状态

| 模块 | 状态 |
|---|---|
| 工程与三端构建 | ✅ iOS / Android / Web 均可 bundle，安卓 APK 已产出 |
| UI 全部页面 | ✅ 首页 / 相册 / 香水 / 我的 / 详情 / 配对 / 调试 / 拍照 |
| BLE 控制协议 v2 | ✅ App 侧实现完毕，**等固件适配** |
| 喷香功能 | ✅ 含 10 秒倒计时、忙碌拒绝、超时兜底 |
| BLE 图片传输 | ✅ App 侧实现完毕，**等固件实现 IMG 特征** |
| 本地持久化 | ✅ MMKV（web 用 localStorage） |
| 捕捉流程动效 | ⬜ 只有状态机骨架，5 步动效未做 |
| 后端 | ❌ 不存在 |
| **真机验证** | ❌ **全部未验证** —— 见 §7 |

代码质量门槛：`tsc --noEmit` 与 `eslint` 均 0 error，每次提交前必过。

---

## 3. 架构

### 3.1 分层

```
app/            expo-router 路由与页面     ← 只读 store、只调 action
src/features/   业务组件
src/components/ 无状态通用 UI
src/theme/      设计令牌
─────────────────────────────────────
src/store/      Zustand，状态唯一源
src/services/   业务编排（interface 优先）
─────────────────────────────────────
src/core/ble        蓝牙（三套传输层实现）
src/core/storage    持久化（平台分流）
src/core/api        HTTP，留空待后端
─────────────────────────────────────
src/models/     类型 + zod schema
src/mock/       静态假数据
```

依赖方向**只能向下**。`models` 不 import 上层，`core` 不 import `features`。

### 3.2 三套传输层，一个接口

`DeviceTransport` 接口后面挂三个实现，按平台和环境自动选：

| 环境 | 实现 |
|---|---|
| iOS / Android 真机（dev build） | `BleDeviceTransport`（react-native-ble-plx） |
| Chrome / Edge 浏览器 | `WebDeviceTransport`（Web Bluetooth API） |
| 模拟器 / Expo Go / Safari / 强制开关 | `MockDeviceTransport` |

**Mock 不是空壳**：它严格按协议 v2 和图片协议行事，喷香真的占 10 秒、
传图真的分块并**刻意丢两块**来验证补传逻辑。所以没有硬件也能在模拟器上
把倒计时、忙碌拒绝、进度条、CRC 校验全部走一遍。

原生模块靠 Metro 的平台后缀隔离（`platformTransport.ts` / `.web.ts`），
web bundle 里不含 ble-plx 和 mmkv 的任何代码——已验证。

### 3.3 三个雾化器

硬件只有 3 个雾化器，装载配置集中在 `src/models/atomizer.ts` 一张表：

| 槽位 | 香水 | 香调 |
|---|---|---|
| 1 | 海岸微风 | 海洋 |
| 2 | 柠檬森林 | 柑橘 |
| 3 | 檀木沉香 | 木质 |

**换香水只改这一处**，首页按钮、香水页、相册重放全从它推导。
没装载的香调（相册里的老卡片可能是「东方」「草本」）**不做静默回落**——
明确告诉用户"机器上没装这个香水"，比偷偷喷成别的味道诚实。

---

## 4. 已定的关键决策

记录**为什么**这么选，避免后来者重新纠结一遍。

| 决策 | 理由 |
|---|---|
| 从 SwiftUI 重写为 RN | 一套代码三端；SwiftUI 版冻结为设计参考 |
| BLE 直连，不经服务器 | 没网也能喷香；后端不存在也不阻塞硬件 demo |
| 控制用文本行协议，不用 JSON | 20 字节 MTU 下 JSON 太奢侈；固件 `strtok` 就能解析 |
| **每条消息必须以 `\n` 结尾** | BLE 通知会粘包/拆包，不按行切分必然出错 |
| **图片走独立二进制特征** | JPEG 含 `0x0A`，塞进行协议会被 LineBuffer 切碎 |
| 图片用 BLE 不用 Wi-Fi | 调参后 1~4 秒够用，不值得为省 2 秒引入整套配网 UX |
| **蓝牙懒加载** | 启动即初始化会崩在启动图上，iOS 还会立刻弹权限框 |
| 分发只走安卓 apk | iOS 免费账号发不给第二个人，付费账号暂无预算 |
| 按 ABI 拆分 APK | 单包 154 MB → 每架构约 45~55 MB |

---

## 5. 协议现状

### 5.1 控制协议 v2 —— [ble_protocol.md](ble_protocol.md)

```
App → 设备   SPRAY 1 / STOP / STATUS / PING
设备 → App   READY 1.0.0 3 / ACK 1 10000 / DONE 1 / BUSY 6200 / ERR SLOT
```

喷香会话状态机（App 侧）：

```
idle ──点击──> pending ──ACK──> spraying ──DONE──> idle
                │                   │
                └ 2秒没ACK ─> idle   └ 时长+3秒没DONE ─> idle（本地兜底）
```

**兜底是必要的**：固件方改动大、来不及同步，可能先不实现 `DONE`。
没有兜底的话按钮会永远锁死。但兜底只防 UI 卡死，不能替代 `DONE`。

### 5.2 图片协议 —— [ble_photo_protocol.md](ble_photo_protocol.md)

```
App → 设备   PHOTO XGA / IMG ACK / IMG RESEND / IMG ABORT
设备 → App   IMG BEGIN <id> <part> <bytes> <chunks> <WxH>
             [二进制块：seq(2B) + payload]  ← 独立特征 6E400004
             IMG END <id> <part> <crc32>
```

**可行性取决于链路参数，不是报文格式**：

| 配置 | 吞吐 | XGA 80KB |
|---|---|---|
| 默认 MTU 23 | 2~5 KB/s | 20~40 秒 |
| MTU 517 + DLE | 20~40 KB/s | 2~4 秒 |
| + 2M PHY | 40~80 KB/s | 1~2 秒 |

所以协议文档的重点是四个杠杆：**MTU 517、DLE、2M PHY、传输期间 15ms 连接间隔**。
最后一项 iOS 上 App 无权设置，**必须固件请求**。

---

## 6. 路线图

### 已完成

| 阶段 | 内容 |
|---|---|
| P0 | 工程地基，三端 bundle 通过 |
| P1 | 设计令牌 / 数据模型 / Mock 数据（从 SwiftUI 1:1 迁移） |
| P2 | BLE 控制协议 v2，三套传输层 |
| P3 | 全部核心页面 |
| P5a | 本地持久化（MMKV / localStorage） |
| — | 喷香键 + 10 秒倒计时 |
| — | 图片传输 App 侧 |
| — | ABI 拆分 |

### 待做

| 优先级 | 内容 | 阻塞在谁 |
|---|---|---|
| **P0** | **真机验证全流程** | 我们自己，见 §7 |
| **P0** | 固件实现控制协议 v2 | 固件方 |
| P1 | 固件实现图片协议 | 固件方（先评估可行性） |
| P2 | 捕捉流程 5 步动效（Skia + Reanimated） | 我们，约 3 天 |
| P2 | 设备状态上报：电量、香水余量 | 协议扩展 + 固件 |
| P3 | 后端接入 | 后端尚不存在 |
| P3 | iOS 分发（TestFlight） | 需付费开发者账号 |

---

## 7. ⚠️ 最大的风险：全部未经真机验证

**到目前为止，所有代码都只通过了类型检查、静态检查和打包，
没有在真机上连过一次真实的 ESP32。**

这意味着下面这些都是"应该能工作"而非"已验证能工作"：

- BLE 扫描能否发现设备（取决于固件广播包是否带 Service UUID）
- 喷香指令的收发时序
- 图片分块、丢包补传、CRC 校验
- MTU 能否协商到 517
- Android 12± 两套权限模型
- 厂商省电策略下的后台保活

**下一步最该做的不是加功能，是把 APK 装到手机上跑一遍。**
验收清单见两份联调手册（在 `docs/plan/`，未纳入版本库）。

---

## 8. 已知欠账

| 项 | 说明 |
|---|---|
| 捕捉动效未做 | `app/capture.tsx` 只有流程骨架，5 步动效是空的 |
| 香水余量是假的 | 本地按固定值扣减，真值要等固件上报 |
| AI 对话是预设脚本 | 真 AI 调香需要后端 |
| 订阅页无内购 | 纯展示，实际支付要 App Store 内购能力 |
| 图标与启屏是占位图 | 从产品图缩放来的，上架前必须换 |
| 无 CI | 每次都靠本地跑 tsc/lint，建议加 GitHub Actions |
| `docs/` 未纳入版本库 | 开发计划与联调手册在本地，需要手动共享 |

---

## 9. 怎么参与

```bash
npm install

# 模拟器看 UI（自动走 Mock 蓝牙，能测完整交互）
npm start

# 安卓真机 / 出 apk
npm run android:device
npm run android:apk       # → android/app/build/outputs/apk/release/app-arm64-v8a-release.apk

# iOS 真机（需 Mac + Xcode）
npx expo prebuild --platform ios --clean && npm run ios:device

# 提交前必过
npm run typecheck && npm run lint
```

环境搭建、国内 Gradle 镜像、各平台坑位见 [README](README.md)。

## 2026-11-25 品牌标志接入

- 启动图标、启动屏和关于页复用石墨灰彩尾标志，Android 自适应图标分离前景与瓷白底。
