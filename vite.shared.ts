import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin, UserConfig } from 'vite'

export const fromRoot = (path: string) => resolve(import.meta.dirname, path)

export const mainAliases = {
  '@core': fromRoot('src/core'),
  '@modules': fromRoot('src/modules'),
  '@infra': fromRoot('src/infrastructure'),
}

/** Content security policy of the built UI (the desktop app also sends it as a header). */
export const UI_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Adds the CSP to index.html in production builds (the dev server needs inline scripts). */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'ze-content-security-policy',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${UI_CONTENT_SECURITY_POLICY}" />`),
  }
}

/** Renderer (React UI) settings shared by the Electron build and the browser mock mode. */
export function rendererConfig(): UserConfig {
  return {
    root: fromRoot('src/renderer'),
    // Relative asset paths: the packaged app loads the UI from disk.
    base: './',
    plugins: [react(), tailwindcss(), contentSecurityPolicy()],
    resolve: { alias: { '@': fromRoot('src/renderer'), '@core': fromRoot('src/core') } },
  }
}
