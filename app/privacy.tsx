import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";

// Keep this true to what the app does. Update it when anything here changes
// (a new service, backups, what friends can see). Not legal advice.
const UPDATED = "December 16, 2026";
const INTRO =
  "Crystal is a small app I built and run myself. Here's what happens to what you put in it.";
const SECTIONS: [string, string][] = [
  [
    "What you give me",
    "Your email address, if you sign in with one. Your check-ins: how you feel, your mind, body and heart scores, and any notes. Your journal. The name your friends see, your stickers and your streaks. If you ask for a sticker in the mail, the name and address you type. Guests have no email, just a random ID.",
  ],
  [
    "What gets collected without you typing it",
    "The services that run Crystal keep basic logs, such as your IP address and your browser. Your device keeps a sign-in token so you stay signed in. I use PostHog, in the US, to count what people do: which screens they open, when they finish a check-in, how long a streak is. It never gets your feelings, scores, notes or journal words, and it records no screens. It does see your IP address. There are no ads.",
  ],
  [
    "Who can see your check-ins",
    "The app only shows your check-ins and journal to you, and the database checks this on every request, so one account can't read another's. As the owner of the database, I can technically see what's stored in it. I don't read anyone's check-ins or journal.",
  ],
  [
    "Friends",
    "A friend can see your name, your check-in count and streaks, and your sticker book pages. They can't see your feelings, scores, notes or journal. A note you send to a friend is seen by that friend. People with an account can find you by name in the Friends list unless you turn that off. Guests can't see the list or add friends. You can unfriend anyone at any time.",
  ],
  [
    "Reminder emails",
    "If you sign in with an email, I may send a short reminder in the afternoon when a streak is about to end. Each email has a link that turns them off, and so does the Sign in page.",
  ],
  [
    "Feedback and questions",
    "If you use the feedback button, Crystal stores the message with your session and sends it to the admin at zhsu@uci.edu. If you have signed in with an email, that address is included so the admin can reply. Guests can send a message without sharing an email address.",
  ],
  [
    "Christmas wish cathedral",
    "If you light a candle, Crystal stores your prayer or wish with your session so it can enforce basic abuse limits and remove it when your account is deleted. Other visitors see only the message. Your name, email address, and author identity are never shown with the candle.",
  ],
  [
    "Who else handles it",
    "Supabase stores the database, in the US. Vercel hosts the website. PostHog counts usage. Resend sends reminder and feedback-notification emails. Each one handles your data only to run its part of the app. I don't sell your data or share it with anyone else.",
  ],
  [
    "Deleting your account",
    "Open the Sign in page and choose Delete my account. Your check-ins, journal, stickers, stats, friends, notes, mail requests, feedback messages and candle wishes are erased from the database right away, and there's no backup copy to bring them back. Your usage counts in PostHog use a random ID, not your name or email. They aren't erased with your account yet. Logs kept by Supabase, Vercel and Resend, which can include your email address, expire on their own schedules.",
  ],
  ["Questions", "Email me at gigizhsu@gmail.com."],
];

export default function Privacy() {
  const router = useRouter();
  const scene = currentScene();

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={{
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: 64,
        }}
      >
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/sign-in")
          }
          className="mb-8 self-start px-2 py-2 web:transition-all web:duration-300 hover:opacity-70"
        >
          <Text
            className="font-body text-sm font-bold"
            style={{ color: scene.subInk }}
          >
            ← Back
          </Text>
        </Pressable>

        <Text
          className="mb-2 font-display text-4xl font-medium tracking-tight"
          style={{ color: scene.ink }}
        >
          Privacy
        </Text>
        <Text
          className="mb-5 font-body text-sm font-semibold"
          style={{ color: scene.subInk }}
        >
          Last updated {UPDATED}
        </Text>
        <View
          className="rounded-tile p-5"
          style={{
            backgroundColor: "#FFFDF6",
            borderWidth: 2,
            borderColor: "#E4D6BC",
          }}
        >
          <Text className="mb-7 font-body text-base font-semibold leading-relaxed text-ink">
            {INTRO}
          </Text>

          {SECTIONS.map(([heading, body], i) => (
            <View
              key={heading}
              className={i === SECTIONS.length - 1 ? "" : "mb-7"}
            >
              <Text className="mb-2 font-display text-xs font-bold uppercase tracking-widest text-muted">
                {heading}
              </Text>
              <Text className="font-body text-base font-semibold leading-relaxed text-ink">
                {body}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </Scene>
  );
}
