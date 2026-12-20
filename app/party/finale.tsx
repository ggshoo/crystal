import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, TextInput, View } from "react-native";

import { Body, Bubble, Btn, Card, GOLD, Host, INK, Kicker, Loading, NAVY, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { RecapMovie } from "@/components/party/Recap";
import { WearingGrape } from "@/components/WearingGrape";
import { answerMayor, BOOTH_NAME, loadParty, type PartyState, type Standing, standings } from "@/lib/party";
import { AWARD_NAME, loadRecap, type Recap } from "@/lib/partyRecap";
import { useAuthStore } from "@/store/useAuthStore";

const THEMES = ["Valentine's", "Lunar New Year", "Spring garden", "Summer beach"];
const FACES = [
  ["😕", "Meh"],
  ["🙂", "Okay"],
  ["😊", "Good"],
  ["😄", "Great"],
  ["🤩", "Loved it"],
];
const BOOTHS = Object.values(BOOTH_NAME).filter((b) => b !== "Community Center");

/**
 * Crystal — after the party (2026-12-16): the recap movie (2026-12-20: doors,
 * the market, your party, wishes, notes), then the top 3 by party score with
 * awards and your own place, then the Mayor's questions and a thank-you.
 */
export default function FinaleScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [st, setSt] = useState<PartyState | null | undefined>(undefined);
  const [rows, setRows] = useState<Standing[] | null>(null);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [step, setStep] = useState<"recap" | "movie" | "ask" | "thanks">("recap");
  useEffect(() => {
    void Promise.all([loadParty(), standings()]).then(([s, r]) => {
      setSt(s);
      setRows(r);
    });
  }, []);
  useEffect(() => {
    if (user) void loadRecap(user.id).then(setRecap).catch(() => setStep((s) => (s === "recap" ? "movie" : s)));
  }, [user]);
  if (!user || st === undefined || rows === null || (step === "recap" && !recap)) return <Loading />;
  if (step === "recap" && recap) return <RecapMovie recap={recap} onDone={() => setStep("movie")} />;
  if (step === "movie") return <Movie rows={rows} awards={recap?.totals?.awards ?? {}} onDone={() => setStep("ask")} />;
  if (step === "ask") return <MayorAsk me={user.id} onDone={(sent) => setStep(sent ? "thanks" : "thanks")} />;
  return (
    <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
      <View className="items-center" style={{ marginTop: 30 }}>
        <Host booth="mayor" size={170} />
        <Title center>Thanks for the feedback.</Title>
        <Body color="#E8DDF5" center style={{ marginTop: 8 }}>
          I'll read every idea. And, always remember, your voice matters. Watch your mailbox for the next party invite.
        </Body>
        <View style={{ marginTop: 20, alignSelf: "stretch", gap: 10 }}>
          <Btn label="See my stickers" onPress={() => router.replace("/stickers")} />
          <Btn label="Watch the movie again" color="#fff" text={INK} onPress={() => setStep("recap")} />
        </View>
      </View>
    </PartyScreen>
  );
}

function Movie({ rows, awards, onDone }: { rows: Standing[]; awards: Partial<Record<string, string>>; onDone: () => void }) {
  const awardRows = Object.keys(AWARD_NAME).filter((k) => awards[k]);
  const top = rows.slice(0, 3);
  const mine = rows.find((r) => r.mine);
  const a = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    Animated.sequence(a.map((v) => Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.back(1.3)), useNativeDriver: true }))).start();
  }, [a]);
  const order = [1, 0, 2]; // 2nd, 1st, 3rd on the podium
  const heights = [150, 110, 80];
  return (
    <PartyScreen backLabel="Skip" back={onDone}>
      <Animated.View style={{ opacity: a[0], alignItems: "center" }}>
        <Kicker center>The Christmas Sticker Party</Kicker>
        <Title center>And the top 3 are…</Title>
      </Animated.View>
      <View className="flex-row items-end justify-center" style={{ marginTop: 26, gap: 8, height: 300 }}>
        {order.map((i, k) => {
          const r = top[i];
          const appear = a[3 - i] ?? a[1];
          return (
            <View key={k} style={{ alignItems: "center", width: 104 }}>
              {r && (
                <Animated.View style={{ alignItems: "center", opacity: appear, transform: [{ scale: appear }] }}>
                  {i === 0 && <Text style={{ fontSize: 26 }}>👑</Text>}
                  <WearingGrape color={r.grape_color} sticker={r.grape_sticker} size={58} />
                  <Text className="mt-1 font-body text-sm font-extrabold" style={{ color: "#FFF7EC" }} numberOfLines={1}>
                    {r.mine ? "You!" : r.first_name}
                  </Text>
                  <Text className="font-body text-xs font-bold" style={{ color: GOLD }}>
                    {r.score}
                  </Text>
                </Animated.View>
              )}
              <View style={{ marginTop: 6, width: 100, height: heights[i], borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: i === 0 ? GOLD : i === 1 ? "#D9D0EA" : "#E8A97A", alignItems: "center", paddingTop: 8 }}>
                <Text className="font-display text-3xl" style={{ color: INK }}>
                  {i + 1}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      <Animated.View style={{ opacity: a[4], marginTop: 16 }}>
        {mine ? (
          <Card>
            <Body center>
              You came <Text style={{ fontWeight: "800" }}>{ordinal(mine.place)}</Text> with a score of {mine.score}: {mine.stickers} sticker{mine.stickers === 1 ? "" : "s"}
              {mine.game_bonus ? ` and ${mine.game_bonus} from top game spots` : ""}.
            </Body>
          </Card>
        ) : (
          <Card>
            <Body center>Thanks for watching!</Body>
          </Card>
        )}
        {awardRows.length > 0 && (
          <View style={{ marginTop: 10, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 18, padding: 14, gap: 4 }}>
            <Text className="font-body text-[11px] font-bold uppercase" style={{ color: GOLD, letterSpacing: 1.5 }}>
              Awards
            </Text>
            {awardRows.map((k) => (
              <Text key={k} className="font-body text-sm" style={{ color: "#FFF7EC" }}>
                {AWARD_NAME[k]}: <Text style={{ fontWeight: "800" }}>{awards[k]}</Text>
              </Text>
            ))}
          </View>
        )}
        <View className="mt-3 flex-row items-end" style={{ gap: 8 }}>
          <Host booth="mayor" size={90} />
          <View style={{ flex: 1, marginBottom: 20 }}>
            <Bubble>Thank you all for coming! Wishing you and your loved ones a very Merry Christmas and Happy Holidays! See you in the New Year.</Bubble>
          </View>
        </View>
        <View style={{ marginTop: 12 }}>
          <Btn label="Next" onPress={onDone} />
        </View>
        <Text className="mt-3 text-center font-body text-xs" style={{ color: "#B9AFD6" }}>
          Party score: 1 per sticker, plus 10, 6 or 3 for 1st, 2nd or 3rd in a game.
        </Text>
      </Animated.View>
    </PartyScreen>
  );
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

function MayorAsk({ me, onDone }: { me: string; onDone: (sent: boolean) => void }) {
  const [rating, setRating] = useState<number | null>(null);
  const [booth, setBooth] = useState<string | null>(null);
  const [theme, setTheme] = useState<string | null>(null);
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const chip = (t: string, on: boolean, onPress: () => void) => (
    <Pressable key={t} onPress={onPress} className="rounded-2xl px-3 py-2" style={{ backgroundColor: on ? NAVY : "#fff", borderWidth: 1.5, borderColor: on ? NAVY : "#E2D7C4" }}>
      <Text className="font-body text-xs font-bold" style={{ color: on ? "#fff" : INK }}>
        {t}
      </Text>
    </Pressable>
  );
  const send = async () => {
    setBusy(true);
    await answerMayor(me, { rating, booth, theme, idea });
    setBusy(false);
    onDone(true);
  };
  return (
    <PartyScreen backLabel="Skip" back={() => onDone(false)}>
      <Kicker center>A word from Mayor Vienka</Kicker>
      <View className="mt-2 flex-row items-end" style={{ gap: 8 }}>
        <Host booth="mayor" size={100} />
        <View style={{ flex: 1, marginBottom: 22 }}>
          <Bubble>Ahoj! Thank you for coming! Before you go, may I ask you a few quick things?</Bubble>
        </View>
      </View>
      <Card style={{ marginTop: 6 }}>
        <Text className="font-body text-sm font-bold" style={{ color: INK }}>
          <Text style={{ color: RED }}>1.</Text> How was the party?
        </Text>
        <View className="mt-2 flex-row justify-between">
          {FACES.map(([e, l], i) => (
            <Pressable key={l} onPress={() => setRating(i + 1)} className="items-center">
              <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: rating === i + 1 ? GOLD : "#F3ECF8", borderWidth: rating === i + 1 ? 3 : 0, borderColor: INK }}>
                <Text style={{ fontSize: 24 }}>{e}</Text>
              </View>
              <Text className="mt-1 font-body text-[10px] font-bold" style={{ color: SUB }}>
                {l}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text className="mt-4 font-body text-sm font-bold" style={{ color: INK }}>
          <Text style={{ color: RED }}>2.</Text> Your favorite booth?
        </Text>
        <View className="mt-2 flex-row flex-wrap" style={{ gap: 6 }}>
          {BOOTHS.map((b) => chip(b, booth === b, () => setBooth(b)))}
        </View>
        <Text className="mt-4 font-body text-sm font-bold" style={{ color: INK }}>
          <Text style={{ color: RED }}>3.</Text> What should the next party be?
        </Text>
        <View className="mt-2 flex-row flex-wrap" style={{ gap: 6 }}>
          {THEMES.map((t) => chip(t, theme === t, () => setTheme(t)))}
        </View>
        <Text className="mt-4 font-body text-sm font-bold" style={{ color: INK }}>
          <Text style={{ color: RED }}>4.</Text> Any ideas for the next party?
        </Text>
        <TextInput
          value={idea}
          onChangeText={setIdea}
          maxLength={200}
          multiline
          placeholder="A booth, a game, a snack, anything!"
          className="mt-2 rounded-2xl px-3 py-2.5 font-body text-[15px]"
          style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK, minHeight: 64, textAlignVertical: "top" }}
        />
        <View style={{ marginTop: 14 }}>
          <Btn label={busy ? "Sending…" : "Send to Mayor Vienka"} onPress={() => void send()} disabled={busy} />
        </View>
        <Text className="mt-2 text-center font-body text-[11px]" style={{ color: SUB }}>
          Only the Crystal team sees your answers.
        </Text>
      </Card>
    </PartyScreen>
  );
}

