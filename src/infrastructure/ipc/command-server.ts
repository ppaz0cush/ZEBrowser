import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { IPC_CHANNELS, type CommandReply } from '@core/ipc/channels'
import { commandSchemas, type CommandInput, type CommandName, type CommandResult } from '@core/ipc/contract'
import type { Logger } from '../platform/logger'

export type CommandHandlers = {
  [C in CommandName]: (input: CommandInput<C>) => CommandResult<C> | Promise<CommandResult<C>>
}

export interface CommandServerOptions {
  /** True only for the app's own UI (main frame of the main window, app origin). */
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
  handlers: CommandHandlers
  /** Errors whose message is meant for the user (others are logged and reported generically). */
  isUserError: (error: unknown) => error is Error
  log: Logger
}

/**
 * Single entry point for UI commands: rejects other senders, validates every payload against
 * the contract and converts failures into plain-language replies.
 */
export function registerCommandServer(options: CommandServerOptions): void {
  const { handlers, log } = options
  ipcMain.handle(IPC_CHANNELS.command, async (event, name: unknown, payload: unknown): Promise<CommandReply> => {
    if (!options.isTrustedSender(event)) {
      log.warn('rejected a command from an untrusted sender')
      return { ok: false, message: 'Not allowed.' }
    }
    if (typeof name !== 'string' || !Object.hasOwn(commandSchemas, name)) return { ok: false, message: 'Unknown command.' }
    const command = name as CommandName
    const parsed = commandSchemas[command].safeParse(payload ?? {})
    if (!parsed.success) {
      log.warn(
        `rejected invalid input for ${command}: ${parsed.error.issues.map((issue) => `${issue.path.join('.')} (${issue.code})`).join(', ')}`,
      )
      return { ok: false, message: 'Invalid request.' }
    }
    try {
      const handler = handlers[command] as (input: unknown) => unknown
      return { ok: true, value: await handler(parsed.data) }
    } catch (error) {
      if (options.isUserError(error)) return { ok: false, message: error.message }
      log.error(`command ${command} failed`, error)
      return { ok: false, message: 'Something went wrong. Details were written to the log file (data/logs).' }
    }
  })
}
