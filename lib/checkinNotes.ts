/**
 * Short, kind notes shown after a check-in (2026-12-20). They speak to the
 * practice of checking in with yourself, in the voice of a warm therapist,
 * not to the streak. No sentence starts with "That" (Gigi, 2026-12-20). One note a day, the same all day, so it doesn't
 * change if the screen is seen twice.
 */
const NOTES = [
  "Noticing how you feel is a skill. You just practiced it.",
  "Whatever you felt today makes sense. Thank you for making room for it.",
  "Naming a feeling can make it a little easier to hold.",
  "A few quiet minutes for yourself really do count.",
  "There are no wrong answers here, only what's true for you today.",
  "Checking in with yourself is a way of being kind to yourself.",
  "Hard days and easy days both belong here.",
  "You showed up for yourself today. I'm proud of you.",
  "Feelings come and go. Noticing them helps you choose what comes next.",
  "Try to be as gentle with yourself as you would be with a friend.",
  "Small, steady check-ins add up to knowing yourself better.",
  "You don't have to fix a feeling to listen to it.",
  "Taking a moment to pause is its own kind of care.",
  "What you noticed today is worth knowing.",
];

/** Extra notes for days with something written in the journal. */
const JOURNAL_NOTES = [
  "Putting feelings into words can make them feel a little lighter.",
  "Writing it down gives your thoughts somewhere to rest.",
  "You took time to listen to yourself. Be proud of yourself.",
];

const FIRST = "A good first step. Checking in with yourself gets easier with practice.";

export function checkinNote({ journaled, firstDay, date = new Date() }: { journaled: boolean; firstDay: boolean; date?: Date }) {
  if (firstDay) return FIRST;
  const pool = journaled ? [...NOTES, ...JOURNAL_NOTES] : NOTES;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return pool[day % pool.length];
}
