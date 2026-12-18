import { getSite } from '@core/domain/sites'
import { DEFAULT_SETTINGS, type Account, type AccountColor, type AccountGroup, type AccountId } from '@core/domain/types'
import { createTab, type MockSession, type MockSnapshot, type MockTab } from './mock-navigation'
import duskAvatar from './avatars/dusk.svg'
import fernAvatar from './avatars/fern.svg'
import tideAvatar from './avatars/tide.svg'

/** Synthetic data only — no real accounts, people or credentials. */

interface TabSeed {
  path: string
  title: string
  audible?: boolean
}

interface AccountSeed {
  id: AccountId
  name: string
  siteId: string
  color: AccountColor
  avatar?: Account['avatar']
  tabs: TabSeed[]
  activeTab?: number
  unread?: number
  activity?: boolean
  sleeping?: boolean
  neverSleep?: boolean
  notifications?: Account['notifications']
}

interface GroupSeed {
  id: string
  name: string
  collapsed?: boolean
  accounts: AccountSeed[]
}

const BASE_TIME = Date.UTC(2026, 11, 18, 9, 0, 0)

function buildTab(accountId: AccountId, index: number, domain: string, seed: TabSeed): MockTab {
  const url = `https://${domain}${seed.path}`
  return { ...createTab(`${accountId}~t${index + 1}`, { url, title: seed.title }), audible: seed.audible ?? false }
}

export function buildWorkspace(groupSeeds: GroupSeed[], activeAccountId: AccountId): MockSnapshot {
  const groups: AccountGroup[] = []
  const accounts: Account[] = []
  const sessions: Record<AccountId, MockSession> = {}

  groupSeeds.forEach((groupSeed) => {
    groups.push({ id: groupSeed.id, name: groupSeed.name, collapsed: groupSeed.collapsed ?? false })
    groupSeed.accounts.forEach((seed, accountIndex) => {
      const site = getSite(seed.siteId)
      accounts.push({
        id: seed.id,
        groupId: groupSeed.id,
        siteId: site.id,
        name: seed.name,
        homeUrl: `https://${site.domain}/`,
        color: seed.color,
        avatar: seed.avatar ?? { kind: 'initials' },
        neverSleep: seed.neverSleep ?? false,
        notifications: seed.notifications ?? 'all',
      })
      const tabs = seed.tabs.map((tabSeed, index) => buildTab(seed.id, index, site.domain, tabSeed))
      sessions[seed.id] = {
        accountId: seed.id,
        sleeping: seed.sleeping ?? false,
        waking: false,
        tabs,
        activeTabId: tabs[seed.activeTab ?? 0]?.id ?? null,
        closedTabs: [],
        unread: seed.unread ?? 0,
        activity: seed.activity ?? false,
        lastActiveAt: BASE_TIME - (accountIndex + 1) * 7 * 60_000,
      }
    })
  })

  return { groups, accounts, sessions, activeAccountId, settings: { ...DEFAULT_SETTINGS }, blockedCount: 1284 }
}

const FB_TABS = {
  feed: { path: '/', title: 'Facebook' },
  marketplace: { path: '/marketplace/', title: 'Marketplace' },
  messages: { path: '/messages/t/', title: 'Messenger' },
  group: { path: '/groups/saigon-devs/', title: 'Saigon Developers | Group' },
  notifications: { path: '/notifications/', title: 'Notifications' },
  pages: { path: '/pages/manage/', title: 'Manage Pages' },
  ads: { path: '/adsmanager/', title: 'Ads Manager · Campaigns' },
  live: { path: '/gaming/live/', title: 'Gaming · Live stream', audible: true },
  watch: { path: '/watch/', title: 'Watch' },
} satisfies Record<string, TabSeed>

const VOZ_TABS = {
  home: { path: '/', title: 'VOZ Forums' },
  news: { path: '/f/diem-bao.33/', title: 'Điểm báo' },
  ram: { path: '/t/ram-ddr5-gia-re-cuoi-nam.912345/', title: 'Bàn về RAM DDR5 giá rẻ cuối năm' },
  build: { path: '/f/tu-van-cau-hinh.70/', title: 'Tư vấn cấu hình' },
  stocks: { path: '/t/hoi-ve-dau-tu-chung-khoan-2027.913377/', title: 'Hỏi về đầu tư chứng khoán 2027' },
  gold: { path: '/t/gia-vang-hom-nay.913502/', title: 'Giá vàng hôm nay — cập nhật liên tục' },
  music: { path: '/t/nhac-chill-cuoi-tuan.912980/', title: 'Nhạc chill cuối tuần ♪', audible: true },
  movies: { path: '/f/phim-anh.38/', title: 'Phim ảnh' },
  chat: { path: '/f/chuyen-tro-linh-tinh.17/', title: 'Chuyện trò linh tinh™' },
  bookmarks: { path: '/account/bookmarks', title: 'Bookmarks' },
} satisfies Record<string, TabSeed>

/** Default dataset: 15 accounts in 3 groups with a realistic mix of states. */
export function createDefaultWorkspace(): MockSnapshot {
  return buildWorkspace(
    [
      {
        id: 'g-facebook',
        name: 'Facebook',
        accounts: [
          {
            id: 'fb-personal',
            name: 'Personal',
            siteId: 'facebook',
            color: 'blue',
            avatar: { kind: 'image', src: duskAvatar },
            tabs: [FB_TABS.feed, FB_TABS.marketplace, FB_TABS.messages, FB_TABS.group],
            unread: 3,
          },
          {
            id: 'fb-business',
            name: 'Business',
            siteId: 'facebook',
            color: 'teal',
            tabs: [FB_TABS.pages, FB_TABS.ads, FB_TABS.messages],
            unread: 12,
          },
          {
            id: 'fb-marketplace',
            name: 'Marketplace',
            siteId: 'facebook',
            color: 'amber',
            tabs: [FB_TABS.marketplace, FB_TABS.messages],
            activity: true,
          },
          { id: 'fb-gaming', name: 'Gaming', siteId: 'facebook', color: 'violet', tabs: [FB_TABS.live, FB_TABS.feed] },
          {
            id: 'fb-community',
            name: 'Community',
            siteId: 'facebook',
            color: 'green',
            tabs: [FB_TABS.group, FB_TABS.notifications],
            sleeping: true,
          },
          { id: 'fb-secondary', name: 'Secondary', siteId: 'facebook', color: 'slate', tabs: [FB_TABS.feed], sleeping: true },
        ],
      },
      {
        id: 'g-voz',
        name: 'VOZ',
        accounts: [
          {
            id: 'voz-main',
            name: 'Main',
            siteId: 'voz',
            color: 'red',
            avatar: { kind: 'image', src: tideAvatar },
            tabs: [VOZ_TABS.home, VOZ_TABS.ram, VOZ_TABS.chat],
            unread: 5,
          },
          {
            id: 'voz-technology',
            name: 'Technology',
            siteId: 'voz',
            color: 'cyan',
            tabs: [VOZ_TABS.build, VOZ_TABS.ram, VOZ_TABS.news],
            activity: true,
          },
          { id: 'voz-investment', name: 'Investment', siteId: 'voz', color: 'lime', tabs: [VOZ_TABS.stocks, VOZ_TABS.gold], unread: 1 },
          { id: 'voz-entertainment', name: 'Entertainment', siteId: 'voz', color: 'pink', tabs: [VOZ_TABS.music, VOZ_TABS.movies] },
          { id: 'voz-discussion', name: 'Discussion', siteId: 'voz', color: 'indigo', tabs: [VOZ_TABS.chat], sleeping: true },
          { id: 'voz-secondary', name: 'Secondary', siteId: 'voz', color: 'orange', tabs: [VOZ_TABS.bookmarks] },
        ],
      },
      {
        id: 'g-other',
        name: 'Other sites',
        accounts: [
          {
            id: 'ig-creator',
            name: 'Creator',
            siteId: 'instagram',
            color: 'pink',
            avatar: { kind: 'image', src: fernAvatar },
            tabs: [
              { path: '/', title: 'Instagram' },
              { path: '/direct/inbox/', title: 'Inbox • Direct' },
            ],
            activity: true,
          },
          {
            id: 'ig-personal',
            name: 'Personal',
            siteId: 'instagram',
            color: 'orange',
            tabs: [{ path: '/explore/', title: 'Explore' }],
            sleeping: true,
          },
          {
            id: 'li-work',
            name: 'Work profile',
            siteId: 'linkedin',
            color: 'blue',
            tabs: [
              { path: '/feed/', title: 'Feed | LinkedIn' },
              { path: '/jobs/', title: 'Jobs | LinkedIn' },
            ],
            unread: 2,
          },
        ],
      },
    ],
    'fb-personal',
  )
}

const STRESS_COLORS: AccountColor[] = [
  'blue',
  'teal',
  'amber',
  'violet',
  'green',
  'red',
  'cyan',
  'lime',
  'pink',
  'indigo',
  'orange',
  'slate',
]

function stressAccounts(prefix: string, siteId: string, names: string[], tabs: TabSeed[], offset: number): AccountSeed[] {
  return names.map((name, index) => {
    const n = index + offset
    return {
      id: `${prefix}-${index + 1}`,
      name,
      siteId,
      color: STRESS_COLORS[n % STRESS_COLORS.length],
      tabs: tabs.slice(0, 1 + (n % Math.max(1, tabs.length))),
      unread: n % 4 === 0 ? (n * 7) % 23 : 0,
      activity: n % 5 === 2,
      sleeping: n % 3 === 2,
    }
  })
}

/** Stress dataset: 38 accounts in 8 groups, including long and Vietnamese names. */
export function createStressWorkspace(): MockSnapshot {
  const fbTabs = [FB_TABS.feed, FB_TABS.marketplace, FB_TABS.messages, FB_TABS.group, FB_TABS.notifications, FB_TABS.watch]
  const vozTabs = [VOZ_TABS.home, VOZ_TABS.ram, VOZ_TABS.chat, VOZ_TABS.build, VOZ_TABS.news]
  const workspace = buildWorkspace(
    [
      {
        id: 'g-facebook',
        name: 'Facebook',
        accounts: stressAccounts(
          'fb',
          'facebook',
          [
            'Personal',
            'Business',
            'Marketplace',
            'Gaming',
            'Community',
            'Secondary',
            'Marketplace — Ho Chi Minh City electronics resale',
            'Nguyễn Văn An — tài khoản phụ số 2',
          ],
          fbTabs,
          0,
        ),
      },
      {
        id: 'g-voz',
        name: 'VOZ',
        accounts: stressAccounts(
          'voz',
          'voz',
          [
            'Main',
            'Technology',
            'Investment',
            'Entertainment',
            'Discussion',
            'Secondary',
            'Điểm báo hằng ngày',
            'Tư vấn cấu hình máy tính',
          ],
          vozTabs,
          3,
        ),
      },
      {
        id: 'g-instagram',
        name: 'Instagram',
        accounts: stressAccounts(
          'ig',
          'instagram',
          ['Creator', 'Personal', 'Shop lookbook', 'Travel diary'],
          [
            { path: '/', title: 'Instagram' },
            { path: '/direct/inbox/', title: 'Inbox • Direct' },
          ],
          1,
        ),
      },
      {
        id: 'g-linkedin',
        name: 'LinkedIn',
        accounts: stressAccounts(
          'li',
          'linkedin',
          ['Work profile', 'Recruiting', 'Company page'],
          [{ path: '/feed/', title: 'Feed | LinkedIn' }],
          2,
        ),
      },
      {
        id: 'g-shops',
        name: 'Shopee shops',
        accounts: stressAccounts(
          'sp',
          'shopee',
          ['Shop Đồ Gia Dụng 1', 'Shop Đồ Gia Dụng 2', 'Shop Phụ Kiện Điện Thoại', 'Shop Thời Trang Nữ'],
          [
            { path: '/seller/orders', title: 'Đơn hàng | Kênh người bán' },
            { path: '/seller/chat', title: 'Chat' },
          ],
          4,
        ),
      },
      {
        id: 'g-zalo',
        name: 'Zalo',
        accounts: stressAccounts('zl', 'zalo', ['Gia đình', 'Công việc', 'Nhóm bạn đại học'], [{ path: '/', title: 'Zalo Web' }], 5),
      },
      {
        id: 'g-x',
        name: 'X',
        accounts: stressAccounts('x', 'x', ['News reader', 'Tech alerts', 'Brand monitor'], [{ path: '/home', title: 'Home / X' }], 6),
      },
      {
        id: 'g-testing',
        name: 'Testing & QA — very long group name for layout checks',
        accounts: stressAccounts(
          'qa',
          'facebook',
          [
            'Customer support (night shift, weekend rota)',
            'QA 1',
            'QA 2',
            'QA 3',
            'Regression test account with an extremely long descriptive name',
          ],
          fbTabs,
          7,
        ),
      },
    ],
    'fb-1',
  )
  // The active account has many tabs to exercise tab overflow.
  const manyTabs: TabSeed[] = [
    FB_TABS.feed,
    FB_TABS.marketplace,
    FB_TABS.messages,
    FB_TABS.group,
    FB_TABS.notifications,
    FB_TABS.watch,
    { path: '/events/', title: 'Events' },
    { path: '/memories/', title: 'Memories' },
    { path: '/saved/', title: 'Saved items' },
    FB_TABS.pages,
    FB_TABS.ads,
    { path: '/friends/', title: 'Friends' },
    { path: '/settings/', title: 'Settings & privacy' },
    { path: '/marketplace/item/7731/', title: 'Màn hình 27 inch 2K — còn bảo hành 8 tháng' },
  ]
  const active = workspace.sessions['fb-1']
  active.sleeping = false
  active.tabs = manyTabs.map((seed, index) => buildTab('fb-1', index, 'facebook.com', seed))
  active.activeTabId = active.tabs[2].id
  return workspace
}

export type DatasetId = 'default' | 'stress'

export function createWorkspace(dataset: DatasetId): MockSnapshot {
  return dataset === 'stress' ? createStressWorkspace() : createDefaultWorkspace()
}
