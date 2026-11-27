import { useEffect, useMemo, useState } from 'react'
import { HashRouter, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { mutate as mutateCache } from 'swr'
import useSWR from 'swr'
import { AppShell } from './app-shell'
import { AuthPage } from './auth-page'
import { getLegacyRuntime } from './legacy'
import type { LegacyRuntime } from './legacy'
import { LegacyPage } from './legacy-page'
import { canAccess, visibleNavigation } from './navigation'
import { LoadingState, Surface } from './portal-ui'

interface Me {
  user: { id: number | string; username?: string; name: string; email?: string; role: string; avatar_url?: string | null; perms: string[] }
  staff?: unknown
  unread?: number
}

function PortalRouter() {
  const location = useLocation()
  const navigate = useNavigate()
  const callbackToken = useMemo(() => new URLSearchParams(location.search).get('token'), [location.search])
  const [runtime, setRuntime] = useState<LegacyRuntime | null>(null)
  const [runtimeError, setRuntimeError] = useState('')
  const [tokenReady, setTokenReady] = useState(() => Boolean(localStorage.getItem('token') || callbackToken))
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    let active = true
    void getLegacyRuntime().then((loaded) => { if (active) setRuntime(loaded) }).catch((error) => {
      if (active) setRuntimeError(error instanceof Error ? error.message : 'The app could not be started.')
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!runtime || !callbackToken) return
    runtime.api.setToken(callbackToken)
    setTokenReady(true)
    navigate('/dashboard', { replace: true })
  }, [runtime, callbackToken, navigate])

  const session = useSWR<Me>(
    runtime && tokenReady ? 'session-me' : null,
    () => runtime!.api.api('/me'),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )

  useEffect(() => {
    if (!runtime || !session.data) return
    localStorage.setItem('user', JSON.stringify(session.data.user))
    runtime.main.ctx.me = session.data
  }, [runtime, session.data])

  useEffect(() => {
    if (!runtime || !tokenReady || !session.error) return
    if ((session.error as { status?: number }).status === 401) {
      runtime.api.setToken(null)
      localStorage.removeItem('user')
      setTokenReady(false)
      navigate('/login', { replace: true })
    }
  }, [runtime, tokenReady, session.error, navigate])

  useEffect(() => {
    if (!runtime || tokenReady || location.pathname === '/login') return
    navigate('/login', { replace: true })
  }, [runtime, tokenReady, location.pathname, navigate])

  async function authenticated(me: Me) {
    if (!runtime) return
    localStorage.setItem('user', JSON.stringify(me.user))
    runtime.main.ctx.me = me
    await mutateCache('session-me', me, { revalidate: false })
    setTokenReady(true)
    navigate('/dashboard', { replace: true })
  }

  async function signOut() {
    if (!runtime || signingOut) return
    setSigningOut(true)
    try { await runtime.api.api('/auth/logout', 'POST') } catch { /* Local credentials must be cleared even if the server is unavailable. */ }
    runtime.api.setToken(null)
    runtime.main.ctx.data = null
    runtime.main.ctx.me = null
    localStorage.removeItem('user')
    await mutateCache('session-me', undefined, { revalidate: false })
    setTokenReady(false)
    setSigningOut(false)
    navigate('/login', { replace: true })
  }

  if (runtimeError) return <div className="app-error"><Surface><h1>Workspace unavailable</h1><p>{runtimeError}</p><button className="ui-button ui-button--soft" onClick={() => window.location.reload()}>Reload</button></Surface></div>
  if (!runtime) return <LoadingState label="Opening your workspace" />

  if (!tokenReady) {
    if (location.pathname !== '/login') return <LoadingState label="Redirecting to sign in" />
    return <AuthPage runtime={runtime} query={new URLSearchParams(location.search)} onAuthenticated={authenticated} />
  }

  if (session.error && (session.error as { status?: number }).status !== 401) {
    return <div className="app-error"><Surface><h1>Could not verify your session</h1><p>{session.error instanceof Error ? session.error.message : 'Check your connection and try again.'}</p><button className="ui-button ui-button--soft" onClick={() => void session.mutate()}>Try again</button><button className="ui-button ui-button--quiet" onClick={() => void signOut()}>Sign out</button></Surface></div>
  }
  if (session.isLoading || !session.data) return <LoadingState label="Checking your secure session" />
  if (location.pathname === '/login') return <Navigate to="/dashboard" replace />

  const items = visibleNavigation(session.data.user.perms || [])
  const routeParts = location.pathname.split('/').filter(Boolean)
  const routeKey = routeParts[0] || 'dashboard'
  const staffId = routeKey === 'staff' ? routeParts[1] || null : null
  const item = items.find((candidate) => candidate.key === routeKey)
  if (!item) return <Navigate to={`/${items[0]?.key || 'profile'}`} replace />
  if (!canAccess(session.data.user.perms || [], item.permission)) {
    return <AppShell runtime={runtime} me={session.data} onSignOut={signOut}><Surface className="permission-card"><h1>This page is not available for your account</h1><p>Ask a school administrator to grant access if you need this section.</p><button className="ui-button ui-button--soft" onClick={() => navigate('/profile')}>Go to my profile</button></Surface></AppShell>
  }

  return <AppShell runtime={runtime} me={session.data} onSignOut={signOut}><LegacyPage item={item} me={session.data} staffId={staffId} /></AppShell>
}

export function App() {
  return <HashRouter><PortalRouter /></HashRouter>
}
