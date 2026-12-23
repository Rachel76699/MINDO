import type { JSONContent } from '@tiptap/react'

/**
 * עיצוב בסיסי נשמר בתוך טקסט פשוט, כדי שהאימות, הסינון וה-AI ימשיכו לקרוא אותו:
 * "## " כותרת משנה, "- " פריט ברשימה, **הדגשה**.
 */
export interface Line {
  kind: 'text' | 'heading' | 'item'
  parts: { text: string; bold: boolean }[]
}

export function parseLines(value: string): Line[] {
  return value.split('\n').map((line) => {
    const kind = line.startsWith('## ') ? 'heading' : line.startsWith('- ') ? 'item' : 'text'
    const content = kind === 'heading' ? line.slice(3) : kind === 'item' ? line.slice(2) : line
    // split עם קבוצה: המקומות האי-זוגיים הם הטקסט המודגש
    const parts = content.split(/\*\*(.+?)\*\*/).map((text, i) => ({ text, bold: i % 2 === 1 }))
    return { kind, parts: parts.filter((part) => part.text) }
  })
}

/** מאחד פריטי רשימה עוקבים לקבוצה אחת */
export function groupLines(lines: Line[]): Line[][] {
  const groups: Line[][] = []
  for (const line of lines) {
    const last = groups.at(-1)
    if (line.kind === 'item' && last?.[0].kind === 'item') last.push(line)
    else groups.push([line])
  }
  return groups
}

export function toDocument(value: string): JSONContent {
  const inline = (line: Line) =>
    line.parts.map((part) => ({ type: 'text', text: part.text, ...(part.bold && { marks: [{ type: 'bold' }] }) }))
  const content = groupLines(parseLines(value)).map((group): JSONContent => {
    if (group[0].kind === 'item') {
      return {
        type: 'bulletList',
        content: group.map((line) => ({ type: 'listItem', content: [{ type: 'paragraph', content: inline(line) }] })),
      }
    }
    if (group[0].kind === 'heading') return { type: 'heading', attrs: { level: 4 }, content: inline(group[0]) }
    return { type: 'paragraph', content: inline(group[0]) }
  })
  return { type: 'doc', content }
}

export function fromDocument(document: JSONContent): string {
  const inline = (node: JSONContent) =>
    (node.content ?? []).map((part) => (part.marks?.some((mark) => mark.type === 'bold') ? `**${part.text}**` : (part.text ?? ''))).join('')
  return (document.content ?? [])
    .flatMap((node) => {
      if (node.type === 'bulletList') return (node.content ?? []).map((item) => `- ${(item.content ?? []).map(inline).join(' ')}`)
      return [node.type === 'heading' ? `## ${inline(node)}` : inline(node)]
    })
    .join('\n')
}
