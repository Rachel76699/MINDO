import { useState, type FormEvent } from 'react'
import { useAuth } from '../components/AuthProvider'
import { Icon } from '../components/ui'
import { authErrorMessage } from '../lib/authError'

export function Settings() {
  const { client, session } = useAuth()
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const password = String(data.get('password'))
    setBusy(true)
    setStatus(null)
    const { error } = await client.auth.updateUser({
      data: { full_name: String(data.get('name')).trim() },
      ...(password && { password }),
    })
    setBusy(false)
    if (error) return setStatus({ ok: false, text: authErrorMessage(error.code) })
    form.querySelector<HTMLInputElement>('[name=password]')!.value = ''
    setStatus({ ok: true, text: 'השינויים נשמרו.' })
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold">הגדרות ופרופיל</h1>
      <form onSubmit={save} className="card flex flex-col gap-5 rounded-xl p-8">
        <label className="text-sm font-medium">
          שם מלא
          <input name="name" required defaultValue={String(session?.user.user_metadata.full_name ?? '')} className="field" />
        </label>
        <label className="text-sm font-medium">
          כתובת אימייל
          <input readOnly value={session?.user.email ?? ''} dir="ltr" className="field" />
        </label>
        <label className="text-sm font-medium">
          סיסמה חדשה (לא חובה)
          <input name="password" type="password" minLength={8} autoComplete="new-password" dir="ltr" placeholder="לפחות 8 תווים" className="field" />
        </label>
        {status && (
          <p role="status" className={status.ok ? 'text-source' : 'text-missing'}>{status.text}</p>
        )}
        <button type="submit" disabled={busy} className="btn-primary self-end">שמירת שינויים</button>
      </form>
      <section className="flex gap-3 rounded-lg border border-primary/15 bg-primary-container p-5">
        <Icon name="shield" className="text-2xl text-primary" />
        <div>
          <h2 className="text-lg">פרטיות התכנים</h2>
          <p className="mt-1 text-sm text-muted">
            בהפקת תוצרים החומר נשלח לשירות הבינה המלאכותית של Google, שעשויה להשתמש בו לשיפור שירותיה, ובודקים אנושיים עשויים לקרוא אותו. אין להעלות שמות או פרטים של תלמידים.
          </p>
        </div>
      </section>
    </div>
  )
}
