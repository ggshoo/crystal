-- 020: a short note can ride along with a gifted sticker (2026-12-16).
-- Safe to run more than once.
alter table public.sticker_gifts add column if not exists note text;
alter table public.sticker_gifts drop constraint if exists sticker_gifts_note_len;
alter table public.sticker_gifts add constraint sticker_gifts_note_len check (note is null or char_length(note) <= 140);
