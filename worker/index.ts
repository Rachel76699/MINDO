import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { boardAreas, outputTypes, taskKinds, type GeneratedOutput, type OutputType, type Reliance, type Section } from '../shared/schema'
import { weeklyLimits, weekStart, type GenerationKind } from '../shared/week'
import { approve, getAccess, listPending } from './admin'
import { authenticate, isAdmin, serviceClient, type Env } from './auth'
import { findBlocked } from './blocklist'
import { generate, UserError } from './gemini'
import { sectionPrompt, systemPrompt, userPrompt, type Lesson } from './prompts'
import { verifyContent } from './verify'

const generateSchema = z.object({ projectId: z.uuid(), types: z.array(z.enum(outputTypes)).min(1).max(outputTypes.length) })

const text = (max: number) => z.string().max(max)
const fixSchema = z.object({
  projectId: z.uuid(),
  type: z.enum(outputTypes),
  /** כשמועבר, נוצר מחדש רק הקטע הזה. התוצר מגיע מהדפדפן, כי ייתכן שהוא טיוטה שלא נשמרה */
  section: z
    .object({
      index: z.number().int().min(0),
      content: z.object({
        title: text(500),
        sections: z
          .array(
            z.object({
              heading: text(500),
              body: text(20_000),
              answer: text(20_000).optional(),
              minutes: z.number().optional(),
              kind: z.enum(taskKinds).optional(),
              words: z.array(text(200)).max(50).optional(),
              area: z.enum(boardAreas).optional(),
            }),
          )
          .min(1)
          .max(40),
      }),
    })
    .refine((section) => section.index < section.content.sections.length)
    .optional(),
})

async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const body = schema.safeParse(await request.json().catch(() => null))
  if (!body.success) throw new UserError('בקשה לא תקינה.', 400)
  return body.data
}

/** טוען את פרטי השיעור והחומר, אחרי בדיקת כללי התוכן */
async function loadLesson(db: SupabaseClient, projectId: string) {
  const { data: project } = await db
    .from('projects')
    .select('topic, objectives, notes, grade, duration_minutes, reliance_mode, sources (extracted_text)')
    .eq('id', projectId)
    .maybeSingle()
  if (!project) throw new UserError('הפרויקט לא נמצא.', 404)

  const mode = project.reliance_mode as Reliance
  // במצב "רק ידע של ה-AI" החומר לא נשלח, גם אם צורף
  const attached = mode === 'ai_only' ? [] : (project.sources as { extracted_text: string | null }[])
  const source = attached
    .map((row) => row.extracted_text?.trim())
    .filter(Boolean)
    .join('\n\n---\n\n')
  if (!source && mode !== 'ai_only') throw new UserError('אין טקסט במקורות של הפרויקט.', 400)

  checkBlocked(`${project.topic}\n${project.objectives}\n${project.notes ?? ''}\n${source}`)
  return { mode, source, prompt: userPrompt(project as unknown as Lesson, source, nonce()) }
}

const nonce = () => crypto.randomUUID().slice(0, 8)

function checkBlocked(content: string) {
  const blocked = findBlocked(content)
  if (blocked.length) {
    throw new UserError(`הפרטים או החומר מכילים ביטויים שאינם מתאימים: ${blocked.join(', ')}. נא לערוך אותם.`, 422)
  }
}

const aiOptions = (env: Env) => ({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL })

type LoadedLesson = Awaited<ReturnType<typeof loadLesson>>

async function produce(env: Env, lesson: LoadedLesson, type: OutputType): Promise<GeneratedOutput> {
  // זמן ההתחלה: שינוי בפרטים תוך כדי ההפקה יסומן כלא מעודכן
  const generatedAt = new Date().toISOString()
  const content = await generate(aiOptions(env), type, systemPrompt(type, lesson.mode), lesson.prompt)
  return { type, content: { ...verifyContent(content, lesson.source, lesson.mode), generatedAt } }
}

async function handleGenerate(request: Request, env: Env): Promise<{ outputs: GeneratedOutput[] }> {
  const { db, user } = await authenticate(request, env)
  const { projectId, types } = await readBody(request, generateSchema)
  const lesson = await loadLesson(db, projectId)
  const outputs = await withQuota(env, user, 'full', () =>
    Promise.all([...new Set(types)].map((type) => produce(env, lesson, type))),
  )
  return { outputs }
}

async function handleFix(request: Request, env: Env): Promise<{ output: GeneratedOutput } | { section: Section }> {
  const { db, user } = await authenticate(request, env)
  const { projectId, type, section } = await readBody(request, fixSchema)
  const lesson = await loadLesson(db, projectId)
  if (!section) return { output: await withQuota(env, user, 'fix', () => produce(env, lesson, type)) }

  const { content, index } = section
  const current = JSON.stringify(content)
  checkBlocked(current)
  return withQuota(env, user, 'fix', async () => {
    const prompt = `${lesson.prompt}\n\n${sectionPrompt(current, index, nonce())}`
    const raw = await generate(aiOptions(env), type, systemPrompt(type, lesson.mode, true), prompt)
    const [fresh] = verifyContent(raw, lesson.source, lesson.mode).sections
    // הסוג, האזור והזמן נשארים כפי שהיו, כדי שמבנה התוצר לא ישתנה
    const { kind, area, minutes } = content.sections[index]
    return { section: { ...fresh, ...(kind && { kind }), ...(area && { area }), ...(minutes !== undefined && { minutes }) } }
  })
}

/** תופס מקום במכסה השבועית לפני הקריאה ל-AI. כישלון לא נספר. */
async function withQuota<T>(env: Env, user: { id: string; email?: string }, kind: GenerationKind, work: () => Promise<T>): Promise<T> {
  if (isAdmin(env, user.email)) return work()

  const admin = serviceClient(env)
  const entry = await admin.from('generation_log').insert({ user_id: user.id, kind }).select('id').single()
  if (entry.error) {
    console.error('generation_log', entry.error.message)
    throw new UserError('לא ניתן להפיק כרגע. נא לפנות למנהלי האתר.', 500)
  }
  try {
    const { count, error } = await admin
      .from('generation_log')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('kind', kind)
      .gte('created_at', weekStart(new Date()).toISOString())
    if (error) throw new UserError('לא ניתן להפיק כרגע. נא לנסות שוב.', 500)
    if ((count ?? 0) > weeklyLimits[kind]) {
      throw new UserError(
        kind === 'full'
          ? 'כבר הפקת השבוע. אפשר להפיק שוב החל מיום ראשון.'
          : `השתמשת בכל ${weeklyLimits.fix} התיקונים של השבוע. אפשר להמשיך החל מיום ראשון.`,
        429,
      )
    }
    return await work()
  } catch (error) {
    await admin.from('generation_log').delete().eq('id', entry.data.id)
    throw error
  }
}

const routes: Record<string, (request: Request, env: Env) => Promise<unknown>> = {
  'POST /api/generate': handleGenerate,
  'POST /api/fix': handleFix,
  'GET /api/access': getAccess,
  'GET /api/admin/pending': async (request, env) => ({ users: await listPending(request, env) }),
  'POST /api/admin/approve': async (request, env) => {
    await approve(request, env)
    return { ok: true }
  },
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const route = routes[`${request.method} ${new URL(request.url).pathname}`]
    if (!route) return Response.json({ error: 'לא נמצא' }, { status: 404 })
    try {
      return Response.json(await route(request, env))
    } catch (error) {
      if (error instanceof UserError) return Response.json({ error: error.message }, { status: error.status })
      console.error(error)
      return Response.json({ error: 'אירעה שגיאה. נא לנסות שוב.' }, { status: 500 })
    }
  },
}
