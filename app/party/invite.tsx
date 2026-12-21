import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { Body, Btn, Card, FriendBar, GOLD, INK, Kicker, Loading, NAVY, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape } from "@/lib/grape";
import { countdownText, daysUntil, fmtDay, FRIENDS_NEEDED, guests, type Guest, type Invite, invitesForMe, loadParty, mySanta, type PartyState, rsvp, type Santa, santaOn, setWish } from "@/lib/party";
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
  const ShareBtn = (
    <>
      <Btn label="Share a link 🔗" color="#fff" text={INK} onPress={() => void share()} />
      {shared && (
        <Text className="text-center font-body text-sm font-bold" style={{ color: "#B5D68E" }}>
          {shared}
        </Text>
      )}
    </>
  );
  const saveWish = async () => {
    if (words > 10) return;
    if (await setWish(user.id, wish)) {
      setWishSaved(true);
      setSavedWish(wish.trim() || null);
      setEditingWish(false);
    }
  };

  return (
    <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
      <View className="items-center" style={{ marginTop: 4 }}>
        <Kicker center>You're invited</Kicker>
        <View style={{ marginVertical: 6 }}>
          <SvgXml xml={PARTY_ICON.gifts} width={150} height={125} />
        </View>
        <Title center size={32}>
          {p.name}
        </Title>
        <Text className="mt-2 font-body text-[15px] font-bold" style={{ color: GOLD }}>
          {fmtDay(p.starts_on)} to {fmtDay(p.ends_on)}
        </Text>
        {(st.phase === "invite" || st.phase === "before") && (
          <View className="mt-3 flex-row items-center rounded-full px-4 py-2" style={{ backgroundColor: RED, gap: 8 }}>
            <Text style={{ fontSize: 18 }}>🎄</Text>
            <Text className="font-body text-base font-extrabold text-white">{countdownText(daysUntil(p, st.today))}</Text>
          </View>
        )}
        <Text className="mt-3 text-center font-display text-lg" style={{ color: "#E8DDF5" }}>
          Games, giggles, gifts, and glühwein. Come and see.
        </Text>
      </View>

      {invites.length > 0 && (
        <Card style={{ marginTop: 18 }}>
          {invites.slice(0, 3).map((iv) => (
            <View key={iv.id} className="flex-row items-center" style={{ gap: 10, marginBottom: 6 }}>
              <WearingGrape color={grapes.get(iv.from_user)?.color} sticker={grapes.get(iv.from_user)?.sticker} size={30} />
              <Body style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700" }}>{nameOf(iv.from_user)}:</Text> "{iv.message}"
              </Body>
            </View>
          ))}
        </Card>
      )}

      <Card style={{ marginTop: 14 }}>
        <Kicker color={RED}>Who's going</Kicker>
        {friendsGoing.length === 0 ? (
          <Body style={{ marginTop: 8, color: SUB }}>None of your friends yet. Be the first!</Body>
        ) : (
          <View className="mt-3 flex-row flex-wrap" style={{ gap: 12 }}>
            {friendsGoing.map((g) => (
              <View key={g.user_id} className="items-center" style={{ width: 64 }}>
                <WearingGrape color={grapes.get(g.user_id)?.color} sticker={grapes.get(g.user_id)?.sticker} x={grapes.get(g.user_id)?.x} y={grapes.get(g.user_id)?.y} size={40} />
                <Text numberOfLines={1} className="mt-1 font-body text-xs font-bold" style={{ color: INK }}>
                  {nameOf(g.user_id).split(" ")[0]}
                </Text>
              </View>
            ))}
          </View>
        )}
        <View style={{ marginTop: 14 }}>
          <FriendBar have={friendsGoing.length} />
        </View>
        <Body style={{ marginTop: 8, color: SUB, fontSize: 13 }}>You get in once 2 of your friends say yes, so it's at least 3 of you.</Body>
      </Card>

      {!going ? (
        <View style={{ marginTop: 16, gap: 10 }}>
          {closed ? (
            <Card>
              <Body>This party has ended.</Body>
            </Card>
          ) : (
            <>
              <Btn label={busy ? "…" : "I'll be there 🎄"} onPress={() => void yes()} disabled={busy} />
              <Btn label="Invite friends" color="#fff" text={INK} onPress={() => router.push("/party/forward")} />
              {ShareBtn}
              <Pressable onPress={() => router.replace("/")} className="items-center py-3">
                <Text className="font-body text-sm font-bold" style={{ color: "#E8DDF5" }}>
                  Maybe later
                </Text>
              </Pressable>
            </>
          )}
        </View>
      ) : (
        <>
          <View className="mt-4 flex-row items-center justify-center" style={{ gap: 8 }}>
            <Text className="font-body text-base font-bold" style={{ color: "#B5D68E" }}>
              ✓ You're going
            </Text>
          </View>
          {need > 0 && !closed && (
            <Card style={{ marginTop: 12 }}>
              <Kicker color={RED}>Almost there</Kicker>
              <Body style={{ marginTop: 6 }}>
                {need === 1 ? "One more friend" : `${need} more friends`} and you're in. Remind friends who haven't said yes, or send your link to someone new.
              </Body>
            </Card>
          )}
          <View style={{ marginTop: 12, gap: 10 }}>
            <Btn label={need > 0 ? "Invite or remind friends" : "Invite friends"} color="#fff" text={INK} onPress={() => router.push("/party/forward")} />
            {ShareBtn}
          </View>

          <Card style={{ marginTop: 14 }}>
            <Kicker color={RED}>Secret Santa</Kicker>
            <Body style={{ marginTop: 6 }}>We're hosting a Secret Santa for The Christmas Sticker Party. Share your sticker wish with your Secret Santa.</Body>
            {savedWish && !editingWish ? (
              <View className="mt-2 rounded-2xl px-3 py-2.5" style={{ backgroundColor: "#FFF9EE", borderWidth: 1.5, borderColor: "#E2D7C4" }}>
                <Text className="font-body text-xs font-bold uppercase" style={{ color: SUB, letterSpacing: 1 }}>
                  Your wish {wishSaved ? "· Saved ✓" : ""}
                </Text>
                <Text className="mt-1 font-body text-base" style={{ color: INK }}>
                  "{savedWish}"
                </Text>
                <Pressable onPress={() => { setEditingWish(true); setWishSaved(false); }} className="mt-2 self-start">
                  <Text className="font-body text-sm font-bold underline" style={{ color: NAVY }}>
                    Change
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
              <TextInput
                value={wish}
                onChangeText={(t) => {
                  setWishText(t);
                  setWishSaved(false);
                }}
                maxLength={80}
                placeholder="For example: a hotdog sticker"
                className="mt-2 rounded-2xl px-3 py-2.5 font-body text-base"
                style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: words > 10 ? RED : "#E2D7C4", color: INK }}
              />
              <View className="mt-2 flex-row items-center justify-between">
                <Text className="font-body text-xs font-bold" style={{ color: words > 10 ? RED : SUB }}>
                  {words} of 10 words
                </Text>
                <Pressable onPress={() => void saveWish()} disabled={words > 10} className="rounded-full px-4 py-2" style={{ backgroundColor: NAVY, opacity: words > 10 ? 0.4 : 1 }}>
                  <Text className="font-body text-sm font-bold text-white">{wishSaved ? "Saved ✓" : "Save wish"}</Text>
                </Pressable>
              </View>
              </>
            )}
            <View style={{ height: 1, backgroundColor: "#EFE6D6", marginVertical: 14 }} />
            {santa ? (
              <>
                <Body style={{ marginTop: 6 }}>
                  You drew <Text style={{ fontWeight: "700" }}>{santa.receiver_name ?? "a friend"}</Text>.
                  {santa.receiver_wish ? ` They wished for "${santa.receiver_wish}".` : " They haven't made a wish yet."}
                </Body>
                {santa.wrapped_at ? (
                  <Body style={{ marginTop: 8, color: "#3F6B4C", fontWeight: "700" }}>✓ Your gift is wrapped. They'll open it at the party.</Body>
                ) : (
                  <View style={{ marginTop: 12 }}>
                    <Btn label="Wrap a gift 🎁" onPress={() => router.push("/party/wrap")} />
                    <Body style={{ marginTop: 6, color: SUB, fontSize: 13 }} center>
                      Wrap by {fmtDay(p.wrap_by)}.
                    </Body>
                  </View>
                )}
              </>
            ) : (
              <Body style={{ marginTop: 6, color: SUB }}>
                {!santaDrawn
                  ? `Names are drawn on ${fmtDay(santaOn(p))}. Save your wish now so your Secret Santa sees it.`
                  : "Once 2 friends say yes, you'll draw a friend to give a gift to."}
              </Body>
            )}
          </Card>

          {st.phase === "open" && (
            <View style={{ marginTop: 16 }}>
              <Btn label="Go to the party" color={GOLD} text={INK} onPress={() => router.push("/party")} />
            </View>
          )}
        </>
      )}
    </PartyScreen>
  );
}
