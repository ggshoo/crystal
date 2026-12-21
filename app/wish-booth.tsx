import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { Scene } from "@/components/Scene";
import {
  fetchCandleWishes,
  lightCandle,
  type CandleWish,
} from "@/lib/candleWishes";
import { currentScene } from "@/lib/scene";
import { haptic } from "@/lib/haptics";

function Candle({ onPress, lit }: { onPress: () => void; lit: boolean }) {
  return (
    <Pressable
      accessibilityLabel="view anonymous wish"
      onPress={onPress}
      className="items-center justify-end rounded-3xl px-3 py-4"
      style={{
        width: 104,
        height: 150,
        backgroundColor: lit
          ? "rgba(255,243,201,0.76)"
          : "rgba(255,255,255,0.52)",
        shadowColor: "#F8BF65",
        shadowOpacity: lit ? 0.35 : 0,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 4 },
      }}
    >
      <View
        style={{
          width: 16,
          height: 25,
          borderRadius: 12,
          backgroundColor: "#F6A94A",
          marginBottom: 6,
        }}
      />
      <View
        style={{
          width: 38,
          height: 70,
          borderRadius: 8,
          backgroundColor: "#F6E5BA",
          borderWidth: 1,
          borderColor: "#E8C97D",
        }}
      />
      <View
        style={{
          width: 50,
          height: 12,
          borderRadius: 8,
          backgroundColor: "#D9B66A",
          marginTop: -3,
        }}
      />
    </Pressable>
  );
}

export default function WishBoothScreen() {
  const router = useRouter();
  const scene = useMemo(() => currentScene(), []);
  const [message, setMessage] = useState("");
  const [wishes, setWishes] = useState<CandleWish[]>([]);
  const [selected, setSelected] = useState<CandleWish | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetchCandleWishes()
      .then(setWishes)
      .catch(() => setNotice("the candles are taking a moment to appear."))
      .finally(() => setLoading(false));
  }, []);

  const submit = async () => {
    const trimmed = message.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setNotice("");
    try {
      const wish = await lightCandle(trimmed);
      haptic.save();
      setWishes((current) => [
        wish,
        ...current.filter((item) => item.id !== wish.id),
      ]);
      setMessage("");
      setNotice("your candle is lit.");
    } catch {
      setNotice(
        "that candle could not be lit right now. please try again soon.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Scene>
      <ScrollView
        contentContainerStyle={{ padding: 22, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View className="mx-auto w-full" style={{ maxWidth: 720 }}>
          <Pressable
            onPress={() => router.back()}
            className="mb-5 self-start rounded-full px-3 py-2"
            style={{ backgroundColor: "rgba(255,255,255,0.48)" }}
          >
            <Text
              className="font-body text-sm font-bold"
              style={{ color: scene.ink }}
            >
              ‹ back
            </Text>
          </Pressable>

          <Text className="font-display text-4xl" style={{ color: scene.ink }}>
            christmas wish cathedral
          </Text>
          <Text
            className="mt-2 font-body text-base leading-6"
            style={{ color: scene.subInk }}
          >
            write a prayer or wish, then light a candle. tap any candle to read
            its anonymous message.
          </Text>

          <View
            className="mt-6 rounded-3xl p-5"
            style={{ backgroundColor: "rgba(255,255,255,0.68)" }}
          >
            <Text
              className="font-body text-sm font-bold"
              style={{ color: scene.ink }}
            >
              what would you like to leave here?
            </Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={1000}
              placeholder="write a prayer or wish…"
              placeholderTextColor={scene.subInk}
              className="mt-3 min-h-28 rounded-2xl px-4 py-3 font-body text-base"
              style={{
                color: scene.ink,
                backgroundColor: "rgba(255,255,255,0.75)",
                textAlignVertical: "top",
              }}
            />
            <View className="mt-3 flex-row items-center justify-between">
              <Text
                className="flex-1 pr-3 font-body text-xs leading-5"
                style={{ color: scene.subInk }}
              >
                every candle is anonymous. only the message is shared.
              </Text>
              <Pressable
                onPress={submit}
                disabled={!message.trim() || submitting}
                className="rounded-full px-5 py-3"
                style={{
                  backgroundColor:
                    !message.trim() || submitting
                      ? "rgba(142,92,184,0.35)"
                      : "#8E5CB8",
                }}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text
                    className="font-body text-sm font-bold"
                    style={{ color: "#fff" }}
                  >
                    light a candle
                  </Text>
                )}
              </Pressable>
            </View>
            {!!notice && (
              <Text
                className="mt-3 font-body text-sm"
                style={{ color: scene.subInk }}
              >
                {notice}
              </Text>
            )}
          </View>

          <View className="mt-8 flex-row items-end justify-between">
            <View>
              <Text
                className="font-display text-2xl"
                style={{ color: scene.ink }}
              >
                the candle wall
              </Text>
              <Text
                className="mt-1 font-body text-sm"
                style={{ color: scene.subInk }}
              >
                tap a candle to read its message
              </Text>
            </View>
            {loading && <ActivityIndicator color={scene.subInk} />}
          </View>

          <View
            className="mt-5 flex-row flex-wrap justify-center"
            style={{ gap: 12 }}
          >
            {wishes.map((wish) => (
              <Candle
                key={wish.id}
                onPress={() => {
                  haptic.tap();
                  setSelected(wish);
                }}
                lit
              />
            ))}
          </View>
          {!loading && wishes.length === 0 && (
            <Text
              className="mt-8 text-center font-body text-base"
              style={{ color: scene.subInk }}
            >
              the first candle is waiting for you.
            </Text>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={!!selected}
        transparent
        animationType="fade"
        onRequestClose={() => setSelected(null)}
      >
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(30,24,18,0.52)" }}
        >
          <View
            className="w-full rounded-3xl p-6"
            style={{ maxWidth: 520, backgroundColor: "#FFF8E8" }}
          >
            <Text
              className="font-display text-2xl"
              style={{ color: "#2E2416" }}
            >
              a quiet wish
            </Text>
            <Text
              className="mt-4 font-body text-lg leading-7"
              style={{ color: "#4B3B29" }}
            >
              {selected?.message}
            </Text>
            <Pressable
              onPress={() => setSelected(null)}
              className="mt-6 self-end rounded-full px-5 py-3"
              style={{ backgroundColor: "#8E5CB8" }}
            >
              <Text
                className="font-body text-sm font-bold"
                style={{ color: "#fff" }}
              >
                close
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Scene>
  );
}
