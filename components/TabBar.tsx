import { usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CountBadge, FriendsIcon, HomeIcon, StickerBookIcon, WineGlassIcon } from "@/components/NavIcons";
import { myFriends } from "@/lib/social";
import { haptic } from "@/lib/haptics";
import { trackTab } from "@/lib/analytics";

/**
 * Bottom tab bar for the phone app (2026-12-09): the four main places,
 * where a thumb can reach them. Not shown on web.
 */
export const TAB_ROUTES = ["/", "/history", "/stickers", "/friends"];

const TABS = [
  { path: "/", label: "Home", icon: <HomeIcon /> },
  { path: "/history", label: "Patterns", icon: <WineGlassIcon /> },
  { path: "/stickers", label: "Stickers", icon: <StickerBookIcon size={27} /> },
  { path: "/friends", label: "Friends", icon: <FriendsIcon /> },
] as const;

export function TabBar() {
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Friend requests waiting, shown as a count on Friends (2026-12-10).
  const [requests, setRequests] = useState(0);
  useEffect(() => {
    void myFriends().then((fs) => setRequests(fs.filter((f) => f.status === "pending" && f.incoming).length));
  }, [path]);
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
                width: 64,
                height: 38,
                borderRadius: 19,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: active ? "rgba(142,92,184,0.16)" : "transparent",
                opacity: active ? 1 : 0.75,
              }}
            >
              {/* Bigger icons and labels (2026-12-21), easier to see and hit. */}
              <View style={{ transform: [{ scale: 1.2 }] }}>{t.icon}</View>
              {t.path === "/friends" && <CountBadge n={requests} />}
            </View>
            <Text style={{ fontFamily: active ? "Roboto_Bold" : "Roboto_Medium", fontSize: 13, color: active ? "#8E5CB8" : "#6B5B44" }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
