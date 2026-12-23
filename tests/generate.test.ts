import { describe, expect, it, vi, afterEach } from 'vitest'
import { boardAreas, taskKinds, type OutputContent, type Section } from '../shared/schema'
import { findBlocked } from '../worker/blocklist'
import { generate } from '../worker/gemini'
import { systemPrompt, userPrompt } from '../worker/prompts'
import { verifyContent } from '../worker/verify'
import { weekStart } from '../shared/week'

const source = 'הַשֶּׁמֶשׁ מחממת את המים בים, והם מתאדים. האדים עולים ומתקררים.'
const section = (change: Partial<Section>): Section => ({ heading: 'א', origin: 'source', body: 'תוכן', quotes: [], ...change })
const check = (change: Partial<Section>, mode: 'source_only' | 'expanded' = 'source_only') =>
  verifyContent({ title: 'כ', sections: [section(change)] } as OutputContent, source, mode).sections[0]

describe('אימות "מהמקור"', () => {
  it('משאיר קטע עם ציטוט אמיתי, גם בלי ניקוד ופיסוק', () => {
    expect(check({ quotes: ['השמש מחממת את המים בים והם מתאדים'] }).origin).toBe('source')
  })

  it('במצב רק מהחומר: בלי ציטוט אמיתי התוכן לא מוצג', () => {
    for (const change of [{ quotes: [] }, { quotes: ['הגשם יורד על ההרים'] }, { origin: 'expansion' as const }]) {
      const result = check({ ...change, body: 'המצאה', answer: 'תשובה' })
      expect(result).toMatchObject({ origin: 'missing', answer: '' })
      expect(result.body).not.toContain('המצאה')
    }
  })

  it('במצב הרחבות: ציטוט לא מאומת הופך להרחבה', () => {
    expect(check({ quotes: ['משהו שלא בחומר'] }, 'expanded').origin).toBe('expansion')
  })
})

describe('רק ידע של ה-AI', () => {
  it('שום קטע לא מסומן "מהמקור", והסינון עדיין פועל', () => {
    const verify = (change: Partial<Section>) => verifyContent({ title: 'כ', sections: [section(change)] }, '', 'ai_only').sections[0]
    expect(verify({ quotes: ['השמש מחממת את המים'] })).toMatchObject({ origin: 'expansion', quotes: [] })
    expect(verify({ origin: 'missing' }).origin).toBe('missing')
    expect(verify({ body: 'משחק כדורגל' }).body).not.toContain('כדורגל')
  })

  it('הערות המורה נכנסות לפרומפט רק כשיש', () => {
    const lesson = { topic: 'א', objectives: 'ב', grade: 'ג', duration_minutes: 45 }
    expect(userPrompt({ ...lesson, notes: 'בלי קבוצות' }, '', 'n')).toContain('הערות המורה: בלי קבוצות')
    expect(userPrompt({ ...lesson, notes: '' }, '', 'n')).not.toContain('הערות המורה')
  })

  it('הפרומפט בלי תגית מקור', () => {
    const lesson = { topic: 'א', objectives: 'ב', grade: 'ג', duration_minutes: 45 }
    expect(userPrompt(lesson, '', 'n')).not.toContain('<source')
    expect(userPrompt(lesson, 'חומר', 'n')).toContain('<source-n>\nחומר\n</source-n>')
  })
})

describe('סוגי משימות בדף העבודה', () => {
  const completion = { kind: 'completion' as const, answer: '1. מים', words: ['שמש', 'אדים', 'מים'] }

  it('מחסן המילים מסודר לפי א-ב ולא לפי סדר התשובות', () => {
    expect(check({ ...completion, quotes: ['האדים עולים ומתקררים'] }).words).toEqual(['אדים', 'מים', 'שמש'])
  })

  it('קטע שלא אומת או שנחסם מאבד גם את מחסן המילים', () => {
    expect(check(completion)).toMatchObject({ origin: 'missing', words: [], answer: '' })
    expect(check({ ...completion, words: ['כדורגל'], quotes: ['האדים עולים ומתקררים'] })).toMatchObject({ origin: 'missing', words: [] })
  })

  it('הפרומפט דורש את כל הסוגים', () => {
    for (const kind of taskKinds) expect(systemPrompt('worksheet', 'source_only')).toContain(`kind="${kind}"`)
  })
})

describe('מראה לוח', () => {
  it('הפרומפט דורש את כל האזורים', () => {
    for (const area of boardAreas) expect(systemPrompt('board', 'source_only')).toContain(`area="${area}"`)
  })

  it('האזור נשמר גם כשקטע לא אומת', () => {
    expect(check({ area: 'task', quotes: [] })).toMatchObject({ origin: 'missing', area: 'task' })
  })
})

describe('סינון תוכן', () => {
  it('מזהה ביטוי גם עם אותיות שימוש', () => {
    expect(findBlocked('צפינו ובטלוויזיה')).toEqual(['טלוויזיה'])
  })

  it('לא חוסם מילים תמימות', () => {
    expect(findBlocked('מין של צמח, ומיניהם, בארבעה מינים')).toEqual([])
  })

  it('מסיר קטע אסור מהתוצר', () => {
    const result = check({ body: 'משחק כדורגל', quotes: ['האדים עולים ומתקררים'] })
    expect(result.origin).toBe('missing')
    expect(result.body).not.toContain('כדורגל')
  })
})

describe('תחילת השבוע', () => {
  it('יום ראשון בחצות לפי שעון ישראל', () => {
    expect(weekStart(new Date('2026-12-23T10:00:00Z')).toISOString()).toBe('2026-12-19T22:00:00.000Z')
    expect(weekStart(new Date('2026-12-19T21:00:00Z')).toISOString()).toBe('2026-12-12T22:00:00.000Z')
    expect(weekStart(new Date('2026-07-22T10:00:00Z')).toISOString()).toBe('2026-07-18T21:00:00.000Z')
  })
})

describe('קריאה ל-AI', () => {
  afterEach(() => vi.unstubAllGlobals())
  const reply = (text: string, status = 200) =>
    vi.stubGlobal('fetch', async () =>
      Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }, { status }),
    )
  const run = () => generate({ apiKey: 'k', model: 'm' }, 'worksheet', 's', 'u')

  it('דוחה JSON שאינו לפי המבנה', async () => {
    reply('{"title":"x","sections":[]}')
    await expect(run()).rejects.toThrow('לא תקין')
  })

  it('מודיע כשהמכסה נגמרה', async () => {
    reply('', 429)
    await expect(run()).rejects.toThrow('מכסת')
  })

  it('פרומפט נפרד לכל תוצר, עם כללי התוכן', () => {
    const [lesson, worksheet] = [systemPrompt('lesson_plan', 'source_only'), systemPrompt('worksheet', 'source_only')]
    expect(lesson).not.toBe(worksheet)
    expect(lesson).toContain('לימוד תורה')
  })
})
