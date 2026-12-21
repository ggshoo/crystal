import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Body, Card, INK, Kicker, RED, SUB } from "@/components/party/ui";
import { listPeople, myFriends, type Person, sendFriendRequest } from "@/lib/social";

/**
 * People already on Crystal who aren't your friends yet, with an Add button
 * (2026-12-21), so someone with no friends isn't stuck at the party door. You
 * can invite them once they accept. Shows nothing when there's nobody to add.
 */
export function AddPeople({ me }: { me: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const [error, setError] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let off = false;
    void Promise.all([listPeople(), myFriends()]).then(([ps, fs]) => {
      if (off) return;
      const accepted = new Set(fs.filter((f) => f.status === "accepted").map((f) => f.id));
      setAsked(new Set(fs.filter((f) => f.status === "pending" && !f.incoming).map((f) => f.id)));
      setPeople(ps.filter((p) => p.id !== me && !accepted.has(p.id)));
    });
    return () => {
      off = true;
    };
  }, [me]);
  if (!people.length) return null;
  const add = async (id: string) => {
    setError(false);
    const r = await sendFriendRequest(id);
    if (r === "error") setError(true);
    // They had already asked me: friends now, so off this list.
    else if (r === "accepted" || r === "already_friends") setPeople((ps) => ps.filter((p) => p.id !== id));
    else setAsked((s) => new Set([...s, id]));
  };
  return (
    <Card style={{ marginTop: 14 }}>
      <Kicker color={RED}>Already on Crystal</Kicker>
      <Body style={{ marginTop: 6, color: SUB, fontSize: 14 }}>Add someone you know. Once they accept, you can invite them.</Body>
      {(all ? people : people.slice(0, 5)).map((p) => (
        <View key={p.id} className="mt-2 flex-row items-center rounded-2xl px-3 py-2" style={{ gap: 10, backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#EFE6D6" }}>
          <Text numberOfLines={1} className="flex-1 font-body text-[15px] font-bold" style={{ color: INK }}>
            {p.name}
          </Text>
          {asked.has(p.id) ? (
            <Text className="py-2 font-body text-xs font-bold" style={{ color: SUB }}>
              Requested
            </Text>
          ) : (
            <Pressable onPress={() => void add(p.id)} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} hitSlop={6} className="rounded-full px-4 py-2" style={{ backgroundColor: "#8E5CB8" }}>
              <Text className="font-body text-xs font-bold text-white">Add friend</Text>
            </Pressable>
          )}
        </View>
      ))}
      {!all && people.length > 5 && (
        <Pressable onPress={() => setAll(true)} accessibilityRole="button" className="mt-2 items-center py-2">
          <Text className="font-body text-sm font-bold" style={{ color: INK }}>
            Show everyone ({people.length})
          </Text>
        </Pressable>
      )}
      {error && <Body style={{ marginTop: 6, color: RED }}>That didn't work. Try again.</Body>}
    </Card>
  );
}
