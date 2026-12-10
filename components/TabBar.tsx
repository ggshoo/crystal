import { usePathname, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FriendsIcon, HomeIcon, StickerBookIcon, WineGlassIcon } from "@/components/NavIcons";
import { haptic } from "@/lib/haptics";
import { trackTab } from "@/lib/analytics";

/**
 * Bottom tab bar for the phone app (2026-12-09): the four main places,
 * where a thumb can reach them. Not shown on web.
 */
export const TAB_ROUTES = ["/", "/history", "/stickers", "/friends"];

const TABS = [
  { path: "/", label: "Home", icon: <HomeIcon /> },
  { path: "/history", label: "History", icon: <WineGlassIcon /> },
  { path: "/stickers", label: "Stickers", icon: <StickerBookIcon size={27} /> },
  { path: "/friends", label: "Friends", icon: <FriendsIcon /> },
] as const;

export function TabBar({ badge }: { badge?: string }) {
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: "row",
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 8,
        backgroundColor: "rgba(255,250,242,0.97)",
        borderTopWidth: 1,
        borderTopColor: "rgba(74,52,72,0.08)",
      }}
    >
      {TABS.map((t) => {
        const active = path === t.path;
        return (
          <Pressable
            key={t.path}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (active) return;
              haptic.tap();
              trackTab(t.label);
              router.navigate(t.path);
            }}
            style={{ flex: 1, alignItems: "center", gap: 3 }}
          >
            <View
              style={{
                width: 56,
                height: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: active ? "rgba(142,92,184,0.16)" : "transparent",
                opacity: active ? 1 : 0.75,
              }}
            >
              {t.icon}
              {badge === t.path && (
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    right: 10,
                    width: 11,
                    height: 11,
                    borderRadius: 6,
                    backgroundColor: "#E8826F",
                    borderWidth: 2,
                    borderColor: "#FFFAF2",
                  }}
                />
              )}
            </View>
            <Text style={{ fontFamily: active ? "Roboto_Bold" : "Roboto_Medium", fontSize: 11, color: active ? "#8E5CB8" : "#6B5B44" }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
