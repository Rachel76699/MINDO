import type { SupabaseClient } from '@supabase/supabase-js'
import { loadDraft, storeDraft } from './generate'
import { loadSaved, mergeOutputs } from './outputs'
import { draftReliance, type Draft } from './wizard'

const mimeTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

/** שומר פרויקט עם המקורות שלו. אם משהו נכשל, לא נשאר פרויקט חלקי. */
export async function saveProject(client: SupabaseClient, userId: string, draft: Draft): Promise<string> {
  const { data, error } = await client
    .from('projects')
    .insert({
      topic: draft.topic.trim(),
      objectives: draft.objectives.trim(),
      grade: draft.grade,
      duration_minutes: draft.duration,
      reliance_mode: draftReliance(draft),
    })
    .select('id')
    .single()
  if (error) throw error

  const uploaded: string[] = []
  try {
    const rows = []
    for (const { file, text } of draft.files) {
      const kind = file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'docx'
      // שם באנגלית בלבד באחסון; השם המקורי נשמר בטבלה
      const path = `${userId}/${data.id}/${crypto.randomUUID()}.${kind}`
      const upload = await client.storage.from('sources').upload(path, file, { contentType: mimeTypes[kind] })
      if (upload.error) throw upload.error
      uploaded.push(path)
      rows.push({ project_id: data.id, kind, file_name: file.name, storage_path: path, extracted_text: text.trim() })
    }
    if (draft.text.trim()) {
      rows.push({ project_id: data.id, kind: 'text', file_name: null, storage_path: null, extracted_text: draft.text.trim() })
    }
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
    .select('topic, objectives, grade, duration_minutes, reliance_mode')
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

export const copyTopic = (topic: string) => `${topic.slice(0, 292)} (עותק)`
