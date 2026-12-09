-- 002: 학생 삭제 + 가입하면 수강 신청 목록에서 빠지기. SQL Editor에 붙여 넣고 Run.

-- 학생이 가입 코드로 가입하면, 그 코드를 발급한 수강 신청을 목록에서 지웁니다.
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
  if v_inv.application_id is not null then
    delete from public.applications where id = v_inv.application_id;
  end if;
  return new;
end $$;

-- 이미 가입한 학생의 신청도 정리
delete from public.applications a
  where exists (select 1 from public.invite_codes i where i.application_id = a.id and i.used_by is not null);

-- 학생 삭제: 선생님만, 같은 학원 수강생만. 계정·프로필·질문이 함께 지워집니다.
create or replace function public.delete_student(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_id;
  if p.id is null or p.role not in ('student', 'pending') or not public.is_teacher_of(p.academy_id) then
    raise exception 'not_allowed';
  end if;
  delete from auth.users where id = p_id;
end $$;
revoke execute on function public.delete_student(uuid) from public, anon;
grant execute on function public.delete_student(uuid) to authenticated;
