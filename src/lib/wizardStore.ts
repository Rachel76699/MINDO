import { emptyDraft, type Draft } from './wizard'

export interface StoredWizard {
  step: number
  draft: Draft
}

const key = (userId: string) => `mindo:wizard:${userId}`

/** קובץ אינו נשמר בדפדפן, רק הטקסט שחולץ. בחזרה לאשף בוחרים אותו שוב */
export const detach = (draft: Draft): Draft => ({
  ...draft,
  files: draft.files
    .filter((source) => source.status !== 'failed')
    .map(({ id, name, size, text }) => ({ id, name, size, text, status: 'detached' })),
})

export function loadWizard(userId: string): StoredWizard | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key(userId)) ?? 'null') as StoredWizard | null
    return stored && { step: stored.step, draft: { ...emptyDraft, ...stored.draft } }
  } catch {
    return null
  }
}

/** מחזיר false אם אין מקום בדפדפן */
export function storeWizard(userId: string, { step, draft }: StoredWizard): boolean {
  try {
    if (draft === emptyDraft) clearWizard(userId)
    else localStorage.setItem(key(userId), JSON.stringify({ step, draft: detach(draft) }))
    return true
  } catch {
    return false
  }
}

export const clearWizard = (userId: string) => localStorage.removeItem(key(userId))
