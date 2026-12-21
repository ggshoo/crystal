import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { ArtSticker } from "@/components/ArtSticker";
import { Body, Btn, Card, INK, Kicker, Loading, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { earnedDaily, stickerDayOf } from "@/lib/book";
import { fetchAllEntries } from "@/lib/history";
import { donatedStickerDays, fmtDay, loadParty, mySanta, type PartyState, type Santa, wrapGift } from "@/lib/party";
import { allPicks } from "@/lib/social";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Crystal — wrap a Secret Santa gift (2026-12-16): one of your daily
 * stickers and a short note. It moves to your friend when they open it at
 * the party.
 */
export default function WrapScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [st, setSt] = useState<PartyState | null>(null);
  const [santa, setSanta] = useState<Santa | null | undefined>(undefined);
  const [mine, setMine] = useState<{ id: string; name: string }[]>([]);
  const [pick, setPick] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const s = await loadParty();
      const [sa, entries, picks, given, donated] = await Promise.all([
        mySanta(s),
        fetchAllEntries(user.id).catch(() => []),
        allPicks(user.id).catch(() => ({})),
        supabase.from("sticker_gifts").select("sticker").eq("from_user", user.id),
        donatedStickerDays(),
      ]);
      setSt(s);
      setSanta(sa);
      const gone = new Set(((given.data as { sticker: string }[]) ?? []).map((r) => r.sticker));
      const daily = earnedDaily(entries, picks)
        // Donated stickers (2026-12-17) can't be wrapped either.
        .filter((a) => a.id.startsWith("daily:") && !a.id.includes(":u:") && !gone.has(a.id) && !donated.has(stickerDayOf(a.id) ?? ""))
        .map((a) => ({ id: a.id, name: a.name }));
      setMine(daily.reverse());
      if (sa?.sticker) setPick(sa.sticker);
      if (sa?.note) setNote(sa.note);
    })();
  }, [user]);

  if (!user || santa === undefined) return <Loading />;
  if (!santa)
    return (
      <PartyScreen>
        <Card>
          <Body>Secret Santa names are drawn on Wed, Dec 23, once 2 friends say yes.</Body>
        </Card>
      </PartyScreen>
    );

  const wrap = async () => {
    if (!pick) return;
    setBusy(true);
    setErr(null);
    const e = await wrapGift(pick, note);
    setBusy(false);
    if (e) setErr(e.includes("already") ? "You've already given that sticker. Pick another." : "That didn't wrap. Try again.");
    else setDone(true);
  };

  if (done)
    return (
      <PartyScreen backLabel="← Invitation" back={() => router.replace("/party/invite")}>
        <View className="items-center" style={{ marginTop: 30 }}>
          <Text style={{ fontSize: 60 }}>🎁</Text>
          <Title center>Wrapped!</Title>
          <Body color="#E8DDF5" center style={{ marginTop: 8 }}>
            {santa.receiver_name ?? "Your friend"} opens it at the party. Once they do, the sticker moves to their book.
          </Body>
          <View style={{ marginTop: 20, alignSelf: "stretch" }}>
            <Btn label="Back to the invitation" onPress={() => router.replace("/party/invite")} />
          </View>
        </View>
      </PartyScreen>
    );

  return (
    <PartyScreen>
      <Title>Wrap a gift</Title>
      <Body color="#E8DDF5" style={{ marginTop: 6 }}>
        For {santa.receiver_name ?? "your friend"}
        {santa.receiver_wish ? `, who wished for "${santa.receiver_wish}"` : ""}. Wrap by {st ? fmtDay(st.party.wrap_by) : "Dec 23"}.
      </Body>

      <Card style={{ marginTop: 14 }}>
        <Kicker color={RED}>Pick one of your stickers</Kicker>
        <Body style={{ marginTop: 4, color: SUB, fontSize: 13 }}>Once you give it, it leaves your book and goes to theirs.</Body>
        {mine.length === 0 ? (
          <Body style={{ marginTop: 10 }}>You don't have a daily sticker to give yet. Check in to earn one.</Body>
        ) : (
          <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
            {mine.slice(0, 40).map((a) => (
              <Pressable
                key={a.id}
                accessibilityLabel={a.name}
                onPress={() => setPick(a.id)}
                style={{ width: 70, height: 70, borderRadius: 18, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", borderWidth: pick === a.id ? 3 : 1, borderColor: pick === a.id ? RED : "#EFE6D6" }}
              >
                <ArtSticker id={a.id} size={52} plain />
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <Card style={{ marginTop: 14 }}>
        <Kicker color={RED}>A note</Kicker>
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={140}
          multiline
          placeholder="Merry Christmas! I picked this one because…"
          className="mt-2 rounded-2xl px-3 py-2.5 font-body text-base"
          style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK, minHeight: 70, textAlignVertical: "top" }}
        />
        <Text className="mt-1 text-right font-body text-xs font-bold" style={{ color: SUB }}>
          {note.length}/140
        </Text>
      </Card>

      <View style={{ marginTop: 16 }}>
        <Btn label={busy ? "Wrapping…" : "Wrap it 🎁"} onPress={() => void wrap()} disabled={busy || !pick} />
        {!!err && (
          <Text className="mt-2 text-center font-body text-sm font-bold" style={{ color: "#F2A7BD" }}>
            {err}
          </Text>
        )}
      </View>
    </PartyScreen>
  );
}
