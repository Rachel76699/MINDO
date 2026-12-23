-- MINDO: עד 20 פרויקטים שמורים לכל משתמשת. מריצים פעם אחת.
-- לשינוי המספר: לעדכן כאן ולהריץ שוב, ולעדכן גם את MAX_PROJECTS ב-src/lib/projects.ts.
begin;

create or replace function public.check_project_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- נעילה לפי משתמשת, כדי ששתי שמירות במקביל לא יעקפו את המגבלה
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(new.user_id::text));
  if (select count(*) from public.projects where user_id = new.user_id) >= 20 then
    raise exception 'too_many_projects';
  end if;
  return new;
end $$;

drop trigger if exists projects_limit on public.projects;
create trigger projects_limit before insert on public.projects
  for each row execute function public.check_project_limit();

commit;
