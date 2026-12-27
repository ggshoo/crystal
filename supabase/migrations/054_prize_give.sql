-- 054: Give your prize (2026-12-26).
-- A winner of a mailed-to-you sticker can give it to a friend instead.
-- We mail the friend the sticker they picked, with their note, and mail the
-- winner a surprise sticker too. Both rows are written together here, so a
-- half-finished gift can't happen. Safe to run twice.

create or replace function public.claim_prize_gift(
  p_challenge text,
  p_sticker text,
  p_note text,
  p_friend_email text,
  p_friend jsonb,
  p_me jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_prize text;
begin
  if v_uid is null or not public.is_real_user() then
    raise exception 'sign in first';
  end if;

  select c.sticker into v_prize
  from public.challenge_entries e
  join public.challenges c on c.id = e.challenge_id
  where e.user_id = v_uid and e.challenge_id = p_challenge
    and e.completed_at is not null and c.reward = 'physical';
  if v_prize is null then
    raise exception 'not won';
  end if;

  if exists (select 1 from public.mail_requests m where m.user_id = v_uid and m.challenge_id = p_challenge) then
    raise exception 'already claimed';
  end if;

  if coalesce(trim(p_friend->>'recipient_name'), '') = '' or coalesce(trim(p_friend->>'address_line1'), '') = ''
     or coalesce(trim(p_friend->>'city'), '') = '' or coalesce(trim(p_friend->>'postal_code'), '') = ''
     or coalesce(trim(p_me->>'recipient_name'), '') = '' or coalesce(trim(p_me->>'address_line1'), '') = ''
     or coalesce(trim(p_me->>'city'), '') = '' or coalesce(trim(p_me->>'postal_code'), '') = '' then
    raise exception 'missing address';
  end if;

  -- The friend's sticker, with the winner's note.
  insert into public.mail_requests (user_id, challenge_id, sticker, kind, recipient_name, address_line1, address_line2,
    city, region, postal_code, country, note, recipient_email)
  values (v_uid, p_challenge, coalesce(nullif(trim(p_sticker), ''), v_prize), 'gift',
    trim(p_friend->>'recipient_name'), trim(p_friend->>'address_line1'), nullif(trim(p_friend->>'address_line2'), ''),
    trim(p_friend->>'city'), nullif(trim(p_friend->>'region'), ''), trim(p_friend->>'postal_code'),
    coalesce(nullif(trim(p_friend->>'country'), ''), 'US'),
    left(coalesce(nullif(trim(p_note), ''), 'Thinking of you'), 200),
    nullif(trim(p_friend_email), ''));

  -- The winner's surprise: the prize sticker itself.
  insert into public.mail_requests (user_id, challenge_id, sticker, kind, recipient_name, address_line1, address_line2,
    city, region, postal_code, country, note)
  values (v_uid, p_challenge, v_prize, 'self',
    trim(p_me->>'recipient_name'), trim(p_me->>'address_line1'), nullif(trim(p_me->>'address_line2'), ''),
    trim(p_me->>'city'), nullif(trim(p_me->>'region'), ''), trim(p_me->>'postal_code'),
    coalesce(nullif(trim(p_me->>'country'), ''), 'US'),
    'Surprise for giving');
end;
$$;

revoke execute on function public.claim_prize_gift(text, text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.claim_prize_gift(text, text, text, text, jsonb, jsonb) to authenticated;
