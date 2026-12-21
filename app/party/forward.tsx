import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { AddPeople } from "@/components/party/AddPeople";
import { Body, Btn, Card, Info, INK, Kicker, Loading, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape } from "@/lib/grape";
import { DEFAULT_INVITE, fmtDay, guests, invitesFromMe, loadParty, type Party, remindFriend, sendInvites } from "@/lib/party";
import { shareInvite } from "@/lib/share";
import { myFriends, type Friend } from "@/lib/social";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Crystal — invite friends to the party, with a message (2026-12-16). Friends
 * already invited can be reminded once a day, and anyone not on Crystal yet
 * gets a link by text or email (2026-12-20).
 */
export default function ForwardScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [going, setGoing] = useState<Set<string>>(new Set());
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [grapes, setGrapes] = useState<Map<string, Grape>>(new Map());
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState(DEFAULT_INVITE);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [party, setParty] = useState<Party | null>(null);
  const [shared, setShared] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const [f, g, s, gr, st] = await Promise.all([myFriends(), guests(), invitesFromMe(user.id), friendGrapes(), loadParty()]);
      setParty(st?.party ?? null);
      setFriends(f.filter((x) => x.status === "accepted"));
      setGoing(new Set(g.map((x) => x.user_id)));
      setSent(new Set(s));
      setGrapes(gr);
    })();
  }, [user]);

  if (!user || friends === null) return <Loading />;
  const toggle = (id: string) =>
    setPick((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const send = async () => {
    setBusy(true);
    const fresh = [...pick].filter((id) => !sent.has(id));
    const again = [...pick].filter((id) => sent.has(id));
    const n = (await sendInvites(user.id, fresh, msg)) + (await Promise.all(again.map((id) => remindFriend(id, msg)))).filter(Boolean).length;
    setBusy(false);
    setDone(n);
    setSent((s) => new Set([...s, ...pick]));
    setPick(new Set());
  };

  const share = async () => {
    const r = await shareInvite(user.id, party ? { name: party.name, dates: `${fmtDay(party.starts_on)} to ${fmtDay(party.ends_on)}` } : null);
    setShared(r === "copied" ? "Link copied. Paste it in a text or email." : r === "failed" ? "That didn't work. Try again." : null);
  };

  return (
    <PartyScreen>
      <Title>Invite friends</Title>
      <Info light style={{ marginTop: 6 }}>
        They see your note on their invitation. Tap a friend you already invited to remind them.
      </Info>

      <Card style={{ marginTop: 14 }}>
        <Kicker color={RED}>Not on Crystal yet?</Kicker>
        <Info style={{ marginTop: 6 }}>Send it by text, email or any app. When they open it and sign in, you're friends.</Info>
        <View style={{ marginTop: 10 }}>
          <Btn label="Share a link 🔗" onPress={() => void share()} />
        </View>
        {shared && (
          <Text className="mt-2 text-center font-body text-sm font-bold" style={{ color: "#3F6B4C" }}>
            {shared}
          </Text>
        )}
      </Card>

      <Card style={{ marginTop: 14 }}>
        <Kicker color={RED}>Your message</Kicker>
        <TextInput
          value={msg}
          onChangeText={setMsg}
          maxLength={200}
          multiline
          className="mt-2 rounded-2xl px-3 py-2.5 font-body text-base"
          style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK, minHeight: 70, textAlignVertical: "top" }}
        />
      </Card>

      <Card style={{ marginTop: 14 }}>
        <Kicker color={RED}>Friends</Kicker>
        {friends.length === 0 && <Body style={{ marginTop: 8, color: SUB }}>No friends on Crystal yet. Share a link, or add someone below.</Body>}
        {friends.map((f) => {
          const isGoing = going.has(f.id);
          const wasSent = sent.has(f.id);
          const on = pick.has(f.id);
          const g = grapes.get(f.id);
          return (
            <Pressable
              key={f.id}
              disabled={isGoing}
              onPress={() => toggle(f.id)}
              className="mt-2 flex-row items-center rounded-2xl px-3 py-2"
              style={{ gap: 10, backgroundColor: on ? "#EFE7F8" : "#fff", borderWidth: 1.5, borderColor: on ? "#8E5CB8" : "#EFE6D6" }}
            >
              <WearingGrape color={g?.color} sticker={g?.sticker} x={g?.x} y={g?.y} size={30} />
              <Text className="flex-1 font-body text-[15px] font-bold" style={{ color: INK }}>
                {f.name}
              </Text>
              <Text className="font-body text-xs font-bold" style={{ color: isGoing ? "#3F6B4C" : SUB }}>
                {isGoing ? "Going ✓" : on ? (wasSent ? "✓ Remind" : "✓") : wasSent ? "Invited · remind" : ""}
              </Text>
            </Pressable>
          );
        })}
      </Card>

      <AddPeople me={user.id} />

      <View style={{ marginTop: 16 }}>
        <Btn label={busy ? "Sending…" : pick.size ? `Send to ${pick.size} friend${pick.size === 1 ? "" : "s"}` : "Pick friends to invite or remind"} onPress={() => void send()} disabled={busy || pick.size === 0} />
        {done !== null && (
          <Text className="mt-3 text-center font-body text-sm font-bold" style={{ color: "#B5D68E" }}>
            {done ? `Sent! ${done} friend${done === 1 ? "" : "s"} will see your note.` : "That didn't send. Try again."}
          </Text>
        )}
        <Pressable onPress={() => router.back()} className="mt-3 items-center py-2">
          <Text className="font-body text-sm font-bold" style={{ color: "#E8DDF5" }}>
            Done
          </Text>
        </Pressable>
      </View>
    </PartyScreen>
  );
}
