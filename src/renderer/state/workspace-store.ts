import { createMockWorkspaceStore } from '@/mocks/mock-workspace-store'
import { bridge } from '@/platform/bridge'
import { createDesktopWorkspaceStore } from '@/platform/desktop-workspace-store'

export { orderedAccounts, type AccountDraft, type WorkspaceActions, type WorkspaceState } from './workspace-types'

/** The workspace store used by every UI component: the desktop app's, or the browser simulation. */
export const useWorkspace = bridge ? createDesktopWorkspaceStore(bridge) : createMockWorkspaceStore()
