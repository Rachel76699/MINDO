import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../components/AuthProvider'
import { DuplicateButton } from '../components/DuplicateButton'
import { Icon } from '../components/ui'
import { loadDraft } from '../lib/generate'
import { filterProjects, noFilter, statusNames, type ProjectCard, type ProjectFilter } from '../lib/projectFilter'
import { deleteProject, MAX_PROJECTS } from '../lib/projects'

export function Projects() {
  const { client, session } = useAuth()
  const userId = session!.user.id
  const [projects, setProjects] = useState<ProjectCard[] | null>(null)
  const [filter, setFilter] = useState(noFilter)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    client
      .from('projects')
      .select('id, topic, grade, duration_minutes, created_at, outputs(type)')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) return setError('לא ניתן לטעון את הפרויקטים. נא לנסות שוב.')
        setProjects(
          data.map(({ outputs, ...project }) => ({
            ...project,
            status: loadDraft(userId, project.id)?.length ? 'draft' : outputs.length ? 'saved' : 'empty',
          })),
        )
      })
  }, [client, userId])

  async function remove(project: ProjectCard) {
    if (!confirm(`למחוק את הפרויקט "${project.topic}"?\nהפרטים, המקורות והתוצרים יימחקו, ואי אפשר לשחזר אותם.`)) return
    setDeleting(project.id)
    setError(null)
    try {
      const filesRemoved = await deleteProject(client, userId, project.id)
      setProjects((current) => current?.filter((other) => other.id !== project.id) ?? null)
      if (!filesRemoved) setError('הפרויקט נמחק, אבל מחיקת קובצי המקור מהאחסון נכשלה. נא לפנות למנהלת האתר.')
    } catch {
      setError('המחיקה נכשלה. נא לנסות שוב.')
    }
    setDeleting(null)
  }

  const change = (patch: Partial<ProjectFilter>) => setFilter((current) => ({ ...current, ...patch }))
  const visible = projects ? filterProjects(projects, filter) : []
  const grades = [...new Set(projects?.map((project) => project.grade))]
  const full = projects !== null && projects.length >= MAX_PROJECTS

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold">הפרויקטים שלי</h1>
        <p className="mt-1 text-muted">כל מערכי השיעור, דפי העבודה והחומרים השמורים שלך.</p>
        {projects && (
          <p className={`mt-1 text-sm ${full ? 'text-missing' : 'text-muted'}`}>
            {projects.length} מתוך {MAX_PROJECTS} פרויקטים.{full && ' כדי ליצור או לשכפל פרויקט יש למחוק פרויקט קיים.'}
          </p>
        )}
      </header>

      {error && <p role="alert" className="rounded-md bg-missing-container p-3 text-on-missing-container">{error}</p>}
      {!error && !projects && <p className="text-muted">טוען...</p>}

      {projects?.length === 0 && (
        <section className="card flex flex-col items-center gap-4 rounded-xl p-12 text-center">
          <Icon name="folder_open" className="text-5xl text-accent" />
          <h2 className="text-2xl">עדיין אין לך פרויקטים שמורים</h2>
          <p className="max-w-md text-muted">צרי פרויקט ראשון, עם חומר מקור או בלעדיו, והפיקי מערך שיעור ודף עבודה לכיתה.</p>
          <Link to="/new" className="btn-primary">יצירת פרויקט ראשון</Link>
        </section>
      )}

      {projects && projects.length > 0 && (
        <search className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-medium">
            חיפוש לפי נושא
            <input type="search" value={filter.query} onChange={(e) => change({ query: e.target.value })} className="field" />
          </label>
          <label className="text-sm font-medium">
            כיתה
            <select value={filter.grade} onChange={(e) => change({ grade: e.target.value })} className="field">
              <option value="">כל הכיתות</option>
              {grades.map((grade) => <option key={grade}>{grade}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            מצב
            <select value={filter.status} onChange={(e) => change({ status: e.target.value as ProjectFilter['status'] })} className="field">
              <option value="">כל המצבים</option>
              {Object.entries(statusNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            תאריך יצירה
            <select value={filter.days} onChange={(e) => change({ days: Number(e.target.value) })} className="field">
              <option value={0}>כל הזמן</option>
              <option value={7}>השבוע האחרון</option>
              <option value={30}>החודש האחרון</option>
              <option value={365}>השנה האחרונה</option>
            </select>
          </label>
        </search>
      )}

      {projects && projects.length > 0 && visible.length === 0 && (
        <div role="status" className="card flex flex-col items-center gap-3 rounded-xl p-8 text-center">
          <p className="text-muted">לא נמצאו פרויקטים מתאימים.</p>
          <button type="button" className="btn-secondary" onClick={() => setFilter(noFilter)}>ניקוי החיפוש והסינון</button>
        </div>
      )}

      <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((project) => (
          <li key={project.id} className="card flex flex-col gap-4 hover:border-accent">
            <Link to={`/projects/${project.id}`} className="block flex-1">
              <h2 className="text-xl">{project.topic}</h2>
              <p className="mt-1 text-sm text-muted">
                {project.grade} • {project.duration_minutes} דקות
              </p>
              <p className="mt-3 text-xs text-muted">
                {statusNames[project.status]} • נוצר ב-{new Date(project.created_at).toLocaleDateString('he-IL', { dateStyle: 'long' })}
              </p>
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DuplicateButton projectId={project.id} />
              <button
                type="button"
                disabled={deleting !== null}
                onClick={() => remove(project)}
                aria-label={`מחיקת הפרויקט ${project.topic}`}
                className="flex cursor-pointer items-center gap-1 text-sm text-missing disabled:opacity-40"
              >
                <Icon name="delete" /> {deleting === project.id ? 'מוחקת...' : 'מחיקה'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
