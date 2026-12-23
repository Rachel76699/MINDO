const messages: Record<string, string> = {
  invalid_credentials: 'כתובת המייל או הסיסמה שגויות.',
  user_already_exists: 'כבר קיים חשבון עם כתובת זו. אפשר להתחבר.',
  weak_password: 'הסיסמה חלשה מדי. נא לבחור סיסמה ארוכה יותר.',
  email_not_confirmed: 'כתובת המייל עדיין לא אושרה.',
  otp_expired: 'קישור האישור פג או שכבר נעשה בו שימוש. אפשר לנסות להתחבר, ואם הכתובת לא אושרה, לשלוח קישור חדש.',
  over_email_send_rate_limit: 'נשלחו יותר מדי מיילים. נא להמתין מעט ולנסות שוב.',
  email_address_not_authorized: 'לא ניתן לשלוח מייל לכתובת זו כרגע. נא לפנות למנהלי האתר.',
  over_request_rate_limit: 'בוצעו יותר מדי ניסיונות. נא להמתין מעט ולנסות שוב.',
}

export function authErrorMessage(code: string | undefined): string {
  return (code && messages[code]) || 'הפעולה נכשלה. נא לנסות שוב.'
}
