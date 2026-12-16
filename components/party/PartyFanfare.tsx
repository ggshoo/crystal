import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Modal, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { PARTY_HOST, PARTY_ICON } from "@/lib/partyArt";

/**
 * Crystal — the doors-open fanfare (2026-12-16). Shown once, the first time
 * someone opens Crystal on the party's first day: confetti, fireworks and the
 * Mayor's announcement.
 */
const COLORS = ["#FFD86B", "#F28FA6", "#8FC1E3", "#A8CC8C", "#CDB6EA", "#F5A889", "#FFFFFF"];

function Confetti({ w, h }: { w: number; h: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        x: (i * 37) % w,
        delay: (i * 97) % 1600,
        dur: 2600 + ((i * 53) % 1800),
        c: COLORS[i % COLORS.length],
        size: 7 + (i % 4) * 2,
        turn: (i % 2 ? 1 : -1) * (180 + (i % 5) * 90),
        round: i % 3 === 0,
      })),
    [w]
  );
  const anims = useRef(bits.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = anims.map((a, i) =>
      Animated.loop(Animated.sequence([Animated.delay(bits[i].delay), Animated.timing(a, { toValue: 1, duration: bits[i].dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true })]))
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [anims, bits]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>
      {bits.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: b.x,
            top: -20,
            width: b.size,
            height: b.round ? b.size : b.size * 1.6,
            borderRadius: b.round ? b.size / 2 : 2,
            backgroundColor: b.c,
            transform: [
              { translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, h + 40] }) },
              { translateX: anims[i].interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 ? 18 : -18, 0] }) },
              { rotate: anims[i].interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.turn}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

function Burst({ x, y, delay, color }: { x: number; y: number; delay: number; color: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(a, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }), Animated.delay(900), Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [a, delay]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: x, top: y }}>
      {Array.from({ length: 10 }, (_, i) => {
        const ang = (i / 10) * Math.PI * 2;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: color,
              opacity: a.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(ang) * 54] }) },
                { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(ang) * 54] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

export function PartyFanfare({ visible, name, cta, onGo, onClose }: { visible: boolean; name: string; cta: string; onGo: () => void; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const pop = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }).start();
    const l = Animated.loop(Animated.sequence([Animated.timing(sway, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(sway, { toValue: 0, duration: 700, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [visible, pop, sway]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(30,29,71,0.94)", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Burst x={width * 0.2} y={height * 0.16} delay={0} color="#FFD86B" />
        <Burst x={width * 0.8} y={height * 0.12} delay={500} color="#F28FA6" />
        <Burst x={width * 0.5} y={height * 0.08} delay={1000} color="#8FC1E3" />
        <Burst x={width * 0.12} y={height * 0.42} delay={1400} color="#A8CC8C" />
        <Burst x={width * 0.88} y={height * 0.38} delay={800} color="#CDB6EA" />
        <Confetti w={width} h={height} />
        <Animated.View style={{ alignItems: "center", maxWidth: 420, zIndex: 2, transform: [{ scale: pop }] }}>
          <Text style={{ fontSize: 30 }}>🎺 🎉 🎺</Text>
          <Text className="mt-2 font-body text-xs font-bold uppercase" style={{ color: "#FFD86B", letterSpacing: 2.4 }}>
            Ahoj! Hear ye, hear ye!
          </Text>
          <Text className="mt-2 text-center font-display" style={{ color: "#FFF7EC", fontSize: 32, lineHeight: 38 }}>
            {name} is open!
          </Text>
          <View className="mt-3 flex-row items-end">
            <Animated.View style={{ transform: [{ rotate: sway.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "4deg"] }) }] }}>
              {PARTY_HOST.mayor && <SvgXml xml={PARTY_HOST.mayor} width={120} height={128} />}
            </Animated.View>
            {PARTY_ICON.gifts && <SvgXml xml={PARTY_ICON.gifts} width={150} height={125} />}
          </View>
          <Text className="mt-3 text-center font-display text-lg" style={{ color: "#E8DDF5", lineHeight: 26 }}>
            The doors are open, the cocoa is hot and the booths are ready. Come on in!
          </Text>
          <Pressable onPress={onGo} accessibilityRole="button" className="mt-6 items-center rounded-full px-8 py-4" style={{ backgroundColor: "#B5443A" }}>
            <Text className="font-body text-lg font-bold text-white">{cta}</Text>
          </Pressable>
          <Pressable onPress={onClose} className="mt-3 px-4 py-2">
            <Text className="font-body text-sm font-bold" style={{ color: "#B9AFD6" }}>
              Later
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}
