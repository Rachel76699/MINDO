import { defaultOutputs, type OutputType, type Reliance } from '../../shared/schema'

export const MAX_SOURCES = 5
export const MAX_FILE_BYTES = 25 * 1024 * 1024
export const MAX_TEXT_CHARS = 150_000

export interface SourceFile {
  id: string
  name: string
  /** חסר במקור שכבר שמור בפרויקט */
  file?: File
  size?: number
  /** detached: שוחזר מטיוטה, ויש לבחור את הקובץ שוב */
  status: 'reading' | 'ready' | 'failed' | 'detached'
  /** הטקסט שחולץ, אחרי תיקוני המורה */
  text: string
  message?: string
}

export interface Draft {
  topic: string
  objectives: string
  notes: string
  grade: string
  duration: number
  files: SourceFile[]
  text: string
  /** הבחירה של המורה. בלי מקורות קובע draftReliance */
  reliance: Reliance
  types: OutputType[]
}

export const emptyDraft: Draft = {
  topic: '',
  objectives: '',
  notes: '',
  grade: '',
  duration: 45,
  files: [],
  text: '',
  reliance: 'source_only',
  types: defaultOutputs,
}

/** טקסט מודבק נחשב כמקור אחד */
export function sourceCount(draft: Pick<Draft, 'files' | 'text'>): number {
  return draft.files.filter((source) => source.status !== 'failed').length + (draft.text.trim() ? 1 : 0)
}

/** בלי מקורות אפשר להתבסס רק על הידע של ה-AI */
export function draftReliance(draft: Pick<Draft, 'files' | 'text' | 'reliance'>): Reliance {
  return sourceCount(draft) === 0 ? 'ai_only' : draft.reliance
}

export const toggleType = (types: OutputType[], type: OutputType): OutputType[] =>
  types.includes(type) ? types.filter((other) => other !== type) : [...types, type]

/** הקובץ ששוחזר מטיוטה ונבחר עכשיו שוב */
export const matchDetached = (files: SourceFile[], file: { name: string; size: number }) =>
  files.find((source) => source.status === 'detached' && source.name === file.name && source.size === file.size)

export function fileError(file: { name: string; size: number }): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return `${file.name}: אפשר להעלות רק קובצי PDF או Word (docx).`
  if (file.size === 0) return `${file.name}: הקובץ ריק.`
  if (file.size > MAX_FILE_BYTES) return `${file.name}: הקובץ גדול מ-25MB.`
  return null
}

export function totalChars(draft: Pick<Draft, 'files' | 'text'>): number {
  return draft.files.reduce((sum, source) => sum + source.text.trim().length, draft.text.trim().length)
}

/** מחזיר הודעת שגיאה לשלב (1 עד 5), או null אם אפשר להמשיך */
export function stepError(step: number, draft: Draft): string | null {
  if (step === 2) {
    if (!draft.topic.trim()) return 'נא למלא את נושא השיעור.'
    if (!draft.objectives.trim()) return 'נא למלא מטרות למידה.'
    if (!draft.grade) return 'נא לבחור שכבת גיל.'
  }
  if (step === 3) {
    if (draft.files.some((source) => source.status === 'reading')) return 'נא להמתין לסיום קריאת הקבצים.'
    if (draft.files.some((source) => source.status === 'failed')) return 'נא להסיר את הקבצים שלא נקראו.'
    const detached = draft.files.find((source) => source.status === 'detached')
    if (detached) return `נא לבחור שוב את הקובץ ${detached.name}, או להסיר אותו.`
    if (draft.files.some((source) => !source.text.trim())) return 'יש קובץ בלי טקסט. נא להשלים או להסיר אותו.'
    if (sourceCount(draft) > MAX_SOURCES) return `אפשר לצרף עד ${MAX_SOURCES} מקורות.`
    if (totalChars(draft) > MAX_TEXT_CHARS) return 'הטקסט בכל המקורות יחד ארוך מ-150,000 תווים. נא לקצר.'
  }
  if (step === 5 && !draft.types.length) return 'נא לבחור לפחות תוצר אחד.'
  return null
}
