import { createClient } from '@supabase/supabase-js'
import { UserError } from './gemini'

export interface Env {
  VITE_SUPABASE_URL: string
  VITE_SUPABASE_PUBLISHABLE_KEY: string
  SUPABASE_SERVICE_ROLE_KEY: string
  GEMINI_API_KEY: string
  GEMINI_MODEL: string
  ADMIN_EMAILS?: string
}

const serverOnly = { auth: { persistSession: false, autoRefreshToken: false } }

/** מזהה את המשתמשת. כל הקריאות דרך db הן בשמה, כך שה-RLS חל גם בשרת */
export async function authenticate(request: Request, env: Env) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) throw new UserError('יש להתחבר מחדש.', 401)
  const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    ...serverOnly,
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data } = await db.auth.getUser(token)
  if (!data.user) throw new UserError('יש להתחבר מחדש.', 401)
  return { db, user: data.user }
}

/** עוקף RLS. לשימוש רק אחרי בדיקת הרשאה */
export const serviceClient = (env: Env) =>
  createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, serverOnly)

export function isAdmin(env: Env, email: string | undefined): boolean {
  const admins = (env.ADMIN_EMAILS ?? '').split(',').map((item) => item.trim().toLowerCase())
  return Boolean(email) && admins.includes(email!.toLowerCase())
}
