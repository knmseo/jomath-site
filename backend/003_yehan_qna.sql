-- One credential for the Jomath answer integration. Keep only its hash here.
create schema if not exists yehan_private;
revoke all on schema yehan_private from public, anon, authenticated;
create table if not exists yehan_private.qna_credential (
  slot boolean primary key default true check (slot),
  key_hash bytea not null check (octet_length(key_hash) = 32)
);
alter table yehan_private.qna_credential enable row level security;
revoke all on yehan_private.qna_credential from public, anon, authenticated;

create or replace function public.yehan_qna(p_key text, p_op text, p_id text, p_answer text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  question_id bigint;
  question_has_answer boolean;
  result jsonb;
begin
  if p_key is null or length(p_key) <> 64 or not exists (
    select from yehan_private.qna_credential
    where slot and key_hash = sha256(convert_to(p_key, 'UTF8'))
  ) then
    return null;
  end if;

  if p_op = 'queue' then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.id::bigint desc), '[]'::jsonb)
    into result
    from (
      select id::text, to_char(created_at at time zone 'Asia/Seoul', 'MM.DD') as day
      from public.questions
      where academy_id = 'jomath' and coalesce(answer, '') = ''
      order by public.questions.created_at desc, public.questions.id desc
      limit 8
    ) q;
    return jsonb_build_object('questions', result);
  end if;

  if p_id is null or p_id !~ '^[1-9][0-9]{0,14}$' then return null; end if;
  question_id := p_id::bigint;
  if p_op = 'status' then
    select coalesce(answer, '') <> '' into question_has_answer
    from public.questions where academy_id = 'jomath' and id = question_id;
    return jsonb_build_object('found', found, 'answered', coalesce(question_has_answer, false));
  end if;

  if p_op = 'answer' and char_length(btrim(p_answer)) between 1 and 900 then
    update public.questions
    set answer = btrim(p_answer)
    where academy_id = 'jomath' and id = question_id and coalesce(answer, '') = '';
    return jsonb_build_object('saved', found);
  end if;
  return null;
end;
$$;
revoke execute on function public.yehan_qna(text, text, text, text) from public, anon, authenticated;
grant execute on function public.yehan_qna(text, text, text, text) to anon;
notify pgrst, 'reload schema';
