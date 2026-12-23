import { describe, expect, it } from 'vitest'
import type { OutputContent } from '../shared/schema'
import { editSection, mergeOutputs } from '../src/lib/outputs'

const content = (title: string): OutputContent => ({
  title,
  sections: [
    { heading: 'א', origin: 'source', body: 'ראשון', quotes: [] },
    { heading: 'ב', origin: 'expansion', body: 'שני', quotes: [] },
  ],
})

describe('עריכה', () => {
  it('מסמנת "נערך" רק את הקטע ששונה, ושומרת על המקור שלו', () => {
    const [first, second] = editSection(content('x'), 1, { body: 'חדש' }).sections
    expect(second).toMatchObject({ body: 'חדש', origin: 'expansion', edited: true })
    expect(first.edited).toBeUndefined()
  })
})

describe('מיזוג טיוטה וגרסאות שמורות', () => {
  const saved = [
    { type: 'worksheet' as const, content: content('ישן'), version: 1 },
    { type: 'worksheet' as const, content: content('חדש'), version: 2 },
    { type: 'lesson_plan' as const, content: content('מערך'), version: 1 },
  ]

  it('בוחר את הגרסה האחרונה, מערך לפני דף', () => {
    expect(mergeOutputs(saved, []).map((o) => [o.content.title, o.version])).toEqual([['מערך', 1], ['חדש', 2]])
  })

  it('טיוטה שלא אושרה גוברת', () => {
    const merged = mergeOutputs(saved, [{ type: 'worksheet', content: content('טיוטה') }])
    expect(merged[1]).toMatchObject({ version: null, content: { title: 'טיוטה' } })
  })

  it('ריק כשאין כלום', () => {
    expect(mergeOutputs([], [])).toEqual([])
  })
})
