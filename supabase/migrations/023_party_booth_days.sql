-- Crystal: Christmas Sticker Party surprise booths (2026-12-16).
-- Trivia Tent and Glühwein Station are open all 3 days.
-- Sticker Booth and Secret Santa open day 2 (Sunday); Chocolate Fondue opens day 3 (Monday).
-- Safe to run twice.
update public.parties
   set booth_days = '{"booth": 2, "santa": 2, "fondue": 3}'::jsonb
 where id = 'christmas-2026';
