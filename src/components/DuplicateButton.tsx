import { useState } from 'react'
import { useNavigate } from 'react-router'
import { duplicateProject, projectError } from '../lib/projects'
import { useAuth } from './AuthProvider'
import { Icon } from './ui'

export function DuplicateButton({ projectId }: { projectId: string }) {
  const { client, session } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const duplicate = async () => {
    setBusy(true)
    setError(null)
    try {
      navigate(`/projects/${await duplicateProject(client, session!.user.id, projectId)}`)
    } catch (failure) {
      setError(projectError(failure, 'השכפול נכשל.'))
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-secondary" disabled={busy} onClick={duplicate}>
        <Icon name="content_copy" /> {busy ? 'משכפלת...' : 'שכפול'}
      </button>
      {error && <span role="alert" className="text-sm text-missing">{error}</span>}
    </div>
  )
}
