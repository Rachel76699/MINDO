import { describe, expect, it } from 'vitest'
import { authErrorMessage } from '../src/lib/authError'
import { readSupabaseConfig } from '../src/lib/config'

describe('readSupabaseConfig', () => {
  it('מחזיר null כשחסר ערך', () => {
    expect(readSupabaseConfig({})).toBeNull()
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull()
  })

  it('מחזיר את ההגדרות כששתיהן קיימות', () => {
    expect(
      readSupabaseConfig({ VITE_SUPABASE_URL: 'u', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' }),
    ).toEqual({ url: 'u', key: 'k' })
  })
})

describe('authErrorMessage', () => {
  it('מתרגם קוד מוכר', () => {
    expect(authErrorMessage('invalid_credentials')).toBe('כתובת המייל או הסיסמה שגויות.')
  })

  it('מחזיר הודעה כללית לקוד לא מוכר', () => {
    expect(authErrorMessage(undefined)).toBe('הפעולה נכשלה. נא לנסות שוב.')
    expect(authErrorMessage('x')).toBe('הפעולה נכשלה. נא לנסות שוב.')
  })
})
