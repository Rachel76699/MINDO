import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../components/AuthProvider'
import { DetailsFields, RelianceFields, SourcesFields } from '../components/ProjectFields'
import { loadProjectDraft, updateProject, type SavedSource } from '../lib/projects'
import { emptyDraft, stepError } from '../lib/wizard'

export function EditProject() {
  const { id = '' } = useParams()
  const { client, session } = useAuth()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(emptyDraft)
  const [saved, setSaved] = useState<SavedSource[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadProjectDraft(client, id)
      .then((project) => {
        setDraft(project.draft)
        setSaved(project.sources)
      })
      .catch(() => setError('לא ניתן לטעון את הפרויקט. נא לנסות שוב.'))
  }, [client, id])

  async function save() {
    const problem = stepError(2, draft) ?? stepError(3, draft)
    if (problem) return setError(problem)
    setSaving(true)
    setError(null)
    try {
      await updateProject(client, session!.user.id, id, saved!, draft)
      navigate(`/projects/${id}`)
    } catch {
      setError('השמירה נכשלה, והפרויקט נשאר כפי שהיה. נא לנסות שוב.')
      setSaving(false)
    }
  }

  const fields = { draft, setDraft, setError }
  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold">עריכת פרטים ומקורות</h1>
        <p className="mt-1 text-muted">התוצרים הקיימים לא ישתנו. אחרי השמירה אפשר ליצור אותם מחדש.</p>
      </header>
      {!saved && !error && <p className="text-muted">טוען...</p>}
      {saved && (
        <>
          <DetailsFields {...fields} />
          <h2 className="text-2xl">חומרי מקור</h2>
          <SourcesFields {...fields} />
          <h2 className="text-2xl">מידת הסתמכות</h2>
          <RelianceFields {...fields} />
        </>
      )}
      {error && <p role="alert" className="rounded-md bg-missing-container p-3 text-on-missing-container">{error}</p>}
      <footer className="flex justify-between border-t border-outline pt-6">
        <Link to={`/projects/${id}`} className="btn-secondary">ביטול</Link>
        {saved && <button type="button" className="btn-primary" disabled={saving} onClick={save}>{saving ? 'שומרת...' : 'שמירת השינויים'}</button>}
      </footer>
    </div>
  )
}
