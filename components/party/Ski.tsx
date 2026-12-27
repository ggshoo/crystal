/**
 * Snow Day Slopes (2026-12-26, Gigi): last night's big storm means ski time.
 * Ski down the mountain for 45 seconds. Steer between 5 tracks to pick up
 * snowflakes (1), hot cocoa (3) and presents (5), and miss the trees and
 * rocks: a crash costs 3 points and slows you down for a moment.
 * Opens on Monday (booth_days.ski = 3). Points come from party_game_points
 * ('ski', migration 058).
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Platform, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { BoothShell } from "@/components/party/BoothShell";
import { AllScores, BestRows, ResultCard, useBoard } from "@/components/party/Games";
import { PlayFee, playLabel, usePoints } from "@/components/party/PlayFee";
import { Btn, INK, NAVY } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { startGame, submitScore } from "@/lib/party";

const SECONDS = 45;
const TRACKS = 5;
const ART = 46;
const H = 420;

const g = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -24 48 48"><g stroke="#2A1E30" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
type Kind = "flake" | "cocoa" | "gift" | "tree" | "rock";
const ITEMS: Record<Kind, { svg: string; pts: number }> = {
  flake: { pts: 1, svg: g(`<circle r="15" fill="#E6F2FA" stroke="none"/><g stroke="#5B9BD5" stroke-width="2.6"><path d="M0 -13V13M-11 -6.5L11 6.5M-11 6.5L11 -6.5"/><path d="M-3 -10l3 3 3-3M-3 10l3-3 3 3" fill="none"/></g>`) },
  cocoa: { pts: 3, svg: g(`<rect x="-11" y="-6" width="18" height="18" rx="3" fill="#fff"/><path d="M7 -2q7 0 7 6t-7 6" fill="none"/><path d="M-10 -3h16" stroke="#6B4E3A" stroke-width="3"/><path d="M-5 -10q2 -3 0 -6M2 -10q2 -3 0 -6" fill="none" stroke="#B8B0C4" stroke-width="2"/>`) },
  gift: { pts: 5, svg: g(`<rect x="-13" y="-6" width="26" height="18" fill="#D7263D"/><rect x="-15" y="-11" width="30" height="6" fill="#D7263D"/><path d="M0 -11V12" stroke="#F7D038" stroke-width="3.5"/><path d="M0 -11q-8 -9 -10 -3q2 3 10 3q8 -9 10 -3q-2 3 -10 3" fill="none" stroke="#F7D038" stroke-width="2.4"/>`) },
  tree: { pts: 0, svg: g(`<rect x="-3" y="12" width="6" height="8" fill="#6B4E3A"/><path d="M0 -20l12 16h-6l10 16h-32l10 -16h-6z" fill="#2F5A44"/><path d="M-4 -12l4 -6 4 6M-8 2q8 4 16 0" fill="none" stroke="#fff" stroke-width="2.4"/>`) },
  rock: { pts: 0, svg: g(`<path d="M-17 12q-3 -14 8 -20q8 -6 15 0q12 4 10 20z" fill="#8E8A96"/><path d="M-9 -6q6 -4 12 0" fill="none" stroke="#fff" stroke-width="2.6"/>`) },
};
type Thing = { id: number; track: number; y: number; kind: Kind };

const Art = memo(function Art({ kind }: { kind: Kind }) {
  return <SvgXml xml={ITEMS[kind].svg} width={ART} height={ART} />;
});

export function SkiSlopes() {
  const { points, setPoints, refresh } = usePoints();
  const paying = useRef(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const W = Math.min(width, 560) - 28;
  const tall = Math.max(360, Math.min(640, height - insets.top - insets.bottom - 48 - 190));
  const f = tall / H;
  const [track, setTrack] = useState(2);
  const [things, setThings] = useState<Thing[]>([]);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [crash, setCrash] = useState(false);
  const [pop, setPop] = useState<{ text: string; good: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [over, setOver] = useState<{ score: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const st = useRef({ track: 2, things: [] as Thing[], score: 0, id: 0, t: 0, slowUntil: 0, started: 0 });
  const trackX = (i: number) => (W / TRACKS) * i + W / (TRACKS * 2);
  const skierY = 96;

  const end = useCallback(
    async (s: number) => {
      setPlaying(false);
      const r = await submitScore("ski", "", s);
      setOver({ score: s, pts: r?.points_earned ?? null });
      if (r) setPoints(r.points_total);
      setKey((k) => k + 1);
    },
    [setPoints]
  );

  useEffect(() => {
    if (!playing) return;
    let popTimer: ReturnType<typeof setTimeout> | null = null;
    const say = (text: string, good: boolean) => {
      setPop({ text, good });
      if (popTimer) clearTimeout(popTimer);
      popTimer = setTimeout(() => setPop(null), 600);
    };
    const tick = setInterval(() => {
      const s = st.current;
      const now = Date.now();
      const secs = Math.max(0, SECONDS - Math.floor((now - s.started) / 1000));
      setLeft(secs);
      if (secs <= 0) {
        clearInterval(tick);
        void end(s.score);
        return;
      }
      s.t++;
      const slow = now < s.slowUntil;
      const speed = (slow ? 2 : 4.2) + s.t / 420;
      // New things come up the slope. Pick-ups more often than trees and rocks.
      if (s.t % Math.max(9, 20 - Math.floor(s.t / 150)) === 0) {
        const r = Math.random();
        const kind: Kind = r < 0.38 ? "flake" : r < 0.52 ? "cocoa" : r < 0.62 ? "gift" : r < 0.84 ? "tree" : "rock";
        s.things.push({ id: s.id++, track: Math.floor(Math.random() * TRACKS), y: H + 30, kind });
      }
      const next: Thing[] = [];
      for (const th of s.things) {
        const y = th.y - speed;
        if (th.track === s.track && y < skierY + 26 && y > skierY - 26) {
          const it = ITEMS[th.kind];
          if (it.pts) {
            s.score += it.pts;
            say(`+${it.pts}`, true);
          } else if (!slow) {
            s.score = Math.max(0, s.score - 3);
            s.slowUntil = now + 900;
            setCrash(true);
            setTimeout(() => setCrash(false), 900);
            say("Oof! -3", false);
          }
          continue;
        }
        if (y > -40) next.push({ ...th, y });
      }
      s.things = next;
      setThings(next);
      setScore(s.score);
    }, 33);
    return () => {
      clearInterval(tick);
      if (popTimer) clearTimeout(popTimer);
    };
  }, [playing, end]);

  const start = useCallback(async () => {
    if (paying.current) return;
    paying.current = true;
    const paid = await startGame("ski");
    paying.current = false;
    if (typeof paid === "string") return refresh();
    setPoints(paid);
    st.current = { track: 2, things: [], score: 0, id: 0, t: 0, slowUntil: 0, started: Date.now() };
    setTrack(2);
    setThings([]);
    setScore(0);
    setLeft(SECONDS);
    setOver(null);
    setPlaying(true);
  }, [refresh, setPoints]);
  const move = useCallback((d: number) => {
    const t = Math.max(0, Math.min(TRACKS - 1, st.current.track + d));
    st.current.track = t;
    setTrack(t);
  }, []);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKeyDown = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase();
      if (k === "arrowleft" || k === "a") {
        event.preventDefault();
        if (playing) move(-1);
      } else if (k === "arrowright" || k === "d") {
        event.preventDefault();
        if (playing) move(1);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [move, playing]);
  const rows = useBoard("ski", "", key);

  return (
    <BoothShell booth="ski" line="Big storm last night. It's ski time!" playing={playing}>
      {playing ? (
        <View>
          <View className="flex-row items-center justify-between" style={{ paddingHorizontal: 4 }}>
            <Text className="font-display font-bold" style={{ color: INK, fontSize: 26 }}>
              {score}
            </Text>
            <Text className="font-body font-bold" style={{ color: left <= 10 ? "#B5443A" : INK, fontSize: 20 }}>
              {left} seconds
            </Text>
          </View>
          <View style={{ marginTop: 8, width: W, height: tall, borderRadius: 22, overflow: "hidden", backgroundColor: "#F4F8FC", alignSelf: "center", borderWidth: 2, borderColor: "#DCE6EE" }}>
            {Array.from({ length: TRACKS - 1 }, (_, i) => (
              <View key={i} style={{ position: "absolute", left: (W / TRACKS) * (i + 1) - 1, top: 0, bottom: 0, width: 2, backgroundColor: "rgba(170,195,215,0.35)" }} />
            ))}
            {things.map((t) => (
              <View key={t.id} style={{ position: "absolute", left: trackX(t.track) - ART / 2, top: t.y * f - ART / 2 }}>
                <Art kind={t.kind} />
              </View>
            ))}
            <View style={{ position: "absolute", left: trackX(track) - 28, top: skierY * f - 34, transform: [{ rotate: crash ? "25deg" : "0deg" }] }}>
              <WearingGrape size={56} outfit={["skates"]} />
            </View>
            {pop && (
              <Text className="font-display font-bold" style={{ position: "absolute", left: trackX(track) - 40, width: 80, textAlign: "center", top: skierY * f - 64, color: pop.good ? "#3F6B4C" : "#B5443A", fontSize: 20 }}>
                {pop.text}
              </Text>
            )}
          </View>
          <View className="mt-3 flex-row" style={{ gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Btn label="Left" color={NAVY} onPress={() => move(-1)} />
            </View>
            <View style={{ flex: 1 }}>
              <Btn label="Right" color={NAVY} onPress={() => move(1)} />
            </View>
          </View>
        </View>
      ) : (
        <>
          {over && <ResultCard title={`You scored ${over.score}!`} pointsEarned={over.pts} expected={Math.floor(Math.min(over.score, 100) / 2)} />}
          <View className="mb-1 flex-row justify-center" style={{ gap: 14 }}>
            {(["flake", "cocoa", "gift"] as const).map((k) => (
              <View key={k} className="items-center">
                <SvgXml xml={ITEMS[k].svg} width={38} height={38} />
                <Text className="font-body font-bold" style={{ color: INK, fontSize: 13 }}>+{ITEMS[k].pts}</Text>
              </View>
            ))}
            {(["tree", "rock"] as const).map((k) => (
              <View key={k} className="items-center">
                <SvgXml xml={ITEMS[k].svg} width={38} height={38} />
                <Text className="font-body font-bold" style={{ color: "#B5443A", fontSize: 13 }}>−3</Text>
              </View>
            ))}
          </View>
          <BestRows rows={rows} unit={(n) => `${n}`} top="Top skier" />
          <View>
            <Btn label={playLabel(!!over)} onPress={() => void start()} />
            <PlayFee points={points} game="ski" />
            <AllScores rows={rows} unit={(n) => `${n}`} />
          </View>
        </>
      )}
    </BoothShell>
  );
}
