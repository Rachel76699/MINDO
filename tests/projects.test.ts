import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { filterProjects, noFilter, type ProjectCard } from '../src/lib/projectFilter'
import { deleteProject, MAX_PROJECTS, projectError } from '../src/lib/projects'
import limitSql from '../supabase/migrations/20261227000000_project_limit.sql?raw'

const now = Date.parse('2026-12-23T12:00:00Z')
const card = (id: string, change: Partial<ProjectCard>): ProjectCard => ({
  id, topic: 'מחזור המים', grade: 'כיתה ד׳', duration_minutes: 45, created_at: '2026-12-22T12:00:00Z', status: 'saved', ...change,
})
const cards = [
  card('1', {}),
  card('2', { topic: 'שברים פשוטים', grade: 'כיתה ה׳', status: 'empty' }),
  card('3', { created_at: '2026-10-01T12:00:00Z', status: 'draft' }),
]
const ids = (change: Partial<typeof noFilter>) => filterProjects(cards, { ...noFilter, ...change }, now).map((c) => c.id)

describe('חיפוש וסינון', () => {
  it('בלי סינון מוצג הכול', () => expect(ids({})).toEqual(['1', '2', '3']))
  it('מחפש לפי כל המילים, בכל סדר', () => {
    expect(ids({ query: ' המים מחזור ' })).toEqual(['1', '3'])
    expect(ids({ query: 'אין כזה' })).toEqual([])
  })
  it('מסנן לפי כיתה, מצב ותאריך, גם יחד', () => {
    expect(ids({ grade: 'כיתה ה׳' })).toEqual(['2'])
    expect(ids({ status: 'draft' })).toEqual(['3'])
    expect(ids({ days: 7 })).toEqual(['1', '2'])
    expect(ids({ days: 7, query: 'מים' })).toEqual(['1'])
  })
})

describe('מחיקה', () => {
  afterEach(() => vi.unstubAllGlobals())
  function fake({ deleted = true, shared = [] as string[], storageFails = false } = {}) {
    const removed: string[][] = []
    let gone = false
    const rows = (paths: string[]) => paths.map((storage_path) => ({ storage_path }))
    const client = {
      from: (table: string) =>
        table === 'projects'
          ? { delete: () => ({ eq: () => ({ select: async () => ((gone = deleted), { data: deleted ? [{ id: 'p' }] : [], error: null }) }) }) }
          : {
              select: () => ({
                eq: () => ({ not: async () => ({ data: rows(['u/a.pdf', 'u/b.pdf']), error: null }) }),
                in: async () => ({ data: gone ? rows(shared) : [], error: null }),
              }),
            },
      storage: { from: () => ({ remove: async (paths: string[]) => (removed.push(paths), { error: storageFails ? new Error('x') : null }) }) },
    } as unknown as SupabaseClient
    vi.stubGlobal('localStorage', { removeItem: () => {} })
    return { client, removed }
  }

  it('מוחקת קבצים, אך לא קובץ שמשותף לעותק', async () => {
    const { client, removed } = fake({ shared: ['u/a.pdf'] })
    expect(await deleteProject(client, 'u', 'p')).toBe(true)
    expect(removed).toEqual([['u/b.pdf']])
  })
  it('אם הפרויקט לא נמחק, הקבצים נשארים', async () => {
    const { client, removed } = fake({ deleted: false })
    await expect(deleteProject(client, 'u', 'p')).rejects.toThrow()
    expect(removed).toEqual([])
  })
  it('מדווחת כשמחיקת הקבצים נכשלה', async () => {
    expect(await deleteProject(fake({ storageFails: true }).client, 'u', 'p')).toBe(false)
  })
})

describe('מגבלת פרויקטים', () => {
  it('אותו מספר באתר ובמסד', () => expect(limitSql).toContain(`>= ${MAX_PROJECTS} then`))
  it('הודעה ברורה כשהמגבלה מלאה', () => {
    expect(projectError({ message: 'too_many_projects' }, 'אחר')).toContain(String(MAX_PROJECTS))
    expect(projectError(new Error('x'), 'אחר')).toBe('אחר')
  })
})
