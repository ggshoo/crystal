/**
 * Notes from friends as stickers (2026-12-09): once opened, a note becomes a
 * little card showing the message, who sent it and when. The words travel
 * with the placed sticker, so they show wherever the book is seen.
 */
export type NoteInfo = { body: string; from: string; date: string };

const notes = new Map<string, NoteInfo>();

/** Remember what a note sticker says (its id is `note:<note id>`). */
export function registerNote(id: string, info: NoteInfo) {
  notes.set(id, info);
}

export function noteInfo(id: string): NoteInfo | undefined {
  return notes.get(id);
}
