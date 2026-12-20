/**
 * Crystal — the elf band (2026-12-20). Three elves in the top left corner of
 * the market: a drummer, a fiddler and a horn player. While the market music
 * plays they play along and a bubble says what's on ("playing Jingle
 * Bells…"). With no music they stand still and the bubble goes away.
 */
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Text, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { onMusic, SONG_TITLE } from "@/lib/partySound";

// Same as CREAM and INK in ui.tsx (kept here so ui.tsx can import this file).
const CREAM = "#FFF9EE";
const INK = "#2A1E30";
const EW = 34;
const EH = 50;

/** One elf: hat, ears, face, tunic. Colors vary per elf. */
function Elf({ hat, tunic }: { hat: string; tunic: string }) {
  return (
    <Svg width={EW} height={EH} viewBox="0 0 34 50">
      {/* hat with a bell on the tip */}
      <Path d="M8 17 Q12 2 26 4 Q20 8 26 17 Z" fill={hat} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      <Circle cx={26.5} cy={4} r={2.4} fill="#FFD86B" stroke={INK} strokeWidth={1.2} />
      <Rect x={6.5} y={15} width={21} height={4} rx={2} fill="#fff" stroke={INK} strokeWidth={1.2} />
      {/* ears */}
      <Path d="M7 22 L2 18 L7.5 26 Z" fill="#F6C9A8" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      <Path d="M27 22 L32 18 L26.5 26 Z" fill="#F6C9A8" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      {/* face */}
      <Circle cx={17} cy={24} r={9} fill="#F9D7BC" stroke={INK} strokeWidth={1.5} />
      <Circle cx={13.8} cy={23.5} r={1.2} fill={INK} />
      <Circle cx={20.2} cy={23.5} r={1.2} fill={INK} />
      <Ellipse cx={12} cy={26.5} rx={1.8} ry={1.1} fill="#F28FA6" opacity={0.7} />
      <Ellipse cx={22} cy={26.5} rx={1.8} ry={1.1} fill="#F28FA6" opacity={0.7} />
      <Path d="M14.8 27.5 Q17 29.6 19.2 27.5" fill="none" stroke={INK} strokeWidth={1.2} strokeLinecap="round" />
      {/* tunic with a zigzag collar, belt and boots */}
      <Path d="M9 48 L10 34 Q17 31 24 34 L25 48 Z" fill={tunic} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M10 34 L13 37 L15.5 34 L18.5 37 L21 34 L24 37" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
      <Rect x={9.6} y={41} width={15} height={2.6} fill={INK} />
      <Rect x={15.4} y={40.7} width={3.2} height={3.2} fill="#FFD86B" />
    </Svg>
  );
}

function useBeat(ms: number, on: boolean) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) {
      v.stopAnimation();
      Animated.timing(v, { toValue: 0, duration: 200, useNativeDriver: true }).start();
      return;
    }
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    l.start();
    return () => l.stop();
  }, [v, ms, on]);
  return v;
}

/** A little ♪ that floats up and fades. */
function Note({ x, delay, on }: { x: number; delay: number; on: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    const l = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    l.start();
    return () => {
      l.stop();
      v.setValue(0);
    };
  }, [v, delay, on]);
  if (!on) return null;
  return (
    <Animated.Text
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x,
        top: 6,
        fontSize: 13,
        color: "#FFD86B",
        fontWeight: "900",
        opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -22] }) }, { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 4, -2] }) }],
      }}
    >
      ♪
    </Animated.Text>
  );
}

/** blink: the bubble shows for 6 seconds, then hides for 14, so it doesn't
 *  sit on top of a booth for long (phones, 2026-12-20). */
export function ElfBand({ blink }: { blink?: boolean } = {}) {
  const [music, setMusic] = useState<"song" | "jingle" | null>(null);
  useEffect(() => onMusic(setMusic), []);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!blink || !music) return;
    setShown(true);
    let on = true;
    let t: ReturnType<typeof setTimeout>;
    const flip = () => {
      on = !on;
      setShown(on);
      t = setTimeout(flip, on ? 6000 : 14000);
    };
    t = setTimeout(flip, 6000);
    return () => clearTimeout(t);
  }, [blink, music]);
  const on = !!music;
  const beat = useBeat(520, on);
  const slow = useBeat(1040, on);

  // Each elf bobs to the beat, a little out of step with the next.
  const bob = (k: number) => ({
    transform: [
      { translateY: (k % 2 ? slow : beat).interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
      { rotate: slow.interpolate({ inputRange: [0, 1], outputRange: k === 1 ? ["4deg", "-4deg"] : ["-3deg", "3deg"] }) },
    ],
  });

  return (
    <View pointerEvents="none" accessibilityLabel={music ? `The elf band is playing ${SONG_TITLE[music]}` : "The elf band is resting"} style={{ flexDirection: "row", alignItems: "flex-start" }}>
      <View style={{ width: EW * 3 + 4, height: EH + 4, flexDirection: "row" }}>
        {/* Drummer: a drum in front, the stick taps. */}
        <Animated.View style={[{ width: EW, height: EH }, bob(0)]}>
          <Elf hat="#B5443A" tunic="#4E7E5C" />
          <View style={{ position: "absolute", left: 6, top: 35 }}>
            <Svg width={22} height={15} viewBox="0 0 22 15">
              <Rect x={1} y={3} width={20} height={11} rx={2} fill="#B5443A" stroke={INK} strokeWidth={1.3} />
              <Ellipse cx={11} cy={3.5} rx={10} ry={2.6} fill="#FFF3DD" stroke={INK} strokeWidth={1.3} />
              <Path d="M2 6 L7 13 L12 6 L17 13 L20 7" fill="none" stroke="#FFD86B" strokeWidth={1.2} />
            </Svg>
          </View>
          <Animated.View
            style={{
              position: "absolute",
              left: 14,
              top: 26,
              width: 24,
              height: 3,
              transform: [{ rotate: beat.interpolate({ inputRange: [0, 1], outputRange: ["-40deg", "10deg"] }) }],
            }}
          >
            <View style={{ position: "absolute", left: 12, width: 12, height: 3, borderRadius: 2, backgroundColor: "#8A6446" }} />
            <View style={{ position: "absolute", left: 21, top: -1, width: 5, height: 5, borderRadius: 3, backgroundColor: "#FFF3DD", borderWidth: 1, borderColor: INK }} />
          </Animated.View>
        </Animated.View>

        {/* Fiddler: the bow saws back and forth. */}
        <Animated.View style={[{ width: EW, height: EH, marginLeft: 2 }, bob(1)]}>
          <Elf hat="#4E7E5C" tunic="#B5443A" />
          <View style={{ position: "absolute", left: 13, top: 29 }}>
            <Svg width={18} height={14} viewBox="0 0 18 14">
              <G transform="rotate(-25 9 7)">
                <Ellipse cx={7} cy={8} rx={6} ry={4.2} fill="#B9773E" stroke={INK} strokeWidth={1.2} />
                <Rect x={12} y={6.8} width={6} height={2.2} fill={INK} />
              </G>
            </Svg>
          </View>
          <Animated.View
            style={{
              position: "absolute",
              left: 8,
              top: 31,
              width: 18,
              height: 2,
              backgroundColor: "#E8DDF5",
              borderRadius: 1,
              transform: [{ translateX: beat.interpolate({ inputRange: [0, 1], outputRange: [-5, 5] }) }, { rotate: "35deg" }],
            }}
          />
        </Animated.View>

        {/* Horn player: the horn tilts up on the beat. */}
        <Animated.View style={[{ width: EW, height: EH, marginLeft: 2 }, bob(2)]}>
          <Elf hat="#2B2A5E" tunic="#F2D27A" />
          <Animated.View
            style={{
              position: "absolute",
              left: 16,
              top: 24,
              transform: [{ rotate: beat.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-18deg"] }) }],
            }}
          >
            <Svg width={20} height={12} viewBox="0 0 20 12">
              <Rect x={0} y={4.5} width={11} height={3} fill="#FFD86B" stroke={INK} strokeWidth={1} />
              <Path d="M11 4 L19 0.5 L19 11.5 L11 8 Z" fill="#FFD86B" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        </Animated.View>

        <Note x={10} delay={0} on={on} />
        <Note x={48} delay={600} on={on} />
        <Note x={92} delay={1200} on={on} />
      </View>

      {music && shown && (
        <View style={{ marginLeft: 2, marginTop: 4 }}>
          {/* the bubble's tail points back at the band */}
          <View style={{ position: "absolute", left: -5, top: 12, width: 10, height: 10, backgroundColor: CREAM, borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderColor: INK, transform: [{ rotate: "45deg" }] }} />
          <View style={{ backgroundColor: CREAM, borderRadius: 12, borderWidth: 1.5, borderColor: INK, paddingHorizontal: 9, paddingVertical: 4 }}>
            <Text className="font-body text-[11px] font-extrabold" style={{ color: INK }} numberOfLines={1}>
              playing {SONG_TITLE[music]}…
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
