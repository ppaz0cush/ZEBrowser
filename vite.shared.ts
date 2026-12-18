import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { UserConfig } from 'vite'

export const fromRoot = (path: string) => resolve(import.meta.dirname, path)

export const mainAliases = {
  '@core': fromRoot('src/core'),
  '@modules': fromRoot('src/modules'),
  '@infra': fromRoot('src/infrastructure'),
}

/** Renderer (React UI) settings shared by the Electron build and the browser mock mode. */
export function rendererConfig(): UserConfig {
  return {
    root: fromRoot('src/renderer'),
    // Relative asset paths: the packaged app loads the UI from disk.
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fromRoot('src/renderer'), '@core': fromRoot('src/core') } },
  }
}
