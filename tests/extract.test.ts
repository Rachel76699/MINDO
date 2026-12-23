import JSZip from 'jszip'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { extractFile, joinPdfItems, looksReversed } from '../src/lib/extract'

const file = (name: string, data: Uint8Array) => ({
  name,
  arrayBuffer: async () => new Uint8Array(data).buffer as ArrayBuffer,
})

async function docx(body: string) {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  )
  zip.file(
    '_rels/.rels',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  )
  zip.file(
    'word/document.xml',
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  )
  return file('a.docx', await zip.generateAsync({ type: 'uint8array' }))
}

const emptyPdf = new TextEncoder().encode(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF',
)

describe('PDF', () => {
  it('מחלץ עברית בסדר קריאה תקין, כולל מספרים, אנגלית וסוגריים', async () => {
    const { text, warning } = await extractFile(file('a.pdf', readFileSync('tests/fixtures/hebrew.pdf')))
    expect(text.split(/\n+/)).toEqual([
      'מחזור המים בטבע',
      'השמש מחממת את המים בים, והם מתאדים (הופכים לאדים).',
      'בשנת 2026 נמדדו 45 מילימטר של גשם בעונה.',
      'התהליך נקרא Water Cycle בלועזית.',
      'שאלה: מה קורה לאדים כשהם מתקררים?',
    ])
    expect(warning).toBeUndefined()
  })

  it('מודיע על קובץ סרוק או ריק', async () => {
    await expect(extractFile(file('a.pdf', emptyPdf))).rejects.toThrow('סרוק')
  })

  it('מודיע על קובץ פגום', async () => {
    await expect(extractFile(file('a.pdf', new TextEncoder().encode('לא PDF')))).rejects.toThrow('פגום')
  })
})

describe('Word', () => {
  it('מחלץ טקסט', async () => {
    const source = await docx('<w:p><w:r><w:t>שלום (וברכה) 45</w:t></w:r></w:p>')
    expect((await extractFile(source)).text).toBe('שלום (וברכה) 45')
  })

  it('מודיע על קובץ ריק', async () => {
    await expect(extractFile(await docx(''))).rejects.toThrow('ריק')
  })

  it('מודיע על קובץ פגום', async () => {
    await expect(extractFile(file('a.docx', new Uint8Array([1, 2, 3])))).rejects.toThrow('פגום')
  })
})

describe('עזרים', () => {
  it('שומר על סדר מילים באנגלית בתוך שורה עברית', () => {
    const item = (str: string, x: number, width: number) => ({ str, width, height: 12, transform: [1, 0, 0, 1, x, 100] })
    const items = [item('Water', 10, 30), item(' ', 40, 4), item('Cycle', 44, 30), item(' ', 74, 4), item('התהליך נקרא', 78, 80)]
    expect(joinPdfItems(items)).toBe('התהליך נקרא Water Cycle')
  })

  it('מזהה טקסט הפוך', () => {
    expect(looksReversed('םימה תא םיממחמ םידאתמ םימ')).toBe(true)
    expect(looksReversed('השמש מחממת את המים והם מתאדים')).toBe(false)
  })
})
