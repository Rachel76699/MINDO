// קריאה אמיתית ל-Gemini, צורכת מהמכסה. הרצה: npm run test:live
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { taskKinds } from '../shared/schema'
import { generate } from '../worker/gemini'
import { systemPrompt, userPrompt } from '../worker/prompts'
import { verifyContent } from '../worker/verify'

const source = `מחזור המים בטבע. השמש מחממת את מי הימים והאגמים, והמים מתאדים והופכים לאדים.
האדים עולים למעלה. בגובה האוויר קר, והאדים מתקררים והופכים לטיפות קטנות. תהליך זה נקרא עיבוי.
מהטיפות נוצרים עננים. כשהטיפות גדולות וכבדות הן יורדות כגשם. מי הגשם זורמים בנחלים וחוזרים לים.`

describe.runIf(process.env.LIVE)('Gemini אמיתי', () => {
  it('דף עבודה מידע של ה-AI בלבד', async () => {
    const model = /^GEMINI_MODEL=(.*)$/m.exec(readFileSync('.env', 'utf8'))![1].trim()
    const apiKey = /^GEMINI_API_KEY=(.*)$/m.exec(readFileSync('.env', 'utf8'))![1].trim()
    const lesson = { topic: 'מחזור המים', objectives: 'להכיר את שלבי המחזור', grade: 'כיתה ד׳', duration_minutes: 45 }
    const raw = await generate({ apiKey, model }, 'worksheet', systemPrompt('worksheet', 'ai_only'), userPrompt(lesson, '', 'test'))
    const result = verifyContent(raw, '', 'ai_only')
    console.log(result.sections.map((s) => `[${s.origin}/${s.kind}] ${s.body}\n   מחסן: ${s.words?.join(', ')}\n   תשובה: ${s.answer}`).join('\n'))
    expect(result.sections.some((s) => s.origin === 'expansion')).toBe(true)
    expect(new Set(result.sections.map((s) => s.kind))).toEqual(new Set(taskKinds))
  }, 120_000)

  it('דף עבודה במצב רק מהחומר', async () => {
    const env = Object.fromEntries(
      readFileSync('.env', 'utf8')
        .split(/\r?\n/)
        .filter((line) => /^[A-Z_]+=/.test(line))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()]),
    )
    const lesson = { topic: 'מחזור המים', objectives: 'להכיר את שלבי המחזור, ואת השפעתו על החקלאות', grade: 'כיתה ד׳', duration_minutes: 45 }
    const raw = await generate(
      { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL },
      'worksheet',
      systemPrompt('worksheet', 'source_only'),
      userPrompt(lesson, source, 'test'),
    )
    const result = verifyContent(raw, source, 'source_only')
    console.log(result.sections.map((s) => `[${s.origin}/${s.kind}] ${s.body}\n   מחסן: ${s.words?.join(', ')}\n   תשובה: ${s.answer}`).join('\n'))
    expect(result.sections.some((s) => s.origin === 'source')).toBe(true)
  }, 120_000)
})
