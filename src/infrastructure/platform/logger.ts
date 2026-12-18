import { join } from 'node:path'
import log from 'electron-log/main'

export interface Logger {
  debug(message: string, ...details: unknown[]): void
  info(message: string, ...details: unknown[]): void
  warn(message: string, ...details: unknown[]): void
  error(message: string, ...details: unknown[]): void
}

/**
 * File log in data/logs/main.log (rotated at 1 MB). Never log full URLs, page content, cookies or
 * form data: use `redactUrl` so only the website origin is recorded.
 */
export function createLogger(logsDir: string, options: { console: boolean }): Logger {
  log.transports.file.resolvePathFn = () => join(logsDir, 'main.log')
  log.transports.file.maxSize = 1024 * 1024
  log.transports.file.level = 'info'
  log.transports.console.level = options.console ? 'debug' : false
  log.errorHandler.startCatching({ showDialog: false })
  return log
}

/** "https://www.facebook.com/messages/t/123?x=y" → "https://www.facebook.com". */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : `${parsed.protocol}…`
  } catch {
    return '(invalid url)'
  }
}
