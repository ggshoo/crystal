import AsyncStorage from "@react-native-async-storage/async-storage";

import type { ReflectionDraft } from "@/store/useReflectionStore";

/**
 * A check-in left part way (2026-12-11). The flow saves where you are as you
 * go, so you can leave at any point ("Finish later", or just closing the app)
 * and home offers to pick up from the same screen. It lasts until the end of
 * the day: scores are about how you felt today.
 */
export type Resume = { user: string; day: string; path: string; draft: ReflectionDraft };

const KEY = "crystal.checkinResume";
const today = () => new Date().toDateString();

/** Screen names for home's "Pick up where you left off" line. */
export const STEP_NAMES: Record<string, string> = {
  "/welcome": "Hello",
  "/check-in/mind": "Mind",
  "/check-in/body": "Body",
  "/check-in/heart": "Heart",
  "/emotion/primary": "Feelings",
  "/emotion/intensity": "How strong",
  "/journal": "Journal",
};

export async function saveResume(user: string, path: string, draft: ReflectionDraft) {
  if (!STEP_NAMES[path] || draft.edit_id) return;
  const r: Resume = { user, day: today(), path, draft };
  await AsyncStorage.setItem(KEY, JSON.stringify(r)).catch(() => {});
}

export async function loadResume(user: string): Promise<Resume | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const r = JSON.parse(raw) as Resume;
    if (r.user !== user || r.day !== today() || !STEP_NAMES[r.path]) return null;
    return r;
  } catch {
    return null;
  }
}

export async function clearResume() {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
