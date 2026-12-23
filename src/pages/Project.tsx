import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { defaultOutputs, outputNames, outputTypes, relianceNames, type Reliance, type GeneratedOutput, type OutputContent, type OutputType } from '../../shared/schema'
import { useAuth } from '../components/AuthProvider'
import { DuplicateButton } from '../components/DuplicateButton'
import { OutputView } from '../components/OutputView'
import { Icon } from '../components/ui'
import { toggleType } from '../lib/wizard'
import { loadDraft, requestOutputs, storeDraft } from '../lib/generate'
import { approveOutput, loadSaved, mergeOutputs, type OutputItem } from '../lib/outputs'

interface ProjectInfo {
  topic: string
  grade: string
  duration_minutes: number
  reliance_mode: Reliance
}

// מפתח לפי פרויקט: מעבר לעותק מתחיל ממצב נקי
export function Project() {
  const { id = '' } = useParams()
  return <ProjectPage key={id} id={id} />
}

function ProjectPage({ id }: { id: string }) {
  const { client, session } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const userId = session!.user.id
  const [project, setProject] = useState<ProjectInfo | null | undefined>(undefined)
  const [outputs, setOutputs] = useState<OutputItem[] | null>(null)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [printAnswers, setPrintAnswers] = useState(false)
  const [types, setTypes] = useState<OutputType[]>(defaultOutputs)
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    client
      .from('projects')
      .select('topic, grade, duration_minutes, reliance_mode')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => setProject(data))
  }, [client, id])

  useEffect(() => {
    loadSaved(client, id)
      .then((saved) => setOutputs((current) => current ?? mergeOutputs(saved, loadDraft(userId, id) ?? [])))
      .catch(() => setError('טעינת התוצרים נכשלה. נא לרענן את הדף.'))
  }, [client, id, userId])

  /** שומר את המצב, ואת מה שטרם אושר גם בדפדפן */
  const update = useCallback(
    (items: OutputItem[]) => {
      setOutputs(items)
      storeDraft(userId, id, items.filter((item) => item.version === null).map(({ type, content }) => ({ type, content })))
    },
    [userId, id],
  )

  const run = useCallback(
    async (selected: OutputType[]) => {
      setBusy(true)
      setError(null)
      try {
        const result: GeneratedOutput[] = await requestOutputs(client, id, selected)
        update(result.map((output) => ({ ...output, version: null })))
        setActive(0)
      } catch (failure) {
        setError((failure as Error).message)
      }
      setBusy(false)
    },
    [client, id, update],
  )

  // הגעה מהאשף עם בחירת תוצרים: מתחילים מיד, פעם אחת
  useEffect(() => {
    const requested = (location.state as { types?: OutputType[] } | null)?.types
    if (!requested || started.current) return
    started.current = true
    navigate(location.pathname, { replace: true, state: null })
    run(requested)
  }, [location, navigate, run])

  if (project === undefined) return <p className="text-muted">טוען...</p>
  if (!project) return <p>הפרויקט לא נמצא.</p>

  const current = outputs?.[active]

  const change = (content: OutputContent) =>
    update(outputs!.map((item, index) => (index === active ? { ...item, content, version: null } : item)))

  const approve = async () => {
    setSaving(true)
    setError(null)
    try {
      const version = await approveOutput(client, id, current!.type, current!.content)
      setEditing(false)
      update(outputs!.map((item, index) => (index === active ? { ...item, version } : item)))
    } catch {
      setError('השמירה נכשלה. נא לנסות שוב. השינויים נשארו בדפדפן.')
    }
    setSaving(false)
  }

  // הדפדפן מציע את כותרת הדף כשם הקובץ
  const print = () => {
    const title = document.title
    document.title = `${outputNames[current!.type]} - ${current!.content.title}`
    window.print()
    document.title = title
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div>
        <h1 className="text-3xl font-bold">{project.topic}</h1>
        <p className="mt-1 text-muted">
          {project.grade} • {project.duration_minutes} דקות • {relianceNames[project.reliance_mode]}
        </p>
        </div>
        {!busy && <DuplicateButton projectId={id} />}
      </header>

      {error && <p role="alert" className="print:hidden rounded-md bg-missing-container p-3 text-on-missing-container">{error}</p>}

      {busy && (
        <div role="status" className="card flex flex-col items-center gap-3 rounded-xl p-10 text-center">
          <Icon name="progress_activity" className="animate-spin text-4xl text-secondary" />
          <h2 className="text-2xl">מכינים את התוצרים שלך</h2>
          <p className="text-muted">זה עשוי להימשך דקה או שתיים. אין לסגור את הדף.</p>
        </div>
      )}

      {!busy && outputs?.length === 0 && (
        <div className="card flex flex-col items-start gap-4 rounded-xl">
          <h2 className="text-xl">הפקת תוצרים</h2>
          {outputTypes.map((type) => (
            <label key={type} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={types.includes(type)}
                onChange={() => setTypes(toggleType(types, type))}
              />
              {outputNames[type]}
            </label>
          ))}
          <button type="button" className="btn-primary" disabled={!types.length} onClick={() => run(types)}>
            <Icon name="auto_awesome" /> הפיקי תוצרים
          </button>
        </div>
      )}

      {!busy && current && (
        <>
          <div className="flex gap-2 print:hidden">
            {outputs!.map((output, index) => (
              <button
                key={output.type}
                type="button"
                aria-pressed={index === active}
                className={`cursor-pointer rounded-md px-4 py-2 font-medium ${index === active ? 'bg-primary-container text-primary' : 'text-muted'}`}
                onClick={() => setActive(index)}
              >
                {outputNames[output.type]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <button type="button" className="btn-secondary" onClick={() => setEditing(!editing)}>
              <Icon name={editing ? 'visibility' : 'edit'} /> {editing ? 'תצוגה' : 'עריכה'}
            </button>
            <button type="button" className="btn-primary" disabled={saving || current.version !== null || !current.content.title.trim()} onClick={approve}>
              <Icon name="check" /> {saving ? 'שומרת...' : 'אישור ושמירה'}
            </button>
            <button type="button" className="btn-secondary" disabled={editing} onClick={print}>
              <Icon name="picture_as_pdf" /> ייצוא ל-PDF
            </button>
            {current.type === 'worksheet' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={printAnswers} onChange={(e) => setPrintAnswers(e.target.checked)} />
                PDF עם תשובות למורה
              </label>
            )}
            <span role="status" className="text-sm text-muted">
              {current.version === null ? 'טיוטה: טרם אושרה' : `אושר ונשמר (גרסה ${current.version})`}
            </span>
          </div>
          <p className="text-sm text-muted print:hidden">בחלון ההדפסה יש לבחור "שמירה כ-PDF".</p>
          <OutputView key={current.type} type={current.type} content={current.content} onChange={editing ? change : undefined} printAnswers={printAnswers} />
        </>
      )}
    </div>
  )
}
