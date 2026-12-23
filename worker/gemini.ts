import { z } from 'zod'
import { boardSchema, lessonSchema, worksheetSchema, type OutputContent, type OutputType } from '../shared/schema'

/** שגיאה שההודעה שלה מוצגת למשתמשת */
export class UserError extends Error {
  status: number
  constructor(message: string, status = 502) {
    super(message)
    this.status = status
  }
}

const schemas = { lesson_plan: lessonSchema, worksheet: worksheetSchema, board: boardSchema }
const categories = ['HARASSMENT', 'HATE_SPEECH', 'SEXUALLY_EXPLICIT', 'DANGEROUS_CONTENT']

export async function generate(
  options: { apiKey: string; model: string },
  type: OutputType,
  system: string,
  user: string,
): Promise<OutputContent> {
  const schema = schemas[type]
  const request = () => fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(options.model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': options.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema: z.toJSONSchema(schema) },
        safetySettings: categories.map((category) => ({
          category: `HARM_CATEGORY_${category}`,
          threshold: 'BLOCK_LOW_AND_ABOVE',
        })),
      }),
    },
  )

  let response = await request()
  // עומס זמני אצל Google: ניסיון חוזר אחד
  if (response.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, 3000))
    response = await request()
  }
  if (response.status === 503) throw new UserError('שירות ה-AI עמוס כרגע. נא לנסות שוב בעוד כמה דקות.', 503)

  if (response.status === 429) throw new UserError('מכסת ה-AI החינמית נגמרה כרגע. נא לנסות שוב מאוחר יותר.', 429)
  if (!response.ok) {
    console.error('Gemini', response.status, (await response.text()).slice(0, 500))
    throw new UserError('שירות ה-AI אינו זמין כרגע. נא לנסות שוב.')
  }

  const data = (await response.json()) as {
    promptFeedback?: { blockReason?: string }
    candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[]
  }
  const candidate = data.candidates?.[0]
  if (data.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') {
    throw new UserError('ה-AI סירב לעבד את החומר מטעמי סינון תוכן.', 422)
  }
  const text = candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? ''
  try {
    if (candidate?.finishReason !== 'STOP') throw new Error(candidate?.finishReason)
    return schema.parse(JSON.parse(text))
  } catch (error) {
    console.error('Gemini output', (error as Error).message)
    throw new UserError('התקבל מה-AI תוצר לא תקין. נא לנסות שוב.')
  }
}
