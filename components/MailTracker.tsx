import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { ArtSticker } from "@/components/ArtSticker";
import { stickerById } from "@/lib/book";
import { type Address, type Challenge, type MailRequest, type MailStatus, givePrize, reportArrival, requestMail } from "@/lib/challenges";

/**
 * Physical sticker tracker (2026-12-19, migration 039, GitHub issue #5).
 * Lives in the physical sticker challenge box: once the challenge is done,
 * the box asks for an address, then shows where the sticker is.
 */

const INK = "#2E2416";
const SUB = "#6B5B44";
const PURPLE = "#8E5CB8";
const GREEN = "#3E7D3A";

const shortDay = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null;

/** Steps in order. "not_arrived" sits on the On the way step. */
const STEPS: { key: MailStatus; label: string; at: (m: MailRequest) => string | null | undefined }[] = [
  { key: "to_send", label: "Ordered", at: (m) => m.created_at },
  { key: "confirmed", label: "Confirmed", at: (m) => m.confirmed_at },
  { key: "sent", label: "Mailed", at: (m) => m.sent_at },
  { key: "on_the_way", label: "On the way", at: (m) => m.on_the_way_at },
  { key: "delivered", label: "Delivered", at: (m) => m.delivered_at },
];

export function mailStep(status: MailStatus): number {
  if (status === "not_arrived") return 3;
  return STEPS.findIndex((s) => s.key === status);
}

/** A few words for the challenge row, e.g. "Mailed Dec 22". */
export function mailStatusShort(m: MailRequest): string {
  if (m.status === "delivered") return "Delivered ✓";
  if (m.status === "not_arrived") return "Not here yet";
  if (m.status === "on_the_way") return "On the way";
  if (m.status === "sent") return `Mailed ${shortDay(m.sent_at) ?? ""}`.trim();
  if (m.status === "confirmed") return "Confirmed";
  return "Ordered";
}

export function MailTrackerView({ mail, onChange }: { mail: MailRequest; onChange: (m: MailRequest) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const step = mailStep(mail.status);
  const gift = mail.kind === "gift";
  const canAnswer = mail.status === "sent" || mail.status === "on_the_way" || mail.status === "not_arrived";

  const answer = async (arrived: boolean) => {
    setBusy(true);
    setError(null);
    const ok = await reportArrival(mail.id, arrived);
    setBusy(false);
    if (!ok) return setError("That didn't save. Please try again.");
    const now = new Date().toISOString();
    onChange(arrived ? { ...mail, status: "delivered", delivered_at: now } : { ...mail, status: "not_arrived", not_arrived_at: now });
  };

  return (
    <View className="mt-3 rounded-2xl px-4 py-3" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
      <Text className="mb-2 font-body text-xs font-bold uppercase tracking-widest" style={{ color: SUB }}>
        {gift ? `Your sticker to ${mail.recipient_name.split(" ")[0]}` : mail.note === "Surprise for giving" ? "Your surprise" : "Your sticker"}
      </Text>
      {STEPS.map((s, i) => {
        const done = i <= step;
        const day = done ? shortDay(s.at(mail)) : null;
        const last = i === STEPS.length - 1;
        return (
          <View key={s.key} className="flex-row" style={{ gap: 10 }}>
            <View className="items-center" style={{ width: 16 }}>
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  marginTop: 2,
                  backgroundColor: done ? (last ? GREEN : PURPLE) : "transparent",
                  borderWidth: 2,
                  borderColor: done ? (last ? GREEN : PURPLE) : "rgba(107,91,68,0.3)",
                }}
              />
              {!last && <View style={{ width: 2, flex: 1, minHeight: 14, backgroundColor: i < step ? PURPLE : "rgba(107,91,68,0.2)" }} />}
            </View>
            <View className="flex-1 flex-row justify-between" style={{ paddingBottom: last ? 0 : 10 }}>
              <Text className="font-body text-sm" style={{ color: done ? INK : SUB, fontWeight: i === step ? "700" : "500" }}>
                {s.label}
              </Text>
              {!!day && (
                <Text className="font-body text-xs font-semibold" style={{ color: SUB }}>
                  {day}
                </Text>
              )}
            </View>
          </View>
        );
      })}

      {mail.status === "not_arrived" && (
        <Text className="mt-3 font-body text-xs font-semibold" style={{ color: SUB }}>
          Thanks for telling us. Gigi will look into it. Tap below if it shows up.
        </Text>
      )}
      {canAnswer && (
        <View className="mt-3">
          <Text className="mb-2 font-body text-sm font-bold" style={{ color: INK }}>
            {gift ? "Did it arrive?" : "Did it come?"}
          </Text>
          <View className="flex-row" style={{ gap: 8 }}>
            <Pressable disabled={busy} onPress={() => void answer(true)} className="flex-1 items-center rounded-full py-2.5" style={{ backgroundColor: GREEN, opacity: busy ? 0.6 : 1 }}>
              <Text className="font-body text-sm font-bold text-white">Yes, it's here</Text>
            </Pressable>
            {mail.status !== "not_arrived" && (
              <Pressable disabled={busy} onPress={() => void answer(false)} className="flex-1 items-center rounded-full py-2.5" style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#E2D7C4", opacity: busy ? 0.6 : 1 }}>
                <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                  Not yet
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
      {mail.status === "delivered" && (
        <Text className="mt-3 font-body text-sm font-bold" style={{ color: GREEN }}>
          {gift ? "Delivered. Thank you for sharing it." : "Delivered. Enjoy your sticker!"}
        </Text>
      )}
      {error && (
        <Text className="mt-2 font-body text-xs font-semibold" style={{ color: "#B4493A" }}>
          {error}
        </Text>
      )}
    </View>
  );
}

/** The address form, used in the challenge box and on the /mail page. */
export function MailAddressForm({
  userId,
  challenge,
  onSent,
  bookStickers = [],
}: {
  userId: string;
  challenge: Challenge;
  onSent: () => void;
  /** Stickers on their book's pages. They pick which one we mail (2026-12-26). */
  bookStickers?: string[];
}) {
  // A mailed-to-you prize can be kept or given away (2026-12-26). Giving
  // mails the friend a sticker you pick, and you get a surprise one too.
  const canGive = challenge.reward === "physical";
  const [giving, setGiving] = useState(false);
  const gift = challenge.reward === "shareable" || giving;
  // Any sticker on their pages can be the one we mail, except notes (private
  // words) and stretchy decor. Leaving it unpicked mails the challenge's own.
  const choices = [...new Set(bookStickers)].filter((id) => !id.startsWith("note:") && !id.startsWith("decor:") && !!stickerById(id));
  const [pick, setPick] = useState<string | null>(null);
  const [addr, setAddr] = useState<Address>({ recipient_name: "", address_line1: "", city: "", postal_code: "", country: "US" });
  const [note, setNote] = useState("Thinking of you");
  const [theirEmail, setTheirEmail] = useState("");
  const [mine, setMine] = useState<Address>({ recipient_name: "", address_line1: "", city: "", postal_code: "", country: "US" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const missing = !addr.recipient_name.trim() || !addr.address_line1.trim() || !addr.city.trim() || !addr.postal_code.trim();
    if (missing) return setError("Please fill in the name, street, city and postal code.");
    const em = theirEmail.trim();
    if (gift && em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) {
      return setError("That email doesn't look right. You can also leave it blank.");
    }
    if (giving && (!mine.recipient_name.trim() || !mine.address_line1.trim() || !mine.city.trim() || !mine.postal_code.trim())) {
      return setError("Please fill in your own address too, so we can mail your surprise.");
    }
    setSaving(true);
    setError(null);
    if (giving) {
      const e2 = await givePrize(challenge, addr, mine, note, em, pick ?? undefined);
      setSaving(false);
      if (e2) return setError("That didn't send. Please try again.");
      return onSent();
    }
    const err = await requestMail(userId, challenge, gift ? "gift" : "self", addr, note, em, pick ?? undefined);
    setSaving(false);
    if (err) return setError("That didn't send. Please try again.");
    onSent();
  };

  const input = { backgroundColor: "rgba(255,255,255,0.85)", color: INK };
  const field = (key: keyof Address, label: string, opts?: { half?: boolean; mine?: boolean }) => (
    <View key={`${opts?.mine ? "m" : "a"}-${key}`} style={{ width: opts?.half ? "48%" : "100%" }} className="mb-3">
      <Text className="mb-1 font-body text-xs font-bold" style={{ color: SUB }}>
        {label}
      </Text>
      <TextInput
        value={((opts?.mine ? mine : addr)[key] as string) ?? ""}
        onChangeText={(v) => (opts?.mine ? setMine({ ...mine, [key]: v }) : setAddr({ ...addr, [key]: v }))}
        placeholderTextColor="#9A8B76"
        className="rounded-xl px-3 py-2 font-body text-base"
        style={input}
      />
    </View>
  );

  return (
    <View>
      {canGive && (
        <View className="mb-4 flex-row rounded-full p-1" style={{ backgroundColor: "rgba(142,92,184,0.1)" }}>
          {[
            { on: !giving, label: "Keep it", go: () => setGiving(false) },
            { on: giving, label: "Give it to a friend", go: () => setGiving(true) },
          ].map((b) => (
            <Pressable
              key={b.label}
              onPress={b.go}
              accessibilityRole="button"
              accessibilityState={{ selected: b.on }}
              className="flex-1 items-center rounded-full py-2"
              style={{ backgroundColor: b.on ? "#FFFFFF" : "transparent" }}
            >
              <Text className="font-body text-sm font-bold" style={{ color: b.on ? PURPLE : SUB }}>
                {b.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {giving && (
        <Text className="mb-3 font-body text-sm" style={{ color: SUB }}>
          Pick a sticker for your friend and add a note. Give us your address too: there's a surprise in it for you.
        </Text>
      )}
      {choices.length > 0 && (
        <View className="mb-4">
          <Text className="mb-1 font-body text-xs font-bold" style={{ color: SUB }}>
            {giving ? "Which sticker should your friend get?" : "Which sticker from your book should we mail?"}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
            {choices.map((id) => {
              const on = pick === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setPick(on ? null : id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={stickerById(id)?.name ?? "Sticker"}
                  className="items-center justify-center rounded-2xl"
                  style={{ width: 68, height: 68, backgroundColor: on ? "#F1E6FA" : "rgba(255,255,255,0.85)", borderWidth: 2, borderColor: on ? PURPLE : "transparent" }}
                >
                  <ArtSticker id={id} size={50} />
                </Pressable>
              );
            })}
          </ScrollView>
          <Text className="mt-1 font-body text-[11px]" style={{ color: SUB }}>
            {pick ? `We'll mail your ${stickerById(pick)?.name ?? "sticker"}.` : "Tap one to choose. If you don't, we'll mail this challenge's sticker."}
          </Text>
        </View>
      )}
      <View className="flex-row flex-wrap justify-between">
        {field("recipient_name", gift ? "Their name" : "Your name")}
        {field("address_line1", "Street address")}
        {field("address_line2", "Apt, suite (optional)")}
        {field("city", "City", { half: true })}
        {field("region", "State", { half: true })}
        {field("postal_code", "ZIP / postal code", { half: true })}
        {field("country", "Country", { half: true })}
      </View>
      {gift && (
        <View className="mb-3">
          <Text className="mb-1 font-body text-xs font-bold" style={{ color: SUB }}>
            Note to include
          </Text>
          <TextInput value={note} onChangeText={setNote} multiline maxLength={200} className="rounded-xl px-3 py-2 font-body text-base" style={[input, { minHeight: 64 }]} />
        </View>
      )}
      {gift && (
        <View className="mb-3">
          <Text className="mb-1 font-body text-xs font-bold" style={{ color: SUB }}>
            Their email (optional)
          </Text>
          <TextInput
            value={theirEmail}
            onChangeText={setTheirEmail}
            placeholder="We'll let them know it's on its way"
            placeholderTextColor="#9A8B76"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            className="rounded-xl px-3 py-2 font-body text-base"
            style={input}
          />
        </View>
      )}
      {giving && (
        <>
          <Text className="mb-2 mt-1 font-display text-lg font-medium" style={{ color: INK }}>
            Your address, for your surprise
          </Text>
          <View className="flex-row flex-wrap justify-between">
            {field("recipient_name", "Your name", { mine: true })}
            {field("address_line1", "Street address", { mine: true })}
            {field("address_line2", "Apt, suite (optional)", { mine: true })}
            {field("city", "City", { half: true, mine: true })}
            {field("region", "State", { half: true, mine: true })}
            {field("postal_code", "ZIP / postal code", { half: true, mine: true })}
            {field("country", "Country", { half: true, mine: true })}
          </View>
        </>
      )}
      <Text className="mb-3 font-body text-[11px]" style={{ color: SUB }}>
        {giving ? "These addresses are used only for these stickers." : gift ? "This address and email are used only for this sticker." : "This address is used only to mail this sticker."}
      </Text>
      {error && (
        <Text className="mb-3 font-body text-sm font-semibold" style={{ color: "#B4493A" }}>
          {error}
        </Text>
      )}
      <Pressable onPress={() => void submit()} disabled={saving} className="items-center rounded-full py-3 hover:opacity-90" style={{ backgroundColor: PURPLE, opacity: saving ? 0.6 : 1 }}>
        <Text className="font-body text-base font-bold text-white">{saving ? "Sending…" : gift ? "Send it" : "Mail it to me"}</Text>
      </Pressable>
    </View>
  );
}
