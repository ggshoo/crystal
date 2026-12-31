/**
 * What helps you (2026-12-31). Small things to try, shown on Patterns and
 * offered once after a hard check-in. The personal ones come from the words
 * people wrote about what gave them life (see findPatterns). These general
 * ones are for anyone, and for new people with no patterns yet.
 *
 * Voice: an invitation, never an order. Crystal is not a crisis app; the
 * 988 line on Patterns points to real help.
 */
export type Strategy = { id: string; title: string; steps: string[] };

export const GENERAL_STRATEGIES: Strategy[] = [
  {
    id: "breathe",
    title: "Breathe for a minute",
    steps: ["Breathe in for 4.", "Breathe out for 6.", "Do it 6 times. That's about a minute."],
  },
  {
    id: "move",
    title: "Move your body",
    steps: ["Stand up and reach your arms up high.", "Walk for 5 minutes, inside or out.", "Notice your feet on the ground."],
  },
  {
    id: "good",
    title: "Name 3 good things",
    steps: ["Think of 3 small things that went okay today.", "Say why each one mattered.", "Write them in your journal if you like."],
  },
  {
    id: "reach",
    title: "Reach out",
    steps: ["Pick one person you trust.", "Send a short note. \"Thinking of you\" is enough.", "You can send a note to a friend in Crystal, too."],
  },
];

/** A check-in counts as hard when Heart or Body is this or lower (out of 10). */
export const HARD_SCORE = 4;
