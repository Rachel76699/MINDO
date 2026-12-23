import type { SupabaseClient } from '@supabase/supabase-js'
import { outputTypes, type GeneratedOutput, type OutputContent, type OutputType, type Section } from '../../shared/schema'

/** תוצר על המסך. version ריק פירושו שיש שינויים שטרם אושרו. */
export interface OutputItem extends GeneratedOutput {
  version: number | null
}

/** לכל סוג: טיוטה מקומית שלא אושרה גוברת על הגרסה השמורה האחרונה */
export function mergeOutputs(saved: OutputItem[], draft: GeneratedOutput[]): OutputItem[] {
  return outputTypes.flatMap((type) => {
    const unsaved = draft.find((output) => output.type === type)
    if (unsaved) return [{ type, content: unsaved.content, version: null }]
    const versions = saved.filter((output) => output.type === type)
    if (!versions.length) return []
    return [versions.reduce((latest, output) => (output.version! > latest.version! ? output : latest))]
  })
}

export function editSection(content: OutputContent, index: number, patch: Partial<Section>): OutputContent {
  return {
    ...content,
    sections: content.sections.map((section, i) => (i === index ? { ...section, ...patch, edited: true } : section)),
  }
}

/** הפרטים או המקורות השתנו אחרי שהתוצר הופק */
export const isOutdated = (content: OutputContent, changedAt: string | null): boolean =>
  changedAt !== null && (!content.generatedAt || Date.parse(content.generatedAt) < Date.parse(changedAt))

export async function loadSaved(client: SupabaseClient, projectId: string): Promise<OutputItem[]> {
  const { data, error } = await client.from('outputs').select('type, content, version').eq('project_id', projectId)
  if (error) throw error
  return data as OutputItem[]
}

/** כל אישור נשמר כגרסה חדשה. מחזיר את מספר הגרסה. */
export async function approveOutput(client: SupabaseClient, projectId: string, type: OutputType, content: OutputContent): Promise<number> {
  const last = await client
    .from('outputs')
    .select('version')
    .eq('project_id', projectId)
    .eq('type', type)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (last.error) throw last.error
  const version = (last.data?.version ?? 0) + 1
  const { error } = await client.from('outputs').insert({ project_id: projectId, type, content, version })
  if (error) throw error
  return version
}
