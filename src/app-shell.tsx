import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import useSWR from 'swr'
import {
  Bell, CheckCheck, ChevronDown, Command, LogOut, Menu, Moon, Search, Settings2,
  Sparkles, Sun, X,
} from 'lucide-react'
import type { LegacyRuntime } from './legacy'
import type { NavItem } from './navigation'
import { quickNavigation, visibleNavigation } from './navigation'
import { Avatar, Brand, IconButton } from './portal-ui'

interface Me {
  user: { id: number | string; name: string; username?: string; role: string; avatar_url?: string | null; perms: string[] }
  unread?: number
}

interface Notice {
  id: number | string
  title: string
  body?: string
  link?: string
  read: boolean | number
  created_at?: string
}

export function AppShell({ runtime, me, onSignOut, children }: {
  runtime: LegacyRuntime
  me: Me
  onSignOut: () => Promise<void>
  children: ReactNode
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const [accountOpen, setAccountOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const [query, setQuery] = useState('')
  const accountRef = useRef<HTMLDivElement>(null)
  const notificationRef = useRef<HTMLDivElement>(null)
  const commandInput = useRef<HTMLInputElement>(null)
  const links = useMemo(() => visibleNavigation(me.user.perms || []), [me.user.perms])
  const isTeacher = !me.user.perms?.includes('attendance.view')
  const tabs = quickNavigation(links, isTeacher)
  const parts = location.pathname.split('/').filter(Boolean)
  const activeKey = parts[0] || 'dashboard'
  const active = links.find((item) => item.key === activeKey) || links[0]
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = (me.user.name || 'there').trim().split(/\s+/)[0]
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  const { data: notices, error: noticesError, isLoading: noticesLoading, mutate: mutateNotices } = useSWR<Notice[]>(
    notificationsOpen ? `notifications-${me.user.id}` : null,
    () => runtime.api.api('/notifications'),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  const matches = links.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()))
  const primary = links.filter((item) => !item.group && item.key !== 'profile')
  const admin = links.filter((item) => item.group)
  const otherPages = links.filter((item) => !tabs.some((tab) => tab.key === item.key) && item.key !== 'profile')

  useEffect(() => {
    if (!accountOpen && !notificationsOpen) return
    const close = (event: PointerEvent) => {
      const target = event.target as Node
      if (accountOpen && !accountRef.current?.contains(target)) setAccountOpen(false)
      if (notificationsOpen && !notificationRef.current?.contains(target)) setNotificationsOpen(false)
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(false)
        setNotificationsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', keydown)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', keydown)
    }
  }, [accountOpen, notificationsOpen])

  useEffect(() => {
    if (activeKey !== 'dashboard') {
      const pill = document.getElementById('pill')
      if (pill) pill.replaceChildren()
    }
  }, [activeKey])

  useEffect(() => {
    if (!commandOpen) return
    commandInput.current?.focus()
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setCommandOpen(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [commandOpen])

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = !!target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen(true)
      } else if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        setCommandOpen(true)
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])

  function openPage(item: NavItem) {
    navigate(`/${item.key}`)
    setCommandOpen(false)
    setMobileOpen(false)
    setAccountOpen(false)
  }

  function toggleTheme() {
    runtime.ui.setTheme(theme === 'dark' ? 'light' : 'dark')
    setAccountOpen(false)
  }

  async function markAllRead() {
    try {
      await runtime.api.api('/notifications/read-all', 'PUT')
      await mutateNotices((items = []) => items.map((item) => ({ ...item, read: true })), { revalidate: false })
    } catch {
      await mutateNotices()
    }
  }

  function navItem(item: NavItem, compact = false) {
    const Icon = item.icon
    const selected = active?.key === item.key
    return (
      <Link key={item.key} to={`/${item.key}`} className={`side-link${selected ? ' is-active' : ''}`} aria-current={selected ? 'page' : undefined} title={compact ? item.label : undefined} onClick={() => setMobileOpen(false)}>
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
        <span>{item.label}</span>
        {item.key === 'approvals' && me.unread ? <span className="nav-count">{me.unread > 9 ? '9+' : me.unread}</span> : null}
      </Link>
    )
  }

  return (
    <div className="workspace-shell">
      <a className="skip-link" href="#main">Skip to main content</a>
      {mobileOpen ? <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} /> : null}
      <aside className={`workspace-sidebar${mobileOpen ? ' is-open' : ''}`} aria-label="Workspace navigation">
        <div className="sidebar-head"><Brand /><IconButton className="mobile-close" label="Close navigation" onClick={() => setMobileOpen(false)}><X size={19} /></IconButton></div>
        <div className="sidebar-caption">YOUR WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main menu">
          {primary.map((item) => navItem(item))}
          {admin.length ? <><div className="nav-section-title">Administration</div>{admin.map((item) => navItem(item))}</> : null}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip"><span className="tip-icon"><Sparkles size={16} aria-hidden="true" /></span><div><strong>Everything in one place</strong><small>School operations, made clearer.</small></div></div>
          <Link to="/profile" className="sidebar-user" onClick={() => setMobileOpen(false)}>
            <Avatar name={me.user.name || 'User'} src={me.user.avatar_url} />
            <span className="user-copy"><strong>{me.user.name || me.user.username}</strong><small>{(me.user.role || '').replaceAll('_', ' ')}</small></span>
            <ChevronDown size={15} aria-hidden="true" />
          </Link>
        </div>
      </aside>

      <div className="workspace-main-column">
        <header className="workspace-header">
          <div className="header-left"><IconButton className="mobile-menu" label="Open navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><Menu size={20} /></IconButton>
            <div className="page-context"><span className="context-eyebrow">SANSKRUTI STAFF WORKSPACE</span><span className="context-title">{active?.label || 'Overview'}</span></div>
          </div>
          <div className="header-actions">
            <button className="command-trigger" onClick={() => setCommandOpen(true)} aria-keyshortcuts="Control+K Meta+K"><Search size={17} aria-hidden="true" /><span>Search pages</span><kbd><Command size={12} aria-hidden="true" /> K</kbd></button>
            <div id="pill" className="pill" aria-live="polite" />
            <div className="header-popover" ref={notificationRef}>
              <IconButton label="Notifications" aria-expanded={notificationsOpen} aria-haspopup="true" className="header-icon" onClick={() => { setNotificationsOpen((value) => !value); setAccountOpen(false) }}>
                <Bell size={19} aria-hidden="true" />{me.unread ? <span className="notification-dot" aria-hidden="true" /> : null}
              </IconButton>
              {notificationsOpen ? (
                <section className="popover-panel notification-panel" aria-label="Notifications">
                  <div className="popover-heading"><div><strong>Notifications</strong><small>Updates for your workspace</small></div><button className="text-action" onClick={() => void markAllRead()} disabled={!notices?.some((item) => !item.read)}>Mark all read</button></div>
                  {noticesLoading ? <p className="popover-state">Loading notifications…</p> : noticesError ? <p className="popover-state">Could not load notifications. Close and retry.</p> : notices?.length ? <div className="notice-list">{notices.map((notice) => <a key={notice.id} className={`notice-item${notice.read ? ' is-read' : ''}`} href={notice.link?.startsWith('#/') ? notice.link : '#/profile'} onClick={() => setNotificationsOpen(false)}><span className="notice-unread" aria-hidden="true" /> <span><strong>{notice.title}</strong>{notice.body ? <small>{notice.body}</small> : null}</span></a>)}</div> : <div className="popover-state"><CheckCheck size={24} aria-hidden="true" /><strong>You’re all caught up</strong><span>New reminders will show up here.</span></div>}
                </section>
              ) : null}
            </div>
            <div className="header-popover" ref={accountRef}>
              <button className="account-trigger" aria-expanded={accountOpen} aria-haspopup="true" onClick={() => { setAccountOpen((value) => !value); setNotificationsOpen(false) }}><Avatar name={me.user.name || 'User'} src={me.user.avatar_url} /><span className="account-trigger-name">{firstName}</span><ChevronDown size={15} aria-hidden="true" /></button>
              {accountOpen ? (
                <section className="popover-panel account-panel" aria-label="Account options">
                  <div className="account-summary"><Avatar name={me.user.name || 'User'} src={me.user.avatar_url} size="lg" /><span><strong>{me.user.name || me.user.username}</strong><small>{(me.user.role || '').replaceAll('_', ' ')}</small></span></div>
                  <Link className="account-option" to="/profile" onClick={() => setAccountOpen(false)}><Settings2 size={17} aria-hidden="true" /> My profile</Link>
                  {otherPages.length ? <div className="account-links">{otherPages.slice(0, 6).map((item) => <button key={item.key} className="account-option" onClick={() => openPage(item)}><item.icon size={17} aria-hidden="true" /> {item.label}</button>)}</div> : null}
                  <button className="account-option" onClick={toggleTheme}>{theme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}{theme === 'dark' ? 'Light appearance' : 'Dark appearance'}</button>
                  {!runtime.ui.isInstalled() && runtime.ui.pwa.prompt ? <button className="account-option" onClick={async () => { await runtime.ui.pwa.prompt?.prompt(); runtime.ui.pwa.prompt = null; setAccountOpen(false) }}><Sparkles size={17} aria-hidden="true" /> Install app</button> : null}
                  <button className="account-option account-option--danger" onClick={() => void onSignOut()}><LogOut size={17} aria-hidden="true" /> Sign out</button>
                </section>
              ) : null}
            </div>
          </div>
        </header>
        <div className="workspace-greeting"><span>{greeting}, <strong>{firstName}</strong></span><Sparkles className="greeting-mark" size={14} aria-hidden="true" /></div>
        <main id="main" className="workspace-content" tabIndex={-1}>{children}</main>
        <footer className="workspace-footer"><span>Sanskruti Attendance</span><span>Thoughtfully keeping every school day in sync.</span></footer>
      </div>

      <nav className="mobile-tabbar" aria-label="Quick navigation">
        {tabs.map((item) => { const Icon = item.icon; const selected = active?.key === item.key; return <Link key={item.key} to={`/${item.key}`} className={selected ? 'is-active' : ''} aria-current={selected ? 'page' : undefined}><Icon size={19} aria-hidden="true" /><span>{item.key === 'my-attendance' ? 'Mine' : item.key === 'profile' ? 'Profile' : item.key === 'daily' ? 'Mark' : item.label}</span></Link> })}
        <button onClick={() => setMobileOpen(true)} aria-label="More navigation"><Menu size={19} aria-hidden="true" /><span>More</span></button>
      </nav>

      {commandOpen ? (
        <div className="command-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandOpen(false) }}>
          <section className="command-dialog" role="dialog" aria-modal="true" aria-labelledby="command-title">
            <h2 id="command-title" className="sr-only">Search workspace pages</h2>
            <div className="command-search"><Search size={19} aria-hidden="true" /><input ref={commandInput} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search pages…" aria-label="Search pages" /><kbd>ESC</kbd><button className="command-close" aria-label="Close search" onClick={() => setCommandOpen(false)}><X size={18} /></button></div>
            <div className="command-results">{matches.length ? matches.map((item) => { const Icon = item.icon; return <button key={item.key} onClick={() => openPage(item)}><Icon size={18} aria-hidden="true" /><span>{item.label}</span><span className="command-group">{item.group || 'Workspace'}</span></button> }) : <p>No pages match “{query}”.</p>}</div>
            <div className="command-footer"><span><kbd>↵</kbd> Open page</span><span><kbd>⌘ K</kbd> Search</span></div>
          </section>
        </div>
      ) : null}
    </div>
  )
}
