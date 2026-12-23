import type { SupabaseClient } from '@supabase/supabase-js'
import type { GeneratedOutput, OutputContent, OutputType, Section } from '../../shared/schema'
import { weeklyLimits, weekStart } from '../../shared/week'
import { callApi } from './api'

export async function requestOutputs(client: SupabaseClient, projectId: string, types: OutputType[]): Promise<GeneratedOutput[]> {
  return (await callApi<{ outputs: GeneratedOutput[] }>(client, '/api/generate', { projectId, types })).outputs
}

/** יצירה מחדש של תוצר שלם, או הוספת תוצר לפרויקט קיים */
export const requestOutput = (client: SupabaseClient, projectId: string, type: OutputType) =>
  callApi<{ output: GeneratedOutput }>(client, '/api/fix', { projectId, type }).then((result) => result.output)

export const requestSection = (client: SupabaseClient, projectId: string, type: OutputType, content: OutputContent, index: number) =>
  callApi<{ section: Section }>(client, '/api/fix', { projectId, type, section: { index, content } }).then((result) => result.section)

/** כמה תיקונים נותרו השבוע. לתצוגה בלבד; ההגבלה נאכפת בשרת */
export async function loadFixesLeft(client: SupabaseClient): Promise<number | null> {
  const { count, error } = await client
    .from('generation_log')
    .select('id', { count: 'exact', head: true })
    .eq('kind', 'fix')
    .gte('created_at', weekStart(new Date()).toISOString())
  return error ? null : Math.max(0, weeklyLimits.fix - (count ?? 0))
}

// ההפקה מוגבלת לפעם בשבוע, לכן טיוטה שטרם אושרה נשמרת בדפדפן
const key = (userId: string, projectId: string) => `mindo:draft:${userId}:${projectId}`

export function loadDraft(userId: string, projectId: string): GeneratedOutput[] | null {
  try {
    return JSON.parse(localStorage.getItem(key(userId, projectId)) ?? 'null')
  } catch {
    return null
  }
}

export const clearDraft = (userId: string, projectId: string) => localStorage.removeItem(key(userId, projectId))

export function storeDraft(userId: string, projectId: string, outputs: GeneratedOutput[]) {
  localStorage.setItem(key(userId, projectId), JSON.stringify(outputs))
}
