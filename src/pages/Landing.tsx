import { Link, Navigate } from 'react-router'
import { useAuth } from '../components/AuthProvider'
import { Brand, Icon } from '../components/ui'

const values = [
  { icon: 'fact_check', title: 'מבוסס על החומר שלך', text: 'העלי קובצי PDF, Word או טקסט, ובחרי אם להיצמד למקור בלבד או לשלב הרחבות.' },
  { icon: 'visibility', title: 'שקיפות למקור של כל חלק', text: 'כל קטע מסומן בתגית ברורה: מהמקור, הרחבה או חסר מידע.' },
  { icon: 'content_copy', title: 'נשמר לשימוש חוזר', text: 'פתחי, ערכי ושכפלי פרויקטים, וייצאי ל-PDF להדפסה בכיתה.' },
]

const steps = [
  ['הגדרת מטרות וכיתה', 'נושא, מטרות למידה, שכבת גיל ומשך השיעור.'],
  ['העלאת חומר מקור', 'PDF, מסמך Word או טקסט מודבק.'],
  ['בחירת מידת הסתמכות', 'מקור בלבד, או בסיס עם הרחבות מסומנות.'],
  ['עריכה, אישור וייצוא', 'עורכים, מאשרים ומורידים PDF.'],
]

export function Landing() {
  const { session } = useAuth()
  if (session) return <Navigate to="/" replace />

  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Brand />
        <Link to="/login" className="btn-secondary">התחברות</Link>
      </header>

      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <h1 className="text-3xl font-bold text-balance md:text-5xl">מערכי שיעור ודפי עבודה מהחומר שלך, תוך דקות</h1>
        <p className="mt-5 text-muted">העלי חומר מקור, הגדירי את הפעילות, וקבלי תוצרים שמבוססים על מה שסיפקת.</p>
        <Link to="/login?mode=signup" className="btn-primary mt-8">התחלי בחינם</Link>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-6 md:grid-cols-3">
        {values.map((value) => (
          <article key={value.title} className="card">
            <Icon name={value.icon} className="text-3xl text-secondary" />
            <h2 className="mt-3 text-xl">{value.title}</h2>
            <p className="mt-2 text-muted">{value.text}</p>
          </article>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="mb-8 text-3xl font-bold">איך זה עובד?</h2>
        <ol className="grid gap-6 md:grid-cols-4">
          {steps.map(([title, text], index) => (
            <li key={title} className="card">
              <span className="text-sm font-semibold text-accent">שלב {index + 1}</span>
              <h3 className="mt-2 text-lg">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
