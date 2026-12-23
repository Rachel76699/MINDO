/** חילוץ טקסט מקובצי PDF ו-Word, בדפדפן. */

export class ExtractError extends Error {}

export interface Extracted {
  text: string
  warning?: string
}

export interface PdfItem {
  str: string
  transform: number[]
  width: number
  height: number
}

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0
const hasLtr = (item: PdfItem) => /[A-Za-z0-9]/.test(item.str) && !/[\u0590-\u05FF]/.test(item.str)

function joinLine(items: PdfItem[]): string {
  const all = items.map((item) => item.str).join('')
  const hebrew = count(all, /[\u0590-\u05FF]/g)
  const rtl = hebrew > 0 && hebrew >= count(all, /[A-Za-z]/g)
  const ordered = [...items].sort((a, b) => (rtl ? b.transform[4] - a.transform[4] : a.transform[4] - b.transform[4]))

  // בשורה עברית, רצף של אנגלית או מספרים נקרא משמאל לימין
  if (rtl) {
    for (let start = 0; start < ordered.length; start++) {
      if (!hasLtr(ordered[start])) continue
      let end = start
      for (let i = start + 1; i < ordered.length && !/[\u0590-\u05FF]/.test(ordered[i].str); i++) {
        if (hasLtr(ordered[i])) end = i
      }
      ordered.splice(start, end - start + 1, ...ordered.slice(start, end + 1).reverse())
      start = end
    }
  }

  let line = ''
  ordered.forEach((item, i) => {
    const previous = ordered[i - 1]
    if (previous) {
      const [right, left] = previous.transform[4] > item.transform[4] ? [previous, item] : [item, previous]
      const gap = right.transform[4] - (left.transform[4] + left.width)
      if (gap > (item.height || previous.height) * 0.2) line += ' '
    }
    line += item.str
  })

  // חלק מהקבצים שומרים סוגריים במראה: סוגר לפני פותח
  if (rtl && /^[^(]*\)[^()]*\(/.test(line)) line = line.replace(/[()]/g, (c) => (c === '(' ? ')' : '('))
  return line.replace(/\s+/g, ' ').trim()
}

/** מחבר את פריטי העמוד לשורות, לפי סדר הופעתן */
export function joinPdfItems(items: PdfItem[]): string {
  const lines: PdfItem[][] = []
  let y = Number.NaN
  for (const item of items) {
    if (!item.str) continue
    if (!(Math.abs(item.transform[5] - y) <= 3)) {
      lines.push([])
      y = item.transform[5]
    }
    lines[lines.length - 1].push(item)
  }
  return lines.map(joinLine).filter(Boolean).join('\n')
}

/** מילים שמתחילות באות סופית מעידות על טקסט שחולץ הפוך */
export function looksReversed(text: string): boolean {
  const words = text.match(/[\u05D0-\u05EA]{2,}/g) ?? []
  const backwards = words.filter((word) => /^[ךםןףץ]/.test(word)).length
  return backwards > 2 && backwards > words.length * 0.05
}

const clean = (text: string) =>
  text
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  if (typeof window !== 'undefined') {
    const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  }
  return pdfjs
}

async function extractPdf(data: ArrayBuffer): Promise<Extracted> {
  const pdfjs = await loadPdfJs()
  const task = pdfjs.getDocument({ data: new Uint8Array(data), verbosity: 0 })
  const pages: string[] = []
  try {
    const document = await task.promise
    for (let number = 1; number <= document.numPages; number++) {
      const content = await (await document.getPage(number)).getTextContent()
      pages.push(joinPdfItems(content.items.filter((item) => 'str' in item)))
    }
  } catch (error) {
    if ((error as Error).name === 'PasswordException') throw new ExtractError('הקובץ מוגן בסיסמה. נא להסיר את ההגנה ולהעלות שוב.')
    throw new ExtractError('לא ניתן לפתוח את הקובץ. ייתכן שהוא פגום.')
  } finally {
    await task.destroy()
  }

  const text = clean(pages.join('\n\n'))
  if (count(text, /\p{L}/gu) < 10) {
    throw new ExtractError('לא נמצא טקסט בקובץ. ייתכן שהוא סרוק (תמונה) או ריק. אפשר להדביק את הטקסט ידנית.')
  }
  if (count(text, /[\uFFFD\uE000-\uF8FF]/g) > text.length * 0.1) {
    throw new ExtractError('לא ניתן לקרוא את הגופן שבקובץ. אפשר להדביק את הטקסט ידנית.')
  }
  const empty = pages.flatMap((page, i) => (page ? [] : [i + 1]))
  return { text, warning: empty.length ? `לא נמצא טקסט בעמודים: ${empty.join(', ')}.` : undefined }
}

async function extractDocx(data: ArrayBuffer): Promise<Extracted> {
  const { default: mammoth } = await import('mammoth')
  let text: string
  try {
    // הדפדפן קורא את arrayBuffer, ו-Node (בבדיקות) את buffer
    const input = { arrayBuffer: data, buffer: new Uint8Array(data) }
    text = clean((await mammoth.extractRawText(input as { arrayBuffer: ArrayBuffer })).value)
  } catch {
    throw new ExtractError('לא ניתן לפתוח את הקובץ. ייתכן שהוא פגום או שאינו קובץ docx.')
  }
  if (!text) throw new ExtractError('לא נמצא טקסט בקובץ. ייתכן שהוא ריק או מכיל תמונות בלבד.')
  return { text }
}

export async function extractFile(file: Pick<File, 'name' | 'arrayBuffer'>): Promise<Extracted> {
  const data = await file.arrayBuffer()
  const result = /\.pdf$/i.test(file.name) ? await extractPdf(data) : await extractDocx(data)
  if (looksReversed(result.text)) {
    result.warning = 'נראה שחלק מהטקסט חולץ בסדר הפוך. נא לבדוק היטב, או להדביק את הטקסט ידנית.'
  }
  return result
}
