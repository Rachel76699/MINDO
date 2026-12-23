-- MINDO: שדה "הערות נוספות" לפרויקט. מריצים פעם אחת, אחרי flexible ולפני העלאת גרסת האתר החדשה.
begin;

alter table public.projects add column notes text not null default '' check (length(notes) <= 2000);

-- כמו ב-flexible, בתוספת notes. גרסת אתר ישנה שלא שולחת הערות לא מוחקת אותן
create or replace function public.update_project(p_id uuid, p_details jsonb, p_sources jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  item record;
begin
  update public.projects set
    topic = p_details ->> 'topic',
    objectives = p_details ->> 'objectives',
    notes = coalesce(p_details ->> 'notes', notes),
    grade = p_details ->> 'grade',
    duration_minutes = (p_details ->> 'duration_minutes')::int,
    reliance_mode = p_details ->> 'reliance_mode',
    content_changed_at = now()
  where id = p_id;
  if not found then
    raise exception 'project_not_found';
  end if;

  delete from public.sources where project_id = p_id and id not in (
    select (s ->> 'id')::uuid from jsonb_array_elements(p_sources) s where s ->> 'id' is not null
  );
  for item in
    select old.id, s ->> 'extracted_text' as new_text
    from jsonb_array_elements(p_sources) s
    join public.sources old on old.id = (s ->> 'id')::uuid and old.project_id = p_id
    order by length(s ->> 'extracted_text') - coalesce(length(old.extracted_text), 0)
  loop
    update public.sources set extracted_text = item.new_text where id = item.id;
  end loop;
  insert into public.sources (project_id, kind, file_name, storage_path, extracted_text)
    select p_id, s ->> 'kind', s ->> 'file_name', s ->> 'storage_path', s ->> 'extracted_text'
    from jsonb_array_elements(p_sources) s where s ->> 'id' is null;
end $$;

commit;
