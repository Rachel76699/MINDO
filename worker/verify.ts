import type { OutputContent, Reliance, Section } from '../shared/schema'
import { findBlocked } from './blocklist'

/** השוואה בלי ניקוד, פיסוק ורווחים כפולים */
export const normalize = (text: string) =>
  text
    .replace(/\u05BE/g, ' ')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function quoted(section: Section, source: string): boolean {
  const parts = section.quotes.flatMap((quote) => quote.split(/…|\.{3}/)).map(normalize).filter(Boolean)
  return parts.length > 0 && parts.some((part) => part.length >= 8) && parts.every((part) => source.includes(part))
}

const missing = (section: Section, body: string): Section => ({
  ...section,
  origin: 'missing',
  body,
  quotes: [],
  ...(section.answer !== undefined && { answer: '' }),
  ...(section.words && { words: [] }),
})

/** לא סומכים על התגית של ה-AI: "מהמקור" נשאר רק אם הציטוט באמת בחומר */
export function verifyContent(content: OutputContent, sourceText: string, reliance: Reliance): OutputContent {
  const source = normalize(sourceText)
  const sections = content.sections.map((raw): Section => {
    // סדר אלפביתי, כדי שסדר המילים במחסן לא יגלה את התשובות
    const section = raw.words ? { ...raw, words: [...raw.words].sort((a, b) => a.localeCompare(b, 'he')) } : raw
    if (findBlocked(`${section.heading} ${section.body} ${section.answer ?? ''} ${section.words?.join(' ') ?? ''}`).length) {
      return { ...missing(section, 'הקטע הוסר כי לא עמד בכללי התוכן.'), heading: 'קטע שהוסר' }
    }
    if (section.origin === 'missing') return section
    if (section.origin === 'source' && quoted(section, source)) return section
    if (reliance !== 'source_only') return { ...section, origin: 'expansion', quotes: [] }
    return missing(section, 'לא ניתן לאמת את הקטע מול החומר שסיפקת, ולכן הוא לא הוצג. אפשר להוסיף חומר בנושא.')
  })
  const title = findBlocked(content.title).length ? 'ללא כותרת' : content.title
  return { title, sections }
}
