import { lazy, Suspense } from 'react'
import { outputNames, taskNames, type BoardArea, type OutputContent, type OutputType, type Section } from '../../shared/schema'
import { editSection } from '../lib/outputs'
import { RichText } from './RichText'
import { Icon } from './ui'

// העורך נטען רק כשנכנסים לעריכה
const RichEditor = lazy(() => import('./RichEditor'))

const tags: Record<Section['origin'], [string, string]> = {
  source: ['tag-source', 'מהמקור'],
  expansion: ['tag-expansion', 'הרחבה'],
  missing: ['tag-missing', 'חסר מידע'],
}

// שלוש עמודות הלוח, מימין לשמאל
const boardColumns: BoardArea[][] = [['concepts'], ['main'], ['task', 'summary']]

interface Props {
  type: OutputType
  content: OutputContent
  /** כשמועבר, התוצר פתוח לעריכה */
  onChange?: (content: OutputContent) => void
  /** כשמועבר, מוצג כפתור ליצירה מחדש ליד כל קטע */
  onRegenerate?: (index: number) => void
  /** האם התשובות למורה נכנסות להדפסה */
  printAnswers: boolean
}

export function OutputView({ type, content, onChange, onRegenerate, printAnswers }: Props) {
  const renderSection = (section: Section, index: number) => {
    const [tagClass, label] = tags[section.origin]
    const kind = section.kind ?? 'question'
    const hasAnswer = kind === 'question' || kind === 'completion'
    const words = section.words?.filter((word) => word.trim()) ?? []
    const edit = (patch: Partial<Section>) => onChange?.(editSection(content, index, patch))
    return (
      <section key={index} className={`rounded-lg p-4 print:p-0 ${section.origin === 'missing' ? 'bg-missing-container print:p-3' : ''}`}>
        {type === 'worksheet' && section.kind && <p className="mb-1 text-sm font-medium text-accent print:break-after-avoid">{taskNames[section.kind]}</p>}
        <div className="flex items-start justify-between gap-3 print:break-after-avoid">
          {onChange ? (
            <input className="field mt-0 font-medium" aria-label="כותרת הקטע" value={section.heading} onChange={(e) => edit({ heading: e.target.value })} />
          ) : (
            <h3 className="text-xl">
              {type !== 'board' && `${index + 1}. `}
              {section.heading}
              {section.minutes ? ` (${section.minutes} דקות)` : ''}
            </h3>
          )}
          <div className="flex shrink-0 gap-1.5">
            <span className={tagClass}>{label}</span>
            {section.edited && <span className="rounded-full bg-accent-container px-2.5 py-0.5 text-xs font-medium text-on-accent-container">נערך</span>}
            {onRegenerate && (
              <button type="button" title="יצירה מחדש של הקטע" aria-label={`יצירה מחדש של הקטע ${section.heading}`} className="cursor-pointer text-muted hover:text-primary print:hidden" onClick={() => onRegenerate(index)}>
                <Icon name="refresh" />
              </button>
            )}
          </div>
        </div>

        {onChange ? (
          <div className="mt-2 flex flex-col gap-2">
            <Suspense fallback={<p className="text-muted">טוען...</p>}>
              <RichEditor label={`תוכן הקטע ${section.heading}`} value={section.body} onChange={(body) => edit({ body })} />
            </Suspense>
            {section.minutes !== undefined && (
              <label className="text-sm">
                משך בדקות
                <input type="number" min={0} className="field w-24" value={section.minutes} onChange={(e) => edit({ minutes: Math.max(0, Math.round(Number(e.target.value))) })} />
              </label>
            )}
            {kind === 'completion' && (
              <label className="text-sm">
                מחסן מילים (מילה או צירוף בכל שורה)
                <textarea className="field field-sizing-content" value={section.words?.join('\n') ?? ''} onChange={(e) => edit({ words: e.target.value.split('\n') })} />
              </label>
            )}
            {hasAnswer && section.answer !== undefined && (
              <label className="text-sm">
                תשובה למורה
                <textarea className="field field-sizing-content" value={section.answer} onChange={(e) => edit({ answer: e.target.value })} />
              </label>
            )}
            <button
              type="button"
              className="flex cursor-pointer items-center gap-1 self-start text-sm text-missing disabled:opacity-40"
              disabled={content.sections.length === 1}
              onClick={() => confirm('למחוק את הקטע?') && onChange({ ...content, sections: content.sections.filter((_, i) => i !== index) })}
            >
              <Icon name="delete" /> מחיקת הקטע
            </button>
          </div>
        ) : (
          <>
            {words.length > 0 && (
              <div className="mt-3 rounded-md border border-outline-strong p-3 print:break-inside-avoid">
                <strong className="text-sm">מחסן מילים</strong>
                <ul className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
                  {words.map((word, i) => <li key={i}>{word}</li>)}
                </ul>
              </div>
            )}
            <RichText className={`mt-2 ${kind === 'completion' ? 'leading-loose' : 'leading-relaxed'}`} value={section.body} />
            {section.answer && (
              <p className={`mt-3 rounded-md bg-surface-low p-3 text-sm whitespace-pre-wrap ${printAnswers ? '' : 'print:hidden'}`}>
                <strong>תשובה למורה:</strong> {section.answer}
              </p>
            )}
            {/* מקום לכתיבה בדף המודפס */}
            {type === 'worksheet' && !printAnswers && kind === 'question' && section.origin !== 'missing' && (
              <div aria-hidden className="hidden print:block">
                {[1, 2, 3].map((line) => (
                  <div key={line} className="h-8 border-b border-dotted border-muted" />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    )
  }
  const sections = content.sections.map(renderSection)
  const isBoard = type === 'board' && !onChange

  return (
    <article className={`card flex flex-col gap-6 rounded-xl p-6 md:p-10 print:gap-4 print:border-0 print:p-0 print:shadow-none ${isBoard ? 'print-landscape' : ''}`}>
      <header className="border-b border-outline pb-4">
        <p className="text-sm font-medium text-accent">{outputNames[type]}</p>
        {onChange ? (
          <input
            className="field text-2xl font-bold"
            aria-label="כותרת התוצר"
            value={content.title}
            onChange={(e) => onChange({ ...content, title: e.target.value })}
          />
        ) : (
          <h2 className="text-3xl font-bold">{content.title}</h2>
        )}
      </header>

      {isBoard ? (
        <div className="grid gap-4 rounded-lg border-8 border-outline-strong p-4 md:grid-cols-[1fr_2fr_1fr] print:grid-cols-[1fr_2fr_1fr] print:border-4">
          {boardColumns.map((areas) => (
            <div key={areas[0]} className="flex flex-col gap-4">
              {sections.filter((_, index) => areas.includes(content.sections[index].area ?? 'main'))}
            </div>
          ))}
        </div>
      ) : (
        sections
      )}

      <footer className="border-t border-outline pt-4 text-sm text-muted">התוכן הופק בסיוע AI. יש לבדוק אותו לפני שימוש.</footer>
    </article>
  )
}
