const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

module.exports = withNativeWind(config, {
  input: "./global.css",
  // Phones default to a 14px rem, which made every text size ~12% smaller
  // than on web. Match web so sizes are the same everywhere (2026-12-09).
  inlineRem: 16,
});
