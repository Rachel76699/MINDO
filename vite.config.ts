import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  // כתובת קבועה, כי היא רשומה ב-Supabase ככתובת חזרה מ-Google
  server: { port: 5173, strictPort: true },
})
