-- 005: 오답노트. SQL Editor에 붙여 넣고 Run.
-- 선생님이 교재 PDF를 올리고 문제 위치를 정해 두면, 수강생이 틀린 문제 번호를 보내고
-- Edge Function "wrongnote"가 그 문제만 잘라 오답노트 PDF를 만들어 선생님 이메일로 보냅니다.
-- 교재 PDF는 비공개 저장소에 있어서 수강생은 받을 수 없습니다 (선생님과 서버만 읽음).

-- ===== 교재 =====
create table if not exists public.books (
  id bigint generated always as identity primary key,
  academy_id text not null default 'jomath',
  title text not null check (char_length(title) between 1 and 60),
  file_path text not null,                 -- 저장소 books 안의 경로 (jomath/…pdf)
  page_count int not null default 0,
  -- 문제 위치: [{ "n": "012", "p": 3, "x": 40, "y": 520, "w": 250, "h": 180 }, …]
  -- p는 0부터 센 쪽, x·y·w·h는 PDF 단위(pt), y는 쪽 아래에서부터
  problems jsonb not null default '[]'::jsonb check (jsonb_typeof(problems) = 'array'),
  active boolean not null default true,    -- 수강생 화면에 보일지
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ===== 보낸 오답노트 (Edge Function만 기록) =====
create table if not exists public.wrong_notes (
  id bigint generated always as identity primary key,
  academy_id text not null default 'jomath',
  student_id uuid references auth.users on delete cascade,
  student_name text not null default '',
  cls text not null default '',
  book_id bigint references public.books on delete set null,
  book_title text not null default '',
  nums text[] not null default '{}',
  file_path text,                          -- 저장소 notes 안의 경로
  emailed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists wrong_notes_student_day on public.wrong_notes (student_id, created_at desc);

alter table public.books enable row level security;
alter table public.wrong_notes enable row level security;
grant select, insert, update, delete on public.books to authenticated;
grant select, delete on public.wrong_notes to authenticated;

-- books: 같은 학원 수강생은 보이는 교재의 제목·번호만 읽고, 선생님은 전부 관리
drop policy if exists "books read" on public.books;
create policy "books read" on public.books for select to authenticated
  using (public.is_teacher_of(academy_id) or (active and academy_id = public.my_academy() and public.my_role() = 'student'));
drop policy if exists "books teacher" on public.books;
create policy "books teacher" on public.books for all to authenticated
  using (public.is_teacher_of(academy_id)) with check (public.is_teacher_of(academy_id));

-- wrong_notes: 수강생은 자기 것만 보고, 선생님은 같은 학원 것을 보고 지움. 쓰기는 서버만.
drop policy if exists "wn read" on public.wrong_notes;
create policy "wn read" on public.wrong_notes for select to authenticated
  using (student_id = auth.uid() or public.is_teacher_of(academy_id));
drop policy if exists "wn teacher delete" on public.wrong_notes;
create policy "wn teacher delete" on public.wrong_notes for delete to authenticated
  using (public.is_teacher_of(academy_id));

-- ===== 저장소 (비공개) =====
-- books: 교재 PDF (최대 50MB, 무료 요금제 한도) · notes: 만들어진 오답노트 PDF
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('books', 'books', false, 52428800, array['application/pdf']),
         ('notes', 'notes', false, 52428800, array['application/pdf'])
  on conflict (id) do nothing;

-- 경로 첫 폴더가 학원 (jomath/…). 그 학원 선생님만 올리고·읽고·지움. 수강생 권한은 없음.
drop policy if exists "books files teacher" on storage.objects;
create policy "books files teacher" on storage.objects for all to authenticated
  using (bucket_id in ('books', 'notes') and public.is_teacher_of((storage.foldername(name))[1]))
  with check (bucket_id in ('books', 'notes') and public.is_teacher_of((storage.foldername(name))[1]));
