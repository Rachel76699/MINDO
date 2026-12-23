import { groupLines, parseLines, type Line } from '../lib/richText'

const inline = (line: Line) => line.parts.map((part, i) => (part.bold ? <strong key={i}>{part.text}</strong> : part.text))

export function RichText({ value, className = '' }: { value: string; className?: string }) {
  return (
    <div className={className}>
      {groupLines(parseLines(value)).map((group, i) => {
        if (group[0].kind === 'item') {
          return <ul key={i} className="list-disc ps-6">{group.map((line, j) => <li key={j}>{inline(line)}</li>)}</ul>
        }
        if (group[0].kind === 'heading') return <h4 key={i} className="mt-2 text-lg font-bold text-primary print:break-after-avoid">{inline(group[0])}</h4>
        return <p key={i} className="min-h-[1lh] whitespace-pre-wrap">{inline(group[0])}</p>
      })}
    </div>
  )
}
