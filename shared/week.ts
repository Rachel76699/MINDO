const zone = 'Asia/Jerusalem'

/** ההפרש בין שעון ישראל ל-UTC ברגע נתון, במילישניות */
function offset(date: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  const local = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second)
  return local - Math.floor(date.getTime() / 1000) * 1000
}

/** תחילת השבוע הנוכחי: יום ראשון בחצות, שעון ישראל */
export function weekStart(now: Date): Date {
  const local = new Date(now.getTime() + offset(now))
  const sunday = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - local.getUTCDay())
  return new Date(sunday - offset(new Date(sunday - offset(now))))
}

/** כמה פעמים בשבוע. full: הפקה מלאה. fix: יצירה מחדש של תוצר או קטע, או הוספת תוצר */
export const weeklyLimits = { full: 1, fix: 5 }
export type GenerationKind = keyof typeof weeklyLimits
