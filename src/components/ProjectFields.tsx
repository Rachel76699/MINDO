import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { extractFile, ExtractError } from '../lib/extract'
import { draftReliance, fileError, matchDetached, MAX_SOURCES, MAX_TEXT_CHARS, sourceCount, totalChars, type Draft, type SourceFile } from '../lib/wizard'
import { Icon } from './ui'

const grades = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ז׳', 'ח׳', 'ט׳', 'י׳', 'י״א', 'י״ב'].map((g) => `כיתה ${g}`)

interface Props {
  draft: Draft
  setDraft: Dispatch<SetStateAction<Draft>>
  setError: (error: string | null) => void
}

const updater = ({ setDraft, setError }: Props) => (change: Partial<Draft>) => {
  setDraft((current) => ({ ...current, ...change }))
  setError(null)
}

export function DetailsFields(props: Props) {
  const { draft } = props
  const update = updater(props)
  return (
    <div className="card flex flex-col gap-6 rounded-xl p-8">
      <label className="text-sm font-medium">
        נושא השיעור
        <input maxLength={300} value={draft.topic} onChange={(e) => update({ topic: e.target.value })} className="field" />
      </label>
      <label className="text-sm font-medium">
        מטרות למידה
        <textarea rows={3} maxLength={3000} value={draft.objectives} onChange={(e) => update({ objectives: e.target.value })} className="field" />
      </label>
      <label className="text-sm font-medium">
        הערות נוספות (לא חובה)
        <textarea rows={2} maxLength={2000} placeholder="למשל: כיתה הטרוגנית, בלי עבודה בקבוצות" value={draft.notes} onChange={(e) => update({ notes: e.target.value })} className="field" />
        <span className="text-xs font-normal text-muted">ההערות נשלחות ל-AI. אין לכתוב בהן פרטים של תלמידים.</span>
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
  )
}

export function SourcesFields(props: Props) {
  const { draft, setDraft, setError } = props
  const update = updater(props)

  const setSource = (id: string, change: Partial<SourceFile>) =>
    setDraft((current) => ({
      ...current,
      files: current.files.map((source) => (source.id === id ? { ...source, ...change } : source)),
    }))

  async function read(id: string, file: File) {
    try {
      const { text, warning } = await extractFile(file)
      setSource(id, { status: 'ready', text, message: warning })
    } catch (failure) {
      const message = failure instanceof ExtractError ? failure.message : 'קריאת הקובץ נכשלה. נא לנסות שוב.'
      setSource(id, { status: 'failed', message })
    }
  }

  function addFiles(list: FileList) {
    const added: (SourceFile & { file: File })[] = []
    let problem: string | null = null
    let files = draft.files
    for (const file of list) {
      const match = matchDetached(files, file)
      if (match) {
        // הטקסט והתיקונים כבר קיימים, אלא אם היציאה הייתה באמצע הקריאה
        const status = match.text.trim() ? 'ready' : 'reading'
        files = files.map((source) => (source === match ? { ...match, file, status } : source))
        if (status === 'reading') read(match.id, file)
        continue
      }
      const count = sourceCount({ files: [...files, ...added], text: draft.text })
      const reason = fileError(file) ?? (count >= MAX_SOURCES ? `אפשר לצרף עד ${MAX_SOURCES} מקורות.` : null)
      if (reason) problem = reason
      else added.push({ id: crypto.randomUUID(), name: file.name, size: file.size, file, status: 'reading', text: '' })
    }
    update({ files: [...files, ...added] })
    setError(problem)
    added.forEach(({ id, file }) => read(id, file))
  }

  return (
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
              <span className="truncate">{source.name}</span>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              {source.status === 'reading' && <span role="status" className="text-sm text-muted">קוראים...</span>}
              {source.status === 'ready' && <span className="tag-source">נקרא</span>}
              {source.status === 'detached' && <span className="tag-missing">יש לבחור שוב</span>}
              <button type="button" aria-label={`הסרת ${source.name}`} className="cursor-pointer text-muted hover:text-missing" onClick={() => update({ files: draft.files.filter((other) => other.id !== source.id) })}>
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
                aria-label={`הטקסט שחולץ מתוך ${source.name}`}
                value={source.text}
                onChange={(e) => setSource(source.id, { text: e.target.value })}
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
  )
}

export function RelianceFields(props: Props) {
  const { draft } = props
  const update = updater(props)
  const reliance = draftReliance(draft)
  const hasSources = sourceCount(draft) > 0
  return (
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
      {!hasSources && <p className="text-sm text-muted">כדי להתבסס על חומר משלך, יש לצרף אותו בחומרי המקור.</p>}
    </div>
  )
}

export function Choice({ selected, onClick, icon, title, children }: { selected: boolean; onClick?: () => void; icon: string; title: string; children: ReactNode }) {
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
