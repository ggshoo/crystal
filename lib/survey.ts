/**
 * The Crystal survey (2026-12-28, Gigi). Opens Dec 31, 2026. It pops up each
 * time Crystal opens until it's answered, and answering earns a thank-you
 * sticker. Answers go to Supabase (`survey_responses`, migration 069), never
 * to PostHog. One answer per person.
 */
import { supabase } from "@/lib/supabase";

export const SURVEY_ID = "dec-2026";
/** First day it shows, in the person's own time zone. */
export const SURVEY_FROM = "2026-12-31";
export const SURVEY_STICKER_ID = `survey:${SURVEY_ID}`;

export type SurveyQuestion =
  | { key: string; text: string; kind: "one" | "many"; options: string[] }
  | { key: string; text: string; kind: "text"; placeholder: string };

export const SURVEY_QUESTIONS: SurveyQuestion[] = [
  { key: "often", kind: "one", text: "How often do you open Crystal now?", options: ["Every day", "A few times a week", "Once in a while", "I stopped using it"] },
  {
    key: "reason",
    kind: "one",
    text: "If you use it less, what's the main reason?",
    options: ["I forget", "Checking in takes too long", "It doesn't help me much", "My friends aren't on it", "I use it as much as ever", "Something else"],
  },
  {
    key: "likes",
    kind: "many",
    text: "What do you like most? Pick any.",
    options: ["The check-in", "The feelings wheel", "The journal", "The sticker book", "Friends and notes", "Sticker parties"],
  },
  { key: "boards", kind: "one", text: "Do you look at the leaderboards?", options: ["Often", "Sometimes", "Never", "I didn't know there were any"] },
  { key: "comeback", kind: "text", text: "What one thing would make you come back each day?", placeholder: "Anything goes (optional)" },
];

export type SurveyAnswers = Record<string, string | string[]>;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const surveyOpen = () => today() >= SURVEY_FROM;

let answeredCache: boolean | null = null;

/** Did I answer it? Null when we can't tell (offline or no table yet), so the pop-up stays away. */
export async function answeredSurvey(): Promise<boolean | null> {
  if (answeredCache) return true;
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return null;
  const { data, error } = await supabase.from("survey_responses").select("survey_id").eq("survey_id", SURVEY_ID).eq("user_id", me).limit(1);
  if (error) return null;
  answeredCache = !!data?.length;
  return answeredCache;
}

export async function submitSurvey(answers: SurveyAnswers): Promise<boolean> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return false;
  const { error } = await supabase.from("survey_responses").insert({ survey_id: SURVEY_ID, user_id: me, answers });
  // Already answered (a double tap, or another device): that counts too.
  const ok = !error || error.code === "23505";
  if (ok) answeredCache = true;
  return ok;
}

/** The thank-you sticker: a clipboard with a gold star. */
export const SURVEY_STICKER = {
  name: "Helping Hand",
  how: "For answering the Crystal survey",
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><g stroke="#2A1E30" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><rect x="12" y="9" width="32" height="40" rx="5" fill="#B48AD6"/><rect x="16" y="15" width="24" height="30" rx="3" fill="#FFFDF6"/><rect x="21" y="6" width="14" height="7" rx="2.5" fill="#F2B632"/><path d="M20 23 l2.5 2.5 l4.5 -5" fill="none"/><path d="M30 23 h6"/><path d="M20 31 l2.5 2.5 l4.5 -5" fill="none"/><path d="M30 31 h6"/><path d="M40 37 l2.4 4.9 l5.4 .8 l-3.9 3.8 l.9 5.4 l-4.8 -2.5 l-4.8 2.5 l.9 -5.4 l-3.9 -3.8 l5.4 -.8 z" fill="#FFD86B"/></g></svg>`,
};
