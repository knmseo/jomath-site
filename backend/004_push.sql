-- 004: 선생님 화면 알림(웹 푸시). 새 수강 신청이 저장되면 Edge Function "notify"를 부릅니다.
-- WEBHOOK_SECRET 자리에 Edge Function Secrets의 WEBHOOK_SECRET과 같은 값을 넣고 실행하세요.

create table if not exists public.push_subs (
  id bigint generated always as identity primary key,
  academy_id text not null default 'jomath',
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
grant select, insert, update, delete on public.push_subs to authenticated;
drop policy if exists "push own" on public.push_subs;
create policy "push own" on public.push_subs for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_teacher_of(academy_id));

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_new_application() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://sxtavlbglhspabhbbsyz.supabase.co/functions/v1/notify',
    body := jsonb_build_object('record', to_jsonb(new)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', 'WEBHOOK_SECRET')
  );
  return new;
exception when others then
  return new; -- 알림이 실패해도 신청은 저장
end $$;

drop trigger if exists applications_notify on public.applications;
create trigger applications_notify after insert on public.applications
  for each row execute function public.notify_new_application();
