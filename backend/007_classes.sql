-- 007: 반 관리. 선생님 화면 > 반에서 새 반을 열고, 닫고, 요일·시간·과목을 바꿉니다.
-- 시간표·수강 신청·가입 코드·교재 반 선택이 모두 이 표를 씁니다. (js/data.js의 CLASSES는 표를 못 읽을 때만 쓰는 예비)
create table if not exists public.classes (
  id bigint generated always as identity primary key,
  academy_id text not null default 'jomath',
  name text not null check (char_length(name) between 1 and 30),
  g text not null check (g in ('g1', 'g2', 'g3', 'gx')),          -- 학년 (gx: 학년 무관)
  days int[] not null default '{}' check (days <@ array[0, 1, 2, 3, 4, 5, 6]), -- 0=월 … 6=일
  start_time text not null check (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  end_time text not null check (end_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  subject text not null default '' check (char_length(subject) <= 40),
  tone text check (tone is null or tone in ('pink', 'blue', 'green', 'gray')), -- 비우면 학년 색
  sort int not null default 0,
  open boolean not null default true,
  created_at timestamptz not null default now(),
  unique (academy_id, name)
);
alter table public.classes enable row level security;
grant select on public.classes to anon, authenticated;
grant insert, update, delete on public.classes to authenticated;
drop policy if exists "classes read" on public.classes;
create policy "classes read" on public.classes for select to anon, authenticated using (true);
drop policy if exists "classes teacher" on public.classes;
create policy "classes teacher" on public.classes for all to authenticated
  using (public.is_teacher_of(academy_id)) with check (public.is_teacher_of(academy_id));

-- 지금 반들 (처음 한 번만 들어감)
insert into public.classes (name, g, days, start_time, end_time, subject, tone, sort) values
  ('고1 대수, 미적분', 'g1', '{0,2,4}', '09:00', '13:00', '대수 · 미적분Ⅰ', null, 10),
  ('고1 공수1', 'g1', '{1,3}', '09:00', '13:00', '공통수학1', null, 20),
  ('양정고1 공수2', 'g1', '{2,5}', '18:00', '22:00', '공통수학2', 'pink', 30),
  ('고2 미적분, 확통', 'g2', '{0,2,4}', '13:00', '17:00', '미적분Ⅰ · 확률과 통계', null, 40),
  ('고2 대수', 'g2', '{1,3}', '13:00', '17:00', '대수', null, 50),
  ('기하', 'g2', '{6}', '19:00', '22:00', '기하', null, 60),
  ('고3 미적분2', 'g3', '{0,4}', '18:00', '22:00', '미적분Ⅱ', null, 70),
  ('고3 확통', 'g3', '{5}', '13:00', '17:00', '확률과 통계', null, 80),
  ('수리논술', 'gx', '{5}', '09:00', '12:30', '수리논술', null, 90)
on conflict (academy_id, name) do nothing;

-- 반 이름 바꾸기: 학생·가입 코드·재생목록·질문·교재·오답노트에 적힌 반 이름도 함께 바꿉니다.
create or replace function public.rename_class(p_id bigint, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.classes; v text := trim(p_name);
begin
  select * into c from public.classes where id = p_id;
  if c.id is null or not public.is_teacher_of(c.academy_id) then raise exception 'not_allowed'; end if;
  if v = '' or char_length(v) > 30 then raise exception 'bad_name'; end if;
  if v = c.name then return; end if;
  update public.classes set name = v where id = p_id;
  update public.profiles set cls = v where academy_id = c.academy_id and cls = c.name;
  update public.invite_codes set cls = v where academy_id = c.academy_id and cls = c.name;
  update public.playlists set cls = v where academy_id = c.academy_id and cls = c.name;
  update public.questions set cls = v where academy_id = c.academy_id and cls = c.name;
  update public.books set classes = array_replace(classes, c.name, v) where academy_id = c.academy_id and c.name = any(classes);
  update public.wrong_notes set cls = v where academy_id = c.academy_id and cls = c.name;
end $$;
revoke execute on function public.rename_class(bigint, text) from public, anon;
grant execute on function public.rename_class(bigint, text) to authenticated;
