import type { SupabaseClient } from '@supabase/supabase-js'

/** קריאה לשרת בשם המשתמשת המחוברת. body הופך את הקריאה ל-POST */
export async function callApi<T>(client: SupabaseClient, path: string, body?: unknown): Promise<T> {
  const { data } = await client.auth.getSession()
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token}` },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw new Error(result?.error ?? 'הפעולה נכשלה. נא לנסות שוב.')
  return result as T
}
