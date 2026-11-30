import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, FadeIn as FadeInOpacity, useReducedMotion } from "react-native-reanimated";

import { FadeIn } from "@/components/FadeIn";
import { currentScene } from "@/lib/scene";

/**
 * Crystal — the short "little movie" before the journal (decided 2026-11-29).
 *
 * A few quiet screens, one idea each, that fade in piece by piece. Tap
 * anywhere (or the arrow) once a screen has finished to move on. The last
 * tap hands off to the journal.
 *
 * Each scene is a list of beats. A beat fades in `gap` ms after the one
 * before it; `pause` adds extra wait before a beat. The opening scene can
 * reveal a second section after its inline outcome finishes.
 */

export type Beat = {
  node: ReactNode;
  /** Extra wait before this beat, ms. */
  pause?: number;
};

export type IntroScene = {
  beats: Beat[];
  /** Lay beats side by side (word after word) instead of stacked. */
  inline?: boolean;
  /** A centered lower section revealed after the outcome. */
  followUp?: ReactNode;
};

type Props = {
  scenes: IntroScene[];
  onDone: () => void;
};

const GAP = 1500; // ms between beats
const FADE = 1600; // ms each beat takes to fade in
const INLINE_GAP = 120;
const INLINE_FADE = 300;
const FOLLOW_UP_GAP = 160;
const FOLLOW_UP_FADE = 440;

export function JournalIntro({ scenes, onDone }: Props) {
  const scene = currentScene();
  const [index, setIndex] = useState(0);
  const [readyIndex, setReadyIndex] = useState<number | null>(null);
  const ready = readyIndex === index;
  const current = scenes[index];
  const reduceMotion = useReducedMotion();
  const gap = current.inline ? INLINE_GAP : GAP;
  const fade = current.inline ? INLINE_FADE : FADE;

  // Times each beat starts, and when the whole scene has finished.
  const starts: number[] = [];
  let t = current.inline ? 0 : 200;
  for (const b of current.beats) {
    t += b.pause ?? 0;
    starts.push(t);
    t += gap;
  }
  const outcomeEnd = t - gap + fade;
  const hasFollowUp = current.followUp != null;
  const followUpStart = outcomeEnd + FOLLOW_UP_GAP;
  const doneAt = current.inline && reduceMotion
    ? 0
    : hasFollowUp ? followUpStart + FOLLOW_UP_FADE : outcomeEnd;

  useEffect(() => {
    const timer = setTimeout(() => setReadyIndex(index), doneAt);
    return () => clearTimeout(timer);
  }, [index, doneAt]);

  const next = () => {
    if (!ready) return;
    if (index + 1 < scenes.length) setIndex(index + 1);
    else onDone();
  };

  return (
    <Pressable
      onPress={next}
      accessibilityRole="button"
      accessibilityLabel="Continue"
      className="flex-1 items-center justify-center px-10"
      style={{ cursor: ready ? "pointer" : "default" } as object}
    >
      <View
        key={index}
        className={hasFollowUp ? "w-full flex-1 justify-evenly pb-24 pt-6" : "items-center"}
      >
        <View
          className={
            current.inline
              ? "flex-row flex-wrap items-baseline justify-center gap-x-3 gap-y-2"
              : "items-center"
          }
        >
          {current.beats.map((beat, i) =>
            current.inline ? (
              <Animated.View
                key={i}
                entering={FadeInOpacity.duration(fade)
                  .delay(starts[i])
                  .easing(Easing.out(Easing.quad))}
              >
                {beat.node}
              </Animated.View>
            ) : (
              <FadeIn key={i} delay={starts[i]} duration={fade}>
                {beat.node}
              </FadeIn>
            )
          )}
        </View>
        {hasFollowUp && (
          <Animated.View
            className="items-center"
            entering={FadeInOpacity.duration(FOLLOW_UP_FADE)
              .delay(followUpStart)
              .easing(Easing.out(Easing.quad))}
          >
            {current.followUp}
          </Animated.View>
        )}
      </View>

      <View className="absolute bottom-16 h-12 items-center justify-center">
        {ready && (
          <FadeIn delay={0} duration={500}>
            <Text
              className="font-display text-3xl font-extrabold"
              style={{ color: scene.subInk }}
            >
              →
            </Text>
          </FadeIn>
        )}
      </View>
    </Pressable>
  );
}
