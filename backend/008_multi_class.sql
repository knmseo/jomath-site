-- 008: 한 학생이 여러 반을 들을 수 있게 (예: 고1 공수1 + 고1 대수, 미적분)
-- profiles.classes(배열)가 진짜 반 목록이고, profiles.cls는 "반1 / 반2" 형태의 보여 주기용 글자로 자동으로 맞춰집니다.
alter table public.profiles add column if not exists classes text[] not null default '{}';
update public.profiles set classes = array[cls] where cardinality(classes) = 0 and coalesce(cls, '') <> '';

-- classes가 바뀌면 cls를 맞추고, 예전 방식(cls만 넣음, 가입 코드로 가입)이면 classes를 채움
create or replace function public.sync_classes() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.classes is not distinct from old.classes and new.cls is distinct from old.cls then
    new.classes := case when coalesce(new.cls, '') = '' then '{}' else array[new.cls] end;
  elsif cardinality(new.classes) = 0 and coalesce(new.cls, '') <> '' and tg_op = 'INSERT' then
    new.classes := array[new.cls];
  end if;
  new.classes := array(select distinct on (x) x from unnest(new.classes) x where x <> '');
  new.cls := array_to_string(new.classes, ' / ');
  return new;
end $$;
drop trigger if exists profiles_sync_classes on public.profiles;
create trigger profiles_sync_classes before insert or update on public.profiles
  for each row execute function public.sync_classes();

create or replace function public.my_classes() returns text[]
language sql stable security definer set search_path = '' as $$ select coalesce(classes, '{}') from public.profiles where id = auth.uid() $$;
grant execute on function public.my_classes() to authenticated;

-- 재생목록: 자기 반 어느 것이든
drop policy if exists "pl read" on public.playlists;
create policy "pl read" on public.playlists for select to authenticated
  using (public.is_teacher_of(academy_id) or (academy_id = public.my_academy() and cls = any(public.my_classes())));

-- 교재: 자기 반 중 하나라도 겹치면
drop policy if exists "books read" on public.books;
create policy "books read" on public.books for select to authenticated
  using (public.is_teacher_of(academy_id)
    or (active and academy_id = public.my_academy() and public.my_role() = 'student'
        and (cardinality(classes) = 0 or classes && public.my_classes())));

-- 반 이름 바꾸기: 학생의 반 목록(배열)도 바꿈
create or replace function public.rename_class(p_id bigint, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.classes; v text := trim(p_name);
begin
  select * into c from public.classes where id = p_id;
  if c.id is null or not public.is_teacher_of(c.academy_id) then raise exception 'not_allowed'; end if;
  if v = '' or char_length(v) > 30 then raise exception 'bad_name'; end if;
  if v = c.name then return; end if;
  update public.classes set name = v where id = p_id;
  update public.profiles set classes = array_replace(classes, c.name, v) where academy_id = c.academy_id and c.name = any(classes);
  update public.invite_codes set cls = v where academy_id = c.academy_id and cls = c.name;
  update public.playlists set cls = v where academy_id = c.academy_id and cls = c.name;
  update public.questions set cls = v where academy_id = c.academy_id and cls = c.name;
  update public.books set classes = array_replace(classes, c.name, v) where academy_id = c.academy_id and c.name = any(classes);
  update public.wrong_notes set cls = v where academy_id = c.academy_id and cls = c.name;
end $$;
