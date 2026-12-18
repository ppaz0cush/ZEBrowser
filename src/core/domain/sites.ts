import { hostOf } from './navigation'
import type { Account, SiteId, SiteProfile } from './types'

/**
 * Known websites (plain-text names and generic icons only — no brand assets). In the
 * desktop app the real favicon is shown at runtime; the template selects the mock page
 * used by the prototype.
 */
export const SITES: Record<SiteId, SiteProfile> = {
  facebook: { id: 'facebook', name: 'Facebook', domain: 'facebook.com', icon: 'users', color: 'blue', template: 'social' },
  voz: { id: 'voz', name: 'VOZ', domain: 'voz.vn', icon: 'messages', color: 'teal', template: 'forum' },
  instagram: { id: 'instagram', name: 'Instagram', domain: 'instagram.com', icon: 'camera', color: 'pink', template: 'gallery' },
  linkedin: { id: 'linkedin', name: 'LinkedIn', domain: 'linkedin.com', icon: 'briefcase', color: 'indigo', template: 'professional' },
  shopee: { id: 'shopee', name: 'Shopee', domain: 'shopee.vn', icon: 'shopping', color: 'orange', template: 'gallery' },
  zalo: { id: 'zalo', name: 'Zalo', domain: 'chat.zalo.me', icon: 'mail', color: 'cyan', template: 'generic' },
  x: { id: 'x', name: 'X', domain: 'x.com', icon: 'newspaper', color: 'slate', template: 'social' },
}

/** Site id for a URL: a known site when the host matches, otherwise "custom:<host>". */
export function detectSiteId(url: string): SiteId {
  const host = hostOf(url)
  const known = Object.values(SITES).find((site) => host === site.domain || host.endsWith(`.${site.domain}`))
  return known ? known.id : `custom:${host}`
}

export function getSite(siteId: SiteId): SiteProfile {
  const known = SITES[siteId]
  if (known) return known
  const host = siteId.startsWith('custom:') ? siteId.slice(7) : siteId
  return { id: siteId, name: host, domain: host, icon: 'globe', color: 'slate', template: 'generic' }
}

/** Site profile as shown for an account (the user may pick a different icon). */
export function accountSite(account: Pick<Account, 'siteId' | 'icon'>): SiteProfile {
  const site = getSite(account.siteId)
  return account.icon ? { ...site, icon: account.icon } : site
}
