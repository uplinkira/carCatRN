module.exports = function (api) {
  api.cache(true)
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'react' }]],
    plugins: [
      // ⚠️ react-native-reanimated/plugin 必须是数组的最后一项。
      // 放错位置会导致所有 Reanimated 动画静默失效，且不报错，极难排查。
      'react-native-reanimated/plugin',
    ],
  }
}
