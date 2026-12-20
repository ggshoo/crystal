-- 036: the Trivia Star sticker needs 8 of 10 right in one game (was 5)
-- (2026-12-20).
-- Other migrations (Toy Workshop 034, Gluhwein 035) may also change
-- party_earn, so this one edits the live function in place: it swaps only the
-- trivia rule and keeps everything else as it is. Run it after 034 and 035.
-- Safe to run twice (the second run finds nothing to change).

do $$
declare d text;
begin
  select pg_get_functiondef('public.party_earn(text, text)'::regprocedure) into d;
  if position('best >= 5) then raise exception ''get 5 right first''' in d) > 0 then
    d := replace(d, 'best >= 5) then raise exception ''get 5 right first''', 'best >= 8) then raise exception ''get 8 right first''');
    execute d;
  end if;
  if position('get 8 right first' in pg_get_functiondef('public.party_earn(text, text)'::regprocedure)) = 0 then
    raise exception 'party_earn has no trivia rule to update; check it by hand';
  end if;
end $$;

notify pgrst, 'reload schema';
