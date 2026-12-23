export type ProjectStatus = 'draft' | 'saved' | 'empty'

export interface ProjectCard {
  id: string
  topic: string
  grade: string
  duration_minutes: number
  created_at: string
  status: ProjectStatus
}

export const statusNames: Record<ProjectStatus, string> = {
  draft: 'טיוטה שטרם אושרה',
  saved: 'תוצרים שמורים',
  empty: 'טרם הופקו תוצרים',
}

export interface ProjectFilter {
  query: string
  /** ערך ריק: הכול */
  grade: string
  status: ProjectStatus | ''
  /** מספר הימים האחרונים. 0: הכול */
  days: number
}

export const noFilter: ProjectFilter = { query: '', grade: '', status: '', days: 0 }

export function filterProjects(projects: ProjectCard[], filter: ProjectFilter, now = Date.now()): ProjectCard[] {
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean)
  return projects.filter(
    (project) =>
      words.every((word) => project.topic.toLowerCase().includes(word)) &&
      (!filter.grade || project.grade === filter.grade) &&
      (!filter.status || project.status === filter.status) &&
      (!filter.days || now - Date.parse(project.created_at) <= filter.days * 86_400_000),
  )
}
