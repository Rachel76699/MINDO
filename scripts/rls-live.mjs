// בדיקת הפרדה מול Supabase האמיתי, עם שני חשבונות בדיקה חדשים.
// הרצה: npm run test:rls -- name@gmail.com
// Supabase דוחה כתובות בדויות, לכן נוצרות כתובות מהצורה name+rls-a-...@gmail.com
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((line) => /^(VITE_|SUPABASE_SERVICE_ROLE_KEY)/.test(line))
    .map((line) => {
      const i = line.indexOf('=')
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^["']|["']$/g, '')]
    }),
)

const [mailbox, domain] = (process.argv[2] ?? '').split('@')
if (!mailbox || !domain || mailbox === 'name') {
  console.error('יש להוסיף כתובת מייל: npm run test:rls -- name@gmail.com')
  process.exit(1)
}

// החשבונות נוצרים מאושרים, כדי שהבדיקה תעבוד גם כשאישור מייל מופעל
const admin = createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function account(label) {
  const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  })
  const email = `${mailbox}+rls-${label}-${Date.now()}@${domain}`
  const password = crypto.randomUUID()
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(`יצירת חשבון נכשלה: ${created.error.message}`)
  const approved = await admin.from('profiles').update({ approved_at: new Date().toISOString() }).eq('id', created.data.user.id)
  if (approved.error) throw new Error(`אישור החשבון נכשל: ${approved.error.message}`)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`התחברות נכשלה: ${error.message}`)
  return { client, id: data.user.id, email }
}

let failures = 0
const check = (name, ok) => {
  console.log(`${ok ? 'עבר' : 'נכשל'}: ${name}`)
  if (!ok) failures++
}

const a = await account('a')
const b = await account('b')

const project = await a.client
  .from('projects')
  .insert({ topic: 'בדיקה', objectives: 'בדיקה', grade: 'כיתה ה׳', duration_minutes: 45, reliance_mode: 'source_only' })
  .select('id')
  .single()
if (project.error) throw new Error(`יצירת פרויקט נכשלה (האם ה-SQL הופעל?): ${project.error.message}`)

const path = `${a.id}/${project.data.id}/test.pdf`
// PDF תקין ומינימלי: סינון רשת (למשל נטפרי) עלול לחסום קובץ פגום
function tinyPdf() {
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>',
  ]
  let body = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = body.length
    body += `${i + 1} 0 obj${object}endobj\n`
    return offset
  })
  const xref = body.length
  body += 'xref\n0 4\n0000000000 65535 f \n'
  body += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  body += `trailer<</Size 4/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`
  return body
}
const file = new Blob([tinyPdf()], { type: 'application/pdf' })

try {
  const upload = await a.client.storage.from('sources').upload(path, file)
  check('הבעלים מעלה קובץ', !upload.error)
  const own = await a.client.storage.from('sources').download(path)
  check('הבעלים מוריד את הקובץ', !own.error)
  if (own.error) {
    const response = own.error.originalError
    console.log('פרטי השגיאה:', own.error.message, response?.status ?? '', response?.statusText ?? '')
    if (typeof response?.text === 'function') console.log((await response.text().catch(() => '')).slice(0, 500))
  }

  const seen = await b.client.from('projects').select('id')
  check('החשבון השני לא רואה פרויקטים', !seen.error && seen.data.length === 0)
  const changed = await b.client.from('projects').update({ topic: 'x' }).eq('id', project.data.id).select()
  check('החשבון השני לא משנה', !changed.data?.length)
  const source = await b.client.from('sources').insert({ project_id: project.data.id, kind: 'text', extracted_text: 'x' })
  check('החשבון השני לא מוסיף מקור', Boolean(source.error))
  check('החשבון השני לא מוריד את הקובץ', Boolean((await b.client.storage.from('sources').download(path)).error))
  const intrude = await b.client.storage.from('sources').upload(`${a.id}/intruder.pdf`, file)
  check('החשבון השני לא מעלה לתיקייה של הראשון', Boolean(intrude.error))
} finally {
  await a.client.storage.from('sources').remove([path])
  await a.client.from('projects').delete().eq('id', project.data.id)
}

console.log(`\nחשבונות הבדיקה (אפשר למחוק ב-Authentication → Users):\n${a.email}\n${b.email}`)
process.exit(failures ? 1 : 0)
