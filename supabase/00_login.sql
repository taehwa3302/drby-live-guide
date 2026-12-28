-- [인수인계 패키지] 01. 로그인·승인 설정 (광고 대시보드 schema.sql v2를 그대로 가져옴 + is_dashboard_member 함수)
-- 실행 전: 아래 ADMIN_EMAIL@anbio.kr 두 곳을 새 관리자(받는 사람) 이메일로 바꾼다. 비밀값 없음.

-- 닥터바이 광고 대시보드: 승인제 열람 권한 (2026-09-27 v2)
-- 흐름: 열람 신청(이름/이메일/팀, 인증 메일 없이 바로 접수) -> 관리자 승인 -> 승인된 이메일만 로그인 링크를 받을 수 있음
-- 대시보드 전용 Supabase 프로젝트의 SQL Editor에서 한 번 실행한다. 비밀값은 이 파일에 넣지 않는다.

-- 1) 관리자 목록
create table if not exists public.dashboard_admins (
  email text primary key
);
insert into public.dashboard_admins(email) values ('ADMIN_EMAIL@anbio.kr') on conflict do nothing;

-- 2) 열람 신청/권한 목록 (이메일 기준)
create table if not exists public.dashboard_members (
  email        text primary key
               check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  name         text not null check (char_length(name) between 1 and 50),
  team         text check (char_length(team) <= 50),
  status       text not null default 'pending'
               check (status in ('pending', 'approved', 'rejected', 'revoked')),
  requested_at timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   text
);
create index if not exists dashboard_members_status_idx on public.dashboard_members(status);
create index if not exists dashboard_members_requested_idx on public.dashboard_members(requested_at);

-- 관리자는 처음부터 승인 상태
insert into public.dashboard_members(email, name, team, status, decided_at, decided_by)
values ('ADMIN_EMAIL@anbio.kr', '관리자', '마케팅팀', 'approved', now(), 'setup')
on conflict (email) do nothing;

-- 3) 관리자 여부
create or replace function public.is_dashboard_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dashboard_admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 4) 열람 신청 (로그인 없이 호출). 인증 메일 없이 바로 pending으로 접수.
--    반환: 'pending'(접수됨/검토 중) 또는 'approved'(이미 승인됨 -> 로그인 안내)
--    거절/회수 상태는 굳이 알려주지 않고 'pending'으로 돌려준다.
create or replace function public.request_dashboard_access(p_name text, p_email text, p_team text)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
  n text := left(trim(coalesce(p_name, '')), 50);
  t text := left(trim(coalesce(p_team, '')), 50);
  s text;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 254 or n = '' then
    raise exception 'invalid_input';
  end if;
  select status into s from public.dashboard_members where email = e;
  if s = 'approved' then return 'approved'; end if;
  if s is not null then return 'pending'; end if;
  -- 도배 방지: 최근 1시간 새 신청이 30건 이상이면 잠시 막음
  if (select count(*) from public.dashboard_members where requested_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_many_requests';
  end if;
  insert into public.dashboard_members(email, name, team) values (e, n, nullif(t, ''));
  return 'pending';
end;
$$;

-- 5) 로그인 링크를 보내도 되는지 (승인된 이메일만 true)
create or replace function public.dashboard_login_allowed(p_email text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dashboard_members
    where email = lower(trim(coalesce(p_email, ''))) and status = 'approved'
  );
$$;

-- 6) Auth Hook (Before User Created): 승인 안 된 이메일은 로그인 계정 자체가 만들어지지 않게 막는다.
--    Supabase 대시보드 Authentication > Hooks 에서 이 함수를 연결한다.
create or replace function public.hook_dashboard_before_user_created(event jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  e text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if exists (select 1 from public.dashboard_members where email = e and status = 'approved') then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', '승인된 이메일만 로그인할 수 있어요'));
end;
$$;

-- 7) 상태가 바뀌면 처리 시각/처리자를 서버에서 기록
create or replace function public.stamp_dashboard_decision()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    new.decided_at := now();
    new.decided_by := coalesce(auth.jwt() ->> 'email', 'system');
  end if;
  return new;
end;
$$;
drop trigger if exists stamp_dashboard_decision on public.dashboard_members;
create trigger stamp_dashboard_decision
  before update on public.dashboard_members
  for each row execute function public.stamp_dashboard_decision();

-- 8) 접근 규칙 (RLS)
--    - 로그인한 본인은 자기 이메일 행만 볼 수 있다.
--    - 관리자는 전체를 보고 status만 바꿀 수 있다.
--    - 신청 추가는 request_dashboard_access 함수로만 가능.
alter table public.dashboard_members enable row level security;
alter table public.dashboard_admins  enable row level security;

drop policy if exists "members: read own or admin" on public.dashboard_members;
create policy "members: read own or admin" on public.dashboard_members
  for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) or public.is_dashboard_admin());

drop policy if exists "members: admin updates" on public.dashboard_members;
create policy "members: admin updates" on public.dashboard_members
  for update to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());

revoke all on public.dashboard_members from anon, authenticated;
revoke all on public.dashboard_admins  from anon, authenticated;
grant select on public.dashboard_members to authenticated;
grant update (status) on public.dashboard_members to authenticated;

revoke all on function public.is_dashboard_admin() from public, anon;
grant execute on function public.is_dashboard_admin() to authenticated;
revoke all on function public.request_dashboard_access(text, text, text) from public;
grant execute on function public.request_dashboard_access(text, text, text) to anon, authenticated;
revoke all on function public.dashboard_login_allowed(text) from public;
grant execute on function public.dashboard_login_allowed(text) to anon, authenticated;
revoke all on function public.hook_dashboard_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_dashboard_before_user_created(jsonb) to supabase_auth_admin;
revoke all on function public.stamp_dashboard_decision() from public, anon, authenticated;


-- 9) 승인된 팀원인지 (라이브 가이드 표·이미지 권한에서 씀)
create or replace function public.is_dashboard_member()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dashboard_members
    where email = lower(coalesce(auth.jwt() ->> 'email', '')) and status = 'approved'
  );
$$;
revoke all on function public.is_dashboard_member() from public, anon;
grant execute on function public.is_dashboard_member() to authenticated;

