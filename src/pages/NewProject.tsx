import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { outputNames, relianceNames, type OutputType } from '../../shared/schema'
import { useAuth } from '../components/AuthProvider'
import { Icon } from '../components/ui'
import { extractFile, ExtractError } from '../lib/extract'
import { MAX_PROJECTS, projectError, saveProject } from '../lib/projects'
import { draftReliance, emptyDraft, fileError, MAX_SOURCES, MAX_TEXT_CHARS, sourceCount, stepError, toggleType, totalChars, type Draft, type SourceFile } from '../lib/wizard'

const stepNames = ['סוג פעילות', 'פרטי השיעור', 'חומרי מקור', 'מידת הסתמכות', 'בחירת תוצרים']
const outputChoices: [OutputType, string, string][] = [
  ['lesson_plan', 'menu_book', 'תוכנית הוראה מחולקת לזמנים.'],
  ['worksheet', 'description', 'עובדות ומושגים, השלמת משפטים ממחסן מילים, שאלות פתוחות וסיכום, עם תשובות למורה.'],
  ['board', 'co_present', 'מה לכתוב על הלוח: מושגים, נקודות מרכזיות, משימה וסיכום.'],
]
const grades = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ז׳', 'ח׳', 'ט׳', 'י׳', 'י״א', 'י״ב'].map((g) => `כיתה ${g}`)

export function NewProject() {
  const { client, session } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [step, setStep] = useState(1)
  const [draft, setDraft] = useState(emptyDraft)
  const [error, setError] = useState<string | null>(null)

  const [full, setFull] = useState(false)

  // מודיעים על המגבלה בתחילת האשף, לא אחרי מילוי הפרטים
  useEffect(() => {
    client
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .then(({ count }) => setFull((count ?? 0) >= MAX_PROJECTS))
  }, [client])

  const reliance = draftReliance(draft)
  const hasSources = sourceCount(draft) > 0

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
    const problem = stepError(2, draft) ?? stepError(3, draft) ?? stepError(5, draft)
    if (problem) return setError(problem)
    setSaving(true)
    setError(null)
    try {
      const id = await saveProject(client, session!.user.id, draft)
      navigate(`/projects/${id}`, generate ? { state: { types: draft.types } } : undefined)
    } catch (failure) {
      setError(projectError(failure, 'השמירה נכשלה. נא לנסות שוב.'))
      setSaving(false)
    }
  }

  const setSource = (id: string, change: Partial<SourceFile>) =>
    setDraft((current) => ({
      ...current,
      files: current.files.map((source) => (source.id === id ? { ...source, ...change } : source)),
    }))

  async function read({ id, file }: SourceFile) {
    try {
      const { text, warning } = await extractFile(file)
      setSource(id, { status: 'ready', text, message: warning })
    } catch (failure) {
      const message = failure instanceof ExtractError ? failure.message : 'קריאת הקובץ נכשלה. נא לנסות שוב.'
      setSource(id, { status: 'failed', message })
    }
  }

  function addFiles(list: FileList) {
    const added: SourceFile[] = []
    let problem: string | null = null
    for (const file of list) {
      const count = sourceCount({ files: [...draft.files, ...added], text: draft.text })
      const reason = fileError(file) ?? (count >= MAX_SOURCES ? `אפשר לצרף עד ${MAX_SOURCES} מקורות.` : null)
      if (reason) problem = reason
      else added.push({ id: crypto.randomUUID(), file, status: 'reading', text: '' })
    }
    update({ files: [...draft.files, ...added] })
    setError(problem)
    added.forEach(read)
  }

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

      {step === 2 && (
        <div className="card flex flex-col gap-6 rounded-xl p-8">
          <label className="text-sm font-medium">
            נושא השיעור
            <input value={draft.topic} onChange={(e) => update({ topic: e.target.value })} className="field" />
          </label>
          <label className="text-sm font-medium">
            מטרות למידה
            <textarea rows={3} value={draft.objectives} onChange={(e) => update({ objectives: e.target.value })} className="field" />
          </label>
          <div className="grid gap-6 md:grid-cols-2">
            <label className="text-sm font-medium">
              שכבת גיל
              <select value={draft.grade} onChange={(e) => update({ grade: e.target.value })} className="field">
                <option value="">בחירה</option>
                {grades.map((grade) => <option key={grade}>{grade}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">
              משך השיעור
              <select value={draft.duration} onChange={(e) => update({ duration: Number(e.target.value) })} className="field">
                <option value={30}>30 דקות</option>
                <option value={45}>45 דקות</option>
                <option value={90}>90 דקות (שיעור כפול)</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="card flex flex-col gap-5 rounded-xl p-8">
          <p>העלאת חומר אינה חובה. בלי חומר, התוצרים יתבססו רק על הידע של ה-AI.</p>
          <p className="rounded-md bg-accent-container p-3 text-sm text-on-accent-container">
            אין להעלות שמות או פרטים של תלמידים. החומר יישלח לשירות AI של Google, שעשויה להשתמש בו.
          </p>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-outline-strong bg-background p-10 text-center focus-within:border-primary">
            <Icon name="upload_file" className="text-4xl text-accent" />
            <span className="font-medium text-primary">בחרי קובצי PDF או Word</span>
            <span className="text-sm text-muted">עד {MAX_SOURCES} מקורות, עד 25MB לקובץ</span>
            <input
              type="file"
              multiple
              accept=".pdf,.docx"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
          {draft.files.map((source) => (
            <div key={source.id} className={`rounded-lg border p-4 ${source.status === 'failed' ? 'border-missing/30 bg-missing-container' : 'border-outline'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-3">
                  <Icon name={source.status === 'failed' ? 'error' : 'description'} className={source.status === 'failed' ? 'text-missing' : 'text-source'} />
                  <span className="truncate">{source.file.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  {source.status === 'reading' && <span role="status" className="text-sm text-muted">קוראים...</span>}
                  {source.status === 'ready' && <span className="tag-source">נקרא</span>}
                  <button type="button" aria-label={`הסרת ${source.file.name}`} className="cursor-pointer text-muted hover:text-missing" onClick={() => update({ files: draft.files.filter((other) => other.id !== source.id) })}>
                    <Icon name="delete" />
                  </button>
                </span>
              </div>
              {source.message && (
                <p role="alert" className={`mt-2 text-sm ${source.status === 'failed' ? 'text-on-missing-container' : 'text-on-accent-container'}`}>
                  {source.message}
                </p>
              )}
              {source.status === 'ready' && (
                <details className="mt-3 border-t border-outline pt-2">
                  <summary className="cursor-pointer text-sm text-secondary">בדיקה ותיקון של הטקסט שחולץ</summary>
                  <textarea
                    rows={10}
                    aria-label={`הטקסט שחולץ מתוך ${source.file.name}`}
                    value={source.text}
                    onChange={(e) => update({ files: draft.files.map((other) => (other.id === source.id ? { ...other, text: e.target.value } : other)) })}
                    className="field text-sm"
                  />
                </details>
              )}
            </div>
          ))}
          <label className="text-sm font-medium">
            או הדביקי טקסט
            <textarea rows={6} value={draft.text} onChange={(e) => update({ text: e.target.value })} className="field" />
          </label>
          <p className={`text-sm ${totalChars(draft) > MAX_TEXT_CHARS ? 'text-missing' : 'text-muted'}`}>
            {totalChars(draft).toLocaleString('he-IL')} מתוך {MAX_TEXT_CHARS.toLocaleString('he-IL')} תווים
          </p>
        </div>
      )}

      {step === 4 && (
        <div className="grid gap-6 md:grid-cols-2">
          {hasSources && (
            <>
              <Choice selected={reliance === 'source_only'} onClick={() => update({ reliance: 'source_only' })} icon="verified" title="רק מהחומר שסיפקתי">
                בלי השלמות. אם חסר מידע, זה יסומן בבירור.
              </Choice>
              <Choice selected={reliance === 'expanded'} onClick={() => update({ reliance: 'expanded' })} icon="auto_awesome" title="בסיס + הרחבות">
                החומר שלך הוא הבסיס, וכל השלמה מסומנת בתגית ״הרחבה״.
              </Choice>
            </>
          )}
          <Choice selected={reliance === 'ai_only'} onClick={() => update({ reliance: 'ai_only' })} icon="neurology" title="רק ידע של ה-AI">
            {hasSources ? 'החומר שצירפת לא ישמש בהפקה. ' : ''}כל התוכן מסומן ״הרחבה״, ויש לבדוק את העובדות. לנושא תורני יש לצרף חומר ולבחור אפשרות אחרת.
          </Choice>
          {!hasSources && <p className="text-sm text-muted">כדי להתבסס על חומר משלך, חזרי לשלב הקודם וצרפי אותו.</p>}
        </div>
      )}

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

function Choice({ selected, onClick, icon, title, children }: { selected: boolean; onClick?: () => void; icon: string; title: string; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={`card cursor-pointer rounded-xl text-right ${selected ? 'border-2 border-accent' : ''}`}>
      <span className="flex items-center justify-between">
        <Icon name={icon} className="text-3xl text-secondary" />
        {selected && <Icon name="check_circle" className="text-2xl text-accent" />}
      </span>
      <span className="mt-3 block font-headline text-xl text-primary">{title}</span>
      <span className="mt-1 block text-sm text-muted">{children}</span>
    </button>
  )
}
