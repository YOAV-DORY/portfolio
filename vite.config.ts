import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Fallback so a fresh clone builds without a .env file; VITE_SITE_URL (env or .env) overrides it.
process.env.VITE_SITE_URL ||= 'https://yoavdory.pages.dev'

export default defineConfig({
  plugins: [react(), tailwindcss()],
})
