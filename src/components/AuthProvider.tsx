import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

interface Auth {
  client: SupabaseClient
  session: Session | null
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ client, children }: { client: SupabaseClient; children: ReactNode }) {
  // undefined = עדיין בודקים אם יש חיבור קיים
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [client])

  if (session === undefined) return <p className="p-8 text-center">טוען...</p>

  return <AuthContext.Provider value={{ client, session }}>{children}</AuthContext.Provider>
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth מחוץ ל-AuthProvider')
  return auth
}
