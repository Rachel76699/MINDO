import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import migration from '../supabase/migrations/20261223000000_init.sql?raw'
import approval from '../supabase/migrations/20261224000000_approval.sql?raw'
import aiOnly from '../supabase/migrations/20261225000000_ai_only.sql?raw'
import board from '../supabase/migrations/20261226000000_board.sql?raw'
import limit from '../supabase/migrations/20261227000000_project_limit.sql?raw'
import flexible from '../supabase/migrations/20261228000000_flexible.sql?raw'
import notes from '../supabase/migrations/20261229000000_notes.sql?raw'

// תחליף מינימלי לסכמות ש-Supabase מספק
const supabaseStub = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to authenticated;
`

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const C = '00000000-0000-0000-0000-00000000000c'
const db = new PGlite()
let projectA = ''

async function as(uid: string) {
  await db.exec(`reset role; set test.uid = '${uid}'; set role authenticated;`)
}
const count = async (sql: string) => (await db.query(sql)).rows.length

const insertProject = `insert into projects (topic, objectives, grade, duration_minutes, reliance_mode)
  values ('נושא', 'מטרה', 'כיתה ה׳', 45, 'source_only') returning id`
const insertText = (project: string, text = 'טקסט') =>
  db.query(`insert into sources (project_id, kind, extracted_text) values ($1, 'text', $2)`, [project, text])

beforeAll(async () => {
  await db.exec(supabaseStub)
  await db.exec(migration)
  await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}')`)
  await db.exec(approval) // A ו-B רשומות מלפני כן, ולכן מאושרות
  await db.exec(aiOnly)
  await db.exec(board)
  await db.exec(limit)
  await db.exec(flexible)
  await db.exec(notes)
  await db.exec(`insert into auth.users (id) values ('${C}')`)
  await as(A)
  projectA = (await db.query<{ id: string }>(insertProject)).rows[0].id
  await insertText(projectA)
  await db.query(`insert into outputs (project_id, type, content) values ($1, 'worksheet', '{}')`, [projectA])
  await db.query(`insert into storage.objects values ('sources', $1)`, [`${A}/p/f.pdf`])
}, 60_000)

describe('הפרדה בין משתמשות', () => {
  it('הבעלים רואה את הנתונים', async () => {
    await as(A)
    for (const table of ['profiles', 'projects', 'sources', 'outputs', 'storage.objects']) {
      expect(await count(`select * from ${table}`), table).toBe(1)
    }
  })

  it('משתמשת אחרת לא רואה, לא משנה ולא מוחקת', async () => {
    await as(B)
    for (const table of ['projects', 'sources', 'outputs', 'storage.objects']) {
      expect(await count(`select * from ${table}`), table).toBe(0)
    }
    expect(await count(`select * from profiles where id = '${A}'`)).toBe(0)
    expect(await count(`update projects set topic = 'x' returning *`)).toBe(0)
    expect(await count(`delete from projects returning *`)).toBe(0)
    expect(await count(`delete from storage.objects returning *`)).toBe(0)
  })

  it('אי אפשר לכתוב אל תוך החשבון של אחרת', async () => {
    await as(B)
    await expect(insertText(projectA)).rejects.toThrow()
    await expect(
      db.query(`insert into projects (user_id, topic, objectives, grade, duration_minutes, reliance_mode)
        values ('${A}', 'a', 'b', 'c', 45, 'expanded')`),
    ).rejects.toThrow()
    await expect(db.query(`insert into storage.objects values ('sources', '${A}/x.pdf')`)).rejects.toThrow()
  })

  it('אנונימי לא ניגש לטבלאות', async () => {
    await db.exec(`reset role; set test.uid = ''; set role anon;`)
    await expect(db.query('select * from projects')).rejects.toThrow()
  })
})

describe('אישור נרשמות', () => {
  it('מי שלא אושרה לא יוצרת, לא מעלה ולא מאשרת את עצמה', async () => {
    await as(C)
    expect(await count(`select * from profiles where approved_at is null`)).toBe(1)
    await expect(db.query(insertProject)).rejects.toThrow()
    await expect(db.query(`insert into storage.objects values ('sources', '${C}/x.pdf')`)).rejects.toThrow()
    await expect(db.query(`update profiles set approved_at = now()`)).rejects.toThrow()
  })

  it('שינוי שם לא מאשר, ואישור פותח גישה', async () => {
    await db.exec(`reset role; update auth.users set raw_user_meta_data = '{"full_name":"ג","approved_at":"2026-01-01"}' where id = '${C}'`)
    await as(C)
    await expect(db.query(insertProject)).rejects.toThrow()
    await db.exec(`reset role; update profiles set approved_at = now() where id = '${C}'`)
    await as(C)
    expect(await count(insertProject)).toBe(1)
  })
})

describe('שכפול', () => {
  it('5 מקורות בהוספה אחת, עם אותו קובץ באחסון', async () => {
    await as(A)
    const project = (await db.query<{ id: string }>(insertProject)).rows[0].id
    const file = `('${project}', 'pdf', '${A}/p/f.pdf', 'x')`
    await db.query(`insert into sources (project_id, kind, storage_path, extracted_text) values ${Array(5).fill(file).join()}`)
    expect(await count(`select * from sources where project_id = '${project}'`)).toBe(5)
  })
})

describe('עריכת פרויקט', () => {
  const details = JSON.stringify({ topic: 'חדש', objectives: 'מ', grade: 'כיתה ו׳', duration_minutes: 90, reliance_mode: 'expanded' })
  const save = (id: string, sources: object[]) => db.query('select update_project($1, $2, $3)', [id, details, JSON.stringify(sources)])
  const texts = async (id: string) =>
    (await db.query<{ id: string; extracted_text: string }>(`select id, extracted_text from sources where project_id = '${id}' order by length(extracted_text)`)).rows

  it('מעדכנת, מוסיפה ומוחקת יחד, גם כשהסכום קרוב למגבלה', async () => {
    await as(A)
    const id = (await db.query<{ id: string }>(insertProject)).rows[0].id
    await insertText(id, 'א'.repeat(10))
    await insertText(id, 'א'.repeat(50_000))
    await insertText(id, 'א'.repeat(90_000))
    const [small, middle, large] = await texts(id)
    await save(id, [
      { id: middle.id, extracted_text: 'ב'.repeat(100_000) },
      { id: large.id, extracted_text: 'ב'.repeat(40_000) },
      { kind: 'text', extracted_text: 'נוסף' },
    ])
    const after = await texts(id)
    expect(after.map((row) => row.extracted_text.length)).toEqual([4, 40_000, 100_000])
    expect(after.some((row) => row.id === small.id)).toBe(false)
    expect(await count(`select * from projects where id = '${id}' and topic = 'חדש' and content_changed_at is not null`)).toBe(1)
  })

  it('הערות נשמרות, ונשארות כשלא נשלחו', async () => {
    await as(A)
    const id = (await db.query<{ id: string }>(insertProject)).rows[0].id
    const read = async () => (await db.query<{ notes: string }>(`select notes from projects where id = '${id}'`)).rows[0].notes
    expect(await read()).toBe('')
    await db.query('select update_project($1, $2, $3)', [id, JSON.stringify({ ...JSON.parse(details), notes: 'הערה' }), '[]'])
    expect(await read()).toBe('הערה')
    await save(id, [])
    expect(await read()).toBe('הערה')
  })

  it('כישלון לא משאיר שינוי חלקי', async () => {
    await as(A)
    const id = (await db.query<{ id: string }>(insertProject)).rows[0].id
    await insertText(id, 'מקורי')
    await expect(save(id, [{ kind: 'text', extracted_text: 'א'.repeat(150_001) }])).rejects.toThrow('sources_text_too_long')
    expect((await texts(id))[0].extracted_text).toBe('מקורי')
    expect(await count(`select * from projects where id = '${id}' and content_changed_at is null`)).toBe(1)
  })

  it('אי אפשר לערוך פרויקט של אחרת', async () => {
    await as(B)
    await expect(save(projectA, [])).rejects.toThrow('project_not_found')
  })
})

describe('מגבלות', () => {
  it('עד 20 פרויקטים לכל משתמשת, ומחיקה מפנה מקום', async () => {
    await as(B)
    for (let i = 0; i < 20; i++) await db.query(insertProject)
    await expect(db.query(insertProject)).rejects.toThrow('too_many_projects')
    await db.query('delete from projects where id = (select id from projects limit 1)')
    expect(await count(insertProject)).toBe(1)
    await as(A)
    expect(await count(insertProject)).toBe(1)
  })

  it('מצב הסתמכות: ai_only מותר, ערך לא מוכר נדחה', async () => {
    await as(A)
    expect(await count(insertProject.replace('source_only', 'ai_only'))).toBe(1)
    await expect(db.query(insertProject.replace('source_only', 'other'))).rejects.toThrow()
  })

  it('משתמשת לא יכולה לכתוב ליומן ההפקות', async () => {
    await as(A)
    await expect(db.query(`insert into generation_log (user_id) values ('${A}')`)).rejects.toThrow()
  })

  it('סוג תוצר: מראה לוח מותר, ערך לא מוכר נדחה', async () => {
    await as(A)
    const insert = (type: string) => db.query(`insert into outputs (project_id, type, content) values ($1, $2, '{}')`, [projectA, type])
    await insert('board')
    await expect(insert('other')).rejects.toThrow()
  })

  it('עד 5 מקורות לפרויקט', async () => {
    await as(A)
    for (let i = 0; i < 4; i++) await insertText(projectA)
    await expect(insertText(projectA)).rejects.toThrow('too_many_sources')
  })

  it('עד 150,000 תווים לפרויקט', async () => {
    await as(A)
    const project = (await db.query<{ id: string }>(insertProject)).rows[0].id
    await insertText(project, 'א'.repeat(100_000))
    await expect(insertText(project, 'א'.repeat(50_001))).rejects.toThrow('sources_text_too_long')
  })
})
