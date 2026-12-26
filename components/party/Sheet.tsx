import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, ScrollView, type ScrollViewInstance, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { BackIcon, Btn, CREAM, InfoIcon, InSheet, NIGHT, RED, ScrollLock, SUB } from "@/components/party/ui";

/**
 * The frame every booth and the invitation share (2026-12-21): a picture on
 * the night sky, then one cream sheet with a title, one line and one main
 * button. The how-to and the small print sit behind the (i).
 */
export function SheetScreen({
  art,
  title,
  line,
  children,
  back,
  info,
  sky = ["#1F1E4B", "#3A3272"],
  playing,
}: {
  /** Draws the picture for a box this wide and tall. */
  art: (w: number, h: number) => ReactNode;
  title: string;
  line?: string;
  children: ReactNode;
  back?: () => void;
  /** What the (i) opens. Leave it out and there's no (i). */
  info?: ReactNode;
  sky?: [string, string];
  /** A game is on: the picture and title go away, so the game gets the screen. */
  playing?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [scrollOn, setScrollOn] = useState(true);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Flip the native prop right away, then the state, so the page can't start
  // moving under a drawing finger before React re-renders.
  const lock = useRef((on: boolean) => {
    (scrollRef.current as unknown as { setNativeProps?: (p: object) => void } | null)?.setNativeProps?.({ scrollEnabled: on });
    setScrollOn(on);
  });
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [playing]);

  const y = useRef(new Animated.Value(0)).current;
  const goBack = back ?? (() => (router.canGoBack() ? router.back() : router.replace("/party")));
  const artH = Math.round(Math.min(width * 0.82, height * 0.4, 400));
  const top = playing ? 48 : artH;
  return (
    <View style={{ flex: 1, backgroundColor: sky[0] }}>
      <Svg style={{ position: "absolute", left: 0, top: 0 }} width={width} height={height} pointerEvents="none">
        <Defs>
          <LinearGradient id="night" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky[0]} />
            <Stop offset="0.6" stopColor={sky[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#night)" />
        {[62, 118, 282, 372, 84, 330].map((x, i) => (
          <Circle key={x} cx={(x / 390) * width} cy={insets.top + [49, 19, 9, 51, 90, 120][i]} r={1.6} fill="#fff" opacity={0.7} />
        ))}
      </Svg>
      <ScrollLock.Provider value={lock.current}>
        {/* The page scrolls up so the keyboard never covers a text box. */}
        <Animated.ScrollView
          ref={scrollRef}
          scrollEnabled={scrollOn}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1 }}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true })}
        >
          {/* box-none so the host's speech bubble can be tapped (2026-12-26). */}
          <View pointerEvents="box-none" style={{ height: insets.top + top, alignItems: "center", overflow: "hidden" }}>
            {!playing && <View pointerEvents="box-none" style={{ width: Math.min(width, 640), height: artH, marginTop: insets.top }}>{art(Math.min(width, 640), artH)}</View>}
          </View>
          <View style={{ flexGrow: 1, backgroundColor: CREAM, borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingTop: playing ? 16 : 28, paddingBottom: insets.bottom + 32 }}>
            <View style={{ width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: playing ? 14 : 24 }}>
              {!playing && (
                <View style={{ marginBottom: 24 }}>
                  <Text accessibilityRole="header" className="text-center font-display font-bold" style={{ color: RED, fontSize: 36, lineHeight: 41, letterSpacing: -0.4 }}>
                    {title}
                  </Text>
                  {!!line && (
                    <Text className="text-center font-body" style={{ color: SUB, fontSize: 20, lineHeight: 27, marginTop: 6 }}>
                      {line}
                    </Text>
                  )}
                </View>
              )}
              <InSheet.Provider value>
                <View style={{ gap: 26 }}>{children}</View>
              </InSheet.Provider>
            </View>
          </View>
        </Animated.ScrollView>
      </ScrollLock.Provider>

      {/* Back and (i) stay put; the strip behind them fades in as you scroll. */}
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: 0, paddingTop: insets.top }}>
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: sky[0], opacity: y.interpolate({ inputRange: [artH * 0.5, artH * 0.85], outputRange: [0, 1], extrapolate: "clamp" }) }} />
        <View pointerEvents="box-none" className="flex-row items-center justify-between" style={{ paddingHorizontal: 6, height: 48 }}>
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" className="items-center justify-center" style={{ width: 44, height: 44 }}>
            <BackIcon />
          </Pressable>
          {!!info && (
            <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="How it works" className="items-center justify-center" style={{ width: 44, height: 44 }}>
              <InfoIcon />
            </Pressable>
          )}
        </View>
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20 }}>
          <Pressable accessibilityLabel="Close" onPress={() => setOpen(false)} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: NIGHT, opacity: 0.8 }} />
          <View style={{ width: "100%", maxWidth: 460, maxHeight: height * 0.8, backgroundColor: CREAM, borderRadius: 30, padding: 24 }}>
            <Text accessibilityRole="header" className="text-center font-display font-bold" style={{ color: RED, fontSize: 28, lineHeight: 34 }}>
              How it works
            </Text>
            <ScrollView style={{ marginTop: 14, flexGrow: 0 }}>
              <View style={{ gap: 12 }}>{info}</View>
            </ScrollView>
            <View style={{ marginTop: 20 }}>
              <Btn label="OK" onPress={() => setOpen(false)} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
