import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from '../worker/index'

const env = {
  VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'public', SUPABASE_SERVICE_ROLE_KEY: 'service',
  GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', ADMIN_EMAILS: 'boss@example.com',
}
const projectId = '00000000-0000-4000-8000-00000000000a'
let email = 'user@example.com'
let used = 1
let aiStatus = 200
let log: string[] = []
let prompts: string[] = []

beforeEach(() => {
  email = 'user@example.com'
  used = 1
  aiStatus = 200
  log = []
  prompts = []
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    const { url, method } = request
    if (url.includes('/auth/v1/user')) return Response.json({ id: projectId, email })
    if (url.includes('generativelanguage')) {
      prompts.push(await request.text())
      const section = { heading: 'חדש', origin: 'source', body: 'השמש מחממת', quotes: ['השמש מחממת את המים'], kind: 'facts', words: [], answer: 'א' }
      const text = JSON.stringify({ title: 'כ', sections: [section] })
      return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }, { status: aiStatus })
    }
    if (url.includes('/generation_log')) {
      log.push(method === 'POST' ? `POST ${(await request.json()).kind}` : method)
      if (method === 'HEAD') {
        expect(url).toContain('kind=eq.')
        return new Response(null, { headers: { 'content-range': `*/${used}` } })
      }
      return method === 'POST' ? Response.json({ id: 1 }) : new Response(null, { status: 204 })
    }
    return Response.json([{ topic: 'מים', objectives: 'ב', grade: 'ג', duration_minutes: 45, reliance_mode: 'source_only', sources: [{ extracted_text: 'השמש מחממת את המים בים' }] }])
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const fix = async (extra: object) => {
  const response = await worker.fetch(
    new Request('https://site/api/fix', { method: 'POST', headers: { authorization: 'Bearer t' }, body: JSON.stringify({ projectId, type: 'worksheet', ...extra }) }),
    env,
  )
  return { status: response.status, body: (await response.json()) as any }
}
const old = (body: string) => ({ heading: 'ישן', body, kind: 'question', answer: '' })

describe('תיקונים', () => {
  it('תוצר שלם נספר כתיקון, ומקבל זמן הפקה', async () => {
    const { status, body } = await fix({})
    expect(status).toBe(200)
    expect(body.output.type).toBe('worksheet')
    expect(Date.parse(body.output.content.generatedAt)).toBeGreaterThan(0)
    expect(log).toEqual(['POST fix', 'HEAD'])
  })

  it('קטע אחד: חוזר קטע אחד ששומר על הסוג המקורי', async () => {
    const { body } = await fix({ section: { index: 1, content: { title: 'כ', sections: [old('ראשון'), old('שני')] } } })
    expect(body.section).toMatchObject({ heading: 'חדש', kind: 'question', origin: 'source' })
    expect(prompts[0]).toContain('קטע מספר 2')
  })

  it('חמישה מותרים, השישי נחסם בלי קריאה ל-AI ולא נשאר רשום', async () => {
    used = 5
    expect((await fix({})).status).toBe(200)
    used = 6
    log = []
    prompts = []
    expect((await fix({})).status).toBe(429)
    expect(prompts).toEqual([])
    expect(log).toEqual(['POST fix', 'HEAD', 'DELETE'])
  })

  it('כישלון של ה-AI לא נספר', async () => {
    aiStatus = 429
    expect((await fix({})).status).toBe(429)
    expect(log.at(-1)).toBe('DELETE')
  })

  it('מנהלת ללא הגבלה', async () => {
    email = 'boss@example.com'
    expect((await fix({})).status).toBe(200)
    expect(log).toEqual([])
  })

  it('דוחה קטע שאינו קיים ותוכן אסור, לפני הספירה', async () => {
    expect((await fix({ section: { index: 3, content: { title: 'כ', sections: [old('א')] } } })).status).toBe(400)
    expect((await fix({ section: { index: 0, content: { title: 'כ', sections: [old('כדורגל')] } } })).status).toBe(422)
    expect(log).toEqual([])
  })
})
