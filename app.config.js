/**
 * Android-only settings, on top of app.json (2026-12-21).
 *
 * They live here, behind CRYSTAL_ANDROID=1, and not in app.json, because any
 * change to app.json gives the iPhone app a new native fingerprint, and then
 * `eas update` stops reaching the iPhone build people already have.
 *
 * The "android" profile in eas.json sets CRYSTAL_ANDROID for builds. For an
 * Android update, put it in front of the command (docs/4-engineering/ANDROID.md).
 */
module.exports = ({ config }) => {
  if (process.env.CRYSTAL_ANDROID !== "1") return config;
  return {
    ...config,
    android: {
      ...config.android,
      // Updates only reach Android builds with the same native code.
      runtimeVersion: { policy: "fingerprint" },
      // Crystal doesn't record sound, draw over other apps or open files.
      blockedPermissions: [
        "android.permission.RECORD_AUDIO",
        "android.permission.SYSTEM_ALERT_WINDOW",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
      ],
    },
    plugins: config.plugins.map((p) =>
      Array.isArray(p) && p[0] === "expo-notifications"
        ? // Android draws this as a flat white shape in the status bar.
          [p[0], { ...p[1], icon: "./assets/notification-icon.png" }]
        : p
    ),
  };
};
