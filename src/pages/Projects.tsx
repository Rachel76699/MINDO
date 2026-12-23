import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../components/AuthProvider'
import { DuplicateButton } from '../components/DuplicateButton'
import { Icon } from '../components/ui'
import { loadDraft } from '../lib/generate'

interface Project {
  id: string
  topic: string
  grade: string
  duration_minutes: number
  updated_at: string
  outputs: { type: string }[]
}

export function Projects() {
  const { client, session } = useAuth()
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    client
      .from('projects')
      .select('id, topic, grade, duration_minutes, updated_at, outputs(type)')
      .order('updated_at', { ascending: false })
      .then(({ data, error }) => (error ? setFailed(true) : setProjects(data)))
  }, [client])

  const status = (project: Project) => {
    if (loadDraft(session!.user.id, project.id)?.length) return 'טיוטה שטרם אושרה'
    return project.outputs.length ? 'תוצרים שמורים' : 'טרם הופקו תוצרים'
  }

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold">הפרויקטים שלי</h1>
        <p className="mt-1 text-muted">כל מערכי השיעור, דפי העבודה והחומרים השמורים שלך.</p>
      </header>

      {failed && (
        <p role="alert" className="rounded-md bg-missing-container p-3 text-on-missing-container">
          לא ניתן לטעון את הפרויקטים. נא לנסות שוב.
        </p>
      )}
      {!failed && !projects && <p className="text-muted">טוען...</p>}

      {projects?.length === 0 && (
        <section className="card flex flex-col items-center gap-4 rounded-xl p-12 text-center">
          <Icon name="folder_open" className="text-5xl text-accent" />
          <h2 className="text-2xl">עדיין אין לך פרויקטים שמורים</h2>
          <p className="max-w-md text-muted">העלי את חומר המקור הראשון שלך וצרי מערך שיעור ודף עבודה לכיתה.</p>
          <Link to="/new" className="btn-primary">יצירת פרויקט ראשון</Link>
        </section>
      )}

      <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {projects?.map((project) => (
          <li key={project.id} className="card flex flex-col gap-4 hover:border-accent">
            <Link to={`/projects/${project.id}`} className="block flex-1">
            <h2 className="text-xl">{project.topic}</h2>
            <p className="mt-1 text-sm text-muted">
              {project.grade} • {project.duration_minutes} דקות
            </p>
            <p className="mt-3 text-xs text-muted">
              {status(project)} • נוצר ב-{new Date(project.updated_at).toLocaleDateString('he-IL', { dateStyle: 'long' })}
            </p>
            </Link>
            <DuplicateButton projectId={project.id} />
          </li>
        ))}
      </ul>
    </div>
  )
}
