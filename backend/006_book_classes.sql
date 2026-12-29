-- 006: 교재마다 쓰는 반 지정. 수강생에게는 자기 반 교재만 보입니다 (반을 비워 두면 모든 반에 보임).
alter table public.books add column if not exists classes text[] not null default '{}';
drop policy if exists "books read" on public.books;
create policy "books read" on public.books for select to authenticated
  using (public.is_teacher_of(academy_id)
    or (active and academy_id = public.my_academy() and public.my_role() = 'student'
        and (cardinality(classes) = 0 or public.my_cls() = any(classes))));
