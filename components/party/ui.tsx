import { useRouter } from "expo-router";
import { createContext, type ReactNode, useContext, useState, useRef } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path, SvgXml } from "react-native-svg";

import { PARTY_HOST, PARTY_ICON } from "@/lib/partyArt";
import { CRAFT_HOST } from "@/lib/craftHost";

/** Crystal — shared look for the Sticker Party screens (2026-12-16). */

export const NAVY = "#2B2A5E";
export const NAVY2 = "#4A3F78";
/** The night sky behind the squares and booths. */
export const NIGHT = "#1F1E4B";
export const CREAM = "#FFF9EE";
export const INK = "#2A1E30";
export const RED = "#B5443A";
export const GOLD = "#FFD86B";
export const SUB = "#6B5B44";

const SNOW = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice">${Array.from({ length: 34 }, (_, i) => {
  const x = (i * 97) % 390;
  const y = (i * 53) % 300;
  const r = 1 + (i % 3);
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${0.25 + (i % 4) * 0.12}"/>`;
}).join("")}</svg>`;

/** Lets a drawing area stop the page from scrolling while a finger is down
 * (Sticker Craft on phones, 2026-12-20). Call with false on touch, true on lift. */
export const ScrollLock = createContext<(on: boolean) => void>(() => {});
export const usePageScroll = () => useContext(ScrollLock);

export function PartyScreen({
  children,
  back,
  backLabel = "← Back",
  scroll = true,
  bg = NAVY,
  backdrop,
  maxWidth = 560,
  noBack,
}: {
  children: ReactNode;
  back?: () => void;
  backLabel?: string;
  scroll?: boolean;
  bg?: string;
  /** Art that stays put behind the page while it scrolls (2026-12-17). */
  backdrop?: ReactNode;
  /** The page column's width. The market map is wider on the web. */
  maxWidth?: number;
  /** The page draws its own back button (the market map, 2026-12-20). */
  noBack?: boolean;
}) {
  const router = useRouter();
  const [scrollOn, setScrollOn] = useState(true);
  // Same trick as the sticker book: flip the native prop right away, then the
  // state, so the scroll view can't start moving before React re-renders.
  const scrollRef = useRef<any>(null);
  const lockRef = useRef((on: boolean) => {
    scrollRef.current?.setNativeProps?.({ scrollEnabled: on });
    setScrollOn(on);
  });
  const goBack = back ?? (() => (router.canGoBack() ? router.back() : router.replace("/")));
  const inner = (
    <View style={{ width: "100%", maxWidth, alignSelf: "center", paddingHorizontal: 18, paddingBottom: 48 }}>
      {!noBack && (
        <Pressable onPress={goBack} className="mb-2 mt-2 self-start px-1 py-2" accessibilityRole="button">
          <Text className="font-body text-[18px] font-bold" style={{ color: "#E8DDF5" }}>
            {backLabel}
          </Text>
        </Pressable>
      )}
      {children}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: 300 }} pointerEvents="none">
        <SvgXml xml={SNOW} width="100%" height="100%" />
      </View>
      {backdrop}
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <ScrollLock.Provider value={lockRef.current}>
          {/* The page scrolls up so the keyboard never covers a text box (2026-12-21). */}
          {scroll ? <ScrollView ref={scrollRef} scrollEnabled={scrollOn} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>{inner}</ScrollView> : inner}
        </ScrollLock.Provider>
      </SafeAreaView>
    </View>
  );
}

/** A plain text button, for the second thing you can do on a screen. */
export const LinkBtn = ({ label, onPress, color = INK, disabled }: { label: string; onPress: () => void; color?: string; disabled?: boolean }) => (
  <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" className="items-center self-center" style={{ paddingVertical: 10, paddingHorizontal: 16, opacity: disabled ? 0.5 : 1 }}>
    <Text className="text-center font-body font-bold" style={{ color, fontSize: 19 }}>
      {label}
    </Text>
  </Pressable>
);

/** The party's plain white icons: back, your party card, and (i). */
export const BackIcon = ({ color = "#FFF7EC" }: { color?: string }) => (
  <Svg width={28} height={28} viewBox="0 0 28 28">
    <Path d="M18 5L9 14l9 9" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
export const TicketIcon = ({ color = "#FFF7EC" }: { color?: string }) => (
  <Svg width={30} height={24} viewBox="0 0 30 24">
    <Path d="M2 3h26v6a3 3 0 0 0 0 6v6H2v-6a3 3 0 0 0 0-6z" fill="none" stroke={color} strokeWidth={2.3} strokeLinejoin="round" />
  </Svg>
);
export const SoundIcon = ({ on, color = "#FFF7EC" }: { on: boolean; color?: string }) => (
  <Svg width={30} height={28} viewBox="0 0 30 28">
    <Path d="M3 10.5v7h5l7 6v-19l-7 6z" fill={on ? color : "none"} stroke={color} strokeWidth={2.3} strokeLinejoin="round" />
    <Path d={on ? "M19.5 10q3 4 0 8M23.5 6.5q6 7.5 0 15" : "M20 10.5l7 7M27 10.5l-7 7"} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
  </Svg>
);
export const InfoIcon = ({ color = "#FFF7EC" }: { color?: string }) => (
  <Svg width={28} height={28} viewBox="0 0 28 28">
    <Circle cx={14} cy={14} r={11.5} fill="none" stroke={color} strokeWidth={2.2} />
    <Path d="M14 13v6.5M14 8.6v.2" stroke={color} strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

export const Loading = () => (
  <View style={{ flex: 1, backgroundColor: NAVY, alignItems: "center", justifyContent: "center" }}>
    <ActivityIndicator color={GOLD} />
  </View>
);

/** True on the cream sheet of a booth or the invitation (2026-12-21). There a
 *  Card is a plain section with no box, and type is bigger and centered. */
export const InSheet = createContext(false);

export const Kicker = ({ children, color = GOLD, center }: { children: ReactNode; color?: string; center?: boolean }) => {
  const flat = useContext(InSheet);
  if (flat)
    return (
      <Text className="text-center font-body font-bold" style={{ color: INK, fontSize: 21, lineHeight: 27 }}>
        {children}
      </Text>
    );
  return (
    <Text className="font-body text-[13px] font-bold uppercase" style={{ color, letterSpacing: 1.4, textAlign: center ? "center" : "left" }}>
      {children}
    </Text>
  );
};

export const Title = ({ children, color = "#FFF7EC", center, size = 30 }: { children: ReactNode; color?: string; center?: boolean; size?: number }) => (
  <Text className="font-display font-medium" style={{ color, fontSize: size, lineHeight: size * 1.15, textAlign: center ? "center" : "left" }}>
    {children}
  </Text>
);

export const Body = ({ children, color = INK, center, style }: { children: ReactNode; color?: string; center?: boolean; style?: object }) => {
  const flat = useContext(InSheet);
  return (
    <Text className="font-body" style={[{ color, fontSize: flat ? 18 : 17, lineHeight: 25, textAlign: center || flat ? "center" : "left" }, style]}>
      {children}
    </Text>
  );
};

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => {
  const flat = useContext(InSheet);
  return <View style={[flat ? null : { backgroundColor: CREAM, borderRadius: 26, padding: 18 }, style]}>{children}</View>;
};

export function Btn({
  label,
  onPress,
  color = RED,
  text = "#fff",
  disabled,
  outline,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  text?: string;
  disabled?: boolean;
  outline?: boolean;
}) {
  const flat = useContext(InSheet);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className="items-center justify-center"
      style={{
        backgroundColor: outline ? "transparent" : color,
        borderWidth: outline || (flat && color === "#fff") ? 2 : 0,
        borderColor: "#E2D7C4",
        borderRadius: 20,
        minHeight: flat ? 62 : 56,
        paddingVertical: 10,
        paddingHorizontal: 16,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text className="text-center font-body font-bold" style={{ color: outline ? INK : text, fontSize: flat ? 21 : 19 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A grape host or booth picture from the mockups. */
export const Host = ({ booth, size = 120 }: { booth: string; size?: number }) => {
  const xml = PARTY_HOST[booth] ?? (booth === "craft" ? CRAFT_HOST : undefined);
  return xml ? <SvgXml xml={xml} width={size} height={size * (128 / 120)} /> : null;
};

export const Icon = ({ booth, size = 120 }: { booth: string; size?: number }) =>
  PARTY_ICON[booth] ? <SvgXml xml={PARTY_ICON[booth]} width={size} height={size * (150 / 180)} /> : null;

/** A speech bubble for a host. */
export const Bubble = ({ children }: { children: ReactNode }) => (
  <View style={{ backgroundColor: CREAM, borderRadius: 18, borderWidth: 2, borderColor: INK, paddingHorizontal: 12, paddingVertical: 10, flexShrink: 1 }}>
    <Text className="font-display" style={{ color: INK, fontSize: 18, lineHeight: 24 }}>
      {children}
    </Text>
  </View>
);

/** Progress toward the friends a party needs (2, so 3 people with you). */
export function FriendBar({ have, need = 2 }: { have: number; need?: number }) {
  return (
    <View>
      <View className="flex-row" style={{ gap: 6 }}>
        {Array.from({ length: need }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: i < have ? "#4E7E5C" : "#E2D7C4" }} />
        ))}
      </View>
      <Text className="mt-2 text-center font-body text-[17px] font-bold" style={{ color: have >= need ? "#3F6B4C" : SUB }}>
        {have >= need ? `${have} friend${have === 1 ? " is" : "s are"} going. You're in!` : `${have} of ${need} friends going.`}
      </Text>
    </View>
  );
}

/**
 * An (i) button (2026-12-20). The details stay hidden until you tap it. On
 * the web, hovering shows them too; a click keeps them open.
 */
export function Info({ label, children, color = SUB, light, style }: { label?: string; children: ReactNode; color?: string; light?: boolean; style?: ViewStyle }) {
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const open = pinned || hover;
  const fg = light ? "#E8DDF5" : color;
  return (
    <View style={style}>
      <Pressable
        onPress={() => setPinned((v) => !v)}
        onHoverIn={Platform.OS === "web" ? () => setHover(true) : undefined}
        onHoverOut={Platform.OS === "web" ? () => setHover(false) : undefined}
        accessibilityRole="button"
        accessibilityLabel={open ? `Hide ${label ?? "info"}` : `Show ${label ?? "info"}`}
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        className="flex-row items-center self-start"
        style={{ gap: 5 }}
      >
        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: fg, alignItems: "center", justifyContent: "center", backgroundColor: open ? fg : "transparent" }}>
          <Text style={{ color: open ? (light ? NAVY : "#fff") : fg, fontSize: 11, fontWeight: "900", fontStyle: "italic", lineHeight: 13 }}>i</Text>
        </View>
        {!!label && (
          <Text className="font-body text-xs font-bold" style={{ color: fg }}>
            {label}
          </Text>
        )}
      </Pressable>
      {open && (
        <View style={{ marginTop: 6 }}>
          {typeof children === "string" ? (
            <Text className="font-body text-[13px]" style={{ color: light ? "#E8DDF5" : INK, lineHeight: 19 }}>
              {children}
            </Text>
          ) : (
            children
          )}
        </View>
      )}
    </View>
  );
}
