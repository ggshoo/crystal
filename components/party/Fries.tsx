/**
 * Belgian Frites (2026-12-26, Gigi): real Belgian fries are fried twice.
 * Each cone: a first fry at a low heat until the fries are soft and pale
 * (not raw, not brown), a short rest, then a second fry at high heat until
 * golden and crisp (not soggy, not burnt), then the sauce the customer asks
 * for. 60 seconds a shift; a good cone needs both fries right and the right
 * sauce. Points come from party_game_points ('fries', migration 058).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { BoothShell } from "@/components/party/BoothShell";
import { AllScores, BestRows, ResultCard, useBoard } from "@/components/party/Games";
import { PlayFee, playLabel, usePoints } from "@/components/party/PlayFee";
import { Btn, Card, INK, RED, SUB } from "@/components/party/ui";
import { startGame, submitScore } from "@/lib/party";

const SECONDS = 60;
type Step = "fry1" | "rest" | "fry2" | "sauce" | "served";
const SAUCES = [
  { id: "mayo", name: "Mayo", color: "#FFF3C4" },
  { id: "ketchup", name: "Ketchup", color: "#D7263D" },
  { id: "curry", name: "Curry ketchup", color: "#E07A2E" },
  { id: "andalouse", name: "Andalouse", color: "#F2A35E" },
] as const;
// Each fry: the bar fills; lift inside the window. The first fry is slow and
// low (pale, soft); the second is fast and hot (golden, crisp).
const FRY = {
  fry1: { ms: 3400, lo: 0.45, hi: 0.68, label: "First fry · low heat", early: "Still raw inside", late: "Browned too soon", good: "Soft and pale. Rest them." },
  fry2: { ms: 2200, lo: 0.6, hi: 0.82, label: "Second fry · high heat", early: "Soggy", late: "Burnt", good: "Golden and crisp!" },
} as const;

/** Fries in a basket, colored by how done they are (0 raw to 1 burnt). */
function basketSvg(done: number, twice: boolean) {
  const c = twice ? (done < 0.6 ? "#F3D58A" : done < 0.82 ? "#E8A93A" : "#8A5A2B") : done < 0.45 ? "#F7EBC0" : done < 0.68 ? "#F3DE9C" : "#D9A54A";
  const sticks = [-22, -14, -6, 2, 10, 18].map((x, i) => `<rect x="${x}" y="${-26 + (i % 3) * 3}" width="6" height="26" rx="2" fill="${c}" transform="rotate(${(i - 2.5) * 5} ${x + 3} 0)"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -44 120 80"><g stroke="#2A1E30" stroke-width="2.2" stroke-linejoin="round">${sticks}<path d="M-32 -6h64l-6 30h-52z" fill="#C9D3DD"/><path d="M-26 0h52M-24 10h48M-22 20h44" stroke="#8FA4B8" stroke-width="1.6"/><path d="M32 -2h22" stroke-width="4"/></g></svg>`;
}
const CONE = (sauce: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -40 60 74"><g stroke="#2A1E30" stroke-width="2.2" stroke-linejoin="round"><rect x="-14" y="-34" width="6" height="26" rx="2" fill="#E8A93A"/><rect x="-6" y="-38" width="6" height="30" rx="2" fill="#E8A93A"/><rect x="2" y="-35" width="6" height="27" rx="2" fill="#E8A93A"/><rect x="9" y="-31" width="6" height="23" rx="2" fill="#E8A93A"/><path d="M-12 -14q12 -10 24 0q-4 6 -12 4q-8 2 -12 -4z" fill="${sauce}"/><path d="M-18 -10h36l-18 40z" fill="#fff"/><path d="M-10 -10l9 20M6 -10l-5 24" stroke="#C8372F" stroke-width="2"/></g></svg>`;

export function FritesStand() {
  const { points, setPoints, refresh } = usePoints();
  const paying = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState<Step>("fry1");
  const [done, setDone] = useState(0);
  const [want, setWant] = useState<(typeof SAUCES)[number]>(SAUCES[0]);
  const [good, setGood] = useState(0);
  const [served, setServed] = useState(0);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [left, setLeft] = useState(SECONDS);
  const [over, setOver] = useState<{ good: number; served: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const cone = useRef({ ok1: false, ok2: false });
  const stepStart = useRef(0);
  const started = useRef(0);
  const goodRef = useRef(0);
  const servedRef = useRef(0);
  const stepRef = useRef<Step>("fry1");
  stepRef.current = step;

  const newOrder = useCallback(() => {
    cone.current = { ok1: false, ok2: false };
    setWant(SAUCES[Math.floor(Math.random() * SAUCES.length)]);
    setDone(0);
    setStep("fry1");
    stepStart.current = Date.now();
  }, []);

  const end = useCallback(async () => {
    setPlaying(false);
    const g = goodRef.current;
    const r = await submitScore("fries", "", g);
    setOver({ good: g, served: servedRef.current, pts: r?.points_earned ?? null });
    if (r) setPoints(r.points_total);
    setKey((k) => k + 1);
  }, [setPoints]);

  // The shift clock and the fryer bar.
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const secs = Math.max(0, SECONDS - Math.floor((Date.now() - started.current) / 1000));
      setLeft(secs);
      if (secs <= 0) {
        clearInterval(t);
        void end();
        return;
      }
      const s = stepRef.current;
      if (s === "fry1" || s === "fry2") {
        const d = (Date.now() - stepStart.current) / FRY[s].ms;
        setDone(Math.min(1.1, d));
        // Left too long: it burns, and the cone is lost.
        if (d >= 1.1) {
          setNote({ text: s === "fry1" ? "Too dark already. New order." : "Burnt! New order.", ok: false });
          servedRef.current += 1;
          setServed(servedRef.current);
          stepRef.current = "served";
          setStep("served");
          setTimeout(newOrder, 500);
        }
      }
    }, 50);
    return () => clearInterval(t);
  }, [playing, end, newOrder]);

  const lift = () => {
    if (step !== "fry1" && step !== "fry2") return;
    const f = FRY[step];
    const ok = done >= f.lo && done <= f.hi;
    setNote({ text: ok ? f.good : done < f.lo ? f.early : f.late, ok });
    if (step === "fry1") {
      cone.current.ok1 = ok;
      setStep("rest");
      setTimeout(() => {
        setDone(0);
        stepStart.current = Date.now();
        setStep("fry2");
      }, 900);
    } else {
      cone.current.ok2 = ok;
      setStep("sauce");
    }
  };
  const sauce = (id: string) => {
    if (step !== "sauce") return;
    const right = id === want.id;
    const all = right && cone.current.ok1 && cone.current.ok2;
    servedRef.current += 1;
    setServed(servedRef.current);
    if (all) {
      goodRef.current += 1;
      setGood(goodRef.current);
    }
    setNote({ text: all ? "Perfect cone!" : !right ? `They asked for ${want.name}.` : "Served, but the fries weren't right.", ok: all });
    setStep("served");
    setTimeout(newOrder, 700);
  };

  const start = useCallback(async () => {
    if (paying.current) return;
    paying.current = true;
    const paid = await startGame("fries");
    paying.current = false;
    if (typeof paid === "string") return refresh();
    setPoints(paid);
    goodRef.current = 0;
    servedRef.current = 0;
    setGood(0);
    setServed(0);
    setNote(null);
    setOver(null);
    started.current = Date.now();
    setLeft(SECONDS);
    newOrder();
    setPlaying(true);
  }, [refresh, setPoints, newOrder]);

  const rows = useBoard("fries", "", key);
  const fry = step === "fry1" || step === "fry2" ? FRY[step] : null;

  return (
    <BoothShell booth="fries" line="Fry them twice, the Belgian way." playing={playing}>
      {playing ? (
        <Card>
          <View className="flex-row items-center justify-between">
            <Text className="font-body font-bold" style={{ color: INK, fontSize: 18 }}>
              ✓ {good} good cones
            </Text>
            <Text className="font-body font-bold" style={{ color: left <= 10 ? RED : INK, fontSize: 18 }}>
              {left} seconds
            </Text>
          </View>
          <View className="mt-3 flex-row items-center rounded-2xl px-3 py-2" style={{ backgroundColor: "#FFF3DD", gap: 10 }}>
            <Text style={{ fontSize: 26 }}>🧑‍🍳</Text>
            <Text className="flex-1 font-body font-bold" style={{ color: INK, fontSize: 16 }}>
              One cone with <Text style={{ color: RED }}>{want.name}</Text>, please!
            </Text>
          </View>
          <Text className="mt-4 text-center font-body font-bold" style={{ color: SUB, fontSize: 15 }}>
            {step === "rest" ? "Resting…" : step === "sauce" ? "Now the sauce" : fry ? fry.label : " "}
          </Text>
          <View style={{ alignItems: "center", marginTop: 4 }}>
            <SvgXml xml={basketSvg(done, step !== "fry1")} width={210} height={140} />
          </View>
          {fry && (
            <View style={{ height: 18, borderRadius: 9, backgroundColor: "#EFE6D6", overflow: "hidden", marginTop: 6 }}>
              <View style={{ position: "absolute", left: `${fry.lo * 100}%`, width: `${(fry.hi - fry.lo) * 100}%`, top: 0, bottom: 0, backgroundColor: "rgba(78,126,92,0.35)" }} />
              <View style={{ width: `${Math.min(100, done * 100)}%`, height: 18, backgroundColor: done > fry.hi ? RED : "#E8A93A", opacity: 0.85 }} />
            </View>
          )}
          {!!note && (
            <Text className="mt-2 text-center font-body font-bold" style={{ color: note.ok ? "#3F6B4C" : RED, fontSize: 16 }}>
              {note.text}
            </Text>
          )}
          <View style={{ marginTop: 12 }}>
            {step === "sauce" ? (
              <View className="flex-row flex-wrap justify-center" style={{ gap: 8 }}>
                {SAUCES.map((s) => (
                  <Pressable key={s.id} onPress={() => sauce(s.id)} accessibilityRole="button" className="items-center rounded-2xl px-3 py-2" style={{ backgroundColor: "#fff", borderWidth: 2, borderColor: "#EFE6D6", width: 96 }}>
                    <SvgXml xml={CONE(s.color)} width={40} height={50} />
                    <Text className="font-body font-bold" style={{ color: INK, fontSize: 13 }}>{s.name}</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Btn label="Lift" onPress={lift} disabled={!fry} />
            )}
          </View>
        </Card>
      ) : (
        <>
          {over && <ResultCard title={`${over.good} good ${over.good === 1 ? "cone" : "cones"}`} sub={over.served > over.good ? `${over.served - over.good} not quite right.` : undefined} pointsEarned={over.pts} expected={Math.min(over.good, 15) * 2} />}
          {/* How it works as three pictures, few words (2026-12-26, Gigi: the list was confusing). */}
          <Card>
            <View className="flex-row justify-between">
              {[
                { svg: basketSvg(0.55, false), top: "1", text: "Fry until pale" },
                { svg: basketSvg(0.7, true), top: "2", text: "Fry again until golden" },
                { svg: CONE("#FFF3C4"), top: "3", text: "Add their sauce" },
              ].map((st) => (
                <View key={st.top} className="items-center" style={{ flex: 1 }}>
                  <SvgXml xml={st.svg} width={st.top === "3" ? 46 : 84} height={56} />
                  <Text className="mt-1 text-center font-body font-bold" style={{ color: INK, fontSize: 14, lineHeight: 18 }}>
                    {st.top}. {st.text}
                  </Text>
                </View>
              ))}
            </View>
            <Text className="mt-3 text-center font-body" style={{ color: SUB, fontSize: 14 }}>
              Tap Lift when the bar is in the green.
            </Text>
          </Card>
          <BestRows rows={rows} unit={(n) => `${n} cones`} top="Top frite cook" />
          <View>
            <Btn label={playLabel(!!over)} onPress={() => void start()} />
            <PlayFee points={points} game="fries" />
            <AllScores rows={rows} unit={(n) => `${n} cones`} />
          </View>
        </>
      )}
    </BoothShell>
  );
}
