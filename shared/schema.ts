import { z } from 'zod'

export const outputTypes = ['lesson_plan', 'worksheet', 'board'] as const
export type OutputType = (typeof outputTypes)[number]
/** מראה לוח הוא אופציונלי ולכן אינו מסומן מראש */
export const defaultOutputs: OutputType[] = ['lesson_plan', 'worksheet']
export type Reliance = 'source_only' | 'expanded' | 'ai_only'

export const relianceNames: Record<Reliance, string> = {
  source_only: 'רק מהחומר',
  expanded: 'בסיס + הרחבות',
  ai_only: 'רק ידע של ה-AI',
}

export const outputNames: Record<OutputType, string> = { lesson_plan: 'מערך שיעור', worksheet: 'דף עבודה', board: 'מראה לוח' }

/** סוגי הקטעים בדף העבודה, לפי סדר הופעתם */
export const taskKinds = ['facts', 'concepts', 'completion', 'question', 'summary'] as const
export type TaskKind = (typeof taskKinds)[number]

export const taskNames: Record<TaskKind, string> = {
  facts: 'עובדות מעניינות',
  concepts: 'מושגים חדשים',
  completion: 'השלמת משפטים',
  question: 'שאלה פתוחה',
  summary: 'סיכום השיעור',
}

/** אזורי הלוח, מימין לשמאל */
export const boardAreas = ['concepts', 'main', 'task', 'summary'] as const
export type BoardArea = (typeof boardAreas)[number]

const base = {
  heading: z.string(),
  origin: z.enum(['source', 'expansion', 'missing']),
  body: z.string(),
  /** ציטוטים מהחומר, לאימות בשרת בלבד */
  quotes: z.array(z.string()),
}

export const lessonSchema = z.object({
  title: z.string(),
  sections: z.array(z.object({ ...base, minutes: z.number().int() })).min(1),
})

export const worksheetSchema = z.object({
  title: z.string(),
  sections: z.array(z.object({ ...base, kind: z.enum(taskKinds), words: z.array(z.string()), answer: z.string() })).min(1),
})

export const boardSchema = z.object({
  title: z.string(),
  sections: z.array(z.object({ ...base, area: z.enum(boardAreas) })).min(1),
})

export interface Section {
  heading: string
  origin: 'source' | 'expansion' | 'missing'
  body: string
  quotes: string[]
  minutes?: number
  answer?: string
  /** בדף עבודה. חסר בדפים שנשמרו לפני שנוספו סוגים, ואז זו שאלה פתוחה */
  kind?: TaskKind
  /** מחסן מילים, בהשלמת משפטים */
  words?: string[]
  /** במראה לוח */
  area?: BoardArea
  /** המורה שינתה את הקטע */
  edited?: boolean
}

export interface OutputContent {
  title: string
  sections: Section[]
  /** מתי הופק. חסר בתוצרים ישנים */
  generatedAt?: string
}

export interface GeneratedOutput {
  type: OutputType
  content: OutputContent
}
