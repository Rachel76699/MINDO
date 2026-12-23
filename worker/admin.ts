import { z } from 'zod'
import type { Access, PendingUser } from '../shared/access'
import { authenticate, isAdmin, serviceClient, type Env } from './auth'
import { UserError } from './gemini'

function check(error: { message: string } | null) {
  if (!error) return
  console.error('admin', error.message)
  throw new UserError('הפעולה נכשלה. נא לנסות שוב.', 500)
}

async function approveUser(env: Env, userId: string) {
  const { error } = await serviceClient(env)
    .from('profiles')
    .update({ approved_at: new Date().toISOString() })
    .eq('id', userId)
    .is('approved_at', null)
  check(error)
}

/** גם כתובת של מנהלת ממתינה לאישור: המייל אינו מאומת, וזר היה יכול להירשם איתה */
export async function getAccess(request: Request, env: Env): Promise<Access> {
  const { db, user } = await authenticate(request, env)
  const { data, error } = await db.from('profiles').select('approved_at').eq('id', user.id).maybeSingle()
  check(error)
  const approved = Boolean(data?.approved_at)
  return { approved, admin: approved && isAdmin(env, user.email) }
}

async function requireAdmin(request: Request, env: Env) {
  if (!(await getAccess(request, env)).admin) throw new UserError('אין הרשאה.', 403)
}

export async function listPending(request: Request, env: Env): Promise<PendingUser[]> {
  await requireAdmin(request, env)
  const service = serviceClient(env)
  const [profiles, accounts] = await Promise.all([
    service.from('profiles').select('id, full_name, created_at').is('approved_at', null).order('created_at'),
    service.auth.admin.listUsers({ perPage: 1000 }),
  ])
  check(profiles.error)
  check(accounts.error)
  const emails = new Map(accounts.data.users.map((user) => [user.id, user.email]))
  return (profiles.data ?? []).map((row) => ({
    id: row.id,
    name: row.full_name ?? '',
    email: emails.get(row.id) ?? '',
    createdAt: row.created_at,
  }))
}

export async function approve(request: Request, env: Env) {
  await requireAdmin(request, env)
  const body = z.object({ userId: z.uuid() }).safeParse(await request.json().catch(() => null))
  if (!body.success) throw new UserError('בקשה לא תקינה.', 400)
  await approveUser(env, body.data.userId)
}
