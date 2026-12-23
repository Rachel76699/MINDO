import { describe, expect, it } from 'vitest'
import { draftReliance, emptyDraft, fileError, MAX_FILE_BYTES, stepError } from '../src/lib/wizard'

const source = (name: string, status: 'reading' | 'ready' | 'failed' = 'ready', text = 'x') => ({
  id: name,
  file: new File(['x'], name),
  status,
  text,
})

describe('fileError', () => {
  it('מקבל PDF ו-Word בלבד', () => {
    expect(fileError({ name: 'a.PDF', size: 10 })).toBeNull()
    expect(fileError({ name: 'a.docx', size: 10 })).toBeNull()
    expect(fileError({ name: 'a.doc', size: 10 })).not.toBeNull()
  })

  it('דוחה קובץ ריק או גדול מדי', () => {
    expect(fileError({ name: 'a.pdf', size: 0 })).not.toBeNull()
    expect(fileError({ name: 'a.pdf', size: MAX_FILE_BYTES + 1 })).not.toBeNull()
  })
})

describe('draftReliance', () => {
  it('בלי מקורות רק ידע של ה-AI, ועם מקורות לפי הבחירה', () => {
    expect(draftReliance({ ...emptyDraft, reliance: 'expanded' })).toBe('ai_only')
    expect(draftReliance({ ...emptyDraft, text: 'טקסט' })).toBe('source_only')
    expect(draftReliance({ ...emptyDraft, text: 'טקסט', reliance: 'ai_only' })).toBe('ai_only')
  })
})

describe('stepError', () => {
  it('דורש פרטי שיעור', () => {
    expect(stepError(2, emptyDraft)).not.toBeNull()
    expect(stepError(2, { ...emptyDraft, topic: 'א', objectives: 'ב', grade: 'כיתה ה׳' })).toBeNull()
  })

  it('מקורות אינם חובה, ועד חמישה', () => {
    expect(stepError(3, emptyDraft)).toBeNull()
    expect(stepError(3, { ...emptyDraft, text: 'טקסט' })).toBeNull()
    const files = Array.from({ length: 5 }, (_, i) => source(`${i}.pdf`))
    expect(stepError(3, { ...emptyDraft, files })).toBeNull()
    expect(stepError(3, { ...emptyDraft, files, text: 'טקסט' })).not.toBeNull()
  })

  it('חוסם קובץ שעדיין נקרא, שנכשל או שנשאר בלי טקסט', () => {
    for (const bad of [source('a.pdf', 'reading'), source('a.pdf', 'failed'), source('a.pdf', 'ready', ' ')]) {
      expect(stepError(3, { ...emptyDraft, files: [bad], text: 'טקסט' })).not.toBeNull()
    }
  })

  it('מגביל את סך התווים בכל המקורות', () => {
    const files = [source('a.pdf', 'ready', 'א'.repeat(100_000))]
    expect(stepError(3, { ...emptyDraft, files, text: 'א'.repeat(50_001) })).not.toBeNull()
  })

  it('דורש לפחות תוצר אחד', () => {
    expect(stepError(5, { ...emptyDraft, lessonPlan: false, worksheet: false })).not.toBeNull()
  })
})
