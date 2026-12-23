import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from '../worker/index'

const env = {
  VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'public', SUPABASE_SERVICE_ROLE_KEY: 'service',
  GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', ADMIN_EMAILS: 'boss@example.com, Second@example.com',
}
const id = '00000000-0000-4000-8000-00000000000a'
let email = ''
let approvedAt: string | null = null
let writes: { url: string; key: string | null }[] = []

beforeEach(() => {
  approvedAt = null
  writes = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    if (request.url.includes('/auth/v1/user')) return Response.json({ id, email })
    if (request.url.includes('/auth/v1/admin/users')) return Response.json({ users: [{ id, email: 'new@example.com' }] })
    if (request.method === 'PATCH') {
      writes.push({ url: request.url, key: request.headers.get('apikey') })
      return new Response(null, { status: 204 })
    }
    return Response.json([{ id, full_name: 'שם', created_at: '2026-12-23', approved_at: approvedAt }])
  })
})
afterEach(() => vi.unstubAllGlobals())

const call = (path: string, body?: unknown, token = 't') =>
  worker.fetch(
    new Request(`https://site${path}`, {
      method: body ? 'POST' : 'GET',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
  )

describe('אישור נרשמות', () => {
  it('בלי התחברות אין גישה', async () => {
    for (const path of ['/api/access', '/api/admin/pending']) expect((await call(path, undefined, '')).status).toBe(401)
    expect((await call('/api/admin/approve', { userId: id }, '')).status).toBe(401)
  })

  it('מי שאינה מנהלת לא רואה את הרשימה ולא מאשרת', async () => {
    email = 'user@example.com'
    approvedAt = '2026-12-23'
    expect((await call('/api/admin/pending')).status).toBe(403)
    expect((await call('/api/admin/approve', { userId: id })).status).toBe(403)
    expect(writes).toEqual([])
  })

  it('נרשמת חדשה ממתינה, ומאושרת נכנסת', async () => {
    email = 'user@example.com'
    expect(await (await call('/api/access')).json()).toEqual({ approved: false, admin: false })
    expect(writes).toEqual([])
    approvedAt = '2026-12-23'
    expect(await (await call('/api/access')).json()).toEqual({ approved: true, admin: false })
  })

  it('הרשמה עם כתובת של מנהלת לא נותנת הרשאה לפני אישור', async () => {
    email = 'boss@example.com'
    expect(await (await call('/api/access')).json()).toEqual({ approved: false, admin: false })
    expect((await call('/api/admin/approve', { userId: id })).status).toBe(403)
    expect(writes).toEqual([])
  })

  it('מנהלת רואה את הממתינות ומאשרת', async () => {
    email = 'second@example.com'
    approvedAt = '2026-12-23'
    expect(await (await call('/api/admin/pending')).json()).toEqual({
      users: [{ id, name: 'שם', email: 'new@example.com', createdAt: '2026-12-23' }],
    })
    expect((await call('/api/admin/approve', { userId: 'x' })).status).toBe(400)
    expect((await call('/api/admin/approve', { userId: id })).status).toBe(200)
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({ key: 'service' })
    expect(writes[0].url).toContain(`id=eq.${id}`)
  })
})
