import type { SupabaseClient } from '@supabase/supabase-js'
import type { GeneratedOutput, OutputType } from '../../shared/schema'

export async function requestOutputs(client: SupabaseClient, projectId: string, types: OutputType[]): Promise<GeneratedOutput[]> {
  const { data } = await client.auth.getSession()
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify({ projectId, types }),
  })
  const body = (await response.json().catch(() => ({}))) as { outputs?: GeneratedOutput[]; error?: string }
  if (!response.ok || !body.outputs) throw new Error(body.error ?? 'ההפקה נכשלה. נא לנסות שוב.')
  return body.outputs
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
