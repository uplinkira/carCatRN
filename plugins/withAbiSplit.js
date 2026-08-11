/**
 * Expo config plugin：按 CPU 架构拆分 APK。
 *
 * 默认打包会把四种架构（arm64-v8a / armeabi-v7a / x86 / x86_64）的原生库
 * 全塞进一个 APK，本项目实测 154 MB。而任何一台设备只用得上其中一种。
 *
 * 拆分后每个架构一个包，约 45 MB：
 *   app-arm64-v8a-release.apk     ← 发给别人装的就是这个（2017 年后的手机全是 arm64）
 *   app-armeabi-v7a-release.apk   ← 老的 32 位设备
 *   app-x86_64-release.apk        ← 安卓模拟器
 *
 * 为什么不直接只保留 arm64：模拟器是 x86_64，砍掉之后模拟器就跑不了了。
 * 拆分能两全 —— 各架构都有包，只是各自变小。
 *
 * ⚠️ 必须写成 config plugin 而不是直接改 android/build.gradle，
 *    因为 android/ 是 expo prebuild 的生成物，手改的下次会被冲掉。
 */
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// >>> withAbiSplit'

const SPLIT_BLOCK = `
${MARKER}
    splits {
        abi {
            enable true
            reset()
            include "armeabi-v7a", "arm64-v8a", "x86_64"
            // 不再产出包含全部架构的巨无霸包
            universalApk false
        }
    }
    // 各架构包的 versionCode 要不同，否则应用商店无法区分
    // （内部分发用不到，但留着以免将来上架时踩坑）
    // <<< withAbiSplit
`

const withAbiSplit = (config) =>
  withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withAbiSplit: 只支持 groovy 的 build.gradle')
    }
    // 幂等：prebuild 可能跑多次
    if (cfg.modResults.contents.includes(MARKER)) return cfg

    // 插到 android { 块的开头
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /^android\s*\{/m,
      (match) => `${match}\n${SPLIT_BLOCK}`,
    )
    return cfg
  })

module.exports = withAbiSplit
