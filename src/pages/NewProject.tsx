import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { outputNames, relianceNames, type OutputType } from '../../shared/schema'
import { useAuth } from '../components/AuthProvider'
import { Choice, DetailsFields, RelianceFields, SourcesFields } from '../components/ProjectFields'
import { Icon } from '../components/ui'
import { MAX_PROJECTS, projectError, saveProject } from '../lib/projects'
import { draftReliance, emptyDraft, sourceCount, stepError, toggleType, type Draft } from '../lib/wizard'
import { clearWizard, loadWizard, storeWizard } from '../lib/wizardStore'

const stepNames = ['סוג פעילות', 'פרטי השיעור', 'חומרי מקור', 'מידת הסתמכות', 'בחירת תוצרים']
const outputChoices: [OutputType, string, string][] = [
  ['lesson_plan', 'menu_book', 'תוכנית הוראה מחולקת לזמנים.'],
  ['worksheet', 'description', 'עובדות ומושגים, השלמת משפטים ממחסן מילים, שאלות פתוחות וסיכום, עם תשובות למורה.'],
  ['board', 'co_present', 'מה לכתוב על הלוח: מושגים, נקודות מרכזיות, משימה וסיכום.'],
]

export function NewProject() {
  const { client, session } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const userId = session!.user.id
  const [stored] = useState(() => loadWizard(userId))
  const [restored, setRestored] = useState(stored !== null)
  const [step, setStep] = useState(stored?.step ?? 1)
  const [draft, setDraft] = useState(stored?.draft ?? emptyDraft)
  const [storeFailed, setStoreFailed] = useState(false)
  const finished = useRef(false)
  const [error, setError] = useState<string | null>(null)

  const [full, setFull] = useState(false)

  // מודיעים על המגבלה בתחילת האשף, לא אחרי מילוי הפרטים
  useEffect(() => {
    client
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .then(({ count }) => setFull((count ?? 0) >= MAX_PROJECTS))
  }, [client])

  // שמירה אוטומטית בדפדפן, חצי שנייה אחרי השינוי האחרון
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!finished.current) setStoreFailed(!storeWizard(userId, { step, draft }))
    }, 500)
    return () => clearTimeout(timer)
  }, [userId, step, draft])

  function restart() {
    if (!confirm('להתחיל מחדש? כל מה שמילאת באשף יימחק.')) return
    clearWizard(userId)
    setDraft(emptyDraft)
    setStep(1)
    setRestored(false)
    setError(null)
  }

  const reliance = draftReliance(draft)

  const update = (change: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...change }))
    setError(null)
  }

  function next() {
    const problem = stepError(step, draft)
    if (problem) return setError(problem)
    setError(null)
    setStep(step + 1)
  }

  async function save(generate: boolean) {
    // אחרי שחזור טיוטה הבעיה עשויה להיות בשלב קודם
    const problem = stepError(2, draft) ?? stepError(3, draft) ?? stepError(5, draft)
    if (problem) return setError(problem)
    setSaving(true)
    setError(null)
    try {
      const id = await saveProject(client, userId, draft)
      finished.current = true
      clearWizard(userId)
      navigate(`/projects/${id}`, generate ? { state: { types: draft.types } } : undefined)
    } catch (failure) {
      setError(projectError(failure, 'השמירה נכשלה. נא לנסות שוב.'))
      setSaving(false)
    }
  }

  const fields = { draft, setDraft, setError }
  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-2xl font-bold">יצירת פרויקט חדש</h1>
        <p className="text-sm text-muted">שלב {step} מתוך 5: {stepNames[step - 1]}</p>
        <div className="mt-3 flex gap-1.5">
          {stepNames.map((name, index) => (
            <div key={name} className={`h-1.5 flex-1 rounded-full ${index + 1 < step ? 'bg-primary' : index + 1 === step ? 'bg-accent' : 'bg-surface-mid'}`} />
          ))}
        </div>
      </header>

      {restored && (
        <p role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-accent-container p-3 text-sm text-on-accent-container">
          המשכנו מהמקום שבו עצרת.{draft.files.some((source) => source.status === 'detached') && ' את הקבצים שצירפת יש לבחור שוב בשלב 3.'}
          <button type="button" className="cursor-pointer underline" onClick={restart}>התחלה מחדש</button>
        </p>
      )}
      {storeFailed && <p role="status" className="text-sm text-missing">הטיוטה לא נשמרת בדפדפן. אין לסגור את הדף לפני השמירה.</p>}

      {full && (
        <p role="alert" className="rounded-md bg-missing-container p-3 text-on-missing-container">
          הגעת ל-{MAX_PROJECTS} פרויקטים שמורים, ולכן אי אפשר לשמור פרויקט נוסף. <Link to="/projects" className="underline">למחיקת פרויקט קיים</Link>
        </p>
      )}

      {step === 1 && (
        <div className="grid gap-6 md:grid-cols-3">
          <Choice selected icon="menu_book" title="שיעור">מערך שיעור מובנה לכיתה, דף עבודה ומראה לוח.</Choice>
          {[['co_present', 'הרצאה'], ['library_books', 'קורס']].map(([icon, title]) => (
            <div key={title} className="card rounded-xl bg-surface-low opacity-60">
              <Icon name={icon} className="text-3xl" />
              <h2 className="mt-3 text-xl">{title}</h2>
              <p className="text-sm text-muted">בקרוב</p>
            </div>
          ))}
        </div>
      )}

      {step === 2 && <DetailsFields {...fields} />}
      {step === 3 && <SourcesFields {...fields} />}
      {step === 4 && <RelianceFields {...fields} />}

      {step === 5 && (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            {outputChoices.map(([type, icon, text]) => (
              <Choice key={type} selected={draft.types.includes(type)} onClick={() => update({ types: toggleType(draft.types, type) })} icon={icon} title={outputNames[type]}>
                {text}
              </Choice>
            ))}
          </div>
          <aside className="card rounded-xl">
            <h2 className="border-b border-outline pb-3 text-xl">סיכום בחירות</h2>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              {[
                ['נושא', draft.topic],
                ['כיתה ומשך', `${draft.grade} • ${draft.duration} דקות`],
                ['מקורות', String(sourceCount(draft))],
                ['הסתמכות', relianceNames[reliance]],
              ].map(([term, value]) => (
                <div key={term} className="flex justify-between gap-3">
                  <dt className="text-muted">{term}:</dt>
                  <dd className="font-medium text-primary">{value}</dd>
                </div>
              ))}
            </dl>
            <button type="button" className="btn-secondary mt-5 w-full" disabled={saving} onClick={() => save(false)}>
              {saving ? 'שומר...' : 'שמירת הפרויקט'}
            </button>
            <button type="button" className="btn-primary mt-3 w-full" disabled={saving} onClick={() => save(true)}>
              <Icon name="auto_awesome" /> הפיקי תוצרים
            </button>
            <p className="mt-2 text-xs text-muted">אפשר להפיק פעם אחת בשבוע.</p>
          </aside>
        </div>
      )}

      {error && <p role="alert" className="rounded-md bg-missing-container p-3 text-on-missing-container">{error}</p>}

      <footer className="flex justify-between border-t border-outline pt-6">
        <button type="button" className="btn-secondary" disabled={step === 1} onClick={() => { setStep(step - 1); setError(null) }}>הקודם</button>
        {step < 5 && <button type="button" className="btn-primary" onClick={next}>המשך</button>}
      </footer>
    </div>
  )
}
