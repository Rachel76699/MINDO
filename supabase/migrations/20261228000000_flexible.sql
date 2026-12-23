-- MINDO: תיקונים שבועיים ועריכת פרויקט קיים. מריצים פעם אחת, לפני העלאת גרסת האתר החדשה.
begin;

-- full: הפקה מלאה. fix: יצירה מחדש של תוצר או קטע, או הוספת תוצר
alter table public.generation_log add column kind text not null default 'full' check (kind in ('full', 'fix'));

-- מתי השתנו הפרטים או המקורות אחרי היצירה. ריק: לא השתנו
alter table public.projects add column content_changed_at timestamptz;

-- שומר פרטים ומקורות יחד, כך שלא נשאר מצב חלקי. רץ בהרשאות המשתמשת, לכן ה-RLS חל.
-- p_sources היא הרשימה המלאה: עם id מתעדכן, בלי id נוסף, ומה שלא ברשימה נמחק.
create function public.update_project(p_id uuid, p_details jsonb, p_sources jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  item record;
begin
  update public.projects set
    topic = p_details ->> 'topic',
    objectives = p_details ->> 'objectives',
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
  -- קודם טקסטים שהתקצרו, כדי שהסכום לא יחרוג זמנית מהמגבלה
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
revoke execute on function public.update_project(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.update_project(uuid, jsonb, jsonb) to authenticated;

commit;
