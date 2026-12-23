import { useEffect, useState } from 'react'
import { Navigate, useOutletContext } from 'react-router'
import type { Access, PendingUser } from '../../shared/access'
import { useAuth } from '../components/AuthProvider'
import { callApi } from '../lib/api'

export function Admin() {
  const { client } = useAuth()
  const { admin } = useOutletContext<Access>()
  const [users, setUsers] = useState<PendingUser[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!admin) return
    callApi<{ users: PendingUser[] }>(client, '/api/admin/pending')
      .then((result) => setUsers(result.users))
      .catch((reason: Error) => setError(reason.message))
  }, [client, admin])

  if (!admin) return <Navigate to="/" replace />

  async function approve(userId: string) {
    setBusy(userId)
    setError(null)
    try {
      await callApi(client, '/api/admin/approve', { userId })
      setUsers((current) => current?.filter((user) => user.id !== userId) ?? null)
    } catch (reason) {
      setError((reason as Error).message)
    }
    setBusy(null)
  }

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold">אישור נרשמות</h1>
        <p className="mt-1 text-muted">כתובות המייל אינן מאומתות. יש לאשר רק את מי שמוכרת לך.</p>
      </header>
      {error && <p role="alert" className="rounded-md bg-missing-container p-3 text-on-missing-container">{error}</p>}
      {!users && !error && <p className="text-muted">טוען...</p>}
      {users?.length === 0 && <p className="card rounded-xl p-8 text-center text-muted">אין נרשמות שממתינות לאישור.</p>}
      <ul className="flex flex-col gap-4">
        {users?.map((user) => (
          <li key={user.id} className="card flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-lg">{user.name || 'ללא שם'}</h2>
              <p className="text-sm break-all"><bdi>{user.email}</bdi></p>
              <p className="text-xs text-muted">נרשמה ב-{new Date(user.createdAt).toLocaleDateString('he-IL', { dateStyle: 'long' })}</p>
            </div>
            <button type="button" disabled={busy !== null} onClick={() => approve(user.id)} className="btn-primary">אישור</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
