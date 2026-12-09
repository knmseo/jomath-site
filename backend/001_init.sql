-- 조경래 수학 백엔드 (Supabase). SQL Editor에 통째로 붙여 넣고 Run 하면 됩니다.
-- 모든 표에 academy_id가 있어서 다른 학원 사이트도 같은 구조로 쓸 수 있습니다.
-- 역할: teacher(선생님) · student(수강생) · pending(코드 없이 가입한 계정, 아무 권한 없음)

-- ===== 표 =====
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  academy_id text not null default 'jomath',
  role text not null default 'pending' check (role in ('teacher', 'student', 'pending')),
  name text not null default '',
  login_id text,
  cls text,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id bigint generated always as identity primary key,
  academy_id text not null default 'jomath',
  student_name text not null check (char_length(student_name) between 1 and 30),
  grade text not null check (grade in ('g1', 'g2', 'g3')),
  phone text not null check (phone ~ '^01[0-9]-[0-9]{3,4}-[0-9]{4}$'),
  status text not null default 'new' check (status in ('new', 'contacted', 'enrolled', 'closed')),
  memo text not null default '',
  created_at timestamptz not null default now()
);

-- 가입 코드: 헷갈리는 글자(0 O 1 I L)를 뺀 6자리
create or replace function public.gen_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6)
$$;

create table if not exists public.invite_codes (
  code text primary key default public.gen_code(),
  academy_id text not null default 'jomath',
  cls text not null,
  student_name text not null check (char_length(student_name) between 1 and 30),
  application_id bigint references public.applications on delete set null,
  created_by uuid default auth.uid() references auth.users on delete set null,
  used_by uuid references auth.users on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);

create table if not exists public.questions (
  id bigint generated always as identity primary key,
  academy_id text not null default 'jomath',
  author uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null default '',
  cls text not null default '',
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 800),
  answer text check (answer is null or char_length(answer) <= 2000),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.playlists (
  academy_id text not null default 'jomath',
  cls text not null,
  playlist_id text not null check (playlist_id ~ '^[A-Za-z0-9_-]{10,64}$'),
  updated_at timestamptz not null default now(),
  primary key (academy_id, cls)
);

-- ===== 내 정보 함수 (정책 안에서 씀) =====
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$ select role from public.profiles where id = auth.uid() $$;
create or replace function public.my_academy() returns text
language sql stable security definer set search_path = '' as $$ select academy_id from public.profiles where id = auth.uid() $$;
create or replace function public.my_cls() returns text
language sql stable security definer set search_path = '' as $$ select cls from public.profiles where id = auth.uid() $$;
create or replace function public.is_teacher_of(a text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher' and academy_id = a)
$$;

-- ===== 가입: 코드 확인 (로그인 전에도 호출 가능) =====
create or replace function public.check_invite(p_code text)
returns table (student_name text, cls text)
language sql stable security definer set search_path = '' as $$
  select i.student_name, i.cls from public.invite_codes i
  where i.code = upper(trim(p_code)) and i.used_by is null and i.expires_at > now()
$$;

-- 새 계정이 만들어지면: 코드가 있으면 그 반 수강생으로, 없으면 권한 없는 pending
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_inv public.invite_codes;
begin
  if v_code = '' then
    insert into public.profiles (id, role, name) values (new.id, 'pending', left(coalesce(new.raw_user_meta_data ->> 'name', ''), 30));
    return new;
  end if;
  update public.invite_codes set used_by = new.id, used_at = now()
    where code = v_code and used_by is null and expires_at > now()
    returning * into v_inv;
  if not found then
    raise exception 'invalid_invite_code';
  end if;
  insert into public.profiles (id, academy_id, role, name, login_id, cls)
    values (new.id, v_inv.academy_id, 'student', v_inv.student_name, left(new.raw_user_meta_data ->> 'login_id', 30), v_inv.cls);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 질문: 작성자·이름·반은 서버가 채웁니다 (학생이 바꿀 수 없음)
create or replace function public.fill_question() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid();
  new.author := auth.uid();
  new.academy_id := p.academy_id;
  new.cls := coalesce(p.cls, '');
  new.author_name := left(p.name, 1) || '**';
  new.answer := null;
  new.answered_at := null;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists questions_fill on public.questions;
create trigger questions_fill before insert on public.questions
  for each row execute function public.fill_question();

-- 답변 시각 자동 기록
create or replace function public.stamp_answer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.answer is distinct from old.answer then
    new.answered_at := case when coalesce(new.answer, '') = '' then null else now() end;
    if coalesce(new.answer, '') = '' then new.answer := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists questions_stamp on public.questions;
create trigger questions_stamp before update on public.questions
  for each row execute function public.stamp_answer();

-- ===== 권한 =====
alter table public.profiles enable row level security;
alter table public.applications enable row level security;
alter table public.invite_codes enable row level security;
alter table public.questions enable row level security;
alter table public.playlists enable row level security;

grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant insert on public.applications to anon, authenticated;
grant select, update, delete on public.applications to authenticated;
grant select, insert, update, delete on public.invite_codes to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.playlists to authenticated;
grant execute on function public.check_invite(text) to anon, authenticated;

-- profiles: 본인 것은 보기만, 선생님은 같은 학원 학생을 보고 반·이름을 바꿀 수 있음
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_teacher_of(academy_id));
drop policy if exists "profiles teacher edit" on public.profiles;
create policy "profiles teacher edit" on public.profiles for update to authenticated
  using (public.is_teacher_of(academy_id) and id <> auth.uid())
  with check (public.is_teacher_of(academy_id) and role in ('student', 'pending'));

-- applications: 누구나 신청만 가능, 보기·수정은 선생님만
drop policy if exists "apply insert" on public.applications;
create policy "apply insert" on public.applications for insert to anon, authenticated
  with check (academy_id = 'jomath' and status = 'new' and memo = '');
drop policy if exists "apply teacher" on public.applications;
create policy "apply teacher" on public.applications for select to authenticated
  using (public.is_teacher_of(academy_id));
drop policy if exists "apply teacher update" on public.applications;
create policy "apply teacher update" on public.applications for update to authenticated
  using (public.is_teacher_of(academy_id)) with check (public.is_teacher_of(academy_id));
drop policy if exists "apply teacher delete" on public.applications;
create policy "apply teacher delete" on public.applications for delete to authenticated
  using (public.is_teacher_of(academy_id));

-- invite_codes: 선생님만
drop policy if exists "codes teacher" on public.invite_codes;
create policy "codes teacher" on public.invite_codes for all to authenticated
  using (public.is_teacher_of(academy_id)) with check (public.is_teacher_of(academy_id));

-- questions: 같은 학원 수강생·선생님이 보고, 수강생이 쓰고, 답변은 선생님만
drop policy if exists "q read" on public.questions;
create policy "q read" on public.questions for select to authenticated
  using (academy_id = public.my_academy() and public.my_role() in ('student', 'teacher'));
drop policy if exists "q write" on public.questions;
create policy "q write" on public.questions for insert to authenticated
  with check (public.my_role() = 'student');
drop policy if exists "q answer" on public.questions;
create policy "q answer" on public.questions for update to authenticated
  using (public.is_teacher_of(academy_id)) with check (public.is_teacher_of(academy_id));
drop policy if exists "q delete" on public.questions;
create policy "q delete" on public.questions for delete to authenticated
  using (public.is_teacher_of(academy_id) or (author = auth.uid() and answer is null));

-- playlists: 수강생은 자기 반 것만, 선생님은 전부 관리
drop policy if exists "pl read" on public.playlists;
create policy "pl read" on public.playlists for select to authenticated
  using (public.is_teacher_of(academy_id) or (academy_id = public.my_academy() and cls = public.my_cls()));
drop policy if exists "pl teacher" on public.playlists;
create policy "pl teacher" on public.playlists for all to authenticated
  using (public.is_teacher_of(academy_id)) with check (public.is_teacher_of(academy_id));
