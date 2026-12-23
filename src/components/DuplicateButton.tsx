import { useState } from 'react'
import { useNavigate } from 'react-router'
import { duplicateProject } from '../lib/projects'
import { useAuth } from './AuthProvider'
import { Icon } from './ui'

export function DuplicateButton({ projectId }: { projectId: string }) {
  const { client, session } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const duplicate = async () => {
    setBusy(true)
    setFailed(false)
    try {
      navigate(`/projects/${await duplicateProject(client, session!.user.id, projectId)}`)
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <div className="flex items-center gap-2">
      <button type="button" className="btn-secondary" disabled={busy} onClick={duplicate}>
        <Icon name="content_copy" /> {busy ? 'משכפלת...' : 'שכפול'}
      </button>
      {failed && <span role="alert" className="text-sm text-missing">השכפול נכשל.</span>}
    </div>
  )
}
