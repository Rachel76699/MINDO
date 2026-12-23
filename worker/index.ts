import { z } from 'zod'
import { outputTypes, type GeneratedOutput, type Reliance } from '../shared/schema'
import { approve, getAccess, listPending } from './admin'
import { authenticate, isAdmin, serviceClient, type Env } from './auth'
import { findBlocked } from './blocklist'
import { generate, UserError } from './gemini'
import { systemPrompt, userPrompt, type Lesson } from './prompts'
import { verifyContent } from './verify'
import { weekStart } from './week'

const requestSchema = z.object({ projectId: z.uuid(), types: z.array(z.enum(outputTypes)).min(1).max(outputTypes.length) })

async function handleGenerate(request: Request, env: Env): Promise<GeneratedOutput[]> {
  const { db, user: account } = await authenticate(request, env)

  const body = requestSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) throw new UserError('בקשה לא תקינה.', 400)

  const { data: project } = await db
    .from('projects')
    .select('topic, objectives, grade, duration_minutes, reliance_mode, sources (extracted_text)')
    .eq('id', body.data.projectId)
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

  const blocked = findBlocked(`${project.topic}\n${project.objectives}\n${source}`)
  if (blocked.length) {
    throw new UserError(`הפרטים או החומר מכילים ביטויים שאינם מתאימים: ${blocked.join(', ')}. נא לערוך אותם.`, 422)
  }

  const release = await reserveQuota(env, account.id, account.email)
  try {
    const user = userPrompt(project as unknown as Lesson, source, crypto.randomUUID().slice(0, 8))
    return await Promise.all(
      [...new Set(body.data.types)].map(async (type) => {
        const options = { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }
        const content = await generate(options, type, systemPrompt(type, mode), user)
        return { type, content: verifyContent(content, source, mode) }
      }),
    )
  } catch (error) {
    await release() // כישלון לא נספר
    throw error
  }
}

/** תופס את ההפקה השבועית לפני הקריאה ל-AI, ומחזיר פונקציה שמשחררת אותה */
async function reserveQuota(env: Env, userId: string, email: string | undefined): Promise<() => Promise<unknown>> {
  if (isAdmin(env, email)) return async () => {}

  const admin = serviceClient(env)
  const entry = await admin.from('generation_log').insert({ user_id: userId }).select('id').single()
  if (entry.error) {
    console.error('generation_log', entry.error.message)
    throw new UserError('לא ניתן להפיק כרגע. נא לפנות למנהלי האתר.', 500)
  }
  const release = async () => admin.from('generation_log').delete().eq('id', entry.data.id)

  const { count, error } = await admin
    .from('generation_log')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', weekStart(new Date()).toISOString())
  if (error || (count ?? 0) > 1) {
    await release()
    if (error) throw new UserError('לא ניתן להפיק כרגע. נא לנסות שוב.', 500)
    throw new UserError('כבר הפקת השבוע. אפשר להפיק שוב החל מיום ראשון.', 429)
  }
  return release
}

const routes: Record<string, (request: Request, env: Env) => Promise<unknown>> = {
  'POST /api/generate': async (request, env) => ({ outputs: await handleGenerate(request, env) }),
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
