import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useAuth } from '../components/AuthProvider'
import { Brand, Icon } from '../components/ui'
import { authErrorMessage } from '../lib/authError'

// קישור אישור שפג או כבר נוצל חוזר מ-Supabase עם שגיאה בכתובת
const linkError = new URLSearchParams(window.location.hash.slice(1)).get('error_code')

export function Login() {
  const { client, session } = useAuth()
  const [params, setParams] = useSearchParams()
  const isSignUp = params.get('mode') === 'signup'
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState<string | null>(linkError && authErrorMessage(linkError))
  // כתובת שממתינה לאישור במייל
  const [pending, setPending] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  if (session) return <Navigate to="/" replace />

  const emailRedirectTo = `${window.location.origin}/login`

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email'))
    const password = String(form.get('password'))
    setBusy(true)
    setMessage(null)
    setPending(null)
    setSent(false)
    const { data, error } = isSignUp
      ? await client.auth.signUp({ email, password, options: { emailRedirectTo, data: { full_name: String(form.get('name')).trim() } } })
      : await client.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) {
      setMessage(authErrorMessage(error.code))
      if (error.code === 'email_not_confirmed') setPending(email)
    } else if (!data.session) {
      // כשאישור מייל מופעל, Supabase לא מחזיר שגיאה על כתובת רשומה אלא משתמש בלי זהויות
      if (data.user?.identities?.length === 0) setMessage(authErrorMessage('user_already_exists'))
      else {
        setPending(email)
        setSent(true)
      }
    }
  }

  async function resend(email: string) {
    setBusy(true)
    setMessage(null)
    setSent(false)
    const { error } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo } })
    setBusy(false)
    if (error) setMessage(authErrorMessage(error.code))
    else setSent(true)
  }

  function switchMode(signUp: boolean) {
    setParams(signUp ? { mode: 'signup' } : {}, { replace: true })
    setMessage(null)
    setPending(null)
    setSent(false)
  }

  const tabClass = (active: boolean) =>
    `cursor-pointer rounded-sm py-2.5 font-medium ${active ? 'bg-surface text-primary shadow-sm' : 'text-muted'}`

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <main className="flex flex-col gap-10 p-6 md:p-12 lg:col-span-7">
        <Link to="/welcome">
          <Brand />
        </Link>
        <div className="card mx-auto my-auto w-full max-w-md rounded-xl p-8">
          <div className="mb-8 grid grid-cols-2 rounded-md border border-outline bg-surface-low p-1">
            <button type="button" aria-pressed={!isSignUp} className={tabClass(!isSignUp)} onClick={() => switchMode(false)}>התחברות</button>
            <button type="button" aria-pressed={isSignUp} className={tabClass(isSignUp)} onClick={() => switchMode(true)}>הרשמה</button>
          </div>
          <h1 className="text-2xl font-bold">{isSignUp ? 'יצירת חשבון במיינדו' : 'ברוכה השבה למיינדו'}</h1>
          <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
            {isSignUp && (
              <label className="text-sm font-medium">
                שם מלא
                <input name="name" required autoComplete="name" className="field" />
              </label>
            )}
            <label className="text-sm font-medium">
              כתובת אימייל
              <input name="email" type="email" required autoComplete="email" dir="ltr" className="field" />
            </label>
            <label className="text-sm font-medium">
              סיסמה
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={isSignUp ? 8 : undefined}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                dir="ltr"
                className="field"
              />
              {isSignUp && <span className="text-xs font-normal text-muted">לפחות 8 תווים</span>}
            </label>
            <button type="button" className="cursor-pointer self-start text-xs text-muted underline" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}
            </button>
            {message && (
              <p role="alert" className="flex items-center gap-2 rounded-md bg-missing-container p-3 text-sm text-on-missing-container">
                <Icon name="error" /> {message}
              </p>
            )}
            {sent && (
              <p role="status" className="rounded-md border border-outline bg-surface-low p-3 text-sm">
                שלחנו קישור אישור אל <bdi>{pending}</bdi>. יש ללחוץ עליו כדי להשלים את ההרשמה. לא הגיע? כדאי לבדוק גם בדואר הזבל.
              </p>
            )}
            {pending && (
              <button type="button" disabled={busy} className="cursor-pointer self-start text-sm text-primary underline" onClick={() => resend(pending)}>
                שליחת מייל האישור שוב
              </button>
            )}
            <button type="submit" disabled={busy} className="btn-primary">המשך</button>
          </form>
        </div>
        <p className="text-center text-xs text-muted">השימוש מגיל 18 ומעלה.</p>
      </main>
      <aside className="hidden flex-col justify-center bg-gradient-to-br from-primary via-primary-hover to-secondary p-12 lg:col-span-5 lg:flex">
        <p className="font-headline text-3xl leading-relaxed text-balance text-white">״כשהטכנולוגיה מכבדת את חומר המקור של המורה, נותר יותר זמן להוראה עצמה.״</p>
        <p className="mt-6 border-t border-white/15 pt-4 text-sidebar-muted">שקיפות בין מקור, הרחבה ופער מידע</p>
      </aside>
    </div>
  )
}
