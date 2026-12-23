import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import type { Access } from '../../shared/access'
import { callApi } from '../lib/api'
import { useAuth } from './AuthProvider'
import { Brand, Icon } from './ui'

const baseLinks = [
  { to: '/', icon: 'home', label: 'דף הבית' },
  { to: '/projects', icon: 'folder_open', label: 'הפרויקטים שלי' },
  { to: '/settings', icon: 'settings', label: 'הגדרות' },
]

export function Layout() {
  const { client, session } = useAuth()
  const { pathname } = useLocation()
  const userId = session?.user.id
  const [access, setAccess] = useState<Access | 'error' | null>(null)

  const loadAccess = useCallback(() => {
    setAccess(null)
    if (userId) callApi<Access>(client, '/api/access').then(setAccess, () => setAccess('error'))
  }, [client, userId])
  useEffect(loadAccess, [loadAccess])

  if (!session) return <Navigate to={pathname === '/' ? '/welcome' : '/login'} replace />

  const email = session.user.email ?? ''
  const name = String(session.user.user_metadata.full_name ?? '') || email
  const signOut = () => client.auth.signOut({ scope: 'local' })

  if (!access) return <p className="p-8 text-center">טוען...</p>
  if (access === 'error' || !access.approved) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div role="status" className="card flex max-w-md flex-col items-center gap-5 rounded-xl p-8 text-center">
          <Brand />
          <h1 className="text-2xl font-bold">{access === 'error' ? 'לא ניתן לטעון את האתר' : 'החשבון ממתין לאישור'}</h1>
          <p className="text-muted">
            {access === 'error'
              ? 'נא לבדוק את החיבור ולנסות שוב.'
              : 'ההרשמה נקלטה. אפשר יהיה להיכנס לאחר אישור של מנהלת האתר. לא נשלח מייל, לכן כדאי לחזור ולבדוק.'}
          </p>
          <button type="button" onClick={loadAccess} className="btn-primary">בדיקה חוזרת</button>
          <button type="button" onClick={signOut} className="cursor-pointer text-sm text-muted underline">התנתקות</button>
        </div>
      </main>
    )
  }
  const links = access.admin ? [...baseLinks, { to: '/admin', icon: 'how_to_reg', label: 'אישור נרשמות' }] : baseLinks

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-primary p-6 text-white md:sticky md:top-0 md:flex md:h-screen print:hidden">
        <div className="flex flex-col gap-8">
          <Link to="/">
            <Brand onDark />
          </Link>
          <Link to="/new" className="btn bg-accent text-on-accent hover:bg-white hover:text-primary">
            <Icon name="add" /> פרויקט חדש
          </Link>
          <nav className="flex flex-col gap-1.5" aria-label="תפריט ראשי">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3.5 py-2.5 ${isActive ? 'border-r-2 border-accent bg-primary-hover text-white' : 'text-sidebar-muted hover:bg-primary-hover hover:text-white'}`
                }
              >
                <Icon name={link.icon} /> {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="border-t border-white/15 pt-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-primary-hover font-medium">
              {name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 truncate text-sm">{name}</span>
          </div>
          <button type="button" onClick={signOut} className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-sidebar-muted hover:text-white">
            <Icon name="logout" /> התנתקות
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-5xl flex-1 p-5 pb-24 md:p-10 print:max-w-none print:p-0">
        <Outlet context={access} />
      </main>

      <nav className="fixed inset-x-0 bottom-0 flex justify-around border-t border-outline bg-surface py-2 text-xs md:hidden print:hidden" aria-label="ניווט תחתון">
        {[...links, { to: '/new', icon: 'add_circle', label: 'פרויקט חדש' }].map((link) => (
          <NavLink key={link.to} to={link.to} end className={({ isActive }) => `flex flex-col items-center ${isActive ? 'text-primary' : 'text-muted'}`}>
            <Icon name={link.icon} className="text-2xl" />
            {link.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
