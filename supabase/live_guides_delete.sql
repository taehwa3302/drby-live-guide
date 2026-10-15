-- 라이브 가이드: 승인된 팀원도 회차 삭제 가능 + 삭제 전 내용 자동 보관 (2026-10-14)
-- 삭제된 회차는 live_guide_versions에 note='deleted'로 남는다 (되살리기 가능). live_guides.sql 다음에 실행.

alter table public.live_guide_versions add column if not exists note text;

create or replace function public.live_guides_before_delete()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.live_guide_versions(guide_id, label, data, saved_at, saved_by, note)
    values (old.id, old.label, old.data, now(), lower(coalesce(auth.jwt() ->> 'email', '')), 'deleted');
  return old;
end;
$$;
drop trigger if exists live_guides_before_delete on public.live_guides;
create trigger live_guides_before_delete before delete on public.live_guides
  for each row execute function public.live_guides_before_delete();

-- 삭제 기록은 30개 정리 대상에서 빼기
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
    delete from public.live_guide_versions
      where guide_id = old.id and note is null and vid not in (
        select vid from public.live_guide_versions where guide_id = old.id and note is null order by vid desc limit 30);
  end if;
  return new;
end;
$$;

drop policy if exists live_guides_delete on public.live_guides;
create policy live_guides_delete on public.live_guides for delete to authenticated using (public.is_dashboard_member());
