import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { BoothLife } from "@/components/party/PlazaMap";
import { SheetScreen } from "@/components/party/Sheet";
import { Body, Btn, Card, INK, LinkBtn, Loading, PartyScreen, RED, SUB } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape } from "@/lib/grape";
import { countdownText, daysUntil, fmtDay, fmtShort, FRIENDS_NEEDED, guests, type Guest, type Invite, invitesForMe, loadParty, mySanta, type PartyState, rsvp, type Santa, santaOn, setWish } from "@/lib/party";
import { shareInvite } from "@/lib/share";
import { PARTY_ICON } from "@/lib/partyArt";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Crystal — the party invitation (2026-12-16). Shows who's going, the
 * 2-friend rule (3 people with you, 2026-12-20), "I'll be there", inviting
 * friends (in the app or by a link), your sticker wish and, from the draw day
 * (Dec 23) once 2 friends say yes, your Secret Santa.
 */
export default function InviteScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [st, setSt] = useState<PartyState | null | undefined>(undefined);
  const [gs, setGs] = useState<Guest[]>([]);
  const [grapes, setGrapes] = useState<Map<string, Grape>>(new Map());
  const [invites, setInvites] = useState<Invite[]>([]);
  const [santa, setSanta] = useState<Santa | null>(null);
  const [wish, setWishText] = useState("");
  const [wishSaved, setWishSaved] = useState(false);
  // The saved wish shows as a quote; tap Change to edit it (2026-12-21).
  const [savedWish, setSavedWish] = useState<string | null>(null);
  const [editingWish, setEditingWish] = useState(false);
  const [santaOpen, setSantaOpen] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const s = await loadParty();
    setSt(s);
    if (!s) return;
    const [g, gr, inv] = await Promise.all([guests(), friendGrapes(), invitesForMe(user.id)]);
    setGs(g);
    setGrapes(gr);
    setInvites(inv);
    const mine = g.find((x) => x.user_id === user.id);
    if (mine) {
      setWishText(mine.wish ?? "");
      setSavedWish(mine.wish ?? null);
      setSanta(await mySanta(s));
    }
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!user || st === undefined) return <Loading />;
  if (!st)
    return (
      <PartyScreen>
        <Card>
          <Body>There's no party right now. Check back soon!</Body>
        </Card>
      </PartyScreen>
    );

  const p = st.party;
  const going = gs.some((g) => g.user_id === user.id);
  const friendsGoing = gs.filter((g) => g.user_id !== user.id);
  const words = wish.trim() ? wish.trim().split(/\s+/).length : 0;
  const nameOf = (id: string) => grapes.get(id)?.name ?? "A friend";
  const closed = st.phase === "after" || st.phase === "over";

  const yes = async () => {
    setBusy(true);
    await rsvp(user.id);
    setBusy(false);
    await load();
  };
  const share = async () => {
    const r = await shareInvite(user.id, { name: p.name, dates: `${fmtDay(p.starts_on)} to ${fmtDay(p.ends_on)}` });
    setShared(r === "copied" ? "Link copied. Paste it in a text or email." : r === "failed" ? "That didn't work. Try again." : null);
  };
  const need = Math.max(0, FRIENDS_NEEDED - friendsGoing.length);
  const santaDrawn = st.today >= santaOn(p);
  const saveWish = async () => {
    if (words > 10) return;
    if (await setWish(user.id, wish)) {
      setWishSaved(true);
      setSavedWish(wish.trim() || null);
      setEditingWish(false);
    }
  };

  const names = friendsGoing.map((g) => nameOf(g.user_id).split(" ")[0]);
  const who = names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  const soon = st.phase === "invite" || st.phase === "before";
  // A gift still to wrap opens this part on its own.
  const showSanta = santaOpen ?? (!!santa && !santa.wrapped_at);

  return (
    <SheetScreen
      back={() => router.replace("/")}
      title={p.name}
      line={`${dates(p.starts_on, p.ends_on)}${soon ? ` · ${countdownText(daysUntil(p, st.today))}` : ""}`}
      art={(w, h) => {
        const size = Math.min(w, (h * 180) / 150);
        return (
          <View pointerEvents="none" style={{ position: "absolute", left: (w - size) / 2, top: h - (size * 150) / 180 }}>
            <BoothLife booth="gifts" size={size}>
              <SvgXml xml={PARTY_ICON.gifts} width={size} height={(size * 150) / 180} />
            </BoothLife>
          </View>
        );
      }}
      info={
        <>
          <Body>Games, giggles, gifts, and glühwein. You get in once {FRIENDS_NEEDED} friends say yes.</Body>
          <Body>Secret Santa names are drawn {fmtDay(santaOn(p))}. Wrap your gift by {fmtDay(p.wrap_by)}. Your Secret Santa sees your sticker wish.</Body>
        </>
      }
    >
      {invites.length > 0 && !going && (
        <View style={{ gap: 14 }}>
          {invites.slice(0, 3).map((iv) => (
            <View key={iv.id} className="flex-row items-center justify-center" style={{ gap: 12 }}>
              <WearingGrape color={grapes.get(iv.from_user)?.color} sticker={grapes.get(iv.from_user)?.sticker} size={44} />
              <Body style={{ flexShrink: 1, textAlign: "left" }}>
                <Text style={{ fontWeight: "700" }}>{nameOf(iv.from_user)}:</Text> "{iv.message}"
              </Body>
            </View>
          ))}
        </View>
      )}

      <View className="items-center" style={{ gap: 6 }}>
        {friendsGoing.length > 0 && (
          <View className="flex-row flex-wrap justify-center" style={{ gap: 14 }}>
            {friendsGoing.slice(0, 5).map((g) => (
              <WearingGrape key={g.user_id} color={grapes.get(g.user_id)?.color} sticker={grapes.get(g.user_id)?.sticker} x={grapes.get(g.user_id)?.x} y={grapes.get(g.user_id)?.y} size={56} />
            ))}
          </View>
        )}
        <Text className="text-center font-body font-bold" style={{ color: INK, fontSize: 21, lineHeight: 28 }}>
          {names.length ? `${who} ${names.length === 1 ? "is" : "are"} going` : "Be the first to say yes"}
        </Text>
        {need > 0 && !closed && <Body style={{ color: SUB }}>{need === 1 ? "One more friend and you're in." : `You need ${need} friends to get in.`}</Body>}
      </View>

      {closed ? (
        <Body>This party has ended.</Body>
      ) : !going ? (
        <View>
          <Btn label={busy ? "…" : "I'll be there"} onPress={() => void yes()} disabled={busy} />
          <View style={{ marginTop: 10 }}>
            <LinkBtn label="Invite friends ›" onPress={() => router.push("/party/forward")} />
            <LinkBtn label="Share a link" onPress={() => void share()} />
            {shared && <Body style={{ color: "#3F6B4C" }}>{shared}</Body>}
            <LinkBtn label="Maybe later" color={SUB} onPress={() => router.replace("/")} />
          </View>
        </View>
      ) : (
        <View>
          {st.phase === "open" ? <Btn label="Go to the party" onPress={() => router.push("/party")} /> : <Btn label="Invite friends" onPress={() => router.push("/party/forward")} />}
          <View style={{ marginTop: 10 }}>
            {st.phase === "open" && <LinkBtn label="Invite friends ›" onPress={() => router.push("/party/forward")} />}
            <LinkBtn label="Share a link" onPress={() => void share()} />
            {shared && <Body style={{ color: "#3F6B4C" }}>{shared}</Body>}
            <LinkBtn label={showSanta ? "Secret Santa" : "Secret Santa ›"} onPress={() => setSantaOpen(!showSanta)} />
          </View>
          {showSanta && (
            <View style={{ marginTop: 6, gap: 20 }}>
              {santa ? (
                <View>
                  <Body>
                    You drew <Text style={{ fontWeight: "700" }}>{santa.receiver_name ?? "a friend"}</Text>.
                    {santa.receiver_wish ? ` They wished for "${santa.receiver_wish}".` : " They haven't made a wish yet."}
                  </Body>
                  {santa.wrapped_at ? (
                    <Body style={{ marginTop: 6, color: "#3F6B4C", fontWeight: "700" }}>Your gift is wrapped. They'll open it at the party.</Body>
                  ) : (
                    <View style={{ marginTop: 14 }}>
                      <Btn label={`Wrap a gift by ${fmtDay(p.wrap_by)}`} onPress={() => router.push("/party/wrap")} />
                    </View>
                  )}
                </View>
              ) : (
                <Body style={{ color: SUB }}>{!santaDrawn ? `Names are drawn ${fmtDay(santaOn(p))}.` : `Names are drawn once ${FRIENDS_NEEDED} friends say yes.`}</Body>
              )}
              {savedWish && !editingWish ? (
                <View>
                  <Body>
                    Your wish: <Text style={{ fontWeight: "700" }}>{savedWish}</Text>
                  </Body>
                  <LinkBtn label={wishSaved ? "Saved. Change it" : "Change it"} onPress={() => { setEditingWish(true); setWishSaved(false); }} />
                </View>
              ) : (
                <View>
                  <Body style={{ marginBottom: 10 }}>What sticker do you wish for?</Body>
                  <TextInput
                    value={wish}
                    onChangeText={(t) => {
                      setWishText(t);
                      setWishSaved(false);
                    }}
                    maxLength={80}
                    placeholder="A hotdog sticker"
                    placeholderTextColor="#A89A8C"
                    className="px-4 font-body text-[19px]"
                    style={{ height: 58, borderRadius: 18, backgroundColor: "#fff", borderWidth: 1.5, borderColor: words > 10 ? RED : "#E2D7C4", color: INK }}
                  />
                  {words > 10 && <Body style={{ marginTop: 6, color: RED }}>Keep it to 10 words.</Body>}
                  <LinkBtn label={wishSaved ? "Saved" : "Save my wish"} color={RED} disabled={words > 10} onPress={() => void saveWish()} />
                </View>
              )}
            </View>
          )}
        </View>
      )}
    </SheetScreen>
  );
}

/** "Dec 26 to 28", or both months when the party runs into the next one. */
const dates = (from: string, to: string) => {
  const a = fmtShort(from);
  const b = fmtShort(to);
  return a.split(" ")[0] === b.split(" ")[0] ? `${a} to ${b.split(" ")[1]}` : `${a} to ${b}`;
};
