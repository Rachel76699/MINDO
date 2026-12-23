# MINDO

מורה מעלה חומר מקור, מגדירה פעילות, ומקבלת מערך שיעור ודף עבודה המבוססים על החומר.
כללי הפרויקט וההחלטות: `CLAUDE.md`.

## הרצה מקומית
נדרש Node 22.12 ומעלה.

1. `npm install`
2. להעתיק את `.env.example` לקובץ `.env` ולמלא ערכים. אין להעלות את `.env` ל-git.
3. להריץ ב-SQL Editor של Supabase, פעם אחת ולפי הסדר, את הקבצים שב-`supabase/migrations`.
4. `npm run dev` ולפתוח את http://localhost:5173

## בדיקות
- `npm test`: בדיקות אוטומטיות, כולל הרשאות (RLS) על מסד מקומי.
- `npm run test:rls -- user@gmail.com`: בדיקת שני חשבונות מול Supabase האמיתי (יוצרת חשבונות בדיקה).
- `npm run test:live`: קריאה אמיתית ל-Gemini (צורכת מהמכסה).
- `docs/test-cases/source-only.md`: 5 מקרי בדיקה ידנית למצב "רק מהחומר".

## פריסה ל-Cloudflare
1. `npx wrangler login`
2. `npm run deploy` (בונה מתוך `.env` המקומי ומעלה). בסיום מוצגת כתובת האתר.
3. `npx wrangler secret bulk .env` (מעביר את ההגדרות לשרת, מוצפנות).
4. ב-Supabase: ‏Authentication, ‏URL Configuration, להזין את כתובת האתר ב-Site URL.
5. לשלוח את כתובת האתר לפתיחה בנטפרי.

## אישור נרשמות
נרשמת חדשה ממתינה עד שמנהלת (לפי `ADMIN_EMAILS`) מאשרת אותה בעמוד "אישור נרשמות" באתר.

## אימות מייל בהרשמה (לא חובה)
ב-Supabase:
1. ‏Authentication, ‏Emails, ‏SMTP Settings: להגדיר שרת דואר. בלעדיו נשלחים מיילים רק לחברי הצוות ב-Supabase.
2. ‏Authentication, ‏URL Configuration, ‏Redirect URLs: להוסיף `http://localhost:5173/login` ואת כתובת האתר עם `/login`.
3. ‏Authentication, ‏Sign In / Providers, ‏Email: להפעיל Confirm email.

## לפני ההשקה
- להחזיר את ההתחברות ל-Google ולכבות את ספק Email, אחרת אפשר לעקוף את ההגבלה השבועית.
- כל כתובת ב-`ADMIN_EMAILS` צריכה להיות רשומה באתר.
