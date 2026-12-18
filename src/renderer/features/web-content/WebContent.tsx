import { CloudOff, FileWarning, LoaderCircle, Moon, Plus, RotateCw, UserPlus } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { accountSite } from '@core/domain/sites'
import type { Account, BrowserTab, PageTemplate } from '@core/domain/types'
import { useActiveAccount, useActiveTab, useAvatarTexts, useSession } from '@/state/selectors'
import { isDesktop } from '@/platform/bridge'
import { useUi } from '@/state/ui-store'
import { useWorkspace } from '@/state/workspace-store'
import { NativeViewHost } from './NativeViewHost'
import { PageNavigationContext, type PageNavigation } from './page-navigation'
import { ForumPage } from './ForumPage'
import { GalleryPage, GenericPage, ProfessionalPage } from './OtherPages'
import type { MockPageProps } from './PageChrome'
import { SocialPage } from './SocialPage'

const TEMPLATES: Record<PageTemplate, (props: MockPageProps) => React.ReactElement> = {
  social: SocialPage,
  forum: ForumPage,
  gallery: GalleryPage,
  professional: ProfessionalPage,
  generic: GenericPage,
}

/** Content area: the active tab of the active account, rendered as a local mock page. */
export function WebContent() {
  const account = useActiveAccount()
  const session = useSession(account?.id)
  const tab = useActiveTab(session)
  const { openTab } = useWorkspace.getState()

  if (!account) {
    return (
      <StatePanel
        icon={<UserPlus className="size-8" />}
        title="No accounts yet"
        description="Add an account to open a website with its own separate login."
        action={<Button onClick={() => useUi.getState().setAccountDialog({ mode: 'create' })}>Add account</Button>}
      />
    )
  }
  if (session?.waking) {
    return (
      <StatePanel
        icon={<LoaderCircle className="size-8 animate-spin" />}
        title={`Waking up ${account.name}…`}
        description="This account was asleep to save memory. Its tabs are being restored; you stay signed in."
        testId="state-waking"
      />
    )
  }
  if (session?.sleeping) {
    return <StatePanel icon={<Moon className="size-8" />} title={`${account.name} is asleep`} description="Select it to wake it up." />
  }
  if (!tab) {
    return (
      <StatePanel
        title={`No open tabs in ${account.name}`}
        description="The account stays signed in. Open its home page or a new tab."
        action={
          <Button onClick={() => openTab(account.id)}>
            <Plus /> Open home page
          </Button>
        }
        testId="state-no-tabs"
      />
    )
  }
  return isDesktop ? <DesktopTabContent account={account} tab={tab} /> : <MockTabContent key={tab.id} account={account} tab={tab} />
}

/** Desktop app: the real page (drawn by the main process), or a plain-language problem page. */
function DesktopTabContent({ account, tab }: { account: Account; tab: BrowserTab }) {
  const { reload, goHome } = useWorkspace.getState()
  if (tab.state === 'invalid-url') {
    return (
      <StatePanel
        icon={<FileWarning className="size-8" />}
        title="This address is not valid"
        description={`“${tab.url}” is not a web address. Check the spelling, or enter an address like example.com.`}
        testId="state-invalid-url"
      />
    )
  }
  if (tab.state === 'unavailable') {
    return (
      <StatePanel
        icon={<CloudOff className="size-8" />}
        title="This website can’t be reached"
        description={tab.error ?? `${tab.url} did not respond. Check your connection or try again later.`}
        action={
          <Button variant="secondary" onClick={() => reload(account.id, tab.id)}>
            <RotateCw /> Try again
          </Button>
        }
        testId="state-unavailable"
      />
    )
  }
  if (tab.state === 'crashed') {
    return (
      <StatePanel
        icon={<FileWarning className="size-8" />}
        title="This page stopped working"
        description="The page crashed. Other tabs and accounts are not affected, and you are still signed in."
        action={
          <div className="flex gap-2">
            <Button onClick={() => reload(account.id, tab.id)}>
              <RotateCw /> Reload page
            </Button>
            <Button variant="secondary" onClick={() => goHome(account.id, tab.id)}>
              Go to home page
            </Button>
          </div>
        }
        testId="state-crashed"
      />
    )
  }
  return <NativeViewHost />
}

/** Mock mode: locally generated pages that imitate the website. */
function MockTabContent({ account, tab }: { account: Account; tab: BrowserTab }) {
  const { navigate, openTab, reload, saveScroll, goHome } = useWorkspace.getState()
  const avatarTexts = useAvatarTexts()
  const scrollRef = useRef<HTMLDivElement>(null)
  const saveTimer = useRef<number | undefined>(undefined)

  const navigation = useMemo<PageNavigation>(
    () => ({
      navigate: (url) => navigate(account.id, tab.id, url),
      openInNewTab: (url) => openTab(account.id, url, { background: true }),
    }),
    [account.id, tab.id, navigate, openTab],
  )

  // Restore the scroll position of this tab once its page is shown.
  // Only when the page (re)appears, not on every saved scroll position.
  useLayoutEffect(() => {
    const saved =
      (useWorkspace.getState().sessions[account.id]?.tabs.find((item) => item.id === tab.id) as { scrollTop?: number } | undefined)
        ?.scrollTop ?? 0
    if (tab.state === 'ready' && scrollRef.current) scrollRef.current.scrollTop = saved
  }, [tab.state, tab.url, account.id, tab.id])

  // Save a pending scroll position when the page is left (tab or account switch).
  const pendingTop = useRef<number | null>(null)
  useLayoutEffect(
    () => () => {
      window.clearTimeout(saveTimer.current)
      if (pendingTop.current !== null) saveScroll(account.id, tab.id, pendingTop.current)
    },
    [account.id, tab.id, saveScroll],
  )

  let body: ReactNode
  if (tab.state === 'loading') {
    body = <LoadingPage />
  } else if (tab.state === 'invalid-url') {
    body = (
      <StatePanel
        icon={<FileWarning className="size-8" />}
        title="This address is not valid"
        description={`“${tab.url}” is not a web address. Check the spelling, or enter an address like example.com.`}
        testId="state-invalid-url"
      />
    )
  } else if (tab.state === 'unavailable') {
    body = (
      <StatePanel
        icon={<CloudOff className="size-8" />}
        title="This website can’t be reached"
        description={`${tab.url} did not respond. Check your connection or try again later.`}
        action={
          <Button variant="secondary" onClick={() => reload(account.id, tab.id)}>
            <RotateCw /> Try again
          </Button>
        }
        testId="state-unavailable"
      />
    )
  } else if (tab.state === 'crashed') {
    body = (
      <StatePanel
        icon={<FileWarning className="size-8" />}
        title="This page stopped working"
        description="The page crashed. Other tabs and accounts are not affected, and you are still signed in."
        action={
          <div className="flex gap-2">
            <Button onClick={() => reload(account.id, tab.id)}>
              <RotateCw /> Reload page
            </Button>
            <Button variant="secondary" onClick={() => goHome(account.id, tab.id)}>
              Go to home page
            </Button>
          </div>
        }
        testId="state-crashed"
      />
    )
  } else {
    const site = accountSite(account)
    const Template = TEMPLATES[site.template]
    body = (
      <PageNavigationContext.Provider value={navigation}>
        <Template account={account} site={site} avatarText={avatarTexts.get(account.id) ?? ''} url={tab.url} title={tab.title} />
      </PageNavigationContext.Provider>
    )
  }

  return (
    <div
      ref={scrollRef}
      className="h-full overflow-y-auto"
      data-testid="web-content"
      data-account-id={account.id}
      data-tab-id={tab.id}
      data-state={tab.state}
      onScroll={(event) => {
        if (tab.state !== 'ready') return
        const top = event.currentTarget.scrollTop
        pendingTop.current = top
        window.clearTimeout(saveTimer.current)
        saveTimer.current = window.setTimeout(() => {
          pendingTop.current = null
          saveScroll(account.id, tab.id, top)
        }, 150)
      }}
    >
      {body}
    </div>
  )
}

function LoadingPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-8" aria-busy="true" aria-label="Loading page" data-testid="state-loading">
      <div className="h-6 w-1/3 animate-pulse rounded-md bg-hover" />
      {[0, 1, 2].map((item) => (
        <div key={item} className="flex flex-col gap-2 rounded-lg border border-line p-4">
          <div className="h-4 w-1/2 animate-pulse rounded bg-hover" />
          <div className="h-3 w-full animate-pulse rounded bg-hover" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-hover" />
        </div>
      ))}
    </div>
  )
}

function StatePanel({
  icon,
  title,
  description,
  action,
  testId,
}: {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
  testId?: string
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center" data-testid={testId}>
      {icon && <div className="pb-2 text-fg-subtle">{icon}</div>}
      <div className="text-heading font-semibold">{title}</div>
      <div className="max-w-md text-ui text-fg-muted" data-selectable>
        {description}
      </div>
      {action && <div className="pt-3">{action}</div>}
    </div>
  )
}
