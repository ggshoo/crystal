import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { PartyFanfare } from "@/components/party/PartyFanfare";
import { BOOTH_NAME, type Booth, countdownText, onMap, daysUntil, fmtShort, FRIENDS_NEEDED, getFlag, guests, loadParty, mySanta, type PartyState, setFlag } from "@/lib/party";
import { PARTY_ICON } from "@/lib/partyArt";

/**
 * Crystal — the party card on home (2026-12-16). One card, which changes with
 * the day: invitation → Secret Santa → (quiet Dec 24 and 25) → "Check in to
 * walk in" / new booths → "See who won".
 */
export function PartyHomeCard({ userId, checkedIn, isGuest }: { userId: string; checkedIn: boolean; isGuest: boolean }) {
  const router = useRouter();
  // Narrow phones (2026-12-21): the button moves under the words so the
  // party name shows in full instead of "The Christmas St...".
  const narrow = useWindowDimensions().width < 520;
  const [st, setSt] = useState<PartyState | null>(null);
  const [going, setGoing] = useState(false);
  const [friendsGoing, setFriendsGoing] = useState(0);
  const [santaToWrap, setSantaToWrap] = useState<string | null>(null);
  const [fanfare, setFanfare] = useState(false);
  // Ticks the countdown once a minute.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (isGuest) return;
    let off = false;
    void (async () => {
      const s = await loadParty();
      if (off || !s) return;
      setSt(s);
      const g = await guests();
      const mine = g.some((x) => x.user_id === userId);
      setGoing(mine);
      setFriendsGoing(g.filter((x) => x.user_id !== userId).length);
      // Doors-open fanfare: once per person per device, on the first party day.
      if (s.phase === "open" && s.day === 1 && !(await getFlag(userId, "fanfare"))) setFanfare(true);
      // Also once the doors are open (2026-12-26): a gift not wrapped yet
      // still gets a nudge, since wrapping stays open until it's opened.
      if (mine && (s.phase === "invite" || s.phase === "open")) {
        const sa = await mySanta(s);
        if (!off && sa && !sa.wrapped_at) setSantaToWrap(sa.receiver_name ?? "a friend");
      }
    })();
    return () => {
      off = true;
    };
  }, [userId, isGuest]);

  if (!st || isGuest) return null;
  const p = st.party;
  const today = st.today;

  let kicker = "";
  let title = "";
  let sub = "";
  let cta = "";
  let go = "/party/invite";
  let icon = "gifts";
  const countdown = st.phase === "invite" ? countdownText(daysUntil(p, today)) : null;
  // "3d 14h 22m" until the doors open at midnight. Days follow the party's
  // day (an admin's pretend day too); hours and minutes follow the clock.
  const now = new Date();
  const left = daysUntil(p, today);
  const clock = left <= 0 ? "Today!" : `${left - 1 > 0 ? `${left - 1}d ` : ""}${23 - now.getHours()}h ${59 - now.getMinutes()}m`;
  let slim = false;

  if (st.phase === "invite") {
    // Quiet on Christmas Eve and Christmas Day.
    if (today.endsWith("-12-24") || today.endsWith("-12-25")) return null;
    if (!going) {
      kicker = "You're invited";
      title = p.name;
      sub = `${fmtShort(p.starts_on)} to ${fmtShort(p.ends_on)} · ${friendsGoing ? `${friendsGoing} friend${friendsGoing === 1 ? "" : "s"} going` : "Be the first to say yes"}`;
      cta = "Open invitation";
    } else if (santaToWrap) {
      kicker = today === p.wrap_by ? "Last day to wrap" : "You have a Secret Santa";
      title = `Wrap a gift for ${santaToWrap}`;
      sub = `Wrap by ${fmtShort(p.wrap_by)}.`;
      cta = "Wrap a gift";
      go = "/party/wrap";
      icon = "santa";
    } else {
      // Going (2026-12-22): a slim countdown bar instead of the big card.
      slim = true;
      kicker = "You're going";
      title = p.name;
      const need = FRIENDS_NEEDED - friendsGoing;
      sub = need <= 0 ? `Doors open ${fmtShort(p.starts_on)}.` : `${need === 1 ? "One more friend" : `${need} more friends`} and you're in.`;
      cta = need <= 0 ? "See invitation" : "Invite friends";
      go = need <= 0 ? "/party/invite" : "/party/forward";
    }
  } else if (st.phase === "open") {
    if (!going) {
      kicker = "The party is on";
      title = p.name;
      sub = `Until ${fmtShort(p.ends_on)}. Say yes to join.`;
      cta = "Open invitation";
    } else if (santaToWrap) {
      kicker = "Your Secret Santa is waiting";
      title = `Wrap a gift for ${santaToWrap}`;
      sub = "They'll find it at the party. It only takes a minute.";
      cta = "Wrap a gift";
      go = "/party/wrap";
      icon = "santa";
    } else if (friendsGoing < FRIENDS_NEEDED && !st.admin) {
      const need = FRIENDS_NEEDED - friendsGoing;
      kicker = "Almost there";
      title = `${need === 1 ? "One more friend" : `${need} more friends`} and you're in`;
      sub = "Invite or remind a friend.";
      cta = "Invite friends";
      go = "/party/forward";
    } else {
      const newToday = (Object.entries(p.booth_days ?? {}) as [Booth, number][]).filter(([b, d]) => d === st.day && onMap(b)).map(([b]) => BOOTH_NAME[b]);
      kicker = st.day === st.days ? "Last day of the party" : `Party day ${st.day} of ${st.days}`;
      title = newToday.length ? `${newToday.length} new booth${newToday.length === 1 ? "" : "s"} opened today!` : "The party is open";
      sub = newToday.length ? newToday.join(" and ") : checkedIn ? "Your friends are inside." : "Check in to walk in.";
      if (!checkedIn) sub = (newToday.length ? `${sub}. ` : "") + "Check in to walk in.";
      cta = checkedIn ? "Walk in" : "Check in first";
      go = checkedIn ? "/party" : "/check-in";
      icon = newToday.length ? "fondue" : "cabin";
    }
  } else if (st.phase === "after") {
    // Finale held (071): no card until the movie is ready.
    if (!going || st.party.finale_held) return null;
    kicker = "The party's over";
    title = "Relive the Christmas Sticker Party";
    sub = "Walk down memory lane, then see who won.";
    cta = "Replay the party";
    go = "/party/finale";
    icon = "center";
  } else return null;

  const closeFanfare = () => {
    setFanfare(false);
    void setFlag(userId, "fanfare");
  };
  if (slim) {
    const need = FRIENDS_NEEDED - friendsGoing;
    return (
      <Pressable
        onPress={() => router.push(go as never)}
        accessibilityRole="button"
        accessibilityLabel={`${p.name}. Doors open in ${clock}. ${cta}.`}
        className="mb-4 w-full max-w-md flex-row items-center rounded-full px-4 py-2"
        style={{ backgroundColor: "#2B2A5E", gap: 10 }}
      >
        <Text style={{ fontSize: 20 }}>🎄</Text>
        <View style={{ flex: 1 }}>
          <Text className="font-body text-[10px] font-bold uppercase" style={{ color: "#FFD86B", letterSpacing: 1.2 }} numberOfLines={1}>
            Doors open {fmtShort(p.starts_on)}
          </Text>
          <Text className="font-display text-[17px]" style={{ color: "#FFF7EC", lineHeight: 21 }} numberOfLines={1}>
            {clock}
          </Text>
        </View>
        <Text className="font-body text-xs font-bold" style={{ color: need > 0 ? "#FFB4A8" : "#D9D0EA" }} numberOfLines={1}>
          {need > 0 ? `Invite ${need === 1 ? "1 friend" : `${need} friends`} ›` : "›"}
        </Text>
      </Pressable>
    );
  }

  return (
    <>
    <PartyFanfare
      visible={fanfare}
      name={p.name}
      cta={!going ? "See the invitation" : checkedIn ? "Walk in" : "Check in to walk in"}
      onGo={() => {
        closeFanfare();
        router.push((!going ? "/party/invite" : checkedIn ? "/party" : "/check-in") as never);
      }}
      onClose={closeFanfare}
    />
    <Pressable
      onPress={() => router.push(go as never)}
      accessibilityRole="button"
      accessibilityLabel={`${kicker}. ${title}. ${cta}.`}
      className="mb-4 w-full max-w-md flex-row items-center rounded-3xl px-4 py-3"
      style={{ backgroundColor: "#2B2A5E", gap: 12, shadowColor: "#2B2A5E", shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}
    >
      <View style={{ width: 48, height: 44, alignItems: "center", justifyContent: "center" }}>
        <SvgXml xml={PARTY_ICON[icon] ?? PARTY_ICON.gifts} width={54} height={46} />
      </View>
      <View style={{ flex: 1 }}>
        <View className="flex-row flex-wrap items-center" style={{ gap: 6 }}>
          <Text className="font-body text-[10.5px] font-bold uppercase" style={{ color: "#FFD86B", letterSpacing: 1.4 }}>
            {kicker}
          </Text>
          {countdown && (
            <View className="rounded-full px-2" style={{ backgroundColor: "#B5443A", paddingVertical: 1 }}>
              <Text className="font-body text-[10px] font-extrabold text-white">🎄 {countdown}</Text>
            </View>
          )}
        </View>
        <Text className="font-display text-[16px]" style={{ color: "#FFF7EC", lineHeight: 20 }}>
          {title}
        </Text>
        <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: "#D9D0EA" }}>
          {sub}
        </Text>
        {narrow && (
          <View className="mt-2 self-start rounded-full px-3 py-1.5" style={{ backgroundColor: "#B5443A" }}>
            <Text className="font-body text-xs font-bold text-white">{cta}</Text>
          </View>
        )}
      </View>
      {!narrow && (
        <View className="rounded-full px-3 py-2" style={{ backgroundColor: "#B5443A" }}>
          <Text className="font-body text-xs font-bold text-white">{cta}</Text>
        </View>
      )}
    </Pressable>
    </>
  );
}
