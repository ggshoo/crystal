-- Crystal: friends see 0 once a streak is lost (2026-12-17).
-- The app saves the last day its current streak is still alive without a new
-- check-in: the last check-in day, plus one day of grace, plus one day per
-- saved seed. Friends' lists show 0 after that day.
-- Safe to run twice.
alter table public.user_stats add column if not exists streak_alive_until date;
