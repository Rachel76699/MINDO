-- MINDO: מצב הסתמכות נוסף, "רק ידע של ה-AI". מריצים פעם אחת, אחרי approval.
begin;
alter table public.projects drop constraint projects_reliance_mode_check;
alter table public.projects add constraint projects_reliance_mode_check
  check (reliance_mode in ('source_only', 'expanded', 'ai_only'));
commit;
