-- 047: the Raclette Rush sticker needs 5 orders in one run (was 10)
-- (2026-12-26, Gigi: 10 was too hard). Like 036, this edits the live
-- party_earn in place and swaps only the raclette rule.
-- Safe to run twice (the second run finds nothing to change).

do $$
declare d text;
begin
  select pg_get_functiondef('public.party_earn(text, text)'::regprocedure) into d;
  if position('best >= 10) then raise exception ''serve 10 raclette orders first''' in d) > 0 then
    d := replace(d, 'best >= 10) then raise exception ''serve 10 raclette orders first''', 'best >= 5) then raise exception ''serve 5 raclette orders first''');
    execute d;
  end if;
  if position('serve 5 raclette orders first' in pg_get_functiondef('public.party_earn(text, text)'::regprocedure)) = 0 then
    raise exception 'party_earn has no raclette rule to update; check it by hand';
  end if;
end $$;

notify pgrst, 'reload schema';
