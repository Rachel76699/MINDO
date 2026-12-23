import { afterEach, describe, expect, it, vi } from 'vitest'
import { fromDocument, parseLines, toDocument } from '../src/lib/richText'
import { emptyDraft, matchDetached, stepError, type Draft } from '../src/lib/wizard'
import { clearWizard, loadWizard, storeWizard } from '../src/lib/wizardStore'
import { findBlocked } from '../worker/blocklist'

describe('טקסט עשיר', () => {
  it('המרה לעורך וחזרה לא משנה את הטקסט', () => {
    for (const text of ['', 'שורה', 'א\n\nב\n', '1. ה_____ מחממת.\n2. מים', '## כותרת\n- פריט **חשוב** מאוד\n- שני\nסוף', '**הכול**', '2 * 3 ** 4', '-בלי רווח', '- ']) {
      expect(fromDocument(toDocument(text))).toBe(text)
    }
  })
  it('מזהה כותרת, פריט והדגשה', () => {
    expect(parseLines('## א\n- ב **ג**')).toEqual([
      { kind: 'heading', parts: [{ text: 'א', bold: false }] },
      { kind: 'item', parts: [{ text: 'ב ', bold: false }, { text: 'ג', bold: true }] },
    ])
  })
  it('הדגשה באמצע מילה לא עוקפת את הסינון', () => expect(findBlocked('כדור**גל**')).toEqual(['כדורגל']))
})

describe('טיוטת האשף', () => {
  afterEach(() => vi.unstubAllGlobals())
  const memory = () => {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) })
  }
  const file = new File(['xyz'], 'a.pdf')
  const draft: Draft = {
    ...emptyDraft,
    topic: 'מים',
    notes: 'הערה',
    files: [
      { id: '1', name: 'a.pdf', size: 3, file, status: 'ready', text: 'טקסט מתוקן' },
      { id: '2', name: 'b.pdf', size: 3, file, status: 'failed', text: '' },
    ],
  }

  it('נשמרת לכל משתמשת בנפרד, בלי הקובץ עצמו', () => {
    memory()
    storeWizard('u', { step: 3, draft })
    expect(loadWizard('other')).toBeNull()
    const loaded = loadWizard('u')!
    expect(loaded).toMatchObject({ step: 3, draft: { topic: 'מים', notes: 'הערה' } })
    expect(loaded.draft.files).toEqual([{ id: '1', name: 'a.pdf', size: 3, status: 'detached', text: 'טקסט מתוקן' }])
    clearWizard('u')
    expect(loadWizard('u')).toBeNull()
  })

  it('חייבים לבחור שוב את הקובץ, והתיקונים בטקסט נשמרים', () => {
    memory()
    storeWizard('u', { step: 3, draft })
    const { files } = loadWizard('u')!.draft
    expect(stepError(3, { ...draft, files })).toContain('a.pdf')
    expect(matchDetached(files, file)?.id).toBe('1')
    expect(matchDetached(files, new File(['אחר לגמרי'], 'a.pdf'))).toBeUndefined()
  })

  it('כשאין מקום בדפדפן האשף ממשיך לעבוד', () => {
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('quota') } })
    expect(storeWizard('u', { step: 1, draft })).toBe(false)
  })
})
