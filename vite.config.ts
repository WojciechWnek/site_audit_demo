import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// "phone" mode serves over HTTPS: iOS only exposes GPS, camera and motion
// sensors to secure origins, and a LAN address is not one over plain HTTP.
export default defineConfig(({ mode }) => ({
  // Relative paths, so the build works in any folder, such as on GitHub Pages.
  base: './',
  plugins: [react(), ...(mode === 'phone' ? [basicSsl()] : [])],
  // Fixed port: browser data is tied to the address, so a changing port would hide audits.
  server: { port: 5280, strictPort: true },
  preview: { port: 5280, strictPort: true },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}))
