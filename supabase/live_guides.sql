-- 닥터바이 대시보드: 라이브 가이드 (2026-10-14)
-- 승인된 열람자(dashboard_members.status = 'approved')만 읽기/편집. 이미지는 비공개 Storage 버킷 'live-guide'.
-- 대시보드 전용 Supabase 프로젝트의 SQL Editor에서 한 번 실행한다. image_requests.sql(is_dashboard_member 함수)이 먼저 적용돼 있어야 한다. 비밀값 없음.

-- 1) 회차별 가이드 (data = 화면 JSON 전체, 이미지는 Storage 경로 문자열)
create table if not exists public.live_guides (
  id          text primary key check (id ~ '^[0-9]{8}(-[a-z0-9]{1,20})?$'),
  label       text not null check (char_length(label) <= 80),
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  text not null default lower(coalesce(auth.jwt() ->> 'email', ''))
);

-- 2) 저장할 때마다 이전 내용을 보관 (잘못 저장해도 되돌릴 수 있게)
create table if not exists public.live_guide_versions (
  vid        bigint generated always as identity primary key,
  guide_id   text not null,
  label      text,
  data       jsonb not null,
  saved_at   timestamptz not null,
  saved_by   text
);
create index if not exists live_guide_versions_gid_idx on public.live_guide_versions(guide_id, vid desc);

create or replace function public.live_guides_before_write()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  new.updated_by := lower(coalesce(auth.jwt() ->> 'email', new.updated_by, ''));
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    insert into public.live_guide_versions(guide_id, label, data, saved_at, saved_by)
      values (old.id, old.label, old.data, old.updated_at, old.updated_by);
    -- 회차당 최근 30개만 보관
    delete from public.live_guide_versions
      where guide_id = old.id and vid not in (
        select vid from public.live_guide_versions where guide_id = old.id order by vid desc limit 30);
  end if;
  return new;
end;
$$;
drop trigger if exists live_guides_before_write on public.live_guides;
create trigger live_guides_before_write before insert or update on public.live_guides
  for each row execute function public.live_guides_before_write();

alter table public.live_guides enable row level security;
alter table public.live_guide_versions enable row level security;

drop policy if exists live_guides_select on public.live_guides;
drop policy if exists live_guides_insert on public.live_guides;
drop policy if exists live_guides_update on public.live_guides;
drop policy if exists live_guides_delete on public.live_guides;
create policy live_guides_select on public.live_guides for select to authenticated using (public.is_dashboard_member());
create policy live_guides_insert on public.live_guides for insert to authenticated with check (public.is_dashboard_member());
create policy live_guides_update on public.live_guides for update to authenticated using (public.is_dashboard_member()) with check (public.is_dashboard_member());
create policy live_guides_delete on public.live_guides for delete to authenticated using (public.is_dashboard_admin());

drop policy if exists live_guide_versions_select on public.live_guide_versions;
create policy live_guide_versions_select on public.live_guide_versions for select to authenticated using (public.is_dashboard_member());

-- 3) 이미지 버킷 (비공개, 10MB 제한, 이미지 형식만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('live-guide', 'live-guide', false, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists live_guide_obj_select on storage.objects;
drop policy if exists live_guide_obj_insert on storage.objects;
drop policy if exists live_guide_obj_update on storage.objects;
drop policy if exists live_guide_obj_delete on storage.objects;
create policy live_guide_obj_select on storage.objects for select to authenticated using (bucket_id = 'live-guide' and public.is_dashboard_member());
create policy live_guide_obj_insert on storage.objects for insert to authenticated with check (bucket_id = 'live-guide' and public.is_dashboard_member());
create policy live_guide_obj_update on storage.objects for update to authenticated using (bucket_id = 'live-guide' and public.is_dashboard_member());
create policy live_guide_obj_delete on storage.objects for delete to authenticated using (bucket_id = 'live-guide' and public.is_dashboard_admin());

-- 확인용
-- select id, label, updated_at, updated_by from public.live_guides order by id desc;
