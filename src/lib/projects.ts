import type { SupabaseClient } from '@supabase/supabase-js'
import { clearDraft, loadDraft, storeDraft } from './generate'
import { loadSaved, mergeOutputs } from './outputs'
import { draftReliance, type Draft, type SourceFile } from './wizard'

/** נאכף במסד (project_limit.sql). יש לשנות בשני המקומות */
export const MAX_PROJECTS = 20

export function projectError(failure: unknown, fallback: string): string {
  const message = (failure as { message?: string } | null)?.message ?? ''
  return message.includes('too_many_projects') ? `אפשר לשמור עד ${MAX_PROJECTS} פרויקטים. יש למחוק פרויקט קיים ולנסות שוב.` : fallback
}

const mimeTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

const details = (draft: Draft) => ({
  topic: draft.topic.trim(),
  objectives: draft.objectives.trim(),
  notes: draft.notes.trim(),
  grade: draft.grade,
  duration_minutes: draft.duration,
  reliance_mode: draftReliance(draft),
})

/** מעלה קובץ ומחזיר את השורה שלו לטבלת המקורות. הנתיב נרשם ב-uploaded, לניקוי במקרה של כישלון */
async function uploadSource(client: SupabaseClient, folder: string, source: SourceFile, uploaded: string[]) {
  const kind = source.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'docx'
  // שם באנגלית בלבד באחסון; השם המקורי נשמר בטבלה
  const path = `${folder}/${crypto.randomUUID()}.${kind}`
  const { error } = await client.storage.from('sources').upload(path, source.file!, { contentType: mimeTypes[kind] })
  if (error) throw error
  uploaded.push(path)
  return { kind, file_name: source.name, storage_path: path, extracted_text: source.text.trim() }
}

const textSource = (text: string) => ({ kind: 'text', file_name: null, storage_path: null, extracted_text: text.trim() })

/** שומר פרויקט עם המקורות שלו. אם משהו נכשל, לא נשאר פרויקט חלקי. */
export async function saveProject(client: SupabaseClient, userId: string, draft: Draft): Promise<string> {
  const { data, error } = await client
    .from('projects')
    .insert(details(draft))
    .select('id')
    .single()
  if (error) throw error

  const uploaded: string[] = []
  try {
    const rows = []
    for (const source of draft.files) {
      rows.push({ project_id: data.id, ...(await uploadSource(client, `${userId}/${data.id}`, source, uploaded)) })
    }
    if (draft.text.trim()) rows.push({ project_id: data.id, ...textSource(draft.text) })
    if (rows.length) {
      const { error } = await client.from('sources').insert(rows)
      if (error) throw error
    }
    return data.id
  } catch (failure) {
    if (uploaded.length) await client.storage.from('sources').remove(uploaded)
    await client.from('projects').delete().eq('id', data.id)
    throw failure
  }
}

/**
 * שכפול: הפרטים, המקורות (אותם קבצים באחסון) והתוצרים כפי שהם על המסך.
 * לא קורא ל-AI ולכן לא נספר במכסה.
 */
export async function duplicateProject(client: SupabaseClient, userId: string, projectId: string): Promise<string> {
  const original = await client
    .from('projects')
    .select('topic, objectives, notes, grade, duration_minutes, reliance_mode, content_changed_at')
    .eq('id', projectId)
    .single()
  if (original.error) throw original.error
  const sources = await client.from('sources').select('kind, file_name, storage_path, extracted_text').eq('project_id', projectId)
  if (sources.error) throw sources.error
  const outputs = mergeOutputs(await loadSaved(client, projectId), loadDraft(userId, projectId) ?? [])

  const copy = await client
    .from('projects')
    .insert({ ...original.data, topic: copyTopic(original.data.topic) })
    .select('id')
    .single()
  if (copy.error) throw copy.error
  const id: string = copy.data.id
  try {
    if (sources.data.length) {
      const { error } = await client.from('sources').insert(sources.data.map((source) => ({ ...source, project_id: id })))
      if (error) throw error
    }
    const approved = outputs.filter((output) => output.version !== null)
    if (approved.length) {
      const { error } = await client.from('outputs').insert(approved.map(({ type, content }) => ({ project_id: id, type, content })))
      if (error) throw error
    }
    storeDraft(userId, id, outputs.filter((output) => output.version === null).map(({ type, content }) => ({ type, content })))
    return id
  } catch (failure) {
    // הקבצים משותפים עם המקור, לכן מוחקים רק את הרשומות
    await client.from('projects').delete().eq('id', id)
    throw failure
  }
}

export interface SavedSource {
  id: string
  kind: string
  file_name: string | null
  storage_path: string | null
  extracted_text: string | null
}

export async function loadProjectDraft(client: SupabaseClient, projectId: string): Promise<{ draft: Draft; sources: SavedSource[] }> {
  const { data, error } = await client
    .from('projects')
    .select('topic, objectives, notes, grade, duration_minutes, reliance_mode, sources (id, kind, file_name, storage_path, extracted_text)')
    .eq('id', projectId)
    .single()
  if (error) throw error
  const sources = data.sources as SavedSource[]
  return {
    sources,
    draft: {
      topic: data.topic,
      objectives: data.objectives,
      notes: data.notes,
      grade: data.grade,
      duration: data.duration_minutes,
      reliance: data.reliance_mode,
      types: [],
      files: sources
        .filter((source) => source.kind !== 'text')
        .map((source) => ({ id: source.id, name: source.file_name ?? 'קובץ', status: 'ready', text: source.extracted_text ?? '' })),
      text: sources.find((source) => source.kind === 'text')?.extracted_text ?? '',
    },
  }
}

/** שומר שינויים בפרויקט קיים. הפרטים והמקורות נשמרים יחד במסד (update_project). */
export async function updateProject(client: SupabaseClient, userId: string, projectId: string, saved: SavedSource[], draft: Draft): Promise<void> {
  const uploaded: string[] = []
  try {
    const sources: object[] = []
    for (const source of draft.files) {
      sources.push(source.file ? await uploadSource(client, `${userId}/${projectId}`, source, uploaded) : { id: source.id, extracted_text: source.text.trim() })
    }
    const savedText = saved.find((source) => source.kind === 'text')
    if (draft.text.trim()) sources.push(savedText ? { id: savedText.id, extracted_text: draft.text.trim() } : textSource(draft.text))
    const { error } = await client.rpc('update_project', { p_id: projectId, p_details: details(draft), p_sources: sources })
    if (error) throw error
  } catch (failure) {
    if (uploaded.length) await client.storage.from('sources').remove(uploaded)
    throw failure
  }
  const kept = new Set(draft.files.map((source) => source.id))
  // השינויים כבר נשמרו. קובץ שנשאר באחסון אינו מוצג ואינו נשלח ל-AI
  await removeUnusedFiles(client, saved.filter((source) => !kept.has(source.id)).map((source) => source.storage_path))
}

/** מוחק מהאחסון קבצים שאין להם עוד שימוש. פרויקט משוכפל משתמש באותם קבצים. */
async function removeUnusedFiles(client: SupabaseClient, candidates: (string | null)[]): Promise<boolean> {
  const paths = [...new Set(candidates.filter((path) => path !== null))]
  if (!paths.length) return true
  const used = await client.from('sources').select('storage_path').in('storage_path', paths)
  if (used.error) return false
  const unused = paths.filter((path) => !used.data.some((source) => source.storage_path === path))
  if (!unused.length) return true
  return !(await client.storage.from('sources').remove(unused)).error
}

/** מוחק פרויקט לצמיתות. מחזיר false אם הפרויקט נמחק אך הקבצים שלו נשארו באחסון. */
export async function deleteProject(client: SupabaseClient, userId: string, projectId: string): Promise<boolean> {
  const sources = await client.from('sources').select('storage_path').eq('project_id', projectId).not('storage_path', 'is', null)
  if (sources.error) throw sources.error
  const deleted = await client.from('projects').delete().eq('id', projectId).select('id')
  if (deleted.error) throw deleted.error
  if (!deleted.data.length) throw new Error('הפרויקט לא נמחק')
  clearDraft(userId, projectId)

  return removeUnusedFiles(client, sources.data.map((source) => source.storage_path))
}

export const copyTopic = (topic: string) => `${topic.slice(0, 292)} (עותק)`
