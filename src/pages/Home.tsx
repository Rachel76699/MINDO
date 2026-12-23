import { Link } from 'react-router'
import { useAuth } from '../components/AuthProvider'
import { Icon } from '../components/ui'

export function Home() {
  const { session } = useAuth()
  const name = String(session?.user.user_metadata.full_name ?? '')

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold">{name ? `שלום, ${name}` : 'שלום'}</h1>
      <section className="card rounded-xl border-accent/40 p-8">
        <h2 className="text-2xl">יצירת פרויקט חדש</h2>
        <p className="mt-2 text-muted">העלי קובץ PDF, Word או טקסט מהשיעור, או התחילי בלי חומר, וקבלי מערך שיעור ודף עבודה עם סימון של כל מקור.</p>
        <Link to="/new" className="btn-primary mt-6">
          <Icon name="add_circle" /> התחילי פרויקט חדש
        </Link>
      </section>
      <section className="flex gap-4 rounded-xl border border-outline bg-surface-low p-6">
        <Icon name="lightbulb" className="text-2xl text-secondary" />
        <div>
          <h3 className="text-lg">איך לבחור את מידת ההסתמכות?</h3>
          <p className="mt-1 text-muted">
            במצב ״רק מהחומר שסיפקתי״ לא מתווסף מידע, ופערים מסומנים <span className="tag-missing">חסר מידע</span>. במצב ״בסיס + הרחבות״ תוספות מסומנות <span className="tag-expansion">הרחבה</span>. בלי חומר מקור, התוצרים מתבססים רק על הידע של ה-AI, ויש לבדוק את העובדות.
          </p>
        </div>
      </section>
    </div>
  )
}
