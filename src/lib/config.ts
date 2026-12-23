export interface SupabaseConfig {
  url: string
  key: string
}

export function readSupabaseConfig(env: Record<string, unknown>): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (typeof url !== 'string' || typeof key !== 'string' || !url || !key) return null
  return { url, key }
}
